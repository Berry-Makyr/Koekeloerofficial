import { NextRequest, NextResponse } from 'next/server';
import { expireStalePendingOrders } from '@/lib/inventory';
import { safeEqualString } from '@/lib/security';

export const runtime = 'nodejs';

/**
 * Expire stale PENDING orders and release reserved stock (+ promo usedCount).
 * Protected by CRON_SECRET (Vercel Cron sends Authorization: Bearer …).
 * vercel.json schedules this once a day (Hobby). Checkout also expires stale
 * holds so stock is not stuck until the next cron run.
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization') || '';
  const secret = process.env.CRON_SECRET?.trim();
  const expected = secret ? `Bearer ${secret}` : '';
  if (!secret || !safeEqualString(auth, expected)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { scanned, released, cutoff } = await expireStalePendingOrders();
    return NextResponse.json({
      scanned,
      released,
      cutoff: cutoff.toISOString(),
    });
  } catch (error) {
    console.error('Expire pending orders error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
