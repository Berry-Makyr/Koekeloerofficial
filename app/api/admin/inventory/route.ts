import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { InventoryAdjustmentSchema } from '@/lib/validators';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';

export async function GET(req: NextRequest) {
  try {
    await requireAdminAuth('STAFF');
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('productId') || undefined;
    const take = Math.min(100, Number(searchParams.get('take') || 40));

    const adjustments = await prisma.inventoryAdjustment.findMany({
      where: productId ? { productId } : undefined,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        variant: { select: { id: true, title: true, sku: true } },
        adjustedByUser: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take,
    });

    const products = await prisma.product.findMany({
      where: { trackInventory: true },
      select: {
        id: true,
        name: true,
        sku: true,
        totalStock: true,
        lowStockThreshold: true,
        isActive: true,
        trackInventory: true,
      },
      orderBy: { name: 'asc' },
      take: 500,
    });

    return NextResponse.json({ adjustments, products });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to load inventory' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = await req.json();
    const { productId, variantId, newQuantity, reason } = InventoryAdjustmentSchema.parse(body);

    if (!productId && !variantId) {
      return NextResponse.json({ error: 'productId or variantId required' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      let previousQuantity = 0;
      let resolvedProductId = productId || null;

      if (variantId) {
        const variant = await tx.productVariant.findUnique({ where: { id: variantId } });
        if (!variant) throw new Error('Variant not found');
        previousQuantity = variant.stockQuantity;
        resolvedProductId = variant.productId;

        await tx.productVariant.update({
          where: { id: variantId },
          data: { stockQuantity: newQuantity },
        });

        const allVariants = await tx.productVariant.findMany({
          where: { productId: variant.productId, isActive: true },
        });
        const total = allVariants.reduce(
          (sum, v) => sum + (v.id === variantId ? newQuantity : v.stockQuantity),
          0
        );
        await tx.product.update({
          where: { id: variant.productId },
          data: { totalStock: total },
        });
      } else if (productId) {
        const product = await tx.product.findUnique({ where: { id: productId } });
        if (!product) throw new Error('Product not found');
        previousQuantity = product.totalStock;
        await tx.product.update({
          where: { id: productId },
          data: { totalStock: newQuantity },
        });
      }

      return tx.inventoryAdjustment.create({
        data: {
          productId: resolvedProductId,
          variantId: variantId || null,
          previousQuantity,
          newQuantity,
          quantityChanged: newQuantity - previousQuantity,
          reason,
          adjustedByUserId: auditUserId(admin.id),
        },
      });
    });

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'INVENTORY_ADJUSTED',
      entityType: 'Inventory',
      entityId: result.id,
      newValue: { productId, variantId, newQuantity, reason },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ adjustment: result });
  } catch (error: unknown) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    const message = error instanceof Error ? error.message : 'Failed to adjust stock';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
