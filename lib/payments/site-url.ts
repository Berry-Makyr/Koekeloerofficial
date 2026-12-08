/** Public site origin used for return / cancel / notify URLs. */
export function getSiteUrl(): string {
  const productionUrl =
    process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '';
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    productionUrl ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
    'http://localhost:3001';
  return raw.replace(/\/$/, '');
}
