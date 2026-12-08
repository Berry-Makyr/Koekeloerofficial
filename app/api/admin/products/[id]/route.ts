import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { ProductAdminUpdateSchema } from '@/lib/admin-validators';
import { syncProductOptions } from '@/lib/admin-product-options';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminAuth('STAFF');
    const { id } = await params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: { category: true, variants: true },
    });
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ product });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to load product' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const { id } = await params;
    const body = await req.json();
    const data = ProductAdminUpdateSchema.parse(body);

    const previous = await prisma.product.findUnique({ where: { id } });
    if (!previous) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    if (data.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!category) return NextResponse.json({ error: 'Category not found' }, { status: 400 });
    }

    // Stock changes must go through inventory adjust (audit trail) — ignore totalStock here.
    // Option saves set listing stock to the sum of the options.
    const { totalStock: _ignoredStock, options, ...safeData } = data;

    await prisma.product.update({
      where: { id },
      data: {
        ...(safeData.name !== undefined ? { name: safeData.name.trim() } : {}),
        ...(safeData.slug !== undefined ? { slug: safeData.slug.trim().toLowerCase() } : {}),
        ...(safeData.sku !== undefined ? { sku: safeData.sku?.trim() || null } : {}),
        ...(safeData.description !== undefined ? { description: safeData.description.trim() } : {}),
        ...(safeData.shortDescription !== undefined
          ? { shortDescription: safeData.shortDescription?.trim() || null }
          : {}),
        ...(safeData.categoryId !== undefined ? { categoryId: safeData.categoryId } : {}),
        ...(safeData.price !== undefined ? { price: safeData.price } : {}),
        ...(safeData.originalPrice !== undefined
          ? { originalPrice: safeData.originalPrice || null }
          : {}),
        ...(safeData.images !== undefined ? { images: safeData.images } : {}),
        ...(safeData.badges !== undefined ? { badges: safeData.badges } : {}),
        ...(safeData.tags !== undefined
          ? { tags: safeData.tags.map((t) => t.toLowerCase().trim()).filter(Boolean) }
          : {}),
        ...(safeData.subcategory !== undefined ? { subcategory: safeData.subcategory?.trim() || null } : {}),
        ...(safeData.subcategorySlug !== undefined
          ? { subcategorySlug: safeData.subcategorySlug?.trim() || null }
          : {}),
        ...(safeData.features !== undefined ? { features: safeData.features } : {}),
        ...(safeData.dimensions !== undefined
          ? { dimensions: safeData.dimensions?.trim() || null }
          : {}),
        ...(safeData.materials !== undefined
          ? { materials: safeData.materials?.trim() || null }
          : {}),
        ...(safeData.careInstructions !== undefined
          ? { careInstructions: safeData.careInstructions?.trim() || null }
          : {}),
        ...(safeData.origin !== undefined ? { origin: safeData.origin?.trim() || null } : {}),
        ...(safeData.isActive !== undefined ? { isActive: safeData.isActive } : {}),
        ...(safeData.isFeatured !== undefined ? { isFeatured: safeData.isFeatured } : {}),
        ...(safeData.isNewArrival !== undefined ? { isNewArrival: safeData.isNewArrival } : {}),
        ...(safeData.isSale !== undefined ? { isSale: safeData.isSale } : {}),
        ...(safeData.trackInventory !== undefined
          ? { trackInventory: safeData.trackInventory }
          : {}),
        ...(safeData.lowStockThreshold !== undefined
          ? { lowStockThreshold: safeData.lowStockThreshold }
          : {}),
      },
    });

    if (options) {
      await syncProductOptions(id, safeData.slug?.trim().toLowerCase() || previous.slug, options);
    }

    const product = await prisma.product.findUniqueOrThrow({
      where: { id },
      include: { category: true, variants: true },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'PRODUCT_UPDATED',
      entityType: 'Product',
      entityId: id,
      previousValue: previous,
      newValue: product,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ product });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    if (error instanceof Error && error.message === 'Option names must be different.') {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Admin product update error:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const { id } = await params;
    const previous = await prisma.product.findUnique({
      where: { id },
      include: { _count: { select: { orderItems: true } } },
    });
    if (!previous) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    // Soft-deactivate to preserve order line history
    const product = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'PRODUCT_DEACTIVATED',
      entityType: 'Product',
      entityId: id,
      previousValue: previous,
      newValue: { isActive: false, hadOrderItems: previous._count.orderItems > 0 },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({
      message: 'Product deactivated (order history preserved)',
      product,
    });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Admin product deactivate error:', error);
    return NextResponse.json({ error: 'Failed to deactivate product' }, { status: 500 });
  }
}
