import net from 'net';

/**
 * Official PayFast ITN source ranges from
 * https://developers.payfast.co.za/docs (Ports and IP addresses).
 * Do not invent extra ranges — update only from PayFast docs.
 */
export const PAYFAST_ITN_CIDRS = [
  '197.97.145.144/28',
  '41.74.179.192/27',
  '102.216.36.0/28',
  '102.216.36.128/28',
] as const;

export const PAYFAST_ITN_SINGLE_IPS = ['144.126.193.139'] as const;

/** Hostnames PayFast lists for domain validation in their ITN sample. */
export const PAYFAST_ITN_HOSTS = [
  'www.payfast.co.za',
  'sandbox.payfast.co.za',
  'w1w.payfast.co.za',
  'w2w.payfast.co.za',
] as const;

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0]! << 24) >>> 0) + (parts[1]! << 16) + (parts[2]! << 8) + parts[3]!;
}

function isIpv4InCidr(ip: string, cidr: string): boolean {
  const [base, bitsRaw] = cidr.split('/');
  const bits = Number(bitsRaw);
  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(base || '');
  if (ipInt == null || baseInt == null || !Number.isInteger(bits) || bits < 0 || bits > 32) {
    return false;
  }
  if (bits === 0) return true;
  const mask = bits === 32 ? 0xffffffff : (~((1 << (32 - bits)) - 1)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPayFastDocumentedIp(ip: string): boolean {
  const cleaned = ip.trim().replace(/^::ffff:/i, '');
  if (!net.isIP(cleaned)) return false;
  if (net.isIPv6(cleaned)) {
    // PayFast documents IPv4 ranges only.
    return false;
  }
  if ((PAYFAST_ITN_SINGLE_IPS as readonly string[]).includes(cleaned)) return true;
  return PAYFAST_ITN_CIDRS.some((cidr) => isIpv4InCidr(cleaned, cidr));
}

/**
 * Resolve client IP for webhook verification behind Vercel/proxies.
 * Uses the left-most x-forwarded-for hop (client / edge source).
 */
export function getRequestIp(req: {
  headers: { get(name: string): string | null };
}): string | null {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.replace(/^::ffff:/i, '');
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.replace(/^::ffff:/i, '');
  return null;
}
