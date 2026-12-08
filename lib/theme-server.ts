import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { mergeSiteTheme, defaultSiteTheme } from '@/lib/theme';
import {
  defaultThemeConfig,
  mergeThemeConfig,
  themeConfigToLegacySiteTheme,
  type ThemeConfig,
} from '@/lib/theme-config';
import {
  ensureSystemThemesSeeded,
  getPublishedLegacyTheme,
  getPublishedThemeConfig,
} from '@/lib/theme-engine-server';
import type { SiteTheme } from '@/types';

export async function getPersistedThemeConfig(): Promise<ThemeConfig> {
  return getPublishedThemeConfig();
}

/** Legacy SiteTheme for ShopContext / Website Editor compatibility. */
export async function getPersistedTheme(): Promise<SiteTheme> {
  try {
    return await getPublishedLegacyTheme();
  } catch (error) {
    console.warn('Theme config unavailable, using defaults:', error);
    return defaultSiteTheme;
  }
}

/**
 * Legacy admin Website Editor save — writes a ThemeConfig derived from SiteTheme
 * into the published snapshot (and draft) so older editors still work.
 */
export async function savePersistedTheme(theme: SiteTheme): Promise<SiteTheme> {
  await ensureSystemThemesSeeded();
  const legacy = mergeSiteTheme(theme);
  const current = await getPublishedThemeConfig();
  const next: ThemeConfig = mergeThemeConfig({
    ...current,
    colors: {
      ...current.colors,
      background: legacy.colorBackground,
      surface: legacy.colorSurface,
      text: legacy.colorText,
      textMuted: legacy.colorMuted,
      heading: legacy.colorHeading,
      primary: legacy.colorPrimary,
      primarySoft: legacy.colorPrimarySoft,
      accent: legacy.colorAccent,
      border: legacy.colorBorder,
    },
    typography: {
      ...current.typography,
      headingFont: legacy.fontDisplay,
      bodyFont: legacy.fontBody,
    },
  });

  const json = next as unknown as Prisma.InputJsonValue;
  const existing = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
  if (existing) {
    await prisma.siteConfig.update({
      where: { id: 'default' },
      data: {
        theme: json,
        draftConfig: json,
        publishedAt: new Date(),
      },
    });
  } else {
    const { defaultSiteSeo } = await import('@/lib/seo');
    await prisma.siteConfig.create({
      data: {
        id: 'default',
        seo: defaultSiteSeo as unknown as Prisma.InputJsonValue,
        theme: json,
        draftConfig: json,
        publishedAt: new Date(),
      },
    });
  }

  return themeConfigToLegacySiteTheme(next);
}
