import prisma from '@/lib/prisma';
import { mapDbProductToStorefront } from '@/lib/map-product';
import type { Product, Category } from '@/types';

export async function getActiveStorefrontProducts(): Promise<Product[]> {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      variants: { where: { isActive: true } },
    },
    orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
  });
  return products.map(mapDbProductToStorefront);
}

export async function getStorefrontProductBySlugOrId(
  slugOrId: string
): Promise<Product | null> {
  const key = slugOrId.trim();
  if (!key) return null;

  const row = await prisma.product.findFirst({
    where: {
      isActive: true,
      OR: [{ slug: key }, { id: key }],
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      variants: { where: { isActive: true } },
    },
  });

  return row ? mapDbProductToStorefront(row) : null;
}

export async function getActiveStorefrontCategories(): Promise<Category[]> {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    include: {
      _count: { select: { products: { where: { isActive: true } } } },
    },
    orderBy: { sortOrder: 'asc' },
  });

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description || '',
    image: c.image || '',
    itemCount: c._count.products,
    featured: true,
  }));
}
