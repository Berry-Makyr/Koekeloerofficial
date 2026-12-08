import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAuth } from '@/lib/admin-auth';
import { PaymentStatus, FulfillmentStatus } from '@prisma/client';
import { adminAuthErrorResponse } from '@/lib/admin-http';
import { expireStalePendingOrders, PENDING_ORDER_TTL_MS } from '@/lib/inventory';

const SLOW_FULFILMENT_MS = 2 * 24 * 60 * 60 * 1000;

const ATTENTION_SELECT = {
  id: true,
  orderNumber: true,
  customerName: true,
  totalAmount: true,
  paymentStatus: true,
  fulfillmentStatus: true,
  createdAt: true,
  paidAt: true,
} as const;

export async function GET(req: NextRequest) {
  try {
    await requireAdminAuth('STAFF');

    try {
      await expireStalePendingOrders(1);
    } catch (expireError) {
      console.error('Pending order expiry on dashboard load failed:', expireError);
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const holdCutoff = new Date(now.getTime() - PENDING_ORDER_TTL_MS);
    const slowFulfilmentCutoff = new Date(now.getTime() - SLOW_FULFILMENT_MS);
    const openFulfilment = [
      FulfillmentStatus.UNFULFILLED,
      FulfillmentStatus.PROCESSING,
      FulfillmentStatus.PACKED,
    ];

    const [
      paidOrdersAgg,
      monthPaidAgg,
      orderCount,
      pendingPaymentCount,
      processingCount,
      lowStock,
      outOfStock,
      recentOrders,
      productCount,
      activeProductCount,
      shortageOrders,
      slowOrders,
      stalePendingOrders,
    ] = await Promise.all([
      prisma.order.aggregate({
        where: { paymentStatus: PaymentStatus.PAID },
        _sum: { totalAmount: true },
        _count: true,
      }),
      prisma.order.aggregate({
        where: {
          paymentStatus: PaymentStatus.PAID,
          paidAt: { gte: startOfMonth },
        },
        _sum: { totalAmount: true },
        _count: true,
      }),
      prisma.order.count(),
      prisma.order.count({ where: { paymentStatus: PaymentStatus.PENDING } }),
      prisma.order.count({
        where: {
          paymentStatus: PaymentStatus.PAID,
          fulfillmentStatus: {
            in: [FulfillmentStatus.UNFULFILLED, FulfillmentStatus.PROCESSING, FulfillmentStatus.PACKED],
          },
        },
      }),
      prisma.product.findMany({
        where: {
          isActive: true,
          trackInventory: true,
          totalStock: { gt: 0 },
        },
        select: {
          id: true,
          name: true,
          sku: true,
          totalStock: true,
          lowStockThreshold: true,
        },
        take: 200,
        orderBy: { totalStock: 'asc' },
      }),
      prisma.product.count({
        where: { isActive: true, trackInventory: true, totalStock: { lte: 0 } },
      }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          customerEmail: true,
          totalAmount: true,
          paymentStatus: true,
          fulfillmentStatus: true,
          createdAt: true,
        },
      }),
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.order.findMany({
        where: {
          paymentStatus: PaymentStatus.PAID,
          fulfillmentStatus: { in: openFulfilment },
          internalNotes: { contains: 'stock shortage', mode: 'insensitive' },
        },
        select: ATTENTION_SELECT,
        orderBy: { paidAt: 'asc' },
        take: 20,
      }),
      prisma.order.findMany({
        where: {
          paymentStatus: PaymentStatus.PAID,
          fulfillmentStatus: { in: openFulfilment },
          paidAt: { lt: slowFulfilmentCutoff },
        },
        select: ATTENTION_SELECT,
        orderBy: { paidAt: 'asc' },
        take: 20,
      }),
      prisma.order.findMany({
        where: { paymentStatus: PaymentStatus.PENDING, createdAt: { lt: holdCutoff } },
        select: ATTENTION_SELECT,
        orderBy: { createdAt: 'asc' },
        take: 20,
      }),
    ]);

    const seen = new Set<string>();
    const attentionOrders = [
      ...shortageOrders.map((o) => ({ ...o, reason: 'Paid, but stock ran out' })),
      ...slowOrders.map((o) => ({ ...o, reason: 'Paid over 2 days ago, not sent yet' })),
      ...stalePendingOrders.map((o) => ({ ...o, reason: 'Unpaid past the 60-minute hold' })),
    ].filter((o) => {
      if (seen.has(o.id)) return false;
      seen.add(o.id);
      return true;
    });

    const lowStockProducts = lowStock
      .filter((p) => p.totalStock <= (p.lowStockThreshold ?? 5))
      .slice(0, 12);

    return NextResponse.json({
      metrics: {
        revenueTotal: paidOrdersAgg._sum.totalAmount || 0,
        revenueMonth: monthPaidAgg._sum.totalAmount || 0,
        paidOrderCount: paidOrdersAgg._count || 0,
        paidOrdersMonth: monthPaidAgg._count || 0,
        orderCount,
        pendingPaymentCount,
        fulfillmentQueueCount: processingCount,
        outOfStockCount: outOfStock,
        lowStockCount: lowStockProducts.length,
        productCount,
        activeProductCount,
      },
      lowStockProducts,
      recentOrders,
      attentionOrders,
    });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Admin dashboard error:', error);
    return NextResponse.json({ error: 'Failed to load dashboard' }, { status: 500 });
  }
}
