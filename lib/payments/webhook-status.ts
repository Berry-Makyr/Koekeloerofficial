const COMPLETE = new Set([
  'complete',
  'completed',
  'success',
  'successful',
  'paid',
  'transaction.complete',
]);

const FAILED = new Set([
  'failed',
  'failure',
  'cancelled',
  'canceled',
  'abandoned',
  'expired',
  'error',
  'declined',
]);

export type PaymentEventClass = 'complete' | 'failed' | 'ignore';

/** Exact status tokens only. Substrings such as "incomplete" must not count as paid. */
export function classifyPaymentEvent(
  statusHint: string,
  eventType = ''
): PaymentEventClass {
  const status = statusHint.trim().toLowerCase();
  const event = eventType.trim().toLowerCase();
  const failed = FAILED.has(status) || FAILED.has(event);
  const complete = COMPLETE.has(status) || COMPLETE.has(event);
  if (complete && failed) return 'ignore';
  if (failed) return 'failed';
  if (complete) return 'complete';
  return 'ignore';
}

const AMOUNT_TOLERANCE = 0.05;

function near(a: number, total: number) {
  return Number.isFinite(a) && Math.abs(a - total) <= AMOUNT_TOLERANCE;
}

/**
 * SnapScan merchant webhooks send totalAmount in cents.
 * A bare `amount` field is accepted only when exactly one unit interpretation
 * matches the server order total.
 */
export function parseSnapScanAmountZar(
  body: Record<string, unknown>,
  orderTotal: number
): number | null {
  const centsRaw = body.totalAmount ?? body.amountInCents;
  if (centsRaw != null) {
    const n = Number(centsRaw);
    if (!Number.isFinite(n)) return null;
    return Math.round(n) / 100;
  }

  if (body.amount == null) return null;
  const n = Number(body.amount);
  if (!Number.isFinite(n)) return null;

  const asZar = n;
  const asCents = n / 100;
  const zarOk = near(asZar, orderTotal);
  const centsOk = near(asCents, orderTotal);
  if (zarOk && !centsOk) return asZar;
  if (centsOk && !zarOk) return asCents;
  return null;
}
