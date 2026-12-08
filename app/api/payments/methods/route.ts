import { NextResponse } from 'next/server';
import {
  listPaymentTrustBadges,
  listPublicPaymentMethods,
} from '@/lib/payments/registry';

/** Public list of payment methods that are actually configured (env-gated). */
export async function GET() {
  const methods = listPublicPaymentMethods();
  return NextResponse.json(
    {
      methods,
      defaultMethod: methods[0]?.id ?? null,
      trustBadges: listPaymentTrustBadges(),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
