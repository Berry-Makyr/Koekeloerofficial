import { safeEqualString } from '@/lib/security';
import { isLivePaymentAllowed } from '@/lib/payments/live-mode';
import { getSiteUrl } from '@/lib/payments/site-url';
import type { CreateCheckoutInput, CreateCheckoutResult } from '@/lib/payments/types';

export type SnapScanConfig = {
  snapCode: string;
  apiKey: string;
  webhookAuthKey: string;
};

export function getSnapScanConfig(): SnapScanConfig | null {
  const snapCode = process.env.SNAPSCAN_SNAP_CODE?.trim();
  const apiKey = process.env.SNAPSCAN_API_KEY?.trim();
  // SnapScan has no sandbox: every configured snap code takes real money.
  if (!snapCode || !apiKey || !isLivePaymentAllowed()) return null;
  return {
    snapCode,
    apiKey,
    webhookAuthKey: process.env.SNAPSCAN_WEBHOOK_AUTH_KEY?.trim() || '',
  };
}

/** Amount in cents for SnapScan QR query params. */
function toCents(amountZar: number): number {
  return Math.round(Number(amountZar.toFixed(2)) * 100);
}

export function buildSnapScanQrUrls(input: {
  snapCode: string;
  merchantReference: string;
  amountZar: number;
}): { deepLinkUrl: string; qrImageUrl: string } {
  const cents = toCents(input.amountZar);
  const params = new URLSearchParams({
    id: input.merchantReference,
    amount: String(cents),
    strict: 'true',
    snap_code_size: '300',
  });
  const deepLinkUrl = `https://pos.snapscan.io/qr/${encodeURIComponent(input.snapCode)}?${params.toString()}`;
  const qrImageUrl = `https://pos.snapscan.io/qr/${encodeURIComponent(input.snapCode)}.svg?${params.toString()}`;
  return { deepLinkUrl, qrImageUrl };
}

export async function createSnapScanCheckout(
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  const config = getSnapScanConfig();
  if (!config) throw new Error('SnapScan is not configured.');

  const { deepLinkUrl, qrImageUrl } = buildSnapScanQrUrls({
    snapCode: config.snapCode,
    merchantReference: input.orderNumber,
    amountZar: input.amount,
  });

  const siteUrl = getSiteUrl();
  const returnHint = `${siteUrl}/checkout/return?order=${encodeURIComponent(input.orderNumber)}&st=${encodeURIComponent(input.statusToken)}`;

  return {
    provider: 'SNAPSCAN',
    redirect: {
      type: 'qr',
      qrImageUrl,
      deepLinkUrl,
      instructions:
        'Open the SnapScan app and scan this code (or tap Open SnapScan on mobile). After paying, return here. We confirm payment from SnapScan, not from this page alone.',
    },
    metadata: {
      returnHint,
      amountCents: toCents(input.amount),
    },
  };
}

export function verifySnapScanWebhookAuth(
  headers: { get(name: string): string | null },
  webhookAuthKey: string
): boolean {
  const expected = webhookAuthKey.trim();
  if (!expected) return false;

  const auth =
    headers.get('authorization') ||
    headers.get('x-snapscan-auth') ||
    headers.get('x-webhook-auth') ||
    '';

  const bearer = auth.replace(/^Bearer\s+/i, '').trim();
  const raw = auth.trim();
  if (!bearer && !raw) return false;
  return safeEqualString(bearer, expected) || safeEqualString(raw, expected);
}

/** Optional status poll against SnapScan merchant API (Basic auth, API key as username). */
export async function fetchSnapScanPaymentByMerchantReference(
  merchantReference: string
): Promise<{ found: boolean; status?: string; amountCents?: number; id?: string } | null> {
  const config = getSnapScanConfig();
  if (!config) return null;

  const url = new URL('https://pos.snapscan.io/merchant/api/v1/payments');
  url.searchParams.set('merchantReference', merchantReference);
  url.searchParams.set('per_page', '5');

  const basic = Buffer.from(`${config.apiKey}:`).toString('base64');
  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Basic ${basic}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!res.ok) return null;

  const data = (await res.json()) as
    | Array<{ id?: string; status?: string; totalAmount?: number; merchantReference?: string }>
    | { data?: Array<{ id?: string; status?: string; totalAmount?: number; merchantReference?: string }> };

  const list = Array.isArray(data) ? data : data.data || [];
  const match =
    list.find((p) => p.merchantReference === merchantReference) || list[0] || null;
  if (!match) return { found: false };

  return {
    found: true,
    id: match.id,
    status: match.status,
    amountCents: match.totalAmount,
  };
}
