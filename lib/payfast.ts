import crypto from 'crypto';
import { getRequestIp, isPayFastDocumentedIp } from '@/lib/payfast-ip';
import { isLivePaymentAllowed } from '@/lib/payments/live-mode';
import { getSiteUrl } from '@/lib/payments/site-url';

export type PayFastConfig = {
  merchantId: string;
  merchantKey: string;
  passphrase: string;
  sandbox: boolean;
  siteUrl: string;
};

/** Official PayFast sample uses abs(diff) > 0.01 for amount_gross checks. */
export const PAYFAST_AMOUNT_TOLERANCE = 0.01;

/**
 * PayFast credentials required for live checkout.
 * Merchant Key is intentionally included in the signed form POST (PayFast design) —
 * it must never be exposed as NEXT_PUBLIC_* or used for API auth by itself.
 */
export function getPayFastConfig(): PayFastConfig | null {
  const merchantId = process.env.PAYFAST_MERCHANT_ID?.trim();
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY?.trim();
  if (!merchantId || !merchantKey) return null;

  const sandbox = process.env.PAYFAST_SANDBOX !== 'false';
  if (!sandbox && !isLivePaymentAllowed()) return null;

  return {
    merchantId,
    merchantKey,
    passphrase: process.env.PAYFAST_PASSPHRASE?.trim() || '',
    sandbox,
    siteUrl: getSiteUrl(),
  };
}

/** True when production (Vercel) or explicit flag must not accept unpaid PENDING_PROVIDER orders. */
export function isPayFastRequired(): boolean {
  if (process.env.PAYFAST_REQUIRE === 'true') return true;
  if (process.env.PAYFAST_REQUIRE === 'false') return false;
  return process.env.VERCEL_ENV === 'production';
}

export function amountsMatchPayFast(expected: number, received: number): boolean {
  return Math.abs(Number(expected.toFixed(2)) - Number(received.toFixed(2))) <= PAYFAST_AMOUNT_TOLERANCE;
}

/**
 * ITN source check using documented CIDRs.
 * Live: required. Sandbox: warn-only unless PAYFAST_ENFORCE_IP=true.
 * Set PAYFAST_SKIP_IP_CHECK=true only for local tunnel debugging.
 */
export function verifyPayFastItnSourceIp(
  req: { headers: { get(name: string): string | null } },
  sandbox: boolean
): { ok: boolean; ip: string | null; enforced: boolean } {
  if (process.env.PAYFAST_SKIP_IP_CHECK === 'true') {
    return { ok: true, ip: getRequestIp(req), enforced: false };
  }

  const ip = getRequestIp(req);
  const listed = ip ? isPayFastDocumentedIp(ip) : false;
  const enforce =
    process.env.PAYFAST_ENFORCE_IP === 'true' || (!sandbox && process.env.PAYFAST_ENFORCE_IP !== 'false');

  if (!enforce) {
    if (ip && !listed) {
      console.warn('PayFast ITN: source IP not in documented ranges (sandbox/relaxed)', ip);
    }
    return { ok: true, ip, enforced: false };
  }

  return { ok: Boolean(ip && listed), ip, enforced: true };
}

export function getPayFastProcessUrl(sandbox: boolean): string {
  return sandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';
}

/**
 * Match PHP urlencode() — PayFast rebuilds the signature string with PHP.
 * encodeURIComponent alone is NOT equivalent (spaces, ~, !, ', (, ), *).
 */
export function pfEncode(value: string): string {
  return encodeURIComponent(String(value).trim())
    .replace(/%20/g, '+')
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\*/g, '%2A')
    .replace(/~/g, '%7E')
    .replace(/%[0-9a-f]{2}/gi, (hex) => hex.toUpperCase());
}

/**
 * Checkout signatures must use PayFast attribute order (object insertion order),
 * NOT alphabetical sort (that is for the REST API only).
 */
export function generatePayFastSignature(
  data: Record<string, string>,
  passphrase = ''
): string {
  const paramString = Object.keys(data)
    .filter((key) => {
      if (key === 'signature') return false;
      const val = data[key];
      return val !== '' && val != null;
    })
    .map((key) => `${key}=${pfEncode(String(data[key]))}`)
    .join('&');

  const withPass = passphrase.trim()
    ? `${paramString}&passphrase=${pfEncode(passphrase.trim())}`
    : paramString;

  return crypto.createHash('md5').update(withPass).digest('hex');
}

