import { PromoBannerConfig } from '@/types';

/**
 * Single source of truth for the currently active storefront promotion.
 * Set to a promo object to enable announcement / banner / coupon codes together.
 * Set to null when no promotion is active (current production default).
 */
export type ActivePromotion = {
  code: string;
  discountPercent: number;
  description: string;
  announcementMessage?: string;
  couponPrompt: string;
  banner: PromoBannerConfig;
} | null;

/** No active discount codes — avoids KOEKELOER10 vs WINTER20 conflicts. */
export const ACTIVE_PROMOTION: ActivePromotion = null;

export function getPromotionCouponCodes(): Record<
  string,
  { discountPercent: number; description: string }
> {
  if (!ACTIVE_PROMOTION) return {};
  return {
    [ACTIVE_PROMOTION.code]: {
      discountPercent: ACTIVE_PROMOTION.discountPercent,
      description: ACTIVE_PROMOTION.description,
    },
  };
}

export function getDefaultAnnouncementPromo(): {
  couponPrompt: string;
  couponCode: string;
} {
  if (!ACTIVE_PROMOTION) {
    return { couponPrompt: '', couponCode: '' };
  }
  return {
    couponPrompt: ACTIVE_PROMOTION.couponPrompt,
    couponCode: ACTIVE_PROMOTION.code,
  };
}

export function getDefaultPromoBanner(): PromoBannerConfig | null {
  return ACTIVE_PROMOTION?.banner ?? null;
}
