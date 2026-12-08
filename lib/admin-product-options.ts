import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import type { z } from 'zod';
import { ProductOptionAdminSchema } from '@/lib/admin-validators';

export type AdminProductOption = z.infer<typeof ProductOptionAdminSchema>;

function slugPart(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'option';
}

function readAttributes(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

type OptionSyncDb = {
  productVariant: {
    findMany: typeof prisma.productVariant.findMany;
    findUnique: typeof prisma.productVariant.findUnique;
    update: typeof prisma.productVariant.update;
    updateMany: typeof prisma.productVariant.updateMany;
    create: typeof prisma.productVariant.create;
  };
  product: {
    update: typeof prisma.product.update;
  };
};

async function uniqueSku(base: string, db: OptionSyncDb) {
  let sku = base.slice(0, 90);
  let n = 2;
  while (await db.productVariant.findUnique({ where: { sku } })) {
    sku = `${base.slice(0, 80)}-${n++}`;
  }
  return sku;
}

/**
 * Replace the listing's options. Missing options are unpublished so past orders stay intact.
 * The listing price becomes the lowest available option, and stock is the sum of those options.
 * An empty list unpublishes every option and leaves the listing price unchanged.
 */
export async function syncProductOptions(
  productId: string,
  productSlug: string,
  options: AdminProductOption[] | undefined,
  db: OptionSyncDb = prisma
): Promise<void> {
  if (!options) return;

  const labels = options.map((option) => option.label.trim().toLowerCase());
  if (new Set(labels).size !== labels.length) {
    throw new Error('Option names must be different.');
  }

  const existing = await db.productVariant.findMany({ where: { productId } });

  if (options.length === 0) {
    await db.productVariant.updateMany({
      where: { productId, isActive: true },
      data: { isActive: false },
    });
    return;
  }

  const priced = options.filter((option) => option.active);
  const base = Math.min(...(priced.length ? priced : options).map((option) => option.price));
  const kept = new Set<string>();

  for (const option of options) {
    const label = option.label.trim();
    const image = option.image?.trim() || '';
    const previous = option.id ? existing.find((variant) => variant.id === option.id) : undefined;
    const prevAttrs = readAttributes(previous?.attributes);
    const prevImages = Array.isArray(prevAttrs.images)
      ? prevAttrs.images.filter((url): url is string => typeof url === 'string' && url.length > 0)
      : [];
    const images = image ? (prevImages[0] === image ? prevImages : [image, ...prevImages.filter((url) => url !== image)]) : [];
    const attributes: Record<string, unknown> = { [option.type]: label };
    if (images[0]) {
      attributes.image = images[0];
      attributes.images = images;
    }

    const data = {
      title: label,
      priceAdjustment: Math.round((option.price - base) * 100) / 100,
      stockQuantity: option.stock,
      attributes: attributes as Prisma.InputJsonValue,
      isActive: option.active,
    };

    if (previous) {
      kept.add(previous.id);
      await db.productVariant.update({ where: { id: previous.id }, data });
    } else {
      const created = await db.productVariant.create({
        data: {
          productId,
          sku: await uniqueSku(`KK-var-${slugPart(productSlug)}-${slugPart(label)}`, db),
          reservedQuantity: 0,
          ...data,
        },
      });
      kept.add(created.id);
    }
  }

  const staleIds = existing.filter((variant) => !kept.has(variant.id) && variant.isActive).map((variant) => variant.id);
  if (staleIds.length) {
    await db.productVariant.updateMany({
      where: { id: { in: staleIds } },
      data: { isActive: false },
    });
  }

  const totalStock = options.filter((option) => option.active).reduce((sum, option) => sum + option.stock, 0);
  await db.product.update({
    where: { id: productId },
    data: { price: base, totalStock },
  });
}
