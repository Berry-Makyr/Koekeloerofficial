import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { ProductAdminCreateSchema } from '@/lib/admin-validators';
import { syncProductOptions } from '@/lib/admin-product-options';
import { createAuditLog } from '@/lib/audit';
import { zodErrorMessage } from '@/lib/admin-http';
import type { PlannedSheetProduct, ProductSheetPlan, SheetCatalogueProduct, SheetCategory } from '@/lib/product-sheet';

export class ProductSheetApplyError extends Error {
  applied: number;

  constructor(message: string, applied: number) {
    super(message);
    this.applied = applied;
  }
}

export async function loadProductSheetContext(): Promise<{
  products: SheetCatalogueProduct[];
  categories: SheetCategory[];
}> {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: true,
      },
      orderBy: { name: 'asc' },
    }),
    prisma.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return {
    categories,
    products: products.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      description: product.description,
      shortDescription: product.shortDescription,
      categoryId: product.categoryId,
      categoryName: product.category?.name || 'Uncategorised',
      categorySlug: product.category?.slug || 'uncategorised',
      subcategory: product.subcategory,
      subcategorySlug: product.subcategorySlug,
      price: product.price,
      originalPrice: product.originalPrice,
      images: product.images,
      badges: product.badges,
      tags: product.tags,
      isActive: product.isActive,
      isFeatured: product.isFeatured,
      isNewArrival: product.isNewArrival,
      isSale: product.isSale,
      trackInventory: product.trackInventory,
      totalStock: product.totalStock,
      lowStockThreshold: product.lowStockThreshold,
      variants: product.variants.map((variant) => ({
        id: variant.id,
        title: variant.title,
        priceAdjustment: variant.priceAdjustment,
        stockQuantity: variant.stockQuantity,
        isActive: variant.isActive,
        attributes: variant.attributes,
      })),
    })),
  };
}

