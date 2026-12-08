import type { Metadata } from 'next';
import CheckoutFlow from '@/components/checkout/CheckoutFlow';
import { buildPageMetadata, getPersistedSeo } from '@/lib/seo-server';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPersistedSeo();
  return buildPageMetadata({
    seo,
    page: seo.pages.checkout,
    path: '/checkout',
  });
}

export default function CheckoutPage() {
  return <CheckoutFlow />;
}
