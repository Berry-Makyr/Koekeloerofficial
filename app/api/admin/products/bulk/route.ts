import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

const BulkSchema = z.object({
  action: z.enum(['deactivate', 'activate', 'delete']),
  ids: z.array(z.string().min(1)).min(1).max(500),
});

/**
 * Bulk product actions for admin catalogue management.
 * - deactivate / activate: soft visibility toggle (preserves orders)
 * - delete: hard-remove products with no order line history; others are deactivated
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const body = BulkSchema.parse(await req.json());
    const uniqueIds = [...new Set(body.ids)];

    const products = await prisma.product.findMany({
      where: { id: { in: uniqueIds } },
      include: { _count: { select: { orderItems: true } } },
    });

    if (products.length === 0) {
      return NextResponse.json({ error: 'No matching products' }, { status: 404 });
    }

    let deactivated = 0;
    let activated = 0;
    let deleted = 0;
    let skippedDelete = 0;

    if (body.action === 'deactivate') {
      const res = await prisma.product.updateMany({
        where: { id: { in: products.map((p) => p.id) } },
        data: { isActive: false },
      });
      deactivated = res.count;
    } else if (body.action === 'activate') {
      const res = await prisma.product.updateMany({
        where: { id: { in: products.map((p) => p.id) } },
        data: { isActive: true },
      });
      activated = res.count;
    } else {
      const deletable = products.filter((p) => p._count.orderItems === 0).map((p) => p.id);
      const keepSoft = products.filter((p) => p._count.orderItems > 0).map((p) => p.id);

      if (deletable.length) {
        // Variants / inventory cascade or set-null per schema
        const res = await prisma.product.deleteMany({ where: { id: { in: deletable } } });
        deleted = res.count;
      }
      if (keepSoft.length) {
        const res = await prisma.product.updateMany({
          where: { id: { in: keepSoft } },
          data: { isActive: false },
        });
        deactivated = res.count;
        skippedDelete = keepSoft.length;
      }
    }

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: `PRODUCT_BULK_${body.action.toUpperCase()}`,
      entityType: 'Product',
      entityId: 'bulk',
      newValue: {
        action: body.action,
        requested: uniqueIds.length,
        deactivated,
        activated,
        deleted,
        skippedDelete,
      },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({
      message: 'Bulk action complete',
      deactivated,
      activated,
      deleted,
      skippedDelete,
    });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    console.error('Bulk products error:', error);
    return NextResponse.json({ error: 'Bulk action failed' }, { status: 500 });
  }
}
