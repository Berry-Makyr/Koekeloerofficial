import type { Metadata } from 'next';
import LegalDocument from '@/components/legal/LegalDocument';
import { PRIMARY_STORE } from '@/lib/store-info';
import { listPublicPaymentMethods } from '@/lib/payments/registry';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy policy | Koekeloer',
  description: 'How Koekeloer collects and uses personal information for online orders.',
};

export default function PrivacyPage() {
  const providers = listPublicPaymentMethods().map((method) => method.label);
  const providerText = providers.length
    ? `on our payment provider's page (${providers.join(', ')})`
    : "on our payment provider's page";

  return (
    <LegalDocument kicker="Privacy" title="Privacy policy">
      <p>
        {PRIMARY_STORE.name} (“Koekeloer”, {PRIMARY_STORE.address}, {PRIMARY_STORE.town}) collects
        only what we need to sell and deliver goods, and to run customer accounts.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">What we collect</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Name, email, phone number, and delivery or collection address on an order.</li>
        <li>Account password (stored as a hash) if you register.</li>
        <li>Order contents, totals, and payment status. Card and bank details are entered {providerText}. We do not store card numbers.</li>
        <li>Product reviews you choose to publish after a paid purchase.</li>
      </ul>
      <h2 className="font-serif text-xl text-driftwood-950">Why we use it</h2>
      <p>
        We use this information to take payment, reserve stock, fulfil courier delivery or in-store
        collection, send order and password-reset emails, and answer questions you send us. We do
        not sell your personal information.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Who else sees it</h2>
      <p>
        Payment providers receive the amount and order reference so they can confirm payment. A
        courier receives the delivery address and phone number when you choose door-to-door
        delivery. Our host stores the shop database. Email is sent through our mail provider when
        that service is configured.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">How long we keep it</h2>
      <p>
        Order records are kept for accounting and so we can handle returns or disputes. You can ask
        us to correct account details, or to close an account that has no open orders, by emailing{' '}
        {PRIMARY_STORE.email}.
      </p>
      <p>
        Questions about this policy: {PRIMARY_STORE.email} or {PRIMARY_STORE.phone}.
      </p>
    </LegalDocument>
  );
}
