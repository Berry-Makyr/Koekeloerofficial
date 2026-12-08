import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { PaymentStatus } from '@prisma/client';
import {
  applyVerifiedPaymentComplete,
  applyVerifiedPaymentFailure,
  notifyOrderPaid,
} from '@/lib/payment-confirm';
import {
  getSnapScanConfig,
  verifySnapScanWebhookAuth,
} from '@/lib/payments/providers/snapscan';
import { createAuditLog } from '@/lib/audit';
import { PAYFAST_AMOUNT_TOLERANCE } from '@/lib/payfast';
import { classifyPaymentEvent, parseSnapScanAmountZar } from '@/lib/payments/webhook-status';

export const runtime = 'nodejs';

/**
 * SnapScan payment webhook.
 * Ask SnapScan support to point webhooks at:
 *   https://<your-domain>/api/payments/snapscan/notify
 */
export async function POST(req: NextRequest) {
  const config = getSnapScanConfig();
  if (!config) {
    return NextResponse.json({ error: 'SnapScan not configured' }, { status: 503 });
  }

  if (!verifySnapScanWebhookAuth(req.headers, config.webhookAuthKey)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const merchantReference = String(
    body.merchantReference ||
      body.merchant_reference ||
      body.id ||
      body.reference ||
      body.uid ||
      ''
  ).trim();

  // SnapScan often uses our order number as the QR `id` / merchant reference
  const orderNumber = merchantReference.match(/^KKL-\d{4}-\d{6}$/)
    ? merchantReference
    : String(body.orderNumber || body.order || '').trim();

  if (!orderNumber || !/^KKL-\d{4}-\d{6}$/.test(orderNumber)) {
    return NextResponse.json({ error: 'Unknown reference' }, { status: 404 });
  }

  const status = String(body.status || body.paymentStatus || '').toLowerCase();

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: true, payments: true },
  });
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  const eventClass = classifyPaymentEvent(status, body.success === false ? 'failed' : '');
  const isComplete = eventClass === 'complete';
  const isFailed = eventClass === 'failed';
  const amountConfirmed = parseSnapScanAmountZar(body, order.totalAmount) ?? NaN;

  if (isComplete) {
    if (
      !Number.isFinite(amountConfirmed) ||
      Math.abs(amountConfirmed - order.totalAmount) > PAYFAST_AMOUNT_TOLERANCE
    ) {
      console.error('SnapScan webhook: amount mismatch', {
        expected: order.totalAmount,
        got: amountConfirmed,
        order: orderNumber,
      });
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) =>
      applyVerifiedPaymentComplete(tx, order, {
        provider: 'SNAPSCAN',
        transactionReference: String(body.id || body.paymentId || merchantReference || '') || null,
        amountConfirmed,
        metadata: body,
      })
    );

    await notifyOrderPaid(order.id, result);

    try {
      await createAuditLog({
        userId: null,
        action: 'SNAPSCAN_PAYMENT_COMPLETE',
        entityType: 'Order',
        entityId: order.id,
        newValue: { result, orderNumber },
        ipAddress: req.headers.get('x-forwarded-for') || null,
        userAgent: req.headers.get('user-agent') || null,
      });
    } catch {
      // best-effort
    }

    return NextResponse.json({ ok: true, result });
  }

  if (isFailed && order.paymentStatus === PaymentStatus.PENDING) {
    const result = await prisma.$transaction(async (tx) =>
      applyVerifiedPaymentFailure(tx, order, {
        provider: 'SNAPSCAN',
        metadata: body,
      })
    );
    return NextResponse.json({ ok: true, result });
  }

  return NextResponse.json({ ok: true, ignored: true, status: order.paymentStatus });
}
