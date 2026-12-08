import type { Metadata } from 'next';
import LegalDocument from '@/components/legal/LegalDocument';
import { DELIVERY_OPTIONS } from '@/lib/delivery';
import { PRIMARY_STORE } from '@/lib/store-info';
import { formatZAR } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Terms of sale | Koekeloer',
  description: 'Terms for buying from the Koekeloer online shop.',
};

export default function TermsPage() {
  return (
    <LegalDocument kicker="Terms" title="Terms of sale">
      <p>
        These terms apply when you place an order on this website with {PRIMARY_STORE.name},{' '}
        {PRIMARY_STORE.address}, {PRIMARY_STORE.town}. Placing an order means you accept them.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Prices and payment</h2>
      <p>
        Prices are in South African rand and are confirmed on our server at checkout. An order is
        reserved when you place it, and is paid only after our payment provider confirms the amount.
        The return page in your browser does not mark an order as paid by itself.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Delivery</h2>
      <ul className="list-disc pl-5 space-y-1">
        {DELIVERY_OPTIONS.map((option) => (
          <li key={option.id}>
            {option.label}: {option.description} Fee {formatZAR(option.fee)}.
          </li>
        ))}
      </ul>
      <p>
        Courier times are estimates. Risk in the goods passes to you when the courier delivers them,
        or when you collect them at the Gansbaai showroom.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Stock</h2>
      <p>
        If an item is no longer available after payment, we will contact you to offer a refund of
        that item or a replacement. Unpaid orders that stay pending are cancelled and the reserved
        stock is released.
      </p>
      <h2 className="font-serif text-xl text-driftwood-950">Contact</h2>
      <p>
        {PRIMARY_STORE.email} · {PRIMARY_STORE.phone}. See also our returns page for change-of-mind
        and damaged goods.
      </p>
    </LegalDocument>
  );
}
