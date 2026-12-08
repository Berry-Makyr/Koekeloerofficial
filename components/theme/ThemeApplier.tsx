'use client';

import { useLayoutEffect } from 'react';
import { useShop } from '@/context/ShopContext';
import { applyThemeConfigToDocument } from '@/lib/theme-config';

/**
 * Applies the server theme before the browser paints.
 * The published palette is already in the document from the server style tag;
 * this keeps it in place without waiting for the catalogue to finish loading.
 */
export default function ThemeApplier() {
  const { themeConfig } = useShop();

  useLayoutEffect(() => {
    applyThemeConfigToDocument(themeConfig);
  }, [themeConfig]);

  return null;
}
