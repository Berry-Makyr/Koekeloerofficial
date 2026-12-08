import {
  FulfillmentStatus,
  PaymentStatus,
  type Prisma,
} from '@prisma/client';
import { releaseReservedStock, reserveStockForItems } from '@/lib/inventory';
import { sendOrderPaidEmail, sendStaffOrderPaidAlert } from '@/lib/email';

type OrderWithItemsAndPayments = {
  id: string;
  orderNumber: string;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  totalAmount: number;
  couponCode?: string | null;
  cancelledAt: Date | null;
  internalNotes: string | null;
  items: Array<{
    productId: string | null;
    variantId: string | null;
    quantity: number;
    productNameSnapshot: string;
    variantTitleSnapshot: string | null;
  }>;
  payments: Array<{
    id: string;
    provider: string;
    status: PaymentStatus;
    transactionReference: string | null;
  }>;
};

export type PaymentApplyResult =
  | { outcome: 'already_paid' }
  | { outcome: 'paid'; recoveredFromFailed: boolean; stockReReserved: boolean; stockShortage: boolean }
  | { outcome: 'failed' }
  | { outcome: 'ignored'; reason: string };

/** @deprecated Use PaymentApplyResult */
export type PayFastItnApplyResult = PaymentApplyResult;

/** Send the receipt only after a new PAID transition. Repeat webhooks return already_paid. */
export async function notifyOrderPaid(
  orderId: string,
  result: PaymentApplyResult
): Promise<void> {
  if (result.outcome !== 'paid') return;
  await sendOrderPaidEmail(orderId);
  await sendStaffOrderPaidAlert(orderId, { stockShortage: result.stockShortage });
}

/**
 * Apply a verified COMPLETE notification from any payment provider.
 * Stock was reserved at order create — COMPLETE never deducts again for PENDING→PAID.
 * Late COMPLETE after cancel/expire re-reserves stock when possible.
 */
