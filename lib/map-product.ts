import type { Product as PrismaProduct, Category as PrismaCategory, ProductVariant } from '@prisma/client';
import type { Product } from '@/types';

type DbProduct = PrismaProduct & {
  category?: Pick<PrismaCategory, 'id' | 'name' | 'slug'> | null;
  variants?: ProductVariant[];
};

export function stockStatusFromCount(
  totalStock: number,
  trackInventory: boolean,
  lowStockThreshold: number
): Product['stockStatus'] {
  if (!trackInventory) return 'in_stock';
  if (totalStock <= 0) return 'out_of_stock';
  if (totalStock <= lowStockThreshold) return 'low_stock';
  return 'in_stock';
}

/** Map Prisma product → storefront Product shape used by ShopContext / cards. */
export function mapDbProductToStorefront(p: DbProduct): Product {
  const threshold = (p as { lowStockThreshold?: number }).lowStockThreshold ?? 5;
  const stockStatus = stockStatusFromCount(p.totalStock, p.trackInventory, threshold);
  const sizeRank: Record<string, number> = { Small: 0, Medium: 1, Large: 2 };
  const variants =
    (p.variants ?? [])
      .filter((v) => v.isActive)
      .reduce<NonNullable<Product['variants']>>((acc, v) => {
        const attrs = (v.attributes || {}) as Record<string, unknown>;
        const type = (['size', 'color', 'finish'] as const).find((key) => typeof attrs[key] === 'string') || 'size';
        const label = (typeof attrs[type] === 'string' ? attrs[type] : v.title) as string;
        const images = Array.isArray(attrs.images)
          ? attrs.images.filter((url): url is string => typeof url === 'string' && url.length > 0)
          : typeof attrs.image === 'string'
            ? [attrs.image]
            : [];
        const option = {
          id: v.id,
          label,
          price: p.price + v.priceAdjustment,
          stock: v.stockQuantity,
          ...(images[0] ? { image: images[0], images } : {}),
        };
        const existing = acc.find((x) => x.type === type);
        if (existing) {
          if (!existing.options.some((item) => item.id === option.id)) existing.options.push(option);
        } else {
          acc.push({ type, options: [option] });
        }
        return acc;
      }, [])
      .map((group) => ({
        ...group,
        options:
          group.type === 'size'
            ? [...group.options].sort((a, b) => (sizeRank[a.label] ?? 9) - (sizeRank[b.label] ?? 9))
            : group.options,
      }));
  const storefrontVariants = variants.length > 0 ? variants : undefined;

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category?.name || 'Uncategorised',
    categorySlug: p.category?.slug || 'uncategorised',
    price: p.price,
    originalPrice: p.originalPrice || undefined,
    rating: 0,
    reviewCount: 0,
    shortDescription: p.shortDescription || '',
    description: p.description,
    features: p.features || [],
    images: p.images || [],
    badges: (p.badges || []) as Product['badges'],
    stockStatus,
    stockCount: p.totalStock,
    isNewArrival: p.isNewArrival,
    isFeatured: p.isFeatured,
    tags: p.tags || [],
    subcategory: p.subcategory || undefined,
    subcategorySlug: p.subcategorySlug || undefined,
    dimensions: p.dimensions || undefined,
    materials: p.materials || undefined,
    careInstructions: p.careInstructions || undefined,
    origin: p.origin || undefined,
    variants: storefrontVariants,
  };
}
