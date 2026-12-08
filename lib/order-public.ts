import { getOrderLifecycleStatus } from './order-lifecycle';

type OrderItemRow = {
  id: string;
  productNameSnapshot: string;
  variantTitleSnapshot: string | null;
  unitPriceSnapshot: number;
  quantity: number;
  totalPriceSnapshot: number;
  imageUrlSnapshot: string | null;
};

type CustomerOrderSource = {
  id: string;
  orderNumber: string;
  createdAt: Date | string;
  paymentStatus: Parameters<typeof getOrderLifecycleStatus>[0]['paymentStatus'];
  fulfillmentStatus: Parameters<typeof getOrderLifecycleStatus>[0]['fulfillmentStatus'];
  deliveryMethod: string;
  subtotal: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponCode?: string | null;
  customerNotes?: string | null;
  trackingNumber?: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
  shippingAddressSnapshot?: unknown;
  items?: OrderItemRow[];
};

/**
 * Fields a signed-in customer may see for their own order.
 * Omits internal notes, payment provider metadata, and staff-only columns.
 */
export function toCustomerOrder(order: CustomerOrderSource) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    lifecycleStatus: getOrderLifecycleStatus(order),
    deliveryMethod: order.deliveryMethod,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    shippingAmount: order.shippingAmount,
    totalAmount: order.totalAmount,
    couponCode: order.couponCode ?? null,
    customerNotes: order.customerNotes ?? null,
    trackingNumber: order.trackingNumber ?? null,
    courierName: order.courierName ?? null,
    trackingUrl: order.trackingUrl ?? null,
    shippingAddressSnapshot: order.shippingAddressSnapshot ?? null,
    items: (order.items || []).map((item) => ({
      id: item.id,
      productNameSnapshot: item.productNameSnapshot,
      variantTitleSnapshot: item.variantTitleSnapshot,
      unitPriceSnapshot: item.unitPriceSnapshot,
      quantity: item.quantity,
      totalPriceSnapshot: item.totalPriceSnapshot,
      imageUrlSnapshot: item.imageUrlSnapshot,
    })),
  };
}

export type IdempotencyDecision = 'create' | 'resume' | 'mismatch' | 'consumed';

export function idempotencyDecision(
  existing: { customerEmail: string; paymentStatus: string } | null,
  email: string
): IdempotencyDecision {
  if (!existing) return 'create';
  if (existing.customerEmail.toLowerCase().trim() !== email.toLowerCase().trim()) {
    return 'mismatch';
  }
  if (existing.paymentStatus === 'PENDING') return 'resume';
  return 'consumed';
}
