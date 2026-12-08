'use client';

import { useEffect, useState } from 'react';
import { stores as fallbackStores } from '@/data/stores';
import type { StoreLocation } from '@/types';

export type PublicSocial = {
  facebook: string;
  instagram: string;
};

const fallbackSocial: PublicSocial = {
  facebook: 'https://www.facebook.com/koekeloer.winkel',
  instagram: '',
};

/** Live store list from central settings, with static fallback. */
export function useStoreLocations(): StoreLocation[] {
  const settings = usePublicSettings();
  return settings.stores;
}

/** Contact, social links, and stores saved in admin. No payment secrets. */
export function usePublicSettings() {
  const [stores, setStores] = useState<StoreLocation[]>(fallbackStores);
  const [social, setSocial] = useState<PublicSocial>(fallbackSocial);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (Array.isArray(data.stores) && data.stores.length > 0) {
          setStores(data.stores);
        }
        if (data.social && typeof data.social === 'object') {
          setSocial({
            facebook: typeof data.social.facebook === 'string' ? data.social.facebook : '',
            instagram: typeof data.social.instagram === 'string' ? data.social.instagram : '',
          });
        }
      } catch {
        // keep fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const primary = stores[0] || fallbackStores[0];
  return { stores, social, contact: primary };
}
