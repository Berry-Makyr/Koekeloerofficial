import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { DeliveryMethod } from '@prisma/client';
import { getPromotionCouponCodes } from '@/data/promotion';
import { DELIVERY_FEES, ESTIMATED_COURIER_FROM } from '@/lib/delivery';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatZAR(amount: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(amount)
    .replace('ZAR', 'R');
}

/** @deprecated Free shipping removed — courier always at client expense */
export const FREE_SHIPPING_THRESHOLD = Number.POSITIVE_INFINITY;

/** @deprecated Prefer imports from `@/lib/delivery` */
export const STANDARD_SHIPPING_FEE = ESTIMATED_COURIER_FROM;
export const EXPRESS_SHIPPING_FEE = DELIVERY_FEES[DeliveryMethod.COURIER_EXPRESS];
export { DELIVERY_FEES, ESTIMATED_COURIER_FROM };

/** Coupon registry — driven by `data/promotion.ts` (single source of truth). */
export const COUPON_CODES: Record<string, { discountPercent: number; description: string }> =
  getPromotionCouponCodes();
