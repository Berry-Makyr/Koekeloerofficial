import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { FulfillmentStatus, PaymentStatus } from '@prisma/client';
import { createAuditLog } from '@/lib/audit';
import { releaseReservedStock, reserveStockForItems } from '@/lib/inventory';
import { adminAuthErrorResponse, auditUserId } from '@/lib/admin-http';
import { getOrderLifecycleStatus, shouldRestockOnRefund } from '@/lib/order-lifecycle';
import {
  sendOrderPaidEmail,
  sendOrderReadyForPickupEmail,
  sendOrderShippedEmail,
} from '@/lib/email';

/**
 * Admin order updates — never mutates order line item snapshots (purchase record).
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payments: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const data: {
      paymentStatus?: PaymentStatus;
      fulfillmentStatus?: FulfillmentStatus;
      paidAt?: Date | null;
      cancelledAt?: Date | null;
      shippedAt?: Date | null;
      deliveredAt?: Date | null;
      trackingNumber?: string | null;
      courierName?: string | null;
      trackingUrl?: string | null;
      internalNotes?: string | null;
    } = {};

    const isRefund =
      body.paymentStatus === PaymentStatus.REFUNDED ||
      body.paymentStatus === PaymentStatus.PARTIALLY_REFUNDED;
    const refundNote = typeof body.refundNote === 'string' ? body.refundNote.trim() : '';
    let restockOnRefund = false;

    if (body.paymentStatus && Object.values(PaymentStatus).includes(body.paymentStatus)) {
      // Refunds require ADMIN
      if (isRefund && admin.role === 'STAFF') {
        return NextResponse.json(
          { error: 'FORBIDDEN: Refunds require ADMIN role' },
          { status: 403 }
        );
      }

      if (isRefund) {
        if (
          existing.paymentStatus !== PaymentStatus.PAID &&
          existing.paymentStatus !== PaymentStatus.PARTIALLY_REFUNDED
        ) {
          return NextResponse.json(
            { error: 'Only paid orders can be marked refunded' },
            { status: 409 }
          );
        }
        if (existing.paymentStatus === body.paymentStatus) {
          return NextResponse.json({ error: 'Order already has that refund status' }, { status: 409 });
        }
        if (refundNote.length < 6) {
          return NextResponse.json(
            {
              error:
                'refundNote is required (min 6 chars): the PayFast refund reference or how the money was returned.',
            },
            { status: 400 }
          );
        }
        restockOnRefund = shouldRestockOnRefund({
          refundStatus: body.paymentStatus,
          restockRequested: body.restockItems === true,
          internalNotes: existing.internalNotes,
        });
      }

      // Manual PAID bypasses PayFast ITN — ADMIN+ only, with explicit confirmation.
      // Never use this for ordinary online payments; ITN is the source of truth.
      if (body.paymentStatus === PaymentStatus.PAID) {
        if (admin.role === 'STAFF') {
          return NextResponse.json(
            { error: 'FORBIDDEN: Manual mark-paid requires ADMIN role' },
            { status: 403 }
          );
        }
        if (existing.paymentStatus === PaymentStatus.PAID) {
          return NextResponse.json(
            { error: 'Order is already paid' },
            { status: 409 }
          );
        }
        if (body.confirmManualPayment !== true) {
          return NextResponse.json(
            {
              error:
                'Manual mark-paid requires confirmManualPayment: true. Prefer waiting for PayFast ITN.',
            },
            { status: 400 }
          );
        }
        const note =
          typeof body.manualPaymentNote === 'string' ? body.manualPaymentNote.trim() : '';
        if (note.length < 12) {
          return NextResponse.json(
            {
              error:
                'manualPaymentNote is required (min 12 chars) explaining how payment was verified offline.',
            },
            { status: 400 }
          );
        }
      }

      data.paymentStatus = body.paymentStatus;
      if (body.paymentStatus === PaymentStatus.PAID) {
        data.paidAt = new Date();
        if (!body.fulfillmentStatus) {
          data.fulfillmentStatus = FulfillmentStatus.PROCESSING;
        }
        const note =
          typeof body.manualPaymentNote === 'string' ? body.manualPaymentNote.trim() : '';
        data.internalNotes = [existing.internalNotes, `MANUAL_PAID: ${note}`]
          .filter(Boolean)
          .join('\n')
          .slice(0, 4000);
      }
      if (
        body.paymentStatus === PaymentStatus.FAILED ||
        body.paymentStatus === PaymentStatus.REFUNDED
      ) {
        data.cancelledAt = data.cancelledAt || new Date();
      }
      if (isRefund) {
        const restockText = restockOnRefund ? 'items restocked' : 'stock unchanged';
        data.internalNotes = [
          existing.internalNotes,
          `${body.paymentStatus} by ${admin.email} (${restockText}): ${refundNote}`,
        ]
          .filter(Boolean)
          .join('\n')
          .slice(0, 4000);
      }
    }

    if (
      body.fulfillmentStatus &&
      Object.values(FulfillmentStatus).includes(body.fulfillmentStatus)
    ) {
      data.fulfillmentStatus = body.fulfillmentStatus;
      if (body.fulfillmentStatus === FulfillmentStatus.SHIPPED) {
        data.shippedAt = new Date();
      }
      if (body.fulfillmentStatus === FulfillmentStatus.DELIVERED) {
        data.deliveredAt = new Date();
      }
      if (body.fulfillmentStatus === FulfillmentStatus.CANCELLED) {
        data.cancelledAt = new Date();
      }
    }

    if (typeof body.trackingNumber === 'string') {
      data.trackingNumber = body.trackingNumber.trim() || null;
    }
    if (typeof body.courierName === 'string') {
      data.courierName = body.courierName.trim() || null;
    }
    if (typeof body.trackingUrl === 'string') {
      const { sanitizeHref } = await import('@/lib/safe-url');
      const cleaned = body.trackingUrl.trim();
      data.trackingUrl = cleaned
        ? sanitizeHref(cleaned, '') || null
        : null;
      if (cleaned && !data.trackingUrl) {
        return NextResponse.json(
          { error: 'trackingUrl must be a relative path or http(s) URL' },
          { status: 400 }
        );
      }
    }
    // Do not let a bare internalNotes field wipe MANUAL_PAID or refund audit notes from this request
    if (
      typeof body.internalNotes === 'string' &&
      data.paymentStatus !== PaymentStatus.PAID &&
      !isRefund
    ) {
      data.internalNotes = body.internalNotes.trim() || null;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'No valid updates' }, { status: 400 });
    }

    // Release reserved stock when cancelling a still-pending payment order
    const shouldReleaseStock =
      existing.paymentStatus === PaymentStatus.PENDING &&
      (data.paymentStatus === PaymentStatus.FAILED ||
        data.fulfillmentStatus === FulfillmentStatus.CANCELLED);

    const order = await prisma.$transaction(async (tx) => {
      if (data.paymentStatus === PaymentStatus.PAID) {
        if (existing.paymentStatus === PaymentStatus.FAILED) {
          try {
            await reserveStockForItems(
              tx,
              existing.items
                .filter(
                  (item): item is typeof item & { productId: string } => Boolean(item.productId)
                )
                .map((item) => ({
                  productId: item.productId,
                  variantId: item.variantId,
                  quantity: item.quantity,
                  name: item.productNameSnapshot,
                  variantTitle: item.variantTitleSnapshot,
                  trackInventory: true,
                  source: 'database' as const,
                }))
            );
          } catch (error) {
            const msg = error instanceof Error ? error.message : 'stock re-reserve failed';
            data.internalNotes = [
              data.internalNotes,
              `MANUAL_PAID stock shortage: ${msg}`,
            ]
              .filter(Boolean)
              .join('\n')
              .slice(0, 4000);
          }
        }

        const claimed = await tx.order.updateMany({
          where: {
            id,
            paymentStatus: { not: PaymentStatus.PAID },
          },
          data: {
            paymentStatus: PaymentStatus.PAID,
            paidAt: data.paidAt ?? new Date(),
            fulfillmentStatus: data.fulfillmentStatus ?? FulfillmentStatus.PROCESSING,
            cancelledAt: null,
            internalNotes: data.internalNotes,
            ...(data.trackingNumber !== undefined ? { trackingNumber: data.trackingNumber } : {}),
            ...(data.courierName !== undefined ? { courierName: data.courierName } : {}),
            ...(data.trackingUrl !== undefined ? { trackingUrl: data.trackingUrl } : {}),
          },
        });
        if (claimed.count !== 1) {
          throw new Error('ORDER_ALREADY_PAID');
        }
        return tx.order.findUniqueOrThrow({
          where: { id },
          include: { items: true, payments: true },
        });
      }

      if (shouldReleaseStock) {
        await releaseReservedStock(tx, existing.items);
      }

      if (isRefund) {
        // Claim the transition so a double click cannot restock twice.
        const claimed = await tx.order.updateMany({
          where: { id, paymentStatus: existing.paymentStatus },
          data,
        });
        if (claimed.count !== 1) {
          throw new Error('ORDER_REFUND_CONFLICT');
        }
        if (restockOnRefund) {
          await releaseReservedStock(tx, existing.items);
        }
        return tx.order.findUniqueOrThrow({
          where: { id },
          include: { items: true, payments: true },
        });
      }

      return tx.order.update({
        where: { id },
        data,
        include: { items: true, payments: true },
      });
    });

    if (data.paymentStatus === PaymentStatus.PAID) {
      const pending = order.payments.find((p) => p.status !== PaymentStatus.PAID);
      if (pending) {
        await prisma.payment.update({
          where: { id: pending.id },
          data: {
            status: PaymentStatus.PAID,
            amountConfirmed: order.totalAmount,
            confirmedAt: new Date(),
            transactionReference: pending.transactionReference || `manual-${Date.now()}`,
          },
        });
      }
    }

    if (
      data.paymentStatus === PaymentStatus.REFUNDED ||
      data.paymentStatus === PaymentStatus.PARTIALLY_REFUNDED
    ) {
      const paidPayment = order.payments.find(
        (p) =>
          p.status === PaymentStatus.PAID || p.status === PaymentStatus.PARTIALLY_REFUNDED
      );
      if (paidPayment) {
        await prisma.payment.update({
          where: { id: paidPayment.id },
          data: {
            status: data.paymentStatus,
            providerMetadata: {
              ...(typeof paidPayment.providerMetadata === 'object' &&
              paidPayment.providerMetadata
                ? (paidPayment.providerMetadata as object)
                : {}),
              adminRefundAt: new Date().toISOString(),
              adminId: admin.id,
            },
          },
        });
      }
    }

    if (
      data.paymentStatus === PaymentStatus.PAID &&
      existing.paymentStatus !== PaymentStatus.PAID
    ) {
      await sendOrderPaidEmail(order.id);
    }

    if (
      data.fulfillmentStatus === FulfillmentStatus.SHIPPED &&
      existing.fulfillmentStatus !== FulfillmentStatus.SHIPPED
    ) {
      await sendOrderShippedEmail(order.id);
    }

    if (
      data.fulfillmentStatus === FulfillmentStatus.READY_FOR_PICKUP &&
      existing.fulfillmentStatus !== FulfillmentStatus.READY_FOR_PICKUP
    ) {
      await sendOrderReadyForPickupEmail(order.id);
    }

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'ADMIN_ORDER_UPDATE',
      entityType: 'Order',
      entityId: order.id,
      previousValue: {
        paymentStatus: existing.paymentStatus,
        fulfillmentStatus: existing.fulfillmentStatus,
      },
      newValue: data,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({
      order: {
        ...order,
        lifecycleStatus: getOrderLifecycleStatus(order),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'ORDER_ALREADY_PAID') {
      return NextResponse.json({ error: 'Order is already paid' }, { status: 409 });
    }
    if (error instanceof Error && error.message === 'ORDER_REFUND_CONFLICT') {
      return NextResponse.json(
        { error: 'Order changed while refunding. Refresh and try again.' },
        { status: 409 }
      );
    }
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Admin order update error:', error);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}
