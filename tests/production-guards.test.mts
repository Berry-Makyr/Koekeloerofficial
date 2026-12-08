import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyPaymentEvent, parseSnapScanAmountZar } from '../lib/payments/webhook-status.ts';
import { idempotencyDecision, toCustomerOrder } from '../lib/order-public.ts';
import { CheckoutOrderSchema } from '../lib/validators.ts';

test('incomplete status is not treated as paid', () => {
  assert.equal(classifyPaymentEvent('incomplete', ''), 'ignore');
  assert.equal(classifyPaymentEvent('cancelled', 'transaction.complete'), 'ignore');
  assert.equal(classifyPaymentEvent('complete', ''), 'complete');
  assert.equal(classifyPaymentEvent('', 'transaction.complete'), 'complete');
  assert.equal(classifyPaymentEvent('failed', ''), 'failed');
});

test('snapscan amount uses cents for totalAmount and rejects ambiguous amounts', () => {
  assert.equal(parseSnapScanAmountZar({ totalAmount: 15000 }, 150), 150);
  assert.equal(parseSnapScanAmountZar({ totalAmount: 150 }, 150), 1.5);
  assert.equal(parseSnapScanAmountZar({ amount: 150 }, 150), 150);
  assert.equal(parseSnapScanAmountZar({ amount: 15000 }, 150), 150);
  assert.equal(parseSnapScanAmountZar({ amount: 999 }, 150), null);
});

test('customer order projection omits staff fields', () => {
  const view = toCustomerOrder({
    id: 'ord',
    orderNumber: 'KKL-2026-123456',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    paymentStatus: 'PAID',
    fulfillmentStatus: 'PROCESSING',
    deliveryMethod: 'COURIER_STANDARD',
    subtotal: 100,
    discountAmount: 0,
    shippingAmount: 10,
    totalAmount: 110,
    items: [
      {
        id: 'item',
        productNameSnapshot: 'Bowl',
        variantTitleSnapshot: null,
        unitPriceSnapshot: 100,
        quantity: 1,
        totalPriceSnapshot: 100,
        imageUrlSnapshot: null,
      },
    ],
  });
  assert.equal(view.orderNumber, 'KKL-2026-123456');
  assert.equal(Object.hasOwn(view, 'internalNotes'), false);
  assert.equal(Object.hasOwn(view, 'payments'), false);
  assert.equal(view.items.length, 1);
});

test('idempotency reuses only a pending order for the same email', () => {
  assert.equal(idempotencyDecision(null, 'a@b.co'), 'create');
  assert.equal(
    idempotencyDecision({ customerEmail: 'a@b.co', paymentStatus: 'PENDING' }, 'A@b.co'),
    'resume'
  );
  assert.equal(
    idempotencyDecision({ customerEmail: 'other@b.co', paymentStatus: 'PENDING' }, 'a@b.co'),
    'mismatch'
  );
  assert.equal(
    idempotencyDecision({ customerEmail: 'a@b.co', paymentStatus: 'PAID' }, 'a@b.co'),
    'consumed'
  );
});

test('checkout schema ignores client-supplied prices', () => {
  const parsed = CheckoutOrderSchema.parse({
    customerName: 'Test Buyer',
    customerEmail: 'buyer@example.com',
    customerPhone: '0780000000',
    deliveryMethod: 'PICKUP_GANSBAAI',
    items: [{ productId: 'p1', quantity: 1, unitPrice: 1, totalAmount: 1 }],
    totalAmount: 1,
    shippingFee: 0,
  });
  assert.equal('totalAmount' in parsed, false);
  assert.equal('unitPrice' in parsed.items[0], false);
  assert.equal(parsed.items[0].quantity, 1);
});
