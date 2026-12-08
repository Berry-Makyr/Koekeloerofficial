import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import {
  THEME_PRESETS,
  defaultThemeConfig,
  mergeThemeConfig,
  themeConfigToLegacySiteTheme,
  type ThemeConfig,
} from '@/lib/theme-config';
import type { SiteTheme } from '@/types';

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return base || `theme-${Date.now().toString(36)}`;
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let slug = slugify(base);
  let n = 0;
  while (true) {
    const candidate = n === 0 ? slug : `${slug}-${n}`;
    const existing = await prisma.theme.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    n += 1;
  }
}

async function ensureSiteConfigRow() {
  const existing = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
  if (existing) return existing;
  const { defaultSiteSeo } = await import('@/lib/seo');
  return prisma.siteConfig.create({
    data: {
      id: 'default',
      seo: defaultSiteSeo as unknown as Prisma.InputJsonValue,
      theme: defaultThemeConfig() as unknown as Prisma.InputJsonValue,
      draftConfig: defaultThemeConfig() as unknown as Prisma.InputJsonValue,
      draftName: 'Koekeloer Coastal',
    },
  });
}

/** Seed built-in presets into Theme table; migrate legacy SiteConfig.theme if needed. */
export async function ensureSystemThemesSeeded(): Promise<void> {
  for (const preset of THEME_PRESETS) {
    const existing = await prisma.theme.findUnique({ where: { slug: preset.id } });
    if (!existing) {
      await prisma.theme.create({
        data: {
          name: preset.name,
          description: preset.description,
          slug: preset.id,
          config: preset.config as unknown as Prisma.InputJsonValue,
          isSystem: true,
          presetId: preset.id,
        },
      });
    } else if (!existing.isSystem) {
      await prisma.theme.update({
        where: { id: existing.id },
        data: { isSystem: true, presetId: preset.id },
      });
    }
  }

  const site = await ensureSiteConfigRow();
  const coastal = await prisma.theme.findUnique({ where: { slug: 'koekeloer-coastal' } });

  // Migrate legacy flat SiteTheme → ThemeConfig if published snapshot is still legacy shape
  let published = mergeThemeConfig(site.theme);
  const looksLegacy =
    site.theme &&
    typeof site.theme === 'object' &&
    'colorBackground' in (site.theme as object) &&
    !('colors' in (site.theme as object));

  if (looksLegacy || !site.theme) {
    published = mergeThemeConfig(site.theme);
  }

  if (!site.publishedThemeId && coastal) {
    await prisma.siteConfig.update({
      where: { id: 'default' },
      data: {
        publishedThemeId: coastal.id,
        draftThemeId: coastal.id,
        theme: published as unknown as Prisma.InputJsonValue,
        draftConfig: (site.draftConfig
          ? mergeThemeConfig(site.draftConfig)
          : published) as unknown as Prisma.InputJsonValue,
        draftName: site.draftName || coastal.name,
        publishedAt: site.publishedAt || new Date(),
      },
    });
  } else if (!site.draftConfig) {
    await prisma.siteConfig.update({
      where: { id: 'default' },
      data: {
        draftConfig: published as unknown as Prisma.InputJsonValue,
        draftName: site.draftName || 'Draft theme',
        theme: published as unknown as Prisma.InputJsonValue,
      },
    });
  }
}

export async function getPublishedThemeConfig(): Promise<ThemeConfig> {
  try {
    const site = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
    if (site?.theme) return mergeThemeConfig(site.theme);
    await ensureSystemThemesSeeded();
    const seeded = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
    if (seeded?.theme) return mergeThemeConfig(seeded.theme);
  } catch (error) {
    console.warn('Published theme unavailable, using default:', error);
  }
  return defaultThemeConfig();
}

/** Legacy SiteTheme for ShopContext / older editors. */
export async function getPublishedLegacyTheme(): Promise<SiteTheme> {
  return themeConfigToLegacySiteTheme(await getPublishedThemeConfig());
}

