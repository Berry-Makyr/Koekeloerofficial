import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { CategoryAdminSchema } from '@/lib/admin-validators';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function GET() {
  try {
    await requireAdminAuth('STAFF');
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ categories });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to list categories' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const data = CategoryAdminSchema.parse(await req.json());

    const category = await prisma.category.create({
      data: {
        name: data.name.trim(),
        slug: data.slug.trim().toLowerCase(),
        description: data.description?.trim() || null,
        image: data.image || null,
        isActive: data.isActive,
        sortOrder: data.sortOrder,
      },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: category.id,
      newValue: category,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    return NextResponse.json({ error: 'Failed to create category' }, { status: 500 });
  }
}
