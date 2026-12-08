import { stores } from '@/data/stores';
import type { StoreLocation } from '@/types';

/** Flagship / primary contact store (Gansbaai). */
export const PRIMARY_STORE: StoreLocation = stores[0];

export function getStoreById(id: string): StoreLocation | undefined {
  return stores.find((s) => s.id === id);
}

export function formatStoreAddress(store: StoreLocation, includeTown = true): string {
  const parts = [store.address];
  if (includeTown) parts.push(store.town);
  return parts.filter(Boolean).join(', ');
}

export function whatsappLink(number: string, text?: string): string {
  const digits = number.replace(/\D/g, '');
  if (!digits) return '';
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function formatStoreHoursLines(store: StoreLocation): string[] {
  return [
    `Mon – Fri: ${store.hours.weekdays}`,
    `Sat: ${store.hours.saturday}`,
    `Sun: ${store.hours.sunday}`,
  ];
}