export type ThemeStudioState = {
  published: {
    themeId: string | null;
    name: string;
    config: ThemeConfig;
    publishedAt: string | null;
    publishedById: string | null;
  };
  draft: {
    themeId: string | null;
    name: string;
    config: ThemeConfig;
    isDirty: boolean;
  };
  library: {
    id: string;
    name: string;
    description: string | null;
    slug: string;
    isSystem: boolean;
    presetId: string | null;
    updatedAt: string;
    createdAt: string;
  }[];
  presets: { id: string; name: string; description: string }[];
};

function configsEqual(a: ThemeConfig, b: ThemeConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export async function getThemeStudioState(): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const site = await prisma.siteConfig.findUnique({
    where: { id: 'default' },
    include: {
      publishedTheme: true,
      draftTheme: true,
    },
  });

  const publishedConfig = mergeThemeConfig(site?.theme);
  const draftConfig = mergeThemeConfig(site?.draftConfig ?? site?.theme);
  const draftName = site?.draftName || site?.publishedTheme?.name || 'Draft';

  const library = await prisma.theme.findMany({
    orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
  });

  return {
    published: {
      themeId: site?.publishedThemeId ?? null,
      name: site?.publishedTheme?.name || 'Koekeloer Coastal',
      config: publishedConfig,
      publishedAt: site?.publishedAt?.toISOString() ?? null,
      publishedById: site?.publishedById ?? null,
    },
    draft: {
      themeId: site?.draftThemeId ?? null,
      name: draftName,
      config: draftConfig,
      isDirty:
        !configsEqual(draftConfig, publishedConfig) ||
        draftName !== (site?.publishedTheme?.name || 'Koekeloer Coastal'),
    },
    library: library.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      slug: t.slug,
      isSystem: t.isSystem,
      presetId: t.presetId,
      updatedAt: t.updatedAt.toISOString(),
      createdAt: t.createdAt.toISOString(),
    })),
    presets: THEME_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
    })),
  };
}

export async function saveDraftTheme(params: {
  config: unknown;
  name?: string;
  themeId?: string | null;
  userId: string | null;
}): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const config = mergeThemeConfig(params.config);
  const name =
    typeof params.name === 'string' && params.name.trim()
      ? params.name.trim().slice(0, 80)
      : undefined;

  await prisma.siteConfig.update({
    where: { id: 'default' },
    data: {
      draftConfig: config as unknown as Prisma.InputJsonValue,
      ...(name ? { draftName: name } : {}),
      ...(params.themeId !== undefined ? { draftThemeId: params.themeId } : {}),
    },
  });

  return getThemeStudioState();
}

export async function applyPresetToDraft(presetId: string): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const preset = THEME_PRESETS.find((p) => p.id === presetId);
  if (!preset) throw new Error('Unknown preset');

  const systemTheme = await prisma.theme.findUnique({ where: { slug: preset.id } });
  await prisma.siteConfig.update({
    where: { id: 'default' },
    data: {
      draftConfig: preset.config as unknown as Prisma.InputJsonValue,
      draftName: preset.name,
      draftThemeId: systemTheme?.id ?? null,
    },
  });
  return getThemeStudioState();
}

export async function loadLibraryThemeIntoDraft(themeId: string): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const theme = await prisma.theme.findUnique({ where: { id: themeId } });
  if (!theme) throw new Error('Theme not found');
  await prisma.siteConfig.update({
    where: { id: 'default' },
    data: {
      draftThemeId: theme.id,
      draftName: theme.name,
      draftConfig: mergeThemeConfig(theme.config) as unknown as Prisma.InputJsonValue,
    },
  });
  return getThemeStudioState();
}

export async function discardDraftToPublished(): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const site = await prisma.siteConfig.findUnique({
    where: { id: 'default' },
    include: { publishedTheme: true },
  });
  const published = mergeThemeConfig(site?.theme);
  await prisma.siteConfig.update({
    where: { id: 'default' },
    data: {
      draftConfig: published as unknown as Prisma.InputJsonValue,
      draftName: site?.publishedTheme?.name || 'Koekeloer Coastal',
      draftThemeId: site?.publishedThemeId ?? null,
    },
  });
  return getThemeStudioState();
}

