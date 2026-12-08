import { Product } from '@/types';
import { normalizeProductImages } from '@/lib/product-images';

/** Canonical product lookup: URL slug first, then id (legacy / admin links). */
export function findProductBySlugOrId(
  catalog: Product[],
  slugOrId: string | undefined | null
): Product | undefined {
  if (!slugOrId) return undefined;
  let key = slugOrId.trim();
  try {
    key = decodeURIComponent(key);
  } catch {
    // keep raw key
  }
  if (!key) return undefined;

  return (
    catalog.find((p) => p.slug === key) ||
    catalog.find((p) => p.id === key)
  );
}

export function sanitizeCatalogProducts(list: Product[]): Product[] {
  return list.map((p) => ({
    ...p,
    rating: 0,
    reviewCount: 0,
    images: normalizeProductImages(p.images),
  }));
}

function overlayFingerprint(p: Product): string {
  return JSON.stringify({
    name: p.name,
    price: p.price,
    originalPrice: p.originalPrice ?? null,
    shortDescription: p.shortDescription || '',
    description: p.description || '',
    category: p.category,
    categorySlug: p.categorySlug,
    images: normalizeProductImages(p.images),
    badges: p.badges || [],
    tags: p.tags || [],
    stockStatus: p.stockStatus,
    stockCount: p.stockCount ?? null,
    isNewArrival: Boolean(p.isNewArrival),
    isFeatured: Boolean(p.isFeatured),
  });
}

/**
 * Persist only custom products + edited shipped products.
 * Never write the full ~687-item catalog (blows past localStorage quota).
 */
export function extractCatalogOverlays(
  list: Product[],
  defaults: Product[]
): Product[] {
  const defaultById = new Map(
    sanitizeCatalogProducts(defaults).map((p) => [p.id, p])
  );
  const overlays: Product[] = [];

  for (const raw of list) {
    if (!raw?.id || !raw.slug?.trim()) continue;
    const product = {
      ...raw,
      images: normalizeProductImages(raw.images),
      rating: 0,
      reviewCount: 0,
    };
    const shipped = defaultById.get(product.id);
    if (!shipped) {
      overlays.push(product);
      continue;
    }
    if (overlayFingerprint(product) !== overlayFingerprint(shipped)) {
      overlays.push(product);
    }
  }

  return overlays;
}

/**
 * Merge browser-saved catalog with the shipped defaults.
 * Shipped products keep canonical id + slug (fixes Product Not Found from stale localStorage).
 * Admin-added products (unknown ids) are kept.
 */
export function mergeCatalogWithDefaults(
  defaults: Product[],
  saved: Product[] | null | undefined
): Product[] {
  const cleanedDefaults = sanitizeCatalogProducts(defaults);
  if (!saved?.length) return cleanedDefaults;

  const defaultById = new Map(cleanedDefaults.map((p) => [p.id, p]));
  const savedById = new Map(
    saved.filter((p) => p && typeof p.id === 'string').map((p) => [p.id, p])
  );

  const merged: Product[] = cleanedDefaults.map((shipped) => {
    const overlay = savedById.get(shipped.id);
    if (!overlay) return shipped;
    return {
      ...shipped,
      ...overlay,
      // Never let stale localStorage change the public URL identity
      id: shipped.id,
      slug: shipped.slug,
      images: normalizeProductImages(overlay.images?.length ? overlay.images : shipped.images),
      rating: 0,
      reviewCount: 0,
    };
  });

  for (const custom of saved) {
    if (!custom?.id || defaultById.has(custom.id)) continue;
    if (!custom.slug?.trim()) continue;
    merged.push({
      ...custom,
      rating: 0,
      reviewCount: 0,
      images: normalizeProductImages(custom.images),
    });
  }

  return merged;
}
