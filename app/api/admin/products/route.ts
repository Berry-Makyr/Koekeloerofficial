import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { ProductAdminCreateSchema } from '@/lib/admin-validators';
import { syncProductOptions } from '@/lib/admin-product-options';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function GET(req: NextRequest) {
  try {
    await requireAdminAuth('STAFF');
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search')?.trim();
    const includeInactive = searchParams.get('includeInactive') !== 'false';

    const where: Record<string, unknown> = {};
    if (!includeInactive) where.isActive = true;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ];
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 2000,
    });

    return NextResponse.json({ products });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Admin products list error:', error);
    return NextResponse.json({ error: 'Failed to list products' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = await req.json();
    const data = ProductAdminCreateSchema.parse(body);

    const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!category) {
      return NextResponse.json({ error: 'Category not found' }, { status: 400 });
    }

    const slug = data.slug.trim().toLowerCase();
    const sku = data.sku?.trim() || null;

    const slugTaken = await prisma.product.findUnique({ where: { slug } });
    if (slugTaken) {
      return NextResponse.json(
        { error: `Slug "${slug}" is already used. Choose a different slug.` },
        { status: 400 }
      );
    }
    if (sku) {
      const skuTaken = await prisma.product.findUnique({ where: { sku } });
      if (skuTaken) {
        return NextResponse.json(
          { error: `SKU "${sku}" is already used. Leave SKU blank or choose another.` },
          { status: 400 }
        );
      }
    }

    const created = await prisma.product.create({
      data: {
        name: data.name.trim(),
        slug,
        sku,
        description: data.description.trim(),
        shortDescription: data.shortDescription?.trim() || null,
        categoryId: data.categoryId,
        price: data.price,
        originalPrice: data.originalPrice || null,
        images: data.images,
        badges: data.badges,
        tags: data.tags.map((t) => t.toLowerCase().trim()).filter(Boolean),
        subcategory: data.subcategory?.trim() || null,
        subcategorySlug: data.subcategorySlug?.trim() || null,
        features: data.features || [],
        dimensions: data.dimensions?.trim() || null,
        materials: data.materials?.trim() || null,
        careInstructions: data.careInstructions?.trim() || null,
        origin: data.origin?.trim() || null,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
        isNewArrival: data.isNewArrival,
        isSale: data.isSale,
        trackInventory: data.trackInventory,
        totalStock: data.totalStock,
        lowStockThreshold: data.lowStockThreshold,
      },
    });

    if (data.options) {
      await syncProductOptions(created.id, created.slug, data.options);
    }

    const product = await prisma.product.findUniqueOrThrow({
      where: { id: created.id },
      include: { category: true, variants: true },
    });

    try {
      await createAuditLog({
        userId: auditUserId(admin.id),
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: product.id,
        newValue: product,
        ipAddress: req.headers.get('x-forwarded-for') || null,
        userAgent: req.headers.get('user-agent') || null,
      });
    } catch (auditError) {
      console.warn('Product created but audit log failed:', auditError);
    }

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    if (error instanceof Error && error.message === 'Option names must be different.') {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const prismaCode =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: string }).code)
        : '';
    if (prismaCode === 'P2002') {
      return NextResponse.json(
        { error: 'A product with this slug or SKU already exists.' },
        { status: 400 }
      );
    }

    console.error('Admin product create error:', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}
