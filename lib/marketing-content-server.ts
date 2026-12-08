import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import type { BrandStoryConfig, HeroSlide, LookbookItem, SiteContent } from '@/types';

/** Homepage marketing slice (excludes theme + SEO which have their own APIs). */
export type MarketingContent = {
  announcement: SiteContent['announcement'];
  heroSlides: HeroSlide[];
  brandStory: BrandStoryConfig;
  lookbookTitle: string;
  lookbookSubtitle: string;
  lookbookItems: LookbookItem[];
  footerBio: string;
};

export function defaultMarketingContent(
  from?: Partial<SiteContent> | null
): MarketingContent {
  return {
    announcement: from?.announcement || {
      message: '',
      couponPrompt: '',
      couponCode: '',
    },
    heroSlides: Array.isArray(from?.heroSlides) ? from!.heroSlides : [],
    brandStory: from?.brandStory || {
      tag: '',
      title: '',
      yearsBadge: '',
      yearsText: '',
      paragraph1: '',
      paragraph2: '',
      features: [],
      images: {
        showroom: '',
        art: '',
        furniture: '',
        boutique: '',
      },
      ctaText: '',
      secondaryCtaText: '',
    },
    lookbookTitle: from?.lookbookTitle || '',
    lookbookSubtitle: from?.lookbookSubtitle || '',
    lookbookItems: Array.isArray(from?.lookbookItems) ? from!.lookbookItems : [],
    footerBio: from?.footerBio || '',
  };
}

export function sliceMarketing(content: SiteContent): MarketingContent {
  return defaultMarketingContent(content);
}

export function mergeMarketing(raw: unknown): MarketingContent {
  if (!raw || typeof raw !== 'object') return defaultMarketingContent();
  return defaultMarketingContent(raw as Partial<SiteContent>);
}

export async function getPersistedMarketing(): Promise<MarketingContent | null> {
  try {
    const row = await prisma.siteConfig.findUnique({
      where: { id: 'default' },
      select: { marketing: true },
    });
    if (!row?.marketing) return null;
    return mergeMarketing(row.marketing);
  } catch (error) {
    console.warn('Marketing content unavailable:', error);
    return null;
  }
}

export async function savePersistedMarketing(
  input: MarketingContent
): Promise<MarketingContent> {
  const merged = mergeMarketing(input);
  const json = merged as unknown as Prisma.InputJsonValue;
  await prisma.siteConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      seo: {},
      marketing: json,
    },
    update: { marketing: json },
  });
  return merged;
}
