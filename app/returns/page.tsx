import type { Metadata } from 'next';
import LegalDocument from '@/components/legal/LegalDocument';
import { PRIMARY_STORE } from '@/lib/store-info';

export const metadata: Metadata = {
  title: 'Returns | Koekeloer',
  description: 'How to return or query a Koekeloer online order.',
};

export default function ReturnsPage() {
  return (
    <LegalDocument kicker="Returns" title="Returns and damaged goods">
      <p>
        Contact {PRIMARY_STORE.name} at {PRIMARY_STORE.email} or {PRIMARY_STORE.phone} with your
        order number before sending anything back.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Damaged or incorrect items</h2>
      <p>
        Tell us within 7 days of delivery or collection, with photos if the item arrived damaged.
        We will arrange a replacement or a refund of the item price once we have confirmed the
        problem. You do not pay return courier for our error.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Change of mind</h2>
      <p>
        Unused items in their original condition may be returned within 14 days of delivery or
        collection, unless the item was cut, made, or personalised for you. Return courier is for
        the customer’s account. Refunds are made to the original payment method after we receive
        and check the goods. The original delivery fee is refunded only when the whole order is
        returned because of our error.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Collection orders</h2>
      <p>
        Orders for collection at {PRIMARY_STORE.address}, {PRIMARY_STORE.town} can be inspected in
        store. If you do not collect within 14 days of us telling you the order is ready, we may
        cancel the order and refund the item price, less any delivery fee that was not charged.
      </p>
    </LegalDocument>
  );
}
