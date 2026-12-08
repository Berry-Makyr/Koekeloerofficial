import { DeliveryMethod } from '@prisma/client';
import prisma from '@/lib/prisma';
import { DELIVERY_OPTIONS } from '@/lib/delivery';
import { getSiteUrl } from '@/lib/payments/site-url';
import { formatZAR } from '@/lib/utils';
import { formatStoreHoursLines } from '@/lib/store-info';
import { getPersistedStoreSettings } from '@/lib/store-settings-server';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function deliveryLabel(method: DeliveryMethod): string {
  return DELIVERY_OPTIONS.find((option) => option.method === method)?.label ?? 'Delivery';
}

/**
 * Send via Resend. Missing credentials or a provider error must not throw —
 * payment webhooks and admin updates still succeed.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    console.info('Email skipped (RESEND_API_KEY or EMAIL_FROM unset):', input.subject);
    return false;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('Resend email failed:', res.status, body.slice(0, 500));
      return false;
    }
    return true;
  } catch (error) {
    console.error('Resend email error:', error);
    return false;
  }
}

export async function sendOrderPaidEmail(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.paymentStatus !== 'PAID' || !order.customerEmail) return;

    const lines = order.items.map((item) => {
      const name = item.variantTitleSnapshot
        ? `${item.productNameSnapshot} (${item.variantTitleSnapshot})`
        : item.productNameSnapshot;
      return `${item.quantity} × ${name}: ${formatZAR(item.unitPriceSnapshot * item.quantity)}`;
    });
    const delivery = deliveryLabel(order.deliveryMethod);
    const subject = `Payment confirmed: order ${order.orderNumber}`;
    const text = [
      `Hi ${order.customerName},`,
      '',
      `We have received payment for order ${order.orderNumber}.`,
      '',
      ...lines,
      '',
      `Delivery: ${delivery}`,
      `Total: ${formatZAR(order.totalAmount)}`,
      '',
      'We will email you again when the order ships, or when a Gansbaai collection is ready.',
      '',
      'Koekeloer',
    ].join('\n');

    const itemHtml = order.items
      .map((item) => {
        const name = item.variantTitleSnapshot
          ? `${item.productNameSnapshot} (${item.variantTitleSnapshot})`
          : item.productNameSnapshot;
        return `<li>${escapeHtml(String(item.quantity))} × ${escapeHtml(name)}: ${escapeHtml(
          formatZAR(item.unitPriceSnapshot * item.quantity)
        )}</li>`;
      })
      .join('');

    const html = `
      <p>Hi ${escapeHtml(order.customerName)},</p>
      <p>We have received payment for order <strong>${escapeHtml(order.orderNumber)}</strong>.</p>
      <ul>${itemHtml}</ul>
      <p>Delivery: ${escapeHtml(delivery)}<br/>Total: ${escapeHtml(formatZAR(order.totalAmount))}</p>
      <p>We will email you again when the order ships, or when a Gansbaai collection is ready.</p>
      <p>Koekeloer</p>
    `;

    await sendEmail({ to: order.customerEmail, subject, html, text });
  } catch (error) {
    console.error('Order paid email failed:', error);
  }
}

export async function sendOrderShippedEmail(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || !order.customerEmail) return;
    if (order.fulfillmentStatus !== 'SHIPPED' && order.fulfillmentStatus !== 'DELIVERED') return;

    const tracking = [
      order.courierName ? `Courier: ${order.courierName}` : '',
      order.trackingNumber ? `Tracking number: ${order.trackingNumber}` : '',
      order.trackingUrl ? `Track: ${order.trackingUrl}` : '',
    ].filter(Boolean);

    const subject = `Your Koekeloer order ${order.orderNumber} has shipped`;
    const text = [
      `Hi ${order.customerName},`,
      '',
      `Order ${order.orderNumber} is on its way.`,
      ...tracking,
      '',
      'Koekeloer',
    ].join('\n');

    const html = `
      <p>Hi ${escapeHtml(order.customerName)},</p>
      <p>Order <strong>${escapeHtml(order.orderNumber)}</strong> is on its way.</p>
      ${
        tracking.length
          ? `<p>${tracking.map((line) => escapeHtml(line)).join('<br/>')}</p>`
          : ''
      }
      <p>Koekeloer</p>
    `;

    await sendEmail({ to: order.customerEmail, subject, html, text });
  } catch (error) {
    console.error('Order shipped email failed:', error);
  }
}

/** Staff alert for an online payment. ORDER_NOTIFY_EMAIL may hold a comma-separated list. */
export async function sendStaffOrderPaidAlert(
  orderId: string,
  opts: { stockShortage?: boolean } = {}
): Promise<void> {
  try {
    const settings = await getPersistedStoreSettings();
    const recipients = (process.env.ORDER_NOTIFY_EMAIL?.trim() || settings.contact.email)
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (recipients.length === 0) return;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.paymentStatus !== 'PAID') return;

    const lines = order.items.map((item) => {
      const name = item.variantTitleSnapshot
        ? `${item.productNameSnapshot} (${item.variantTitleSnapshot})`
        : item.productNameSnapshot;
      return `${item.quantity} × ${name}`;
    });
    const delivery = deliveryLabel(order.deliveryMethod);
    const adminUrl = `${getSiteUrl()}/admin`;
    const warning = opts.stockShortage
      ? 'WARNING: payment arrived after the stock hold expired and some items are no longer in stock. Contact the customer or refund.'
      : '';
    const subject = `${opts.stockShortage ? 'ACTION NEEDED: ' : ''}New paid order ${order.orderNumber} · ${formatZAR(order.totalAmount)}`;
    const text = [
      ...(warning ? [warning, ''] : []),
      `Order ${order.orderNumber} is paid.`,
      `Customer: ${order.customerName} · ${order.customerEmail} · ${order.customerPhone}`,
      `Delivery: ${delivery}`,
      '',
      ...lines,
      '',
      `Total: ${formatZAR(order.totalAmount)}`,
      `Open admin: ${adminUrl}`,
    ].join('\n');

    const html = `
      ${warning ? `<p><strong>${escapeHtml(warning)}</strong></p>` : ''}
      <p>Order <strong>${escapeHtml(order.orderNumber)}</strong> is paid.</p>
      <p>Customer: ${escapeHtml(order.customerName)} · ${escapeHtml(order.customerEmail)} · ${escapeHtml(order.customerPhone)}<br/>
      Delivery: ${escapeHtml(delivery)}</p>
      <ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>
      <p>Total: ${escapeHtml(formatZAR(order.totalAmount))}</p>
      <p><a href="${escapeHtml(adminUrl)}">Open admin</a></p>
    `;

    for (const to of recipients) {
      await sendEmail({ to, subject, html, text });
    }
  } catch (error) {
    console.error('Staff order alert failed:', error);
  }
}

