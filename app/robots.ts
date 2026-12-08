import type { MetadataRoute } from 'next';
import { getPersistedSeo } from '@/lib/seo-server';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const seo = await getPersistedSeo();
  const base = seo.canonicalBase.replace(/\/$/, '');

  if (!seo.robotsIndex) {
    return {
      rules: { userAgent: '*', disallow: '/' },
      sitemap: `${base}/sitemap.xml`,
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/admin/', '/account', '/api/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
