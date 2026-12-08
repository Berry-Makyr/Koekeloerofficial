import { isLivePaymentAllowed } from '@/lib/payments/live-mode';
import { getSiteUrl } from '@/lib/payments/site-url';
import type { CreateCheckoutInput, CreateCheckoutResult } from '@/lib/payments/types';

export type OzowConfig = {
  clientId: string;
  clientSecret: string;
  siteCode: string;
  webhookSecret: string;
  staging: boolean;
  baseUrl: string;
};

export function getOzowConfig(): OzowConfig | null {
  const clientId = process.env.OZOW_CLIENT_ID?.trim();
  const clientSecret = process.env.OZOW_CLIENT_SECRET?.trim();
  const siteCode = process.env.OZOW_SITE_CODE?.trim();
  if (!clientId || !clientSecret || !siteCode) return null;

  const staging = process.env.OZOW_STAGING !== 'false';
  if (!staging && !isLivePaymentAllowed()) return null;
  return {
    clientId,
    clientSecret,
    siteCode,
    webhookSecret: process.env.OZOW_WEBHOOK_SECRET?.trim() || '',
    staging,
    baseUrl: staging ? 'https://stagingone.ozow.com/v1' : 'https://one.ozow.com/v1',
  };
}

async function getOzowAccessToken(config: OzowConfig): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: 'payments',
  });

  const res = await fetch(`${config.baseUrl}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body,
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Ozow token failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token?: string; accessToken?: string };
  const token = data.access_token || data.accessToken;
  if (!token) throw new Error('Ozow token response missing access_token');
  return token;
}

export async function createOzowCheckout(
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  const config = getOzowConfig();
  if (!config) throw new Error('Ozow is not configured.');

  const siteUrl = getSiteUrl();
  const token = await getOzowAccessToken(config);
  const returnUrl = `${siteUrl}/checkout/return?order=${encodeURIComponent(input.orderNumber)}&st=${encodeURIComponent(input.statusToken)}`;
  const notifyUrl = `${siteUrl}/api/payments/ozow/notify`;

  const payload = {
    siteCode: config.siteCode,
    region: 'ZA',
    amount: {
      currency: 'ZAR',
      value: Number(input.amount.toFixed(2)),
    },
    merchantReference: input.orderNumber,
    beneficiaryReference: input.orderNumber.replace(/[^A-Za-z0-9]/g, '').slice(0, 20),
    payerReference: input.orderNumber,
    returnUrl,
    notifyUrl,
    payer: {
      id: input.customerEmail.slice(0, 64),
      name: input.customerName.slice(0, 100),
    },
  };

  const res = await fetch(`${config.baseUrl}/payments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Ozow payment create failed (${res.status}): ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    id?: string;
    redirectUrl?: string;
    links?: { redirect?: string };
  };

  const redirectUrl = data.redirectUrl || data.links?.redirect;
  if (!redirectUrl) {
    throw new Error('Ozow payment create did not return a redirectUrl');
  }

  return {
    provider: 'OZOW',
    providerPaymentId: data.id || null,
    redirect: { type: 'redirect', url: redirectUrl },
    metadata: { ozowPaymentId: data.id },
  };
}

/**
 * Verify Ozow One API (Svix) webhook signature.
 * Headers: svix-id, svix-timestamp, svix-signature
 * Secret is typically "whsec_…" — strip prefix and base64-decode for HMAC key.
 */
export async function verifyOzowWebhookSignature(
  rawBody: string,
  headers: { get(name: string): string | null },
  secret: string
): Promise<boolean> {
  if (!secret.trim()) return false;

  const svixId = headers.get('svix-id') || headers.get('webhook-id');
  const svixTimestamp = headers.get('svix-timestamp') || headers.get('webhook-timestamp');
  const svixSignature = headers.get('svix-signature') || headers.get('webhook-signature');
  if (!svixId || !svixTimestamp || !svixSignature) return false;

  const ts = Number(svixTimestamp);
  if (!Number.isFinite(ts)) return false;
  const skewMs = Math.abs(Date.now() - ts * 1000);
  if (skewMs > 5 * 60 * 1000) return false;

  const crypto = await import('crypto');
  const keyMaterial = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret;
  let key: Buffer;
  try {
    key = Buffer.from(keyMaterial, 'base64');
  } catch {
    key = Buffer.from(keyMaterial, 'utf8');
  }

  const signed = `${svixId}.${svixTimestamp}.${rawBody}`;
  const digest = crypto.createHmac('sha256', key).update(signed, 'utf8').digest('base64');
  const expected = `v1,${digest}`;

  const candidates = svixSignature.split(' ').flatMap((part) => {
    const trimmed = part.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('v1,')) return [trimmed];
    if (trimmed.startsWith('v1=')) return [`v1,${trimmed.slice(3)}`];
    return [`v1,${trimmed}`];
  });

  return candidates.some((c) => {
    try {
      return crypto.timingSafeEqual(Buffer.from(c), Buffer.from(expected));
    } catch {
      return c === expected;
    }
  });
}
