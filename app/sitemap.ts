import type { MetadataRoute } from 'next';
import { getPersistedSeo } from '@/lib/seo-server';
import {
  getActiveStorefrontCategories,
  getActiveStorefrontProducts,
} from '@/lib/catalog-db';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = await getPersistedSeo();
  const base = seo.canonicalBase.replace(/\/$/, '');
  const now = new Date();

  if (!seo.robotsIndex) return [];

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/stores`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/returns`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  let categories: Awaited<ReturnType<typeof getActiveStorefrontCategories>> = [];
  let products: Awaited<ReturnType<typeof getActiveStorefrontProducts>> = [];
  try {
    [categories, products] = await Promise.all([
      getActiveStorefrontCategories(),
      getActiveStorefrontProducts(),
    ]);
  } catch (error) {
    console.warn('Sitemap catalogue unavailable:', error);
  }

  const categoryPages: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${base}/shop?category=${encodeURIComponent(c.slug)}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const productPages: MetadataRoute.Sitemap = products
    .filter((p) => {
      const override = seo.products?.[p.id];
      return !(override?.noIndex || p.seo?.noIndex);
    })
    .map((p) => ({
      url: `${base}/shop/${p.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));

  return [...staticPages, ...categoryPages, ...productPages];
}
