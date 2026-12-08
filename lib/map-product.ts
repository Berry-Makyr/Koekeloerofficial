import type { Product as PrismaProduct, Category as PrismaCategory, ProductVariant } from '@prisma/client';
import type { Product } from '@/types';

type DbProduct = PrismaProduct & {
  category?: Pick<PrismaCategory, 'id' | 'name' | 'slug'> | null;
  variants?: ProductVariant[];
};

/** Map a database product into the shape the shop already renders. */
export function mapDbProductToStorefront(p: DbProduct): Product {
  const threshold = p.lowStockThreshold ?? 5;
  let stockStatus: Product['stockStatus'] = 'in_stock';
  if (p.trackInventory) {
    if (p.totalStock <= 0) stockStatus = 'out_of_stock';
    else if (p.totalStock <= threshold) stockStatus = 'low_stock';
  }

  const groups = new Map<'size' | 'color' | 'finish', string[]>();
  for (const variant of p.variants ?? []) {
    if (!variant.isActive) continue;
    const attrs = (variant.attributes || {}) as Record<string, unknown>;
    const type =
      (['size', 'color', 'finish'] as const).find((key) => typeof attrs[key] === 'string') || 'size';
    const label = (typeof attrs[type] === 'string' ? attrs[type] : variant.title) as string;
    const list = groups.get(type) ?? [];
    if (label && !list.includes(label)) list.push(label);
    groups.set(type, list);
  }
  const variants = [...groups.entries()].map(([type, options]) => ({ type, options }));

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category?.name || 'Uncategorised',
    categorySlug: p.category?.slug || 'uncategorised',
    subcategory: p.subcategory || undefined,
    subcategorySlug: p.subcategorySlug || undefined,
    price: p.price,
    originalPrice: p.originalPrice ?? undefined,
    rating: 0,
    reviewCount: 0,
    description: p.description,
    shortDescription: p.shortDescription || '',
    features: p.features ?? [],
    dimensions: p.dimensions || undefined,
    materials: p.materials || undefined,
    careInstructions: p.careInstructions || undefined,
    origin: p.origin || undefined,
    stockStatus,
    stockCount: p.totalStock,
    images: p.images || [],
    badges: p.badges || [],
    tags: p.tags || [],
    isFeatured: p.isFeatured,
    isSale: p.isSale,
    isNewArrival: p.isNewArrival,
    variants: variants.length ? variants : undefined,
  };
}
