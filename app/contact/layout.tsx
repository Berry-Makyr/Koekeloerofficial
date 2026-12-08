import type { Metadata } from 'next';
import { buildPageMetadata, getPersistedSeo } from '@/lib/seo-server';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPersistedSeo();
  return buildPageMetadata({
    seo,
    page: seo.pages.contact,
    path: '/contact',
  });
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
