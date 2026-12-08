import type { Metadata } from 'next';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { defaultSiteSeo, mergePageSeo, mergeSiteSeo } from '@/lib/seo';
import type { PageSeo, SiteSeoConfig } from '@/types';

export async function getPersistedSeo(): Promise<SiteSeoConfig> {
  try {
    const row = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
    if (row?.seo && typeof row.seo === 'object') {
      return mergeSiteSeo(row.seo as Partial<SiteSeoConfig>);
    }
  } catch (error) {
    console.warn('SEO config unavailable, using defaults:', error);
  }
  return defaultSiteSeo;
}

export async function savePersistedSeo(seo: SiteSeoConfig): Promise<SiteSeoConfig> {
  const merged = mergeSiteSeo(seo);
  const json = merged as unknown as Prisma.InputJsonValue;
  await prisma.siteConfig.upsert({
    where: { id: 'default' },
    create: { id: 'default', seo: json },
    update: { seo: json },
  });
  return merged;
}

function absoluteUrl(base: string, pathOrUrl?: string): string | undefined {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//i.test(pathOrUrl) || pathOrUrl.startsWith('data:')) return pathOrUrl;
  const origin = base.replace(/\/$/, '');
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${origin}${path}`;
}

export function buildPageMetadata(input: {
  seo: SiteSeoConfig;
  page?: PageSeo | null;
  path: string;
  fallbackTitle?: string;
  fallbackDescription?: string;
  fallbackImage?: string;
}): Metadata {
  const { seo, path } = input;
  const page = mergePageSeo(
    {
      title: input.fallbackTitle || seo.defaultTitle,
      description: input.fallbackDescription || seo.defaultDescription,
      keywords: seo.keywords,
      ogImage: seo.ogImage,
      noIndex: !seo.robotsIndex,
    },
    input.page
  );

  const title = page.title || seo.defaultTitle;
  const description = page.description || seo.defaultDescription;
  const ogImage = absoluteUrl(seo.canonicalBase, page.ogImage || input.fallbackImage || seo.ogImage);
  const canonical = `${seo.canonicalBase.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const noIndex = page.noIndex || !seo.robotsIndex;

  return {
    metadataBase: new URL(seo.canonicalBase || 'https://koekeloerofficial.vercel.app'),
    title,
    description,
    keywords: page.keywords
      ? page.keywords.split(',').map((k) => k.trim()).filter(Boolean)
      : seo.keywords.split(',').map((k) => k.trim()).filter(Boolean),
    authors: [{ name: seo.siteName || 'Koekeloer' }],
    alternates: { canonical },
    robots: noIndex
      ? { index: false, follow: false, googleBot: { index: false, follow: false } }
      : { index: true, follow: true },
    openGraph: {
      type: 'website',
      siteName: seo.siteName,
      title,
      description,
      url: canonical,
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
      creator: seo.twitterHandle || undefined,
    },
  };
}
