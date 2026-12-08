import { DeliveryMethod, DiscountType, FulfillmentStatus, PaymentStatus } from '@prisma/client';

/**
 * Restock only on a full refund the admin confirmed. Orders flagged with a stock
 * shortage never had their stock taken, so restocking would invent stock.
 */
export function shouldRestockOnRefund(input: {
  refundStatus: PaymentStatus;
  restockRequested: boolean;
  internalNotes: string | null;
}): boolean {
  return (
    input.refundStatus === PaymentStatus.REFUNDED &&
    input.restockRequested &&
    !/stock shortage/i.test(input.internalNotes || '')
  );
}

/**
 * Public lifecycle labels for storefront / admin copy.
 * Derived from paymentStatus + fulfillmentStatus (source of truth in DB).
 */
export type OrderLifecycleStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'payment_failed';

export function getOrderLifecycleStatus(order: {
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
}): OrderLifecycleStatus {
  const { paymentStatus, fulfillmentStatus } = order;

  if (paymentStatus === PaymentStatus.REFUNDED || paymentStatus === PaymentStatus.PARTIALLY_REFUNDED) {
    return 'refunded';
  }
  if (paymentStatus === PaymentStatus.FAILED) {
    return fulfillmentStatus === FulfillmentStatus.CANCELLED ? 'cancelled' : 'payment_failed';
  }
  if (paymentStatus === PaymentStatus.PENDING || paymentStatus === PaymentStatus.AUTHORIZED) {
    if (fulfillmentStatus === FulfillmentStatus.CANCELLED) return 'cancelled';
    return 'pending_payment';
  }

  // Paid (or authorized treated above)
  switch (fulfillmentStatus) {
    case FulfillmentStatus.CANCELLED:
      return 'cancelled';
    case FulfillmentStatus.DELIVERED:
      return 'delivered';
    case FulfillmentStatus.SHIPPED:
      return 'shipped';
    case FulfillmentStatus.PACKED:
      return 'packed';
    case FulfillmentStatus.READY_FOR_PICKUP:
      return 'packed';
    case FulfillmentStatus.PROCESSING:
      return 'processing';
    case FulfillmentStatus.UNFULFILLED:
      return 'paid';
    case FulfillmentStatus.RETURNED:
      return 'refunded';
    default:
      return 'paid';
  }
}

export function lifecycleLabel(status: OrderLifecycleStatus): string {
  const labels: Record<OrderLifecycleStatus, string> = {
    pending_payment: 'Pending payment',
    paid: 'Paid',
    processing: 'Processing',
    packed: 'Packed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
    payment_failed: 'Payment failed',
  };
  return labels[status];
}

export type DiscountResolution = {
  code: string | null;
  discountAmount: number;
  discountType: DiscountType | null;
  discountValue: number | null;
};
