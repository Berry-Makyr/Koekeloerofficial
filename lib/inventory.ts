import type { Prisma } from '@prisma/client';
import { FulfillmentStatus, PaymentStatus } from '@prisma/client';
import prisma from '@/lib/prisma';

export async function releaseReservedStock(
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string | null; variantId: string | null; quantity: number }>
) {
  for (const item of items) {
    if (item.variantId) {
      await tx.productVariant.updateMany({
        where: { id: item.variantId },
        data: { stockQuantity: { increment: item.quantity } },
      });
    } else if (item.productId) {
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { totalStock: { increment: item.quantity } },
      });
    }
  }
}

/**
 * Reserve stock atomically inside an existing transaction.
 * Throws if insufficient stock (prevents overselling).
 */
export async function reserveStockForItems(
  tx: Prisma.TransactionClient,
  items: Array<{
    productId: string;
    variantId: string | null;
    quantity: number;
    name: string;
    variantTitle: string | null;
    trackInventory: boolean;
    source: 'database' | 'catalog';
  }>
) {
  for (const item of items) {
    if (item.source !== 'database' || !item.trackInventory) continue;

    if (item.variantId) {
      const reserved = await tx.productVariant.updateMany({
        where: {
          id: item.variantId,
          stockQuantity: { gte: item.quantity },
        },
        data: { stockQuantity: { decrement: item.quantity } },
      });
      if (reserved.count !== 1) {
        throw new Error(
          `Insufficient stock for "${item.name}${item.variantTitle ? ` (${item.variantTitle})` : ''}".`
        );
      }
    } else {
      const reserved = await tx.product.updateMany({
        where: {
          id: item.productId,
          isActive: true,
          totalStock: { gte: item.quantity },
        },
        data: { totalStock: { decrement: item.quantity } },
      });
      if (reserved.count !== 1) {
        throw new Error(`Insufficient stock for "${item.name}".`);
      }
    }
  }
}

/** Cancel a PENDING order, restore reserved stock, and roll back promo usedCount. */
export async function cancelPendingOrder(orderId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, payments: true },
    });
    if (!order || order.paymentStatus !== PaymentStatus.PENDING) {
      return false;
    }

    const claimed = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: PaymentStatus.PENDING },
      data: {
        paymentStatus: PaymentStatus.FAILED,
        fulfillmentStatus: FulfillmentStatus.CANCELLED,
        cancelledAt: new Date(),
      },
    });
    if (claimed.count !== 1) return false;

    await releaseReservedStock(tx, order.items);

    if (order.couponCode) {
      await tx.promotion.updateMany({
        where: { code: order.couponCode, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }

    const pendingPayment = order.payments.find((p) => p.status === PaymentStatus.PENDING);
    if (pendingPayment) {
      await tx.payment.update({
        where: { id: pendingPayment.id },
        data: { status: PaymentStatus.FAILED },
      });
    }

    return true;
  });
}

/** Unpaid orders stay reserved only this long. Hobby cron is daily, so checkout also runs this. */
export const PENDING_ORDER_TTL_MS = 60 * 60 * 1000;

/**
 * Cancel PENDING orders older than the hold window and release their stock.
 * The daily Vercel cron is a backstop. Checkout calls this first so the next
 * buyer is not blocked by stock that should already have been freed.
 */
export async function expireStalePendingOrders(maxLoops = 20): Promise<{
  scanned: number;
  released: number;
  cutoff: Date;
}> {
  const cutoff = new Date(Date.now() - PENDING_ORDER_TTL_MS);
  const maxBatch = 50;
  let scanned = 0;
  let released = 0;

  for (let loop = 0; loop < maxLoops; loop++) {
    const stale = await prisma.order.findMany({
      where: {
        paymentStatus: PaymentStatus.PENDING,
        createdAt: { lt: cutoff },
      },
      select: { id: true },
      take: maxBatch,
      orderBy: { createdAt: 'asc' },
    });

    if (stale.length === 0) break;

    scanned += stale.length;
    for (const order of stale) {
      const ok = await cancelPendingOrder(order.id);
      if (ok) released += 1;
    }

    if (stale.length < maxBatch) break;
  }

  return { scanned, released, cutoff };
}
