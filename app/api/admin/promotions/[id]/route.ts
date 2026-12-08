import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { PromotionAdminSchema } from '@/lib/admin-validators';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const { id } = await params;
    const body = await req.json();
    const data = PromotionAdminSchema.partial().parse(body);

    const previous = await prisma.promotion.findUnique({ where: { id } });
    if (!previous) return NextResponse.json({ error: 'Promotion not found' }, { status: 404 });

    if (data.code && data.code !== previous.code) {
      const clash = await prisma.promotion.findUnique({ where: { code: data.code } });
      if (clash) return NextResponse.json({ error: 'Promotion code already exists' }, { status: 409 });
    }

    const promotion = await prisma.promotion.update({
      where: { id },
      data: {
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.value !== undefined ? { value: data.value } : {}),
        ...(data.minOrderAmount !== undefined ? { minOrderAmount: data.minOrderAmount } : {}),
        ...(data.maxUses !== undefined ? { maxUses: data.maxUses ?? null } : {}),
        ...(data.perUserLimit !== undefined ? { perUserLimit: data.perUserLimit } : {}),
        ...(data.startDate !== undefined
          ? { startDate: data.startDate ? new Date(data.startDate) : null }
          : {}),
        ...(data.endDate !== undefined
          ? { endDate: data.endDate ? new Date(data.endDate) : null }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.eligibleProductIds !== undefined
          ? { eligibleProductIds: data.eligibleProductIds }
          : {}),
        ...(data.eligibleCategoryIds !== undefined
          ? { eligibleCategoryIds: data.eligibleCategoryIds }
          : {}),
      },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'PROMOTION_UPDATED',
      entityType: 'Promotion',
      entityId: id,
      previousValue: previous,
      newValue: promotion,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ promotion });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    return NextResponse.json({ error: 'Failed to update promotion' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const { id } = await params;
    const previous = await prisma.promotion.findUnique({ where: { id } });
    if (!previous) return NextResponse.json({ error: 'Promotion not found' }, { status: 404 });

    // Soft-disable rather than destroy historical usage stats
    const promotion = await prisma.promotion.update({
      where: { id },
      data: { isActive: false },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'PROMOTION_DEACTIVATED',
      entityType: 'Promotion',
      entityId: id,
      previousValue: previous,
      newValue: promotion,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ promotion });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to deactivate promotion' }, { status: 500 });
  }
}
