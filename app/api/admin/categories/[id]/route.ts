import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { CategoryAdminSchema } from '@/lib/admin-validators';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const { id } = await params;
    const data = CategoryAdminSchema.partial().parse(await req.json());
    const previous = await prisma.category.findUnique({ where: { id } });
    if (!previous) return NextResponse.json({ error: 'Category not found' }, { status: 404 });

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.slug !== undefined ? { slug: data.slug.trim().toLowerCase() } : {}),
        ...(data.description !== undefined
          ? { description: data.description?.trim() || null }
          : {}),
        ...(data.image !== undefined ? { image: data.image || null } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: id,
      previousValue: previous,
      newValue: category,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ category });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    return NextResponse.json({ error: 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const { id } = await params;
    const previous = await prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!previous) return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    if (previous._count.products > 0) {
      return NextResponse.json(
        { error: 'Deactivate the category instead. It still has products.' },
        { status: 409 }
      );
    }

    const category = await prisma.category.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'CATEGORY_DEACTIVATED',
      entityType: 'Category',
      entityId: id,
      previousValue: previous,
      newValue: category,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ category });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to deactivate category' }, { status: 500 });
  }
}