/**
 * ITN signature check — PayFast's PHP sample builds the param string from posted
 * fields in order and STOPS when it reaches `signature` (fields after are ignored).
 */
export function verifyPayFastItnSignature(
  orderedEntries: Array<[string, string]>,
  receivedSignature: string,
  passphrase = ''
): boolean {
  if (!receivedSignature) return false;

  const parts: string[] = [];
  for (const [key, val] of orderedEntries) {
    if (key === 'signature') break;
    parts.push(`${key}=${pfEncode(val)}`);
  }

  let paramString = parts.join('&');
  if (passphrase.trim()) {
    paramString += `&passphrase=${pfEncode(passphrase.trim())}`;
  }

  const expected = crypto.createHash('md5').update(paramString).digest('hex');
  return timingSafeEqualHex(expected, receivedSignature.toLowerCase());
}

export function verifyPayFastSignature(
  data: Record<string, string>,
  passphrase = ''
): boolean {
  const received = (data.signature || '').toLowerCase();
  if (!received) return false;
  const { signature: _ignored, ...rest } = data;
  const expected = generatePayFastSignature(rest, passphrase);
  return timingSafeEqualHex(expected, received);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export type PayFastCheckoutFields = Record<string, string>;

export function buildPayFastPaymentFields(input: {
  config: PayFastConfig;
  orderNumber: string;
  amount: number;
  itemName: string;
  customerEmail: string;
  customerName: string;
  statusToken?: string;
}): PayFastCheckoutFields {
  const { config, orderNumber, amount, itemName, customerEmail, customerName, statusToken } =
    input;
  const nameParts = customerName.trim().split(/\s+/);
  const firstName = nameParts[0] || 'Customer';
  const lastName = nameParts.slice(1).join(' ') || 'Koekeloer';

  // Build query strings without pre-encoding — PayFast/signature encode once.
  let returnUrl = `${config.siteUrl}/checkout/return?order=${orderNumber}`;
  let cancelUrl = `${config.siteUrl}/checkout/cancel?order=${orderNumber}`;
  if (statusToken) {
    returnUrl += `&st=${statusToken}`;
    cancelUrl += `&st=${statusToken}`;
  }

  // Key order must match PayFast attribute description order.
  const fields: PayFastCheckoutFields = {
    merchant_id: config.merchantId,
    merchant_key: config.merchantKey,
    return_url: returnUrl,
    cancel_url: cancelUrl,
    notify_url: `${config.siteUrl}/api/payments/payfast/notify`,
    name_first: firstName.slice(0, 100),
    name_last: lastName.slice(0, 100),
    email_address: customerEmail.trim().toLowerCase().slice(0, 100),
    m_payment_id: orderNumber,
    amount: amount.toFixed(2),
    item_name: itemName.slice(0, 100),
    item_description: `Koekeloer order ${orderNumber}`.slice(0, 255),
  };

  fields.signature = generatePayFastSignature(fields, config.passphrase);
  return fields;
}

/**
 * Confirm ITN with PayFast server (required by PayFast docs).
 * Prefer forwarding the raw body PayFast posted.
 */
/**
 * Confirm ITN with PayFast server (required by PayFast docs — check 4).
 * Prefer forwarding the raw body PayFast posted (application/x-www-form-urlencoded).
 */
export async function confirmPayFastItn(
  sandbox: boolean,
  payload: Record<string, string> | string
): Promise<boolean> {
  const host = sandbox ? 'sandbox.payfast.co.za' : 'www.payfast.co.za';
  const body =
    typeof payload === 'string'
      ? payload
      : Object.keys(payload)
          .map((key) => `${key}=${pfEncode(String(payload[key] ?? ''))}`)
          .join('&');

  const res = await fetch(`https://${host}/eng/query/validate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      // PayFast PHP sample clears User-Agent; keep a minimal identifiable agent for Vercel egress.
      'User-Agent': 'Koekeloer-PayFast-ITN/1.0',
    },
    body,
    cache: 'no-store',
  });

  const text = (await res.text()).trim();
  return text === 'VALID';
}
