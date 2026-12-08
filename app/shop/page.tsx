import type { Metadata } from 'next';
import ShopContent from '@/components/shop/ShopContent';
import { buildPageMetadata, getPersistedSeo } from '@/lib/seo-server';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPersistedSeo();
  return buildPageMetadata({
    seo,
    page: seo.pages.shop,
    path: '/shop',
  });
}

type ShopSearchParams = {
  category?: string;
  sub?: string;
  search?: string;
  filter?: string;
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<ShopSearchParams>;
}) {
  const params = await searchParams;

  // Pass params from the server so the page does not hang on Suspense + useSearchParams
  return (
    <ShopContent
      initialCategory={params.category}
      initialSub={params.sub}
      initialSearch={params.search}
      initialFilter={params.filter}
    />
  );
}
