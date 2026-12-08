import { createHash, timingSafeEqual } from 'crypto';

/**
 * Shared secret helpers — refuse to boot auth with known defaults in production.
 */

const INSECURE_JWT_FALLBACKS = [
  'koekeloer_admin_secure_secret_key_2026',
  'koekeloer_production_secret_key_change_in_env_2026',
  'koekeloer_super_secure_production_secret_key_2026_xyz',
];

export function resolveJwtSecret(
  envValue: string | undefined,
  label: string,
  devFallback: string
): Uint8Array {
  const isProd = process.env.NODE_ENV === 'production';
  const value = (envValue || '').trim();

  if (isProd) {
    if (!value || INSECURE_JWT_FALLBACKS.includes(value) || value.length < 32) {
      throw new Error(
        `[security] ${label} must be set to a strong random secret (32+ chars) in production.`
      );
    }
    return new TextEncoder().encode(value);
  }

  return new TextEncoder().encode(value || devFallback);
}

export function safeEqualString(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function isSafeInternalPath(path: string | null | undefined, allowPrefix: string): boolean {
  if (!path || typeof path !== 'string') return false;
  if (!path.startsWith('/')) return false;
  if (path.startsWith('//') || path.includes('\\') || path.includes('://')) return false;
  if (path.includes('..')) return false;
  return path === allowPrefix || path.startsWith(`${allowPrefix}/`);
}
