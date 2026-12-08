import prisma from '@/lib/prisma';
import { mapDbProductToStorefront } from '@/lib/map-product';
import type { Product } from '@/types';

export async function getStorefrontProductBySlugOrId(slugOrId: string): Promise<Product | null> {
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