export async function sendOrderReadyForPickupEmail(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || !order.customerEmail) return;
    if (order.fulfillmentStatus !== 'READY_FOR_PICKUP') return;
    // Collection copy only makes sense for collection orders, not courier orders staff mislabel.
    if (order.deliveryMethod !== DeliveryMethod.PICKUP_GANSBAAI) return;

    const settings = await getPersistedStoreSettings();
    const pickupStore = settings.stores[0];
    const phone = settings.contact.phone || pickupStore.phone;
    const store = `${pickupStore.name}, ${pickupStore.address}, ${pickupStore.town}`;
    const hours = formatStoreHoursLines(pickupStore);
    const subject = `Your Koekeloer order ${order.orderNumber} is ready to collect`;
    const text = [
      `Hi ${order.customerName},`,
      '',
      `Order ${order.orderNumber} is ready to collect at ${store}.`,
      'Please bring your order number.',
      '',
      ...hours,
      '',
      `Questions: ${phone}`,
      '',
      'Koekeloer',
    ].join('\n');

    const html = `
      <p>Hi ${escapeHtml(order.customerName)},</p>
      <p>Order <strong>${escapeHtml(order.orderNumber)}</strong> is ready to collect at ${escapeHtml(store)}. Please bring your order number.</p>
      <p>${hours.map((line) => escapeHtml(line)).join('<br/>')}</p>
      <p>Questions: ${escapeHtml(phone)}</p>
      <p>Koekeloer</p>
    `;

    await sendEmail({ to: order.customerEmail, subject, html, text });
  } catch (error) {
    console.error('Order ready-for-pickup email failed:', error);
  }
}

export async function sendPasswordResetEmail(input: {
  to: string;
  name: string;
  token: string;
}): Promise<boolean> {
  const url = `${getSiteUrl()}/account/reset-password?token=${encodeURIComponent(input.token)}`;
  const subject = 'Reset your Koekeloer password';
  const text = [
    `Hi ${input.name},`,
    '',
    'We received a request to reset your Koekeloer password.',
    `This link expires in 1 hour: ${url}`,
    '',
    'If you did not ask for this, you can ignore this email.',
    '',
    'Koekeloer',
  ].join('\n');
  const html = `
    <p>Hi ${escapeHtml(input.name)},</p>
    <p>We received a request to reset your Koekeloer password. This link expires in 1 hour.</p>
    <p><a href="${escapeHtml(url)}">Reset password</a></p>
    <p>If you did not ask for this, you can ignore this email.</p>
    <p>Koekeloer</p>
  `;
  return sendEmail({ to: input.to, subject, html, text });
}