export async function applyProductSheetPlan(input: {
  plan: ProductSheetPlan;
  userId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}) {
  if (!input.plan.canApply) {
    throw new ProductSheetApplyError('Fix the sheet before importing.', 0);
  }

  const writes = input.plan.products.filter(
    (product): product is PlannedSheetProduct & { draft: NonNullable<PlannedSheetProduct['draft']> } =>
      (product.action === 'create' || product.action === 'update') && product.draft != null
  );

  let created = 0;
  let updated = 0;

  for (const item of writes) {
    try {
      if (item.action === 'create') {
        await createFromSheet(item.draft, input.userId);
        created++;
      } else {
        await updateFromSheet(item.productId as string, item.draft, input.userId);
        updated++;
      }
    } catch (error) {
      const saved = created + updated;
      const reason = applyErrorMessage(error);
      throw new ProductSheetApplyError(
        `${item.name}: ${reason}. Saved ${saved} product${saved === 1 ? '' : 's'} before this one.`,
        saved
      );
    }
  }

  await createAuditLog({
    userId: input.userId,
    action: 'PRODUCT_SHEET_IMPORT',
    entityType: 'Product',
    entityId: 'sheet',
    newValue: {
      created,
      updated,
      optionsAdded: input.plan.summary.optionsAdded,
      optionsUpdated: input.plan.summary.optionsUpdated,
      optionsUnpublished: input.plan.summary.optionsUnpublished,
    },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return { created, updated };
}

async function createFromSheet(draft: NonNullable<PlannedSheetProduct['draft']>, userId: string | null) {
  const data = parseSheetDraft(draft, 'create');

  await prisma.$transaction(
    async (tx) => {
      const category = await tx.category.findUnique({ where: { id: data.categoryId } });
      if (!category) throw new Error('Category not found');

      const created = await tx.product.create({
        data: {
          name: data.name.trim(),
          slug: data.slug.trim().toLowerCase(),
          sku: data.sku?.trim() || null,
          description: data.description.trim(),
          shortDescription: data.shortDescription?.trim() || null,
          categoryId: data.categoryId,
          subcategory: data.subcategory?.trim() || null,
          subcategorySlug: data.subcategorySlug?.trim() || null,
          price: data.price,
          originalPrice: data.originalPrice || null,
          images: data.images,
          badges: data.badges,
          tags: data.tags.map((tag) => tag.toLowerCase().trim()).filter(Boolean),
          isActive: data.isActive,
          isFeatured: data.isFeatured,
          isNewArrival: data.isNewArrival,
          isSale: data.isSale,
          trackInventory: data.trackInventory,
          totalStock: data.options?.length ? 0 : data.totalStock,
          lowStockThreshold: data.lowStockThreshold,
        },
      });

      if (data.options) {
        await syncProductOptions(created.id, created.slug, data.options, tx);
      } else if (data.totalStock > 0) {
        await tx.inventoryAdjustment.create({
          data: {
            productId: created.id,
            previousQuantity: 0,
            newQuantity: data.totalStock,
            quantityChanged: data.totalStock,
            reason: 'Product sheet import',
            adjustedByUserId: userId,
          },
        });
      }
    },
    { timeout: 20000 }
  );
}

async function updateFromSheet(
  productId: string,
  draft: NonNullable<PlannedSheetProduct['draft']>,
  userId: string | null
) {
  const data = parseSheetDraft(draft, 'update');

  await prisma.$transaction(
    async (tx) => {
      const previous = await tx.product.findUnique({ where: { id: productId } });
      if (!previous) throw new Error('Product no longer exists');
      const category = await tx.category.findUnique({ where: { id: data.categoryId } });
      if (!category) throw new Error('Category not found');

      const replacingOptions = Boolean(data.options && data.options.length > 0);
      await tx.product.update({
        where: { id: productId },
        data: {
          name: data.name.trim(),
          slug: data.slug.trim().toLowerCase(),
          sku: data.sku?.trim() || null,
          description: data.description.trim(),
          shortDescription: data.shortDescription?.trim() || null,
          categoryId: data.categoryId,
          subcategory: data.subcategory?.trim() || null,
          subcategorySlug: data.subcategorySlug?.trim() || null,
          price: data.price,
          originalPrice: data.originalPrice || null,
          images: data.images,
          badges: data.badges,
          tags: data.tags.map((tag) => tag.toLowerCase().trim()).filter(Boolean),
          isActive: data.isActive,
          isFeatured: data.isFeatured,
          isNewArrival: data.isNewArrival,
          isSale: data.isSale,
          trackInventory: data.trackInventory,
          lowStockThreshold: data.lowStockThreshold,
          ...(replacingOptions ? {} : { totalStock: data.totalStock }),
        },
      });

      if (data.options) {
        await syncProductOptions(productId, data.slug, data.options, tx);
      }

      if (!replacingOptions && previous.totalStock !== data.totalStock) {
        await tx.inventoryAdjustment.create({
          data: {
            productId,
            previousQuantity: previous.totalStock,
            newQuantity: data.totalStock,
            quantityChanged: data.totalStock - previous.totalStock,
            reason: 'Product sheet import',
            adjustedByUserId: userId,
          },
        });
      }
    },
    { timeout: 20000 }
  );
}

function parseSheetDraft(draft: NonNullable<PlannedSheetProduct['draft']>, mode: 'create' | 'update') {
  const body = {
    ...draft,
    options: draft.touchOptions ? draft.options : undefined,
  };
  if (draft.price > 0) return ProductAdminCreateSchema.parse(body);
  if (mode === 'create') throw new Error('Price must be greater than zero.');
  // A few existing listings have no price yet. Keep that value on an otherwise valid edit.
  const parsed = ProductAdminCreateSchema.parse({ ...body, price: 1 });
  return { ...parsed, price: 0 };
}

function applyErrorMessage(error: unknown) {
  const zodMsg = zodErrorMessage(error);
  if (zodMsg) return zodMsg;
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return 'That slug or SKU is already used';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Could not save this product';
}
