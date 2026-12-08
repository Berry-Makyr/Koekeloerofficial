import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { PaymentStatus, type Prisma } from '@prisma/client';
import {
  amountsMatchPayFast,
  confirmPayFastItn,
  getPayFastConfig,
  verifyPayFastItnSignature,
  verifyPayFastItnSourceIp,
} from '@/lib/payfast';
import {
  applyVerifiedPayFastComplete,
  notifyOrderPaid,
  applyVerifiedPayFastFailure,
} from '@/lib/payment-confirm';
import { createAuditLog } from '@/lib/audit';

export const runtime = 'nodejs';

/**
 * PayFast Instant Transaction Notification (ITN).
 * This is the ONLY path that may mark an order PAID from the payment provider.
 * Browser return/cancel URLs must never be treated as payment proof.
 *
 * Official checks (developers.payfast.co.za):
 * 1. MD5 signature
 * 2. Source IP / documented ranges
 * 3. amount_gross vs order total
 * 4. Server validate → VALID
 */
async function parsePayFastBody(req: NextRequest): Promise<{
  raw: string;
  data: Record<string, string>;
  ordered: Array<[string, string]>;
}> {
  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    // PayFast ITN is form-urlencoded; reject JSON to avoid forged alternate formats.
    throw new Error('UNSUPPORTED_CONTENT_TYPE');
  }

  const raw = await req.text();
  const params = new URLSearchParams(raw);
  const ordered: Array<[string, string]> = [];
  params.forEach((value, key) => {
    ordered.push([key, value]);
  });
  const data = Object.fromEntries(ordered);
  return { raw, data, ordered };
}

export async function POST(req: NextRequest) {
  try {
    const config = getPayFastConfig();
    if (!config) {
      return new NextResponse('PayFast not configured', { status: 503 });
    }

    let raw: string;
    let data: Record<string, string>;
    let ordered: Array<[string, string]>;
    try {
      ({ raw, data, ordered } = await parsePayFastBody(req));
    } catch {
      return new NextResponse('Unsupported content type', { status: 415 });
    }

    // Check 2 — documented PayFast IP ranges (enforced on live by default)
    const ipCheck = verifyPayFastItnSourceIp(req, config.sandbox);
    if (!ipCheck.ok) {
      console.error('PayFast ITN: rejected source IP', ipCheck.ip, data.m_payment_id);
      return new NextResponse('Invalid source', { status: 403 });
    }

    // Check 1 — local MD5 signature (passphrase salt when configured)
    const signatureOk = verifyPayFastItnSignature(
      ordered,
      data.signature || '',
      config.passphrase
    );

    // Check 4 — PayFast server confirmation (always required)
    const isValid = await confirmPayFastItn(config.sandbox, raw);

    if (!isValid) {
      console.error('PayFast ITN: validate endpoint rejected payload', data.m_payment_id);
      return new NextResponse('Invalid ITN', { status: 400 });
    }

    const relaxSignature =
      config.sandbox && process.env.PAYFAST_RELAX_SIGNATURE !== 'false';
    if (!signatureOk) {
      if (!relaxSignature) {
        console.error('PayFast ITN: signature failed', data.m_payment_id);
        return new NextResponse('Invalid signature', { status: 400 });
      }
      console.warn(
        'PayFast ITN: local signature mismatch but validate=VALID — accepting (sandbox)',
        data.m_payment_id
      );
    }

    if (data.merchant_id && data.merchant_id !== config.merchantId) {
      return new NextResponse('Merchant mismatch', { status: 400 });
    }

    const orderNumber = data.m_payment_id?.trim();
    if (!orderNumber) {
      return new NextResponse('Missing payment id', { status: 400 });
    }

    const paymentStatus = data.payment_status;
    const amountGross = Number.parseFloat(data.amount_gross || '0');
    const pfPaymentId = data.pf_payment_id?.trim() || null;

    // Idempotency by PayFast payment id (unique on Payment.transactionReference)
    if (pfPaymentId) {
      const existingPayment = await prisma.payment.findUnique({
        where: { transactionReference: pfPaymentId },
      });
      if (existingPayment?.status === PaymentStatus.PAID) {
        return new NextResponse('OK', { status: 200 });
      }
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true, payments: true },
    });

    if (!order) {
      console.error('PayFast ITN: order not found', orderNumber);
      return new NextResponse('Order not found', { status: 404 });
    }

    if (order.paymentStatus === PaymentStatus.PAID) {
      return new NextResponse('OK', { status: 200 });
    }

    // Check 3 — amount_gross must match order total
    if (!amountsMatchPayFast(order.totalAmount, amountGross)) {
      console.error('PayFast ITN: amount mismatch', {
        orderNumber,
        expected: order.totalAmount,
        received: amountGross,
      });
      return new NextResponse('Amount mismatch', { status: 400 });
    }

    if (paymentStatus === 'COMPLETE') {
      let result;
      try {
        result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          return applyVerifiedPayFastComplete(tx, order, {
            pfPaymentId,
            amountConfirmed: Number(amountGross.toFixed(2)),
            metadata: data,
          });
        });
      } catch (error) {
        // Duplicate pf_payment_id under concurrent ITNs
        const code =
          error && typeof error === 'object' && 'code' in error
            ? String((error as { code?: string }).code)
            : '';
        if (code === 'P2002') {
          return new NextResponse('OK', { status: 200 });
        }
        throw error;
      }

      try {
        await createAuditLog({
          userId: null,
          action: 'PAYFAST_ITN_COMPLETE',
          entityType: 'Order',
          entityId: order.id,
          newValue: {
            orderNumber,
            pfPaymentId,
            amountGross,
            result,
            sourceIp: ipCheck.ip,
          },
          ipAddress: ipCheck.ip,
          userAgent: req.headers.get('user-agent'),
        });
      } catch {
        // best-effort
      }

      await notifyOrderPaid(order.id, result);

      if (result.outcome === 'paid' && result.stockShortage) {
        console.error(
          'PayFast ITN: late COMPLETE with stock shortage — order paid, needs manual review',
          orderNumber
        );
      }
    } else if (paymentStatus === 'FAILED' || paymentStatus === 'CANCELLED') {
      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        return applyVerifiedPayFastFailure(tx, order, data);
      });

      try {
        await createAuditLog({
          userId: null,
          action: 'PAYFAST_ITN_FAILED',
          entityType: 'Order',
          entityId: order.id,
          newValue: {
            orderNumber,
            paymentStatus,
            pfPaymentId,
            result,
            sourceIp: ipCheck.ip,
          },
          ipAddress: ipCheck.ip,
          userAgent: req.headers.get('user-agent'),
        });
      } catch {
        // best-effort
      }
    } else {
      // Unknown / intermediate statuses — acknowledge without mutating paid state
      console.warn('PayFast ITN: unhandled payment_status', paymentStatus, orderNumber);
    }

    // Always 200 OK once verified so PayFast does not retry endlessly after business apply
    return new NextResponse('OK', { status: 200 });
  } catch (error) {
    console.error('PayFast ITN error:', error);
    return new NextResponse('Error', { status: 500 });
  }
}