export async function applyVerifiedPaymentComplete(
  tx: Prisma.TransactionClient,
  order: OrderWithItemsAndPayments,
  input: {
    provider: string;
    transactionReference: string | null;
    amountConfirmed: number;
    metadata: Record<string, unknown>;
  }
): Promise<PaymentApplyResult> {
  if (order.paymentStatus === PaymentStatus.PAID) {
    return { outcome: 'already_paid' };
  }

  if (
    order.paymentStatus === PaymentStatus.REFUNDED ||
    order.paymentStatus === PaymentStatus.PARTIALLY_REFUNDED
  ) {
    return { outcome: 'ignored', reason: 'order_refunded' };
  }

  const pendingClaim = await tx.order.updateMany({
    where: {
      id: order.id,
      paymentStatus: PaymentStatus.PENDING,
    },
    data: {
      paymentStatus: PaymentStatus.PAID,
      fulfillmentStatus: FulfillmentStatus.PROCESSING,
      paidAt: new Date(),
      cancelledAt: null,
    },
  });

  if (pendingClaim.count === 1) {
    await upsertPaidPayment(tx, order, input);
    return {
      outcome: 'paid',
      recoveredFromFailed: false,
      stockReReserved: false,
      stockShortage: false,
    };
  }

  if (order.paymentStatus !== PaymentStatus.FAILED) {
    return { outcome: 'ignored', reason: `unexpected_status_${order.paymentStatus}` };
  }

  let stockReReserved = false;
  let stockShortage = false;
  const notes: string[] = [];

  try {
    await reserveStockForItems(
      tx,
      order.items
        .filter((item): item is typeof item & { productId: string } => Boolean(item.productId))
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
    stockReReserved = true;
  } catch (error) {
    stockShortage = true;
    const msg = error instanceof Error ? error.message : 'stock re-reserve failed';
    notes.push(
      `LATE_${input.provider}_COMPLETE stock shortage (${new Date().toISOString()}): ${msg}. Manual fulfilment or refund required.`
    );
  }

  const failedClaim = await tx.order.updateMany({
    where: {
      id: order.id,
      paymentStatus: PaymentStatus.FAILED,
    },
    data: {
      paymentStatus: PaymentStatus.PAID,
      fulfillmentStatus: FulfillmentStatus.PROCESSING,
      paidAt: new Date(),
      cancelledAt: null,
      internalNotes: [order.internalNotes, ...notes].filter(Boolean).join('\n').slice(0, 4000),
    },
  });

  if (failedClaim.count !== 1) {
    return { outcome: 'already_paid' };
  }

  await upsertPaidPayment(tx, order, input);
  return {
    outcome: 'paid',
    recoveredFromFailed: true,
    stockReReserved,
    stockShortage,
  };
}

/** Apply verified FAILED/CANCELLED while order is still PENDING. */
export async function applyVerifiedPaymentFailure(
  tx: Prisma.TransactionClient,
  order: OrderWithItemsAndPayments,
  input: { provider: string; metadata: Record<string, unknown> }
): Promise<PaymentApplyResult> {
  if (order.paymentStatus === PaymentStatus.PAID) {
    return { outcome: 'already_paid' };
  }
  if (order.paymentStatus !== PaymentStatus.PENDING) {
    return { outcome: 'ignored', reason: `not_pending_${order.paymentStatus}` };
  }

  const failed = await tx.order.updateMany({
    where: {
      id: order.id,
      paymentStatus: PaymentStatus.PENDING,
    },
    data: {
      paymentStatus: PaymentStatus.FAILED,
      fulfillmentStatus: FulfillmentStatus.CANCELLED,
      cancelledAt: new Date(),
    },
  });

  if (failed.count !== 1) {
    return { outcome: 'ignored', reason: 'claim_lost' };
  }

  await releaseReservedStock(tx, order.items);

  if (order.couponCode) {
    await tx.promotion.updateMany({
      where: { code: order.couponCode, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }

  const pendingPayment =
    order.payments.find((p) => p.status === PaymentStatus.PENDING && p.provider === input.provider) ||
    order.payments.find((p) => p.status === PaymentStatus.PENDING) ||
    order.payments.find((p) => p.provider === input.provider);

  if (pendingPayment) {
    await tx.payment.update({
      where: { id: pendingPayment.id },
      data: {
        status: PaymentStatus.FAILED,
        providerMetadata: input.metadata as Prisma.InputJsonValue,
      },
    });
  }

  return { outcome: 'failed' };
}

async function upsertPaidPayment(
  tx: Prisma.TransactionClient,
  order: OrderWithItemsAndPayments,
  input: {
    provider: string;
    transactionReference: string | null;
    amountConfirmed: number;
    metadata: Record<string, unknown>;
  }
) {
  const pendingPayment =
    order.payments.find((p) => p.status === PaymentStatus.PENDING && p.provider === input.provider) ||
    order.payments.find((p) => p.provider === input.provider) ||
    order.payments.find((p) => p.status === PaymentStatus.PENDING) ||
    order.payments[0];

  const expected = Number(order.totalAmount.toFixed(2));
  const meta = input.metadata as Prisma.InputJsonValue;

  if (pendingPayment) {
    await tx.payment.update({
      where: { id: pendingPayment.id },
      data: {
        provider: input.provider,
        status: PaymentStatus.PAID,
        amountConfirmed: input.amountConfirmed,
        transactionReference: input.transactionReference,
        confirmedAt: new Date(),
        providerMetadata: meta,
      },
    });
    return;
  }

  await tx.payment.create({
    data: {
      orderId: order.id,
      provider: input.provider,
      transactionReference: input.transactionReference,
      amountExpected: expected,
      amountConfirmed: input.amountConfirmed,
      currency: 'ZAR',
      status: PaymentStatus.PAID,
      confirmedAt: new Date(),
      providerMetadata: meta,
    },
  });
}

/** PayFast-named wrappers (existing ITN route). */
export async function applyVerifiedPayFastComplete(
  tx: Prisma.TransactionClient,
  order: OrderWithItemsAndPayments,
  input: {
    pfPaymentId: string | null;
    amountConfirmed: number;
    metadata: Record<string, string>;
  }
): Promise<PaymentApplyResult> {
  return applyVerifiedPaymentComplete(tx, order, {
    provider: 'PAYFAST',
    transactionReference: input.pfPaymentId,
    amountConfirmed: input.amountConfirmed,
    metadata: input.metadata,
  });
}

export async function applyVerifiedPayFastFailure(
  tx: Prisma.TransactionClient,
  order: OrderWithItemsAndPayments,
  metadata: Record<string, string>
): Promise<PaymentApplyResult> {
  return applyVerifiedPaymentFailure(tx, order, {
    provider: 'PAYFAST',
    metadata,
  });
}
