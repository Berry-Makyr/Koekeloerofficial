import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyOrderStatusToken } from '@/lib/order-status-token';
import {
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from '@/lib/admin-rate-limit';
import { getOrderLifecycleStatus } from '@/lib/order-lifecycle';
import { expireStalePendingOrders } from '@/lib/inventory';

/**
 * Limited order payment status for the PayFast return page.
 * Requires a signed status token issued at checkout (prevents order enumeration).
 */
export async function GET(req: NextRequest) {
  const rate = await checkAdminLoginRateLimit(req, 'order-status');
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { 'Retry-After': String(rate.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  const orderNumber = req.nextUrl.searchParams.get('order')?.trim();
  const statusToken = req.nextUrl.searchParams.get('st')?.trim();

  // Uniform error responses — do not distinguish missing vs invalid token
  if (!orderNumber || !/^KKL-\d{4}-\d{6}$/.test(orderNumber) || !statusToken) {
    await recordAdminLoginFailure(req, 'order-status');
    return NextResponse.json({ error: 'Invalid order reference' }, { status: 404 });
  }

  const validToken = await verifyOrderStatusToken(statusToken, orderNumber);
  if (!validToken) {
    await recordAdminLoginFailure(req, 'order-status');
    return NextResponse.json({ error: 'Invalid order reference' }, { status: 404 });
  }

  try {
    await expireStalePendingOrders(1);
  } catch (expireError) {
    console.error('Pending order expiry on status check failed:', expireError);
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: {
        orderNumber: true,
        paymentStatus: true,
        fulfillmentStatus: true,
        totalAmount: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Invalid order reference' }, { status: 404 });
    }

    return NextResponse.json({
      ...order,
      lifecycleStatus: getOrderLifecycleStatus(order),
    });
  } catch {
    return NextResponse.json({ error: 'Unable to look up order' }, { status: 503 });
  }
}
