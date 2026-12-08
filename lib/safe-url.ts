/**
 * URL / href hardening for storefront + admin-stored links.
 */

export function isSafeRelativePath(path: string | null | undefined): boolean {
  if (!path || typeof path !== 'string') return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/')) return false;
  if (trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('://')) return false;
  if (trimmed.includes('..')) return false;
  return true;
}

/** Customer post-login redirects — never send customers into /admin. */
export function isSafeCustomerRedirect(path: string | null | undefined): boolean {
  if (!isSafeRelativePath(path)) return false;
  const lower = path!.trim().toLowerCase();
  if (lower === '/admin' || lower.startsWith('/admin/')) return false;
  return true;
}

/**
 * Safe http(s) or same-origin relative links for <a href>.
 * Rejects javascript:, data:, vbscript:, etc.
 */
export function sanitizeHref(
  value: string | null | undefined,
  fallback = '/'
): string {
  if (!value || typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;

  if (isSafeRelativePath(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString();
    }
  } catch {
    // fall through
  }

  return fallback;
}

/** Images / CSS url() — relative paths or https (http allowed for legacy CDN). */
export function sanitizeMediaUrl(
  value: string | null | undefined,
  fallback = ''
): string {
  if (!value || typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;

  if (isSafeRelativePath(trimmed)) return trimmed;

  // Allow data:image for small admin paste previews only when clearly image/*
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)) {
    if (trimmed.length > 1_500_000) return fallback;
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.toString();
    }
  } catch {
    // fall through
  }

  return fallback;
}

export function assertSameOriginMutation(req: {
  headers: { get(name: string): string | null };
}): boolean {
  const secFetchSite = (req.headers.get('sec-fetch-site') || '').toLowerCase();
  if (secFetchSite === 'cross-site') return false;
  if (secFetchSite === 'same-origin' || secFetchSite === 'same-site' || secFetchSite === 'none') {
    return true;
  }

  const origin = req.headers.get('origin');
  if (!origin) {
    // Non-browser clients / older browsers — allow in development only
    return process.env.NODE_ENV !== 'production';
  }

  try {
    const host = req.headers.get('host');
    if (host && new URL(origin).host === host) return true;
  } catch {
    return false;
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (site && origin.replace(/\/$/, '') === site) return true;

  return false;
}
