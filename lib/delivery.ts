import { DeliveryMethod } from '@prisma/client';
import { PRIMARY_STORE } from '@/lib/store-info';

/** Central delivery rules — import everywhere; do not duplicate fees in UI/API. */
export const DELIVERY_FEES: Record<DeliveryMethod, number> = {
  [DeliveryMethod.COURIER_STANDARD]: 150,
  [DeliveryMethod.COURIER_EXPRESS]: 220,
  [DeliveryMethod.PICKUP_GANSBAAI]: 0,
};

export const DELIVERY_OPTIONS: Array<{
  method: DeliveryMethod;
  id: string;
  label: string;
  description: string;
  fee: number;
  requiresAddress: boolean;
}> = [
  {
    method: DeliveryMethod.COURIER_STANDARD,
    id: 'courier-standard',
    label: 'Courier Guy Standard',
    description: 'Tracked door-to-door delivery across South Africa (2–5 business days typical).',
    fee: DELIVERY_FEES[DeliveryMethod.COURIER_STANDARD],
    requiresAddress: true,
  },
  {
    method: DeliveryMethod.COURIER_EXPRESS,
    id: 'courier-express',
    label: 'Courier Guy Express',
    description: 'Faster courier dispatch when available for your area.',
    fee: DELIVERY_FEES[DeliveryMethod.COURIER_EXPRESS],
    requiresAddress: true,
  },
  {
    method: DeliveryMethod.PICKUP_GANSBAAI,
    id: 'pickup-gansbaai',
    label: 'Collect in Gansbaai',
    description: `Free collection at ${PRIMARY_STORE.name}, ${PRIMARY_STORE.address}.`,
    fee: DELIVERY_FEES[DeliveryMethod.PICKUP_GANSBAAI],
    requiresAddress: false,
  },
];

export function getDeliveryFee(method: DeliveryMethod): number {
  return DELIVERY_FEES[method] ?? DELIVERY_FEES[DeliveryMethod.COURIER_STANDARD];
}

export function deliveryMethodFromUiId(id: string): DeliveryMethod {
  const match = DELIVERY_OPTIONS.find((o) => o.id === id);
  return match?.method ?? DeliveryMethod.COURIER_STANDARD;
}

export function deliveryUiIdFromMethod(method: DeliveryMethod): string {
  return DELIVERY_OPTIONS.find((o) => o.method === method)?.id ?? 'courier-standard';
}

export function deliveryRequiresAddress(method: DeliveryMethod): boolean {
  return DELIVERY_OPTIONS.find((o) => o.method === method)?.requiresAddress ?? true;
}

/** Snapshot used when guest chooses in-store collection. */
export function getPickupAddressSnapshot() {
  return {
    recipientName: PRIMARY_STORE.name,
    phone: PRIMARY_STORE.phone,
    addressLine1: PRIMARY_STORE.address,
    suburb: PRIMARY_STORE.complex,
    city: PRIMARY_STORE.town,
    province: 'Western Cape',
    postalCode: PRIMARY_STORE.town === 'Gansbaai' ? '7220' : '7285',
    country: 'South Africa',
    isDefault: false,
  };
}

/** Lowest non-zero courier fee — for cart drawer estimates. */
export const ESTIMATED_COURIER_FROM = DELIVERY_FEES[DeliveryMethod.COURIER_STANDARD];
