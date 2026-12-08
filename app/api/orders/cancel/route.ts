import { NextRequest, NextResponse } from 'next/server';
import { assertSameOriginMutation } from '@/lib/safe-url';
import prisma from '@/lib/prisma';
import { verifyOrderStatusToken } from '@/lib/order-status-token';
import { cancelPendingOrder } from '@/lib/inventory';
import {
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from '@/lib/admin-rate-limit';

/**
 * Buyer-initiated cancel after payment-provider cancel redirect.
 * Requires the same signed status token issued at checkout.
 */
export async function POST(req: NextRequest) {
  if (!assertSameOriginMutation(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const rate = await checkAdminLoginRateLimit(req, 'order-cancel');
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

  let body: { order?: string; st?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const orderNumber = body.order?.trim();
  const statusToken = body.st?.trim();

  if (!orderNumber || !/^KKL-\d{4}-\d{6}$/.test(orderNumber) || !statusToken) {
    await recordAdminLoginFailure(req, 'order-cancel');
    return NextResponse.json({ error: 'Invalid order reference' }, { status: 404 });
  }

  const validToken = await verifyOrderStatusToken(statusToken, orderNumber);
  if (!validToken) {
    await recordAdminLoginFailure(req, 'order-cancel');
    return NextResponse.json({ error: 'Invalid order reference' }, { status: 404 });
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, paymentStatus: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Invalid order reference' }, { status: 404 });
    }

    if (order.paymentStatus !== 'PENDING') {
      return NextResponse.json({
        message: 'Order already finalized',
        paymentStatus: order.paymentStatus,
      });
    }

    const cancelled = await cancelPendingOrder(order.id);
    return NextResponse.json({
      message: cancelled ? 'Order cancelled and stock released' : 'Order already finalized',
      paymentStatus: cancelled ? 'FAILED' : order.paymentStatus,
    });
  } catch (error) {
    console.error('Order cancel error:', error);
    return NextResponse.json({ error: 'Unable to cancel order' }, { status: 503 });
  }
}
