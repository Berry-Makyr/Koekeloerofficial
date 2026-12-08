import assert from 'node:assert/strict';
import test from 'node:test';
import { getPayFastConfig } from '../lib/payfast.ts';
import { getSnapScanConfig } from '../lib/payments/providers/snapscan.ts';
import { getPaymentSetupStatus } from '../lib/payments/registry.ts';
import { shouldRestockOnRefund } from '../lib/order-lifecycle.ts';
import { defaultThemeConfig, themeRootStyleTag } from '../lib/theme-config.ts';

test('theme style tag cannot be broken out of by saved theme values', () => {
  const base = defaultThemeConfig();
  const hostile = {
    ...base,
    shadows: { ...base.shadows, card: '0 0 0 rgb(</style><img src=x onerror=alert`1`>)' },
    colorBackground: '#ffffff',
    fontDisplay: "X</style><script>alert(1)</script>",
  };
  const css = themeRootStyleTag(hostile as never);
  assert.equal(css.includes('<'), false);
  assert.equal(css.includes(base.shadows.card), true);
});

const ENV_KEYS = [
  'VERCEL_ENV',
  'PAYFAST_MERCHANT_ID',
  'PAYFAST_MERCHANT_KEY',
  'PAYFAST_SANDBOX',
  'SNAPSCAN_SNAP_CODE',
  'SNAPSCAN_API_KEY',
  'NEXT_PUBLIC_SITE_URL',
];

const SITE = { NEXT_PUBLIC_SITE_URL: 'https://koekeloer.co.za' };

function withEnv(values: Record<string, string | undefined>, fn: () => void) {
  const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined) process.env[key] = value;
    }
    fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const PAYFAST_KEYS = { PAYFAST_MERCHANT_ID: '10000100', PAYFAST_MERCHANT_KEY: 'key' };

test('live PayFast keys are ignored outside Vercel production', () => {
  for (const env of [undefined, 'preview', 'development']) {
    withEnv({ ...PAYFAST_KEYS, ...SITE, PAYFAST_SANDBOX: 'false', VERCEL_ENV: env }, () => {
      assert.equal(getPayFastConfig(), null);
      assert.equal(getPaymentSetupStatus().payfast.liveBlocked, true);
    });
  }
});

test('live PayFast works on Vercel production with a public site URL', () => {
  withEnv({ ...PAYFAST_KEYS, ...SITE, PAYFAST_SANDBOX: 'false', VERCEL_ENV: 'production' }, () => {
    assert.equal(getPayFastConfig()?.sandbox, false);
    assert.equal(getPayFastConfig()?.siteUrl, SITE.NEXT_PUBLIC_SITE_URL);
    assert.equal(getPaymentSetupStatus().payfast.liveBlocked, false);
  });
});

test('live PayFast on production is blocked until NEXT_PUBLIC_SITE_URL is set', () => {
  withEnv({ ...PAYFAST_KEYS, PAYFAST_SANDBOX: 'false', VERCEL_ENV: 'production' }, () => {
    assert.equal(getPayFastConfig(), null);
    const status = getPaymentSetupStatus();
    assert.equal(status.payfast.liveBlocked, true);
    assert.match(status.liveBlockReason || '', /NEXT_PUBLIC_SITE_URL/);
  });
});

test('sandbox PayFast still works locally and on previews', () => {
  withEnv({ ...PAYFAST_KEYS, VERCEL_ENV: 'preview' }, () => {
    assert.equal(getPayFastConfig()?.sandbox, true);
  });
  withEnv({ ...PAYFAST_KEYS }, () => {
    assert.equal(getPayFastConfig()?.sandbox, true);
  });
});

test('SnapScan has no sandbox, so it only runs on production', () => {
  const keys = { SNAPSCAN_SNAP_CODE: 'code', SNAPSCAN_API_KEY: 'key' };
  withEnv({ ...keys, VERCEL_ENV: 'preview' }, () => {
    assert.equal(getSnapScanConfig(), null);
  });
  withEnv({ ...keys, ...SITE, VERCEL_ENV: 'production' }, () => {
    assert.notEqual(getSnapScanConfig(), null);
  });
});

test('refund restocks only on a confirmed full refund without a stock shortage', () => {
  assert.equal(
    shouldRestockOnRefund({ refundStatus: 'REFUNDED', restockRequested: true, internalNotes: null }),
    true
  );
  assert.equal(
    shouldRestockOnRefund({ refundStatus: 'REFUNDED', restockRequested: false, internalNotes: null }),
    false
  );
  assert.equal(
    shouldRestockOnRefund({
      refundStatus: 'PARTIALLY_REFUNDED',
      restockRequested: true,
      internalNotes: null,
    }),
    false
  );
  assert.equal(
    shouldRestockOnRefund({
      refundStatus: 'REFUNDED',
      restockRequested: true,
      internalNotes: 'LATE_PAYFAST_COMPLETE stock shortage (2026-01-01): Insufficient stock',
    }),
    false
  );
});
