import { DeliveryMethod } from '@prisma/client';
import { stores } from '@/data/stores';
import { DELIVERY_FEES } from '@/lib/delivery';
import type { StoreLocation } from '@/types';
import { sanitizeHref } from '@/lib/safe-url';

export type StoreHours = {
  weekdays: string;
  saturday: string;
  sunday: string;
  publicHolidays: string;
};

export type StoreContactSettings = {
  email: string;
  phone: string;
  whatsapp: string;
};

/** Public profile links. Empty string hides the button. Never store secrets here. */
export type SocialSettings = {
  facebook: string;
  instagram: string;
};

export type DeliverySettings = {
  courierStandardFee: number;
  courierExpressFee: number;
  pickupFee: number;
  /** Informational free-delivery threshold (0 = none). Not auto-applied unless checkout logic uses it. */
  freeDeliveryThreshold: number;
  collectionNote: string;
};

export type PromoBannerSettings = {
  enabled: boolean;
  tag: string;
  title: string;
  highlightText: string;
  description: string;
  couponCode: string;
  ctaText: string;
  ctaLink: string;
  footerNote: string;
};

export type StoreSettings = {
  stores: StoreLocation[];
  contact: StoreContactSettings;
  social: SocialSettings;
  delivery: DeliverySettings;
  promoBanner: PromoBannerSettings;
};

/** Keep wa.me numbers as digits. A leading + or spaces are removed. */
export function normalizeWhatsappNumber(value: string): string {
  return value.replace(/\D/g, '').slice(0, 15);
}

/** Public https link, or empty when the admin clears the field. */
export function sanitizePublicHttps(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
  } catch {
    return '';
  }
  return '';
}

export function defaultStoreSettings(): StoreSettings {
  const primary = stores[0];
  return {
    stores: structuredClone(stores),
    contact: {
      email: primary.email,
      phone: primary.phone,
      whatsapp: primary.whatsapp,
    },
    social: {
      facebook: 'https://www.facebook.com/koekeloer.winkel',
      instagram: '',
    },
    delivery: {
      courierStandardFee: DELIVERY_FEES[DeliveryMethod.COURIER_STANDARD],
      courierExpressFee: DELIVERY_FEES[DeliveryMethod.COURIER_EXPRESS],
      pickupFee: DELIVERY_FEES[DeliveryMethod.PICKUP_GANSBAAI],
      freeDeliveryThreshold: 0,
      collectionNote: `Free collection at ${primary.name}, ${primary.address}.`,
    },
    promoBanner: {
      enabled: false,
      tag: '',
      title: '',
      highlightText: '',
      description: '',
      couponCode: '',
      ctaText: 'Shop now',
      ctaLink: '/shop',
      footerNote: '',
    },
  };
}

export function mergeStoreSettings(raw: unknown): StoreSettings {
  const defaults = defaultStoreSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const incoming = raw as Partial<StoreSettings>;
  const contact = {
    ...defaults.contact,
    ...(incoming.contact || {}),
    whatsapp: normalizeWhatsappNumber(
      incoming.contact?.whatsapp ?? defaults.contact.whatsapp
    ),
  };
  const storesMerged =
    Array.isArray(incoming.stores) && incoming.stores.length > 0
      ? incoming.stores.map((s, i) => ({
          ...defaults.stores[Math.min(i, defaults.stores.length - 1)],
          ...s,
          hours: {
            ...defaults.stores[Math.min(i, defaults.stores.length - 1)].hours,
            ...(s.hours || {}),
          },
        }))
      : defaults.stores;
  if (storesMerged[0]) {
    storesMerged[0] = {
      ...storesMerged[0],
      email: contact.email || storesMerged[0].email,
      phone: contact.phone || storesMerged[0].phone,
      whatsapp: contact.whatsapp || storesMerged[0].whatsapp,
    };
  }
  return {
    stores: storesMerged,
    contact,
    delivery: {
      ...defaults.delivery,
      ...(incoming.delivery || {}),
      courierStandardFee: Number(incoming.delivery?.courierStandardFee ?? defaults.delivery.courierStandardFee),
      courierExpressFee: Number(incoming.delivery?.courierExpressFee ?? defaults.delivery.courierExpressFee),
      pickupFee: Number(incoming.delivery?.pickupFee ?? defaults.delivery.pickupFee),
      freeDeliveryThreshold: Number(
        incoming.delivery?.freeDeliveryThreshold ?? defaults.delivery.freeDeliveryThreshold
      ),
    },
    social: {
      facebook: sanitizePublicHttps(incoming.social?.facebook ?? defaults.social.facebook),
      instagram: sanitizePublicHttps(incoming.social?.instagram ?? defaults.social.instagram),
    },
    promoBanner: {
      ...defaults.promoBanner,
      ...(incoming.promoBanner || {}),
      ctaLink: sanitizeHref(
        incoming.promoBanner?.ctaLink || defaults.promoBanner.ctaLink,
        '/shop'
      ),
    },
  };
}
