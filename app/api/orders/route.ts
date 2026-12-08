import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getCurrentAdmin } from '@/lib/admin-auth';
import { CheckoutOrderSchema } from '@/lib/validators';
import { createAuditLog } from '@/lib/audit';
import { PaymentStatus, FulfillmentStatus, type Prisma } from '@prisma/client';
import { signOrderStatusToken } from '@/lib/order-status-token';
import {
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from '@/lib/admin-rate-limit';
import { quoteCart } from '@/lib/checkout-pricing';
import { expireStalePendingOrders, reserveStockForItems } from '@/lib/inventory';
import {
  deliveryRequiresAddress,
  getPickupAddressSnapshot,
} from '@/lib/delivery';
import { getOrderLifecycleStatus } from '@/lib/order-lifecycle';
import { assertSameOriginMutation } from '@/lib/safe-url';
import { jsonNoStore } from '@/lib/http';
import { idempotencyDecision, toCustomerOrder } from '@/lib/order-public';
import { createProviderCheckout } from '@/lib/payments/create-checkout';
import {
  isAnyPaymentProviderRequired,
  listConfiguredPaymentProviders,
  resolveCheckoutProvider,
} from '@/lib/payments/registry';
import type { PaymentProviderId } from '@/lib/payments/types';

async function generateUniqueOrderNumber(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 8; attempt++) {
    const suffix = Math.floor(100000 + Math.random() * 900000);
    const orderNumber = `KKL-${year}-${suffix}`;
    const existing = await tx.order.findUnique({
      where: { orderNumber },
      select: { id: true },
    });
    if (!existing) return orderNumber;
  }
  return `KKL-${year}-${Date.now().toString().slice(-6)}`;
}

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    const customer = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const scope = searchParams.get('scope');

    if (scope === 'admin') {
      if (!admin) {
        return jsonNoStore({ error: 'UNAUTHORIZED: Admin access required' }, { status: 401 });
      }

      const where: { fulfillmentStatus?: FulfillmentStatus } = {};
      if (status) {
        where.fulfillmentStatus = status as FulfillmentStatus;
      }

      try {
        const orders = await prisma.order.findMany({
          where,
          include: { items: true, payments: true },
          orderBy: { createdAt: 'desc' },
        });
        return jsonNoStore({
          orders: orders.map((o) => ({
            ...o,
            lifecycleStatus: getOrderLifecycleStatus(o),
          })),
        });
      } catch {
        return jsonNoStore({ orders: [] });
      }
    }

    if (!customer) {
      return jsonNoStore({ error: 'UNAUTHORIZED: Please sign in' }, { status: 401 });
    }

    const email = customer.email.toLowerCase().trim();
    // Guest checkouts are only attached after the account email is verified.
    // Otherwise anyone can register a buyer's address and read those orders.
    const orderWhere: Prisma.OrderWhereInput = customer.emailVerified
      ? {
          OR: [{ userId: customer.id }, { userId: null, customerEmail: email }],
        }
      : { userId: customer.id };

    try {
      const orders = await prisma.order.findMany({
        where: orderWhere,
        include: {
          items: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      return jsonNoStore({
        orders: orders.map((o) => toCustomerOrder(o)),
      });
    } catch {
      return jsonNoStore({ orders: [] });
    }
  } catch (error) {
    console.error('Error fetching orders:', error);
    return jsonNoStore({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rate = await checkAdminLoginRateLimit(req, 'checkout-order');
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many checkout attempts. Please wait and try again.' },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { 'Retry-After': String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    // Free stock from unpaid orders past the hold window before quoting this cart.
    // The Hobby cron only runs daily, so checkout enforces the 60-minute release.
    try {
      await expireStalePendingOrders(1);
    } catch (expireError) {
      console.error('Pending order expiry before checkout failed:', expireError);
    }

    const user = await getCurrentUser();
    const body = await req.json();
    const validatedData = CheckoutOrderSchema.parse(body);

    // Server-side price / stock / discount / delivery — never trust client money fields
    const quote = await quoteCart({
      items: validatedData.items,
      deliveryMethod: validatedData.deliveryMethod,
      couponCode: validatedData.couponCode,
      customer: {
        userId: user?.id || null,
        email: validatedData.customerEmail,
      },
    });

    if (!quote.isValid) {
      await recordAdminLoginFailure(req, 'checkout-order');
      return NextResponse.json(
        { error: quote.errors[0] || 'Cart could not be validated', errors: quote.errors },
        { status: 400 }
      );
    }

    if (quote.totalAmount < 5) {
      return NextResponse.json(
        { error: 'Order total is too low to process.' },
        { status: 400 }
      );
    }

    const shippingAddress = deliveryRequiresAddress(validatedData.deliveryMethod)
      ? validatedData.shippingAddress!
      : validatedData.shippingAddress || getPickupAddressSnapshot();

    const configured = listConfiguredPaymentProviders();
    if (
      validatedData.paymentMethod &&
      !configured.includes(validatedData.paymentMethod as PaymentProviderId)
    ) {
      return NextResponse.json(
        {
          error: `Payment method ${validatedData.paymentMethod} is not available.`,
          availableMethods: configured,
        },
        { status: 400 }
      );
    }

    const provider = resolveCheckoutProvider(validatedData.paymentMethod);
    if (!provider && isAnyPaymentProviderRequired()) {
      return NextResponse.json(
        {
          error:
            'No payment provider is configured. Set PayFast, Ozow, and/or SnapScan credentials.',
          availableMethods: configured,
        },
        { status: 503 }
      );
    }

    const checkoutEmail = validatedData.customerEmail.toLowerCase().trim();

    const loadByIdempotencyKey = async () => {
      if (!validatedData.idempotencyKey) return null;
      return prisma.order.findUnique({
        where: { idempotencyKey: validatedData.idempotencyKey },
        include: { items: true, payments: true },
      });
    };

    const existingCheckout = await loadByIdempotencyKey();
    const priorDecision = idempotencyDecision(existingCheckout, checkoutEmail);
    if (priorDecision === 'mismatch') {
      return jsonNoStore({ error: 'Checkout could not be resumed.' }, { status: 409 });
    }
    if (priorDecision === 'consumed') {
      return jsonNoStore(
        {
          error: 'This checkout was already finished. Start a new checkout to order again.',
          code: 'idempotency_consumed',
        },
        { status: 409 }
      );
    }

    let order = priorDecision === 'resume' ? existingCheckout : null;
    let createdNow = false;

    if (!order) {
    try {
    order = await prisma.$transaction(async (tx) => {
      await reserveStockForItems(
        tx,
        quote.items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          name: item.name,
          variantTitle: item.variantTitle,
          trackInventory: item.trackInventory,
          source: item.source,
        }))
      );

      if (quote.couponCode) {
        const promo = await tx.promotion.findFirst({
          where: { code: quote.couponCode, isActive: true },
        });
        if (!promo) {
          throw new Error('Promotion no longer available.');
        }
        if (promo.maxUses != null && promo.usedCount >= promo.maxUses) {
          throw new Error('Promotion code has reached its usage limit.');
        }
        const claimed = await tx.promotion.updateMany({
          where: {
            id: promo.id,
            ...(promo.maxUses != null ? { usedCount: { lt: promo.maxUses } } : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (claimed.count !== 1) {
          throw new Error('Promotion code has reached its usage limit.');
        }
      }

      const orderNumber = await generateUniqueOrderNumber(tx);

      return tx.order.create({
        data: {
          orderNumber,
          idempotencyKey: validatedData.idempotencyKey || null,
          userId: user?.id || null,
          customerEmail: checkoutEmail,
          customerPhone: validatedData.customerPhone.trim(),
          customerName: validatedData.customerName.trim(),
          subtotal: quote.subtotal,
          discountAmount: quote.discountAmount,
          shippingAmount: quote.shippingFee,
          totalAmount: quote.totalAmount,
          couponCode: quote.couponCode,
          paymentStatus: PaymentStatus.PENDING,
          fulfillmentStatus: FulfillmentStatus.UNFULFILLED,
          deliveryMethod: validatedData.deliveryMethod,
          shippingAddressSnapshot: shippingAddress,
          billingAddressSnapshot: validatedData.billingAddress || shippingAddress,
          customerNotes: validatedData.customerNotes?.trim() || null,
          paidAt: null,
          items: {
            create: quote.items.map((item) => ({
              productId: item.source === 'database' ? item.productId : null,
              variantId: item.variantId,
              sku: item.sku,
              productNameSnapshot: item.name,
              variantTitleSnapshot: item.variantTitle,
              unitPriceSnapshot: item.unitPrice,
              quantity: item.quantity,
              totalPriceSnapshot: item.totalPrice,
              imageUrlSnapshot: item.image,
            })),
          },
          payments: {
            create: {
              provider: provider || 'PENDING_PROVIDER',
              transactionReference: null,
              amountExpected: quote.totalAmount,
              amountConfirmed: 0,
              currency: 'ZAR',
              status: PaymentStatus.PENDING,
            },
          },
        },
        include: {
          items: true,
          payments: true,
        },
      });
    });
    createdNow = true;
    } catch (createError: unknown) {
      const code = (createError as { code?: string })?.code;
      if (code === 'P2002' && validatedData.idempotencyKey) {
        const raced = await loadByIdempotencyKey();
        const racedDecision = idempotencyDecision(raced, checkoutEmail);
        if (racedDecision === 'resume' && raced) {
          order = raced;
        } else if (racedDecision === 'consumed') {
          return jsonNoStore(
            {
              error: 'This checkout was already finished. Start a new checkout to order again.',
              code: 'idempotency_consumed',
            },
            { status: 409 }
          );
        } else {
          throw createError;
        }
      } else {
        throw createError;
      }
    }
    }

    if (!order) {
      return jsonNoStore({ error: 'Failed to place order' }, { status: 500 });
    }

    const statusToken = await signOrderStatusToken(order.orderNumber);
    const lifecycleStatus = getOrderLifecycleStatus(order);

    let paymentPayload: Record<string, unknown> = {
      provider: provider || null,
      status: 'pending_payment',
      requiresRedirect: false,
      amount: order.totalAmount,
      currency: 'ZAR',
    };

    if (provider) {
      try {
        const checkout = await createProviderCheckout(provider, {
          orderNumber: order.orderNumber,
          amount: order.totalAmount,
          itemName: `Koekeloer Order ${order.orderNumber}`,
          customerEmail: order.customerEmail,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          statusToken,
        });

        if (checkout.providerPaymentId && order.payments[0]) {
          await prisma.payment.update({
            where: { id: order.payments[0].id },
            data: {
              transactionReference: checkout.providerPaymentId,
              providerMetadata: (checkout.metadata || {}) as Prisma.InputJsonValue,
            },
          });
        }

        const redirect = checkout.redirect;
        paymentPayload = {
          provider: checkout.provider,
          status: 'pending_payment',
          requiresRedirect: redirect.type === 'form_post' || redirect.type === 'redirect',
          amount: order.totalAmount,
          currency: 'ZAR',
          redirectType: redirect.type,
          ...(redirect.type === 'form_post'
            ? { processUrl: redirect.processUrl, fields: redirect.fields }
            : {}),
          ...(redirect.type === 'redirect' ? { redirectUrl: redirect.url } : {}),
          ...(redirect.type === 'qr'
            ? {
                qrImageUrl: redirect.qrImageUrl,
                deepLinkUrl: redirect.deepLinkUrl,
                instructions: redirect.instructions,
              }
            : {}),
        };
      } catch (providerError) {
        console.error('Payment provider checkout error:', providerError);
        // Leave order PENDING so stock stays reserved; buyer can retry or contact shop
        await recordAdminLoginFailure(req, 'checkout-order');
        return jsonNoStore(
          {
            error:
              providerError instanceof Error
                ? providerError.message
                : 'Could not start payment. Please try another method or contact the showroom.',
            order: {
              id: order.id,
              orderNumber: order.orderNumber,
              statusToken,
              lifecycleStatus,
            },
          },
          { status: 502 }
        );
      }
    }

    try {
      if (!createdNow) throw new Error('skip');
      await createAuditLog({
        userId: user?.id || null,
        action: 'ORDER_CREATED_PENDING_PAYMENT',
        entityType: 'Order',
        entityId: order.id,
        newValue: {
          orderNumber: order.orderNumber,
          totalAmount: order.totalAmount,
          itemsCount: order.items.length,
          paymentProvider: provider,
        },
        ipAddress: req.headers.get('x-forwarded-for') || null,
        userAgent: req.headers.get('user-agent') || null,
      });
    } catch {
      // best-effort
    }

    return jsonNoStore(
      {
        message: provider
          ? `Order created. Complete payment with ${provider}`
          : 'Order created and awaiting payment configuration',
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          subtotal: order.subtotal,
          discountAmount: order.discountAmount,
          shippingAmount: order.shippingAmount,
          totalAmount: order.totalAmount,
          paymentStatus: order.paymentStatus,
          fulfillmentStatus: order.fulfillmentStatus,
          lifecycleStatus,
          statusToken,
          items: order.items,
        },
        payment: paymentPayload,
      },
      { status: 201 }
    );
  } catch (error: any) {
    const zodMessage =
      error?.name === 'ZodError'
        ? error.errors?.[0]?.message || error.issues?.[0]?.message || 'Invalid order data'
        : null;
    if (zodMessage) {
      await recordAdminLoginFailure(req, 'checkout-order');
      return NextResponse.json({ error: zodMessage }, { status: 400 });
    }
    console.error('Order creation error:', error);
    const msg = typeof error?.message === 'string' ? error.message : '';
    if (
      msg.includes('stock') ||
      msg.includes('available') ||
      msg.includes('out of stock') ||
      msg.includes('Promotion')
    ) {
      await recordAdminLoginFailure(req, 'checkout-order');
      return NextResponse.json({ error: msg }, { status: msg.includes('Promotion') ? 409 : 409 });
    }
    return NextResponse.json({ error: 'Failed to place order' }, { status: 500 });
  }
}
