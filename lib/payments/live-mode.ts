/**
 * Real-money credentials only run on the Vercel production deployment, and only
 * with an explicit public site URL. Preview builds and local dev must use
 * sandbox/staging so a throwaway URL can never take a live payment or receive its webhook.
 */
export function isLivePaymentAllowed(): boolean {
  return process.env.VERCEL_ENV === 'production' && Boolean(process.env.NEXT_PUBLIC_SITE_URL?.trim());
}

export function liveModeBlockReason(): string | null {
  if (process.env.VERCEL_ENV !== 'production') {
    return 'Live keys are ignored here; they only work on the production site';
  }
  if (!process.env.NEXT_PUBLIC_SITE_URL?.trim()) {
    return 'Live keys need NEXT_PUBLIC_SITE_URL set to the public HTTPS address';
  }
  return null;
}
