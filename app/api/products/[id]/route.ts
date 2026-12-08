import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { createAuditLog } from '@/lib/audit';
import { ProductAdminUpdateSchema } from '@/lib/admin-validators';
import { sanitizeMediaUrl } from '@/lib/safe-url';
import { auditUserId } from '@/lib/admin-http';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const product = await prisma.product.findFirst({
      where: {
        isActive: true,
        OR: [{ id }, { slug: id }],
      },
      include: {
        category: true,
        variants: {
          where: { isActive: true },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const { mapDbProductToStorefront } = await import('@/lib/map-product');
    return NextResponse.json({ product: mapDbProductToStorefront(product) });
  } catch (error) {
    console.error('Error fetching product:', error);
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
}

/**
 * Legacy update path — prefer PUT /api/admin/products/[id].
 * Stock changes must go through inventory APIs (totalStock ignored here).
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAdminAuth('STAFF');
    const { id } = await params;
    const body = await req.json();
    const validated = ProductAdminUpdateSchema.parse(body);

    const previousProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!previousProduct) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const {
      totalStock: _ignoredStock,
      images,
      ...rest
    } = validated as typeof validated & { totalStock?: number };

    const safeImages = images?.map((img) => sanitizeMediaUrl(img, '')).filter(Boolean);

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        ...rest,
        ...(safeImages ? { images: safeImages } : {}),
        ...(validated.slug !== undefined
          ? { slug: validated.slug.trim().toLowerCase() }
          : {}),
      },
      include: {
        category: true,
        variants: true,
      },
    });

    await createAuditLog({
      userId: auditUserId(user.id),
      action: 'PRODUCT_UPDATED',
      entityType: 'Product',
      entityId: id,
      previousValue: { id: previousProduct.id, price: previousProduct.price },
      newValue: { id: updatedProduct.id, price: updatedProduct.price },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ message: 'Product updated successfully', product: updatedProduct });
  } catch (error: unknown) {
    const err = error as { message?: string; name?: string; errors?: Array<{ message?: string }> };
    if (err.message?.startsWith('UNAUTHORIZED') || err.message?.startsWith('FORBIDDEN')) {
      return NextResponse.json(
        { error: err.message },
        { status: err.message.startsWith('UNAUTHORIZED') ? 401 : 403 }
      );
    }
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: err.errors?.[0]?.message || 'Invalid product data' },
        { status: 400 }
      );
    }
    console.error('Error updating product:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

/** Soft-deactivate only — never hard-delete (preserves order history). */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAdminAuth('ADMIN');
    const { id } = await params;

    const previousProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!previousProduct) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: auditUserId(user.id),
      action: 'PRODUCT_DEACTIVATED',
      entityType: 'Product',
      entityId: id,
      previousValue: { isActive: previousProduct.isActive },
      newValue: { isActive: updated.isActive },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ message: 'Product deactivated successfully' });
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err.message?.startsWith('UNAUTHORIZED') || err.message?.startsWith('FORBIDDEN')) {
      return NextResponse.json(
        { error: err.message },
        { status: err.message.startsWith('UNAUTHORIZED') ? 401 : 403 }
      );
    }
    console.error('Error deactivating product:', error);
    return NextResponse.json({ error: 'Failed to deactivate product' }, { status: 500 });
  }
}
