import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { PaymentStatus } from '@prisma/client';
import {
  applyVerifiedPaymentComplete,
  applyVerifiedPaymentFailure,
  notifyOrderPaid,
} from '@/lib/payment-confirm';
import { getOzowConfig, verifyOzowWebhookSignature } from '@/lib/payments/providers/ozow';
import { createAuditLog } from '@/lib/audit';
import { PAYFAST_AMOUNT_TOLERANCE } from '@/lib/payfast';
import { classifyPaymentEvent } from '@/lib/payments/webhook-status';

export const runtime = 'nodejs';

/**
 * Ozow One API webhook (Svix) / optional notifyUrl callback.
 * Marks PAID only after signature verification + amount check.
 */
export async function POST(req: NextRequest) {
  const config = getOzowConfig();
  if (!config) {
    return NextResponse.json({ error: 'Ozow not configured' }, { status: 503 });
  }

  const raw = await req.text();

  if (!config.webhookSecret) {
    console.error('Ozow webhook: OZOW_WEBHOOK_SECRET required');
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 });
  }

  const ok = await verifyOzowWebhookSignature(raw, req.headers, config.webhookSecret);
  if (!ok) {
    console.error('Ozow webhook: invalid signature');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Support both Svix-wrapped and flat notify payloads
  const data =
    (body.data as Record<string, unknown> | undefined) ||
    (body.payload as Record<string, unknown> | undefined) ||
    body;

  const eventType = String(
    body.type || body.event || data.eventType || data.status || ''
  ).toLowerCase();

  const merchantReference = String(
    data.merchantReference || data.merchant_reference || data.reference || ''
  ).trim();

  if (!merchantReference || !/^KKL-\d{4}-\d{6}$/.test(merchantReference)) {
    return NextResponse.json({ error: 'Unknown reference' }, { status: 404 });
  }

  const amountObj = data.amount as { value?: number | string } | undefined;
  const amountRaw =
    amountObj?.value ?? data.amountValue ?? data.amount ?? data.amountPaid ?? null;
  const amountConfirmed = amountRaw != null ? Number(amountRaw) : NaN;

  const statusHint = String(data.status || data.paymentStatus || '').toLowerCase();
  const eventClass = classifyPaymentEvent(statusHint, eventType);
  const isComplete = eventClass === 'complete';
  const isFailed = eventClass === 'failed';

  const order = await prisma.order.findUnique({
    where: { orderNumber: merchantReference },
    include: { items: true, payments: true },
  });
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  if (isComplete) {
    if (
      !Number.isFinite(amountConfirmed) ||
      Math.abs(amountConfirmed - order.totalAmount) > PAYFAST_AMOUNT_TOLERANCE
    ) {
      console.error('Ozow webhook: amount mismatch', {
        expected: order.totalAmount,
        got: amountConfirmed,
        order: merchantReference,
      });
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) =>
      applyVerifiedPaymentComplete(tx, order, {
        provider: 'OZOW',
        transactionReference: String(data.id || data.transactionId || data.paymentId || '') || null,
        amountConfirmed,
        metadata: body,
      })
    );

    await notifyOrderPaid(order.id, result);

    try {
      await createAuditLog({
        userId: null,
        action: 'OZOW_PAYMENT_COMPLETE',
        entityType: 'Order',
        entityId: order.id,
        newValue: { result, merchantReference },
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
        provider: 'OZOW',
        metadata: body,
      })
    );
    return NextResponse.json({ ok: true, result });
  }

  return NextResponse.json({ ok: true, ignored: true });
}
