import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { PromotionAdminSchema } from '@/lib/admin-validators';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function GET() {
  try {
    await requireAdminAuth('STAFF');
    const promotions = await prisma.promotion.findMany({
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json({ promotions });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to list promotions' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const body = await req.json();
    const data = PromotionAdminSchema.parse(body);

    const existing = await prisma.promotion.findUnique({ where: { code: data.code } });
    if (existing) {
      return NextResponse.json({ error: 'Promotion code already exists' }, { status: 409 });
    }

    const promotion = await prisma.promotion.create({
      data: {
        code: data.code,
        description: data.description || null,
        type: data.type,
        value: data.value,
        minOrderAmount: data.minOrderAmount,
        maxUses: data.maxUses ?? null,
        perUserLimit: data.perUserLimit,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        isActive: data.isActive,
        eligibleProductIds: data.eligibleProductIds,
        eligibleCategoryIds: data.eligibleCategoryIds,
      },
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'PROMOTION_CREATED',
      entityType: 'Promotion',
      entityId: promotion.id,
      newValue: promotion,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ promotion }, { status: 201 });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    console.error('Promotion create error:', error);
    return NextResponse.json({ error: 'Failed to create promotion' }, { status: 500 });
  }
}