async function nextRevisionVersion(themeId: string): Promise<number> {
  const last = await prisma.themeRevision.findFirst({
    where: { themeId },
    orderBy: { version: 'desc' },
  });
  return (last?.version ?? 0) + 1;
}

export async function saveDraftAsTheme(params: {
  name: string;
  description?: string;
  userId: string | null;
  /** If set, update this custom theme; otherwise create new */
  themeId?: string | null;
}): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const site = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
  const config = mergeThemeConfig(site?.draftConfig ?? site?.theme);
  const name = params.name.trim().slice(0, 80) || 'Custom theme';

  if (params.themeId) {
    const existing = await prisma.theme.findUnique({ where: { id: params.themeId } });
    if (!existing) throw new Error('Theme not found');
    if (existing.isSystem) throw new Error('Cannot overwrite a system preset. Use Save as new.');

    const version = await nextRevisionVersion(existing.id);
    await prisma.$transaction([
      prisma.themeRevision.create({
        data: {
          themeId: existing.id,
          version,
          name: existing.name,
          config: existing.config as Prisma.InputJsonValue,
          note: 'Pre-save snapshot',
          createdById: params.userId,
        },
      }),
      prisma.theme.update({
        where: { id: existing.id },
        data: {
          name,
          description: params.description?.slice(0, 240) ?? existing.description,
          config: config as unknown as Prisma.InputJsonValue,
          updatedById: params.userId,
        },
      }),
      prisma.siteConfig.update({
        where: { id: 'default' },
        data: {
          draftThemeId: existing.id,
          draftName: name,
          draftConfig: config as unknown as Prisma.InputJsonValue,
        },
      }),
    ]);
  } else {
    const slug = await uniqueSlug(name);
    const created = await prisma.theme.create({
      data: {
        name,
        description: params.description?.slice(0, 240) || null,
        slug,
        config: config as unknown as Prisma.InputJsonValue,
        isSystem: false,
        presetId: config.presetId,
        createdById: params.userId,
        updatedById: params.userId,
      },
    });
    await prisma.themeRevision.create({
      data: {
        themeId: created.id,
        version: 1,
        name,
        config: config as unknown as Prisma.InputJsonValue,
        note: 'Initial version',
        createdById: params.userId,
      },
    });
    await prisma.siteConfig.update({
      where: { id: 'default' },
      data: {
        draftThemeId: created.id,
        draftName: name,
        draftConfig: config as unknown as Prisma.InputJsonValue,
      },
    });
  }

  return getThemeStudioState();
}

export async function duplicateTheme(
  themeId: string,
  userId: string | null
): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const source = await prisma.theme.findUnique({ where: { id: themeId } });
  if (!source) throw new Error('Theme not found');
  const name = `${source.name} (copy)`.slice(0, 80);
  const slug = await uniqueSlug(name);
  const config = mergeThemeConfig(source.config);
  const created = await prisma.theme.create({
    data: {
      name,
      description: source.description,
      slug,
      config: config as unknown as Prisma.InputJsonValue,
      isSystem: false,
      presetId: source.presetId,
      createdById: userId,
      updatedById: userId,
    },
  });
  await prisma.themeRevision.create({
    data: {
      themeId: created.id,
      version: 1,
      name,
      config: config as unknown as Prisma.InputJsonValue,
      note: `Duplicated from ${source.slug}`,
      createdById: userId,
    },
  });
  await prisma.siteConfig.update({
    where: { id: 'default' },
    data: {
      draftThemeId: created.id,
      draftName: name,
      draftConfig: config as unknown as Prisma.InputJsonValue,
    },
  });
  return getThemeStudioState();
}

export async function renameTheme(
  themeId: string,
  name: string,
  userId: string | null
): Promise<ThemeStudioState> {
  const existing = await prisma.theme.findUnique({ where: { id: themeId } });
  if (!existing) throw new Error('Theme not found');
  if (existing.isSystem) throw new Error('Cannot rename system presets');
  const nextName = name.trim().slice(0, 80);
  if (!nextName) throw new Error('Name required');
  await prisma.theme.update({
    where: { id: themeId },
    data: { name: nextName, updatedById: userId },
  });
  const site = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
  if (site?.draftThemeId === themeId) {
    await prisma.siteConfig.update({
      where: { id: 'default' },
      data: { draftName: nextName },
    });
  }
  return getThemeStudioState();
}

