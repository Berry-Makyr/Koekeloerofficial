import { getPayFastConfig } from '@/lib/payfast';
import { getOzowConfig } from '@/lib/payments/providers/ozow';
import { getSnapScanConfig } from '@/lib/payments/providers/snapscan';
import { isLivePaymentAllowed, liveModeBlockReason } from '@/lib/payments/live-mode';
import type { PaymentMethodPublic, PaymentProviderId } from '@/lib/payments/types';

const METHOD_META: Record<PaymentProviderId, Omit<PaymentMethodPublic, 'id'>> = {
  PAYFAST: {
    label: 'PayFast',
    description: 'Card, Instant EFT and other SA methods via PayFast hosted checkout.',
    badges: ['Visa / Mastercard', 'Instant EFT'],
  },
  OZOW: {
    label: 'Ozow Instant EFT',
    description: 'Pay directly from your bank account with Ozow.',
    badges: ['Instant EFT'],
  },
  SNAPSCAN: {
    label: 'SnapScan',
    description: 'Scan a QR code with the SnapScan app to pay.',
    badges: ['QR / SnapScan app'],
  },
};

export function listConfiguredPaymentProviders(): PaymentProviderId[] {
  const ids: PaymentProviderId[] = [];
  if (getPayFastConfig()) ids.push('PAYFAST');
  if (getOzowConfig()) ids.push('OZOW');
  if (getSnapScanConfig()) ids.push('SNAPSCAN');
  return ids;
}

export function listPublicPaymentMethods(): PaymentMethodPublic[] {
  return listConfiguredPaymentProviders().map((id) => ({
    id,
    ...METHOD_META[id],
  }));
}

/** Footer / marketing badges — only what is actually wired. */
export function listPaymentTrustBadges(): string[] {
  const configured = new Set(listConfiguredPaymentProviders());
  const badges: string[] = [];
  if (configured.has('PAYFAST')) {
    badges.push('PayFast', 'Visa / Mastercard');
  }
  if (configured.has('OZOW')) badges.push('Ozow Instant EFT');
  if (configured.has('SNAPSCAN')) badges.push('SnapScan');
  if (badges.length === 0) badges.push('Secure checkout');
  return badges;
}

/** Names only. Never include secret values. */
export function getPaymentSetupStatus() {
  const missing = (names: string[]) => names.filter((name) => !process.env[name]?.trim());
  const liveAllowed = isLivePaymentAllowed();
  const payfastMissing = missing(['PAYFAST_MERCHANT_ID', 'PAYFAST_MERCHANT_KEY']);
  const ozowMissing = missing(['OZOW_CLIENT_ID', 'OZOW_CLIENT_SECRET', 'OZOW_SITE_CODE']);
  const snapscanMissing = missing(['SNAPSCAN_SNAP_CODE', 'SNAPSCAN_API_KEY']);
  const payfastSandbox = process.env.PAYFAST_SANDBOX !== 'false';
  const ozowStaging = process.env.OZOW_STAGING !== 'false';
  return {
    note: 'Payment credentials stay in server environment variables. This screen cannot show or save them.',
    deployment: process.env.VERCEL_ENV || 'local',
    liveBlockReason: liveModeBlockReason(),
    payfast: {
      configured: Boolean(getPayFastConfig()),
      sandbox: payfastSandbox,
      passphraseSet: Boolean(process.env.PAYFAST_PASSPHRASE?.trim()),
      liveBlocked: payfastMissing.length === 0 && !payfastSandbox && !liveAllowed,
      missing: payfastMissing,
    },
    ozow: {
      configured: Boolean(getOzowConfig()),
      staging: ozowStaging,
      webhookSecretSet: Boolean(process.env.OZOW_WEBHOOK_SECRET?.trim()),
      liveBlocked: ozowMissing.length === 0 && !ozowStaging && !liveAllowed,
      missing: ozowMissing,
    },
    snapscan: {
      configured: Boolean(getSnapScanConfig()),
      webhookAuthSet: Boolean(process.env.SNAPSCAN_WEBHOOK_AUTH_KEY?.trim()),
      liveBlocked: snapscanMissing.length === 0 && !liveAllowed,
      missing: snapscanMissing,
    },
  };
}

export function isPaymentProviderConfigured(id: PaymentProviderId): boolean {
  return listConfiguredPaymentProviders().includes(id);
}

/** At least one live provider must exist in production. */
export function isAnyPaymentProviderRequired(): boolean {
  if (process.env.PAYMENT_REQUIRE === 'true') return true;
  if (process.env.PAYMENT_REQUIRE === 'false') return false;
  // Legacy flag still honored
  if (process.env.PAYFAST_REQUIRE === 'true') return true;
  if (process.env.PAYFAST_REQUIRE === 'false') return false;
  return process.env.VERCEL_ENV === 'production';
}

export function resolveCheckoutProvider(
  requested: string | undefined | null
): PaymentProviderId | null {
  const configured = listConfiguredPaymentProviders();
  if (configured.length === 0) return null;

  const normalized = (requested || '').trim().toUpperCase() as PaymentProviderId;
  if (normalized && configured.includes(normalized)) return normalized;

  // Prefer PayFast when available (cards + EFT in one hop)
  if (configured.includes('PAYFAST')) return 'PAYFAST';
  return configured[0];
}