export async function deleteCustomTheme(themeId: string): Promise<ThemeStudioState> {
  const existing = await prisma.theme.findUnique({ where: { id: themeId } });
  if (!existing) throw new Error('Theme not found');
  if (existing.isSystem) throw new Error('System themes cannot be deleted');

  const site = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
  if (site?.publishedThemeId === themeId) {
    throw new Error('Cannot delete the currently published theme. Publish another theme first.');
  }

  await prisma.theme.delete({ where: { id: themeId } });

  if (site?.draftThemeId === themeId) {
    const coastal = await prisma.theme.findUnique({ where: { slug: 'koekeloer-coastal' } });
    await prisma.siteConfig.update({
      where: { id: 'default' },
      data: {
        draftThemeId: coastal?.id ?? null,
        draftName: coastal?.name ?? 'Koekeloer Coastal',
        draftConfig: (coastal
          ? mergeThemeConfig(coastal.config)
          : defaultThemeConfig()) as unknown as Prisma.InputJsonValue,
      },
    });
  }

  return getThemeStudioState();
}

export async function publishDraft(userId: string | null): Promise<ThemeStudioState> {
  await ensureSystemThemesSeeded();
  const site = await prisma.siteConfig.findUnique({ where: { id: 'default' } });
  const config = mergeThemeConfig(site?.draftConfig ?? site?.theme);
  const name = site?.draftName || 'Published theme';

  let themeId = site?.draftThemeId ?? null;
  if (themeId) {
    const theme = await prisma.theme.findUnique({ where: { id: themeId } });
    if (theme?.isSystem) {
      // Publishing a customized system preset creates/updates a custom theme copy
      // unless config matches the preset exactly — still snapshot onto site.theme
      const version = await nextRevisionVersion(theme.id);
      await prisma.themeRevision.create({
        data: {
          themeId: theme.id,
          version,
          name: theme.name,
          config: theme.config as Prisma.InputJsonValue,
          note: 'Published (system preset reference)',
          createdById: userId,
        },
      });
    } else if (theme) {
      const version = await nextRevisionVersion(theme.id);
      await prisma.$transaction([
        prisma.themeRevision.create({
          data: {
            themeId: theme.id,
            version,
            name: theme.name,
            config: theme.config as Prisma.InputJsonValue,
            note: 'Pre-publish snapshot',
            createdById: userId,
          },
        }),
        prisma.theme.update({
          where: { id: theme.id },
          data: {
            name,
            config: config as unknown as Prisma.InputJsonValue,
            updatedById: userId,
          },
        }),
      ]);
    }
  } else {
    const slug = await uniqueSlug(name);
    const created = await prisma.theme.create({
      data: {
        name,
        slug,
        config: config as unknown as Prisma.InputJsonValue,
        isSystem: false,
        presetId: config.presetId,
        createdById: userId,
        updatedById: userId,
      },
    });
    themeId = created.id;
    await prisma.themeRevision.create({
      data: {
        themeId: created.id,
        version: 1,
        name,
        config: config as unknown as Prisma.InputJsonValue,
        note: 'Published',
        createdById: userId,
      },
    });
  }

  await prisma.siteConfig.update({
    where: { id: 'default' },
    data: {
      theme: config as unknown as Prisma.InputJsonValue,
      publishedThemeId: themeId,
      draftThemeId: themeId,
      draftConfig: config as unknown as Prisma.InputJsonValue,
      draftName: name,
      publishedAt: new Date(),
      publishedById: userId,
    },
  });

  return getThemeStudioState();
}

export async function listThemeRevisions(themeId: string) {
  return prisma.themeRevision.findMany({
    where: { themeId },
    orderBy: { version: 'desc' },
    take: 50,
  });
}
