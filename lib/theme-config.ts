/**
 * Koekeloer theme engine — structured design tokens (no arbitrary CSS/JS).
 * Storefront consumes these via CSS variables; admin edits draft → publish.
 */

export type ThemeFontPairId =
  | 'playfair-jakarta'
  | 'cormorant-dm'
  | 'fraunces-nunito'
  | 'libre-source'
  | 'lora-karla'
  | 'instrument-outfit'
  | 'spectral-manrope';

export type ThemeConfig = {
  version: 1;
  presetId: string | null;
  colors: {
    background: string;
    surface: string;
    surfaceMuted: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    heading: string;
    primary: string;
    primaryHover: string;
    primarySoft: string;
    accent: string;
    accentHover: string;
    border: string;
    success: string;
    warning: string;
    error: string;
    sale: string;
    headerBg: string;
    headerText: string;
    footerBg: string;
    footerText: string;
    footerMuted: string;
    buttonText: string;
    link: string;
    announcementBg: string;
    announcementText: string;
  };
  typography: {
    fontPairId: ThemeFontPairId;
    headingFont: string;
    bodyFont: string;
    headingWeight: number;
    bodyWeight: number;
    letterSpacingHeadings: string;
    letterSpacingBody: string;
    scaleHeading: number;
    scaleBody: number;
  };
  layout: {
    maxWidth: number;
    pagePadding: number;
    sectionSpacing: number;
    cardGap: number;
    gridGap: number;
    headerHeight: number;
    footerSpacing: number;
  };
  shape: {
    buttonRadius: number;
    cardRadius: number;
    inputRadius: number;
    imageRadius: number;
    badgeRadius: number;
  };
  borders: {
    width: number;
    dividerOpacity: number;
  };
  shadows: {
    card: string;
    dropdown: string;
    modal: string;
  };
  buttons: {
    primaryStyle: 'solid' | 'soft';
    secondaryStyle: 'outline' | 'ghost';
    height: number;
    paddingX: number;
  };
  productCard: {
    imageAspect: '4/5' | '1/1' | '3/4';
    showCategory: boolean;
    hoverLift: boolean;
    shadow: boolean;
  };
  header: {
    sticky: boolean;
    showAnnouncement: boolean;
    logoScale: number;
    navSpacing: number;
    style: 'light' | 'transparent' | 'solid';
  };
  footer: {
    style: 'light' | 'dark' | 'brand';
    columns: 3 | 4;
  };
  branding: {
    logoUrl: string | null;
    logoWidth: number;
    faviconUrl: string | null;
    footerLogoUrl: string | null;
  };
  sections: {
    headingAlign: 'left' | 'center';
    eyebrowStyle: 'caps' | 'plain';
    defaultBackground: 'page' | 'surface' | 'soft';
  };
};

export type ThemeRecordMeta = {
  id: string;
  name: string;
  description: string | null;
  slug: string;
  isSystem: boolean;
  presetId: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

const HEX = /^#([0-9a-fA-F]{6})$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value.trim());
}

export function normalizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const t = value.trim();
  if (HEX.test(t)) return t.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(t)) {
    return `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}`.toUpperCase();
  }
  return fallback;
}

export const THEME_FONT_PAIRS: {
  id: ThemeFontPairId;
  label: string;
  display: string;
  body: string;
}[] = [
  { id: 'playfair-jakarta', label: 'Playfair + Jakarta', display: 'Playfair Display', body: 'Plus Jakarta Sans' },
  { id: 'cormorant-dm', label: 'Cormorant + DM Sans', display: 'Cormorant Garamond', body: 'DM Sans' },
  { id: 'fraunces-nunito', label: 'Fraunces + Nunito', display: 'Fraunces', body: 'Nunito Sans' },
  { id: 'libre-source', label: 'Libre Baskerville + Source Sans', display: 'Libre Baskerville', body: 'Source Sans 3' },
  { id: 'lora-karla', label: 'Lora + Karla', display: 'Lora', body: 'Karla' },
  { id: 'instrument-outfit', label: 'Instrument Serif + Outfit', display: 'Instrument Serif', body: 'Outfit' },
  { id: 'spectral-manrope', label: 'Spectral + Manrope', display: 'Spectral', body: 'Manrope' },
];

function baseCoastal(): ThemeConfig {
  return {
    version: 1,
    presetId: 'koekeloer-coastal',
    colors: {
      background: '#F7F4EF',
      surface: '#FFFFFF',
      surfaceMuted: '#F0F6F8',
      text: '#2C2925',
      textSecondary: '#5A5248',
      textMuted: '#7A7268',
      heading: '#14303A',
      primary: '#1F5A6E',
      primaryHover: '#174858',
      primarySoft: '#E4F1F4',
      accent: '#C4845A',
      accentHover: '#A86B45',
      border: '#E4DDD4',
      success: '#3F6F5A',
      warning: '#B8873C',
      error: '#A94438',
      sale: '#B85C3C',
      headerBg: '#FFFDFB',
      headerText: '#14303A',
      footerBg: '#153542',
      footerText: '#F4FAFB',
      footerMuted: '#C5D7DD',
      buttonText: '#FFFFFF',
      link: '#1F5A6E',
      announcementBg: '#153542',
      announcementText: '#F4FAFB',
    },
    typography: {
      fontPairId: 'cormorant-dm',
      headingFont: 'Cormorant Garamond',
      bodyFont: 'DM Sans',
      headingWeight: 600,
      bodyWeight: 400,
      letterSpacingHeadings: '0.01em',
      letterSpacingBody: '0',
      scaleHeading: 1.05,
      scaleBody: 1,
    },
    layout: {
      maxWidth: 1280,
      pagePadding: 24,
      sectionSpacing: 88,
      cardGap: 24,
      gridGap: 20,
      headerHeight: 72,
      footerSpacing: 64,
    },
    shape: {
      buttonRadius: 12,
      cardRadius: 16,
      inputRadius: 12,
      imageRadius: 14,
      badgeRadius: 999,
    },
    borders: { width: 1, dividerOpacity: 0.65 },
    shadows: {
      card: '0 8px 28px -10px rgba(20, 48, 58, 0.10)',
      dropdown: '0 16px 40px -12px rgba(20, 48, 58, 0.16)',
      modal: '0 24px 60px -16px rgba(20, 48, 58, 0.22)',
    },
    buttons: {
      primaryStyle: 'solid',
      secondaryStyle: 'outline',
      height: 44,
      paddingX: 22,
    },
    productCard: {
      imageAspect: '4/5',
      showCategory: true,
      hoverLift: true,
      shadow: true,
    },
    header: {
      sticky: true,
      showAnnouncement: true,
      logoScale: 1,
      navSpacing: 28,
      style: 'light',
    },
    footer: { style: 'dark', columns: 4 },
    branding: {
      logoUrl: null,
      logoWidth: 148,
      faviconUrl: null,
      footerLogoUrl: null,
    },
    sections: {
      headingAlign: 'left',
      eyebrowStyle: 'caps',
      defaultBackground: 'page',
    },
  };
}

/** Fix typo in accent during base creation */
function coastalPreset(): ThemeConfig {
  const t = baseCoastal();
  t.colors.accent = '#C4845A';
  t.colors.accentHover = '#A86B45';
  return t;
}

export const THEME_PRESETS: {
  id: string;
  name: string;
  description: string;
  config: ThemeConfig;
}[] = [
  {
    id: 'koekeloer-coastal',
    name: 'Koekeloer Coastal',
    description: 'Warm ivory foundation with soft ocean accents. The primary boutique coastal look.',
    config: coastalPreset(),
  },
  {
    id: 'driftwood',
    name: 'Driftwood',
    description: 'Earthy ivory, taupe, and muted blue-grey. Sophisticated and grounded.',
    config: {
      ...coastalPreset(),
      presetId: 'driftwood',
      colors: {
        ...coastalPreset().colors,
        background: '#F6F3EE',
        surface: '#FFFCFA',
        surfaceMuted: '#EEE8E0',
        text: '#3A342C',
        textSecondary: '#6A6157',
        textMuted: '#857A6E',
        heading: '#2A2620',
        primary: '#4A5C66',
        primaryHover: '#3A4A52',
        primarySoft: '#E8EEF0',
        accent: '#A67C5D',
        accentHover: '#8B6548',
        border: '#E2D9CE',
        headerBg: '#FFFCFA',
        headerText: '#2A2620',
        footerBg: '#2F3430',
        footerText: '#F7F3EE',
        footerMuted: '#D2C9BE',
        link: '#4A5C66',
        announcementBg: '#2F3430',
        announcementText: '#F5F1EB',
        sale: '#A65B3C',
      },
      typography: {
        ...coastalPreset().typography,
        fontPairId: 'lora-karla',
        headingFont: 'Lora',
        bodyFont: 'Karla',
      },
    },
  },
  {
    id: 'sea-glass',
    name: 'Sea Glass',
    description: 'Fresh white, pale aqua, and seafoam. Brighter coastal mornings.',
    config: {
      ...coastalPreset(),
      presetId: 'sea-glass',
      colors: {
        ...coastalPreset().colors,
        background: '#F5FBFC',
        surface: '#FFFFFF',
        surfaceMuted: '#E5F4F5',
        text: '#2A3F45',
        textSecondary: '#547078',
        textMuted: '#6F8A90',
        heading: '#0F3A42',
        primary: '#2A8A8E',
        primaryHover: '#217277',
        primarySoft: '#D8F0F1',
        accent: '#5BA8A0',
        accentHover: '#458F88',
        border: '#D2E6E8',
        headerBg: '#FFFFFF',
        headerText: '#0F3A42',
        footerBg: '#12464C',
        footerText: '#F2FBFC',
        footerMuted: '#B8D9DC',
        link: '#2A8A8E',
        announcementBg: '#1A6B70',
        announcementText: '#F2FBFC',
        sale: '#C45C4A',
      },
      typography: {
        ...coastalPreset().typography,
        fontPairId: 'fraunces-nunito',
        headingFont: 'Fraunces',
        bodyFont: 'Nunito Sans',
      },
      shape: { ...coastalPreset().shape, buttonRadius: 14, cardRadius: 18 },
    },
  },
  {
    id: 'blue-ocean',
    name: 'Blue Ocean',
    description: 'Sea-mist pages, ocean-blue actions, and a deep-water announcement bar and footer.',
    config: {
      ...coastalPreset(),
      presetId: 'blue-ocean',
      colors: {
        ...coastalPreset().colors,
        background: '#EAF1F3',
        surface: '#F3F7F8',
        surfaceMuted: '#E3EBEE',
        text: '#163248',
        textSecondary: '#3A5A70',
        textMuted: '#5A7A8C',
        heading: '#082C46',
        primary: '#0E74AE',
        primaryHover: '#0A5C8A',
        primarySoft: '#E4EEF1',
        accent: '#149A96',
        accentHover: '#107E7A',
        border: '#D5E0E4',
        success: '#2A7462',
        warning: '#B5842C',
        error: '#BE4A44',
        sale: '#C65646',
        headerBg: '#F3F7F8',
        headerText: '#082C46',
        footerBg: '#061E2E',
        footerText: '#F3FBFD',
        footerMuted: '#A6C6D6',
        buttonText: '#FFFFFF',
        link: '#0C689C',
        announcementBg: '#0A3550',
        announcementText: '#F3FBFD',
      },
      typography: {
        ...coastalPreset().typography,
        fontPairId: 'spectral-manrope',
        headingFont: 'Spectral',
        bodyFont: 'Manrope',
        headingWeight: 600,
      },
      shape: { ...coastalPreset().shape, buttonRadius: 14, cardRadius: 18 },
      shadows: {
        card: '0 8px 24px -12px rgba(10, 53, 80, 0.08)',
        dropdown: '0 16px 40px -12px rgba(10, 53, 80, 0.16)',
        modal: '0 24px 60px -16px rgba(6, 30, 46, 0.28)',
      },
      header: { ...coastalPreset().header, style: 'light' },
      footer: { style: 'dark', columns: 4 },
    },
  },
  {
    id: 'deep-ocean',
    name: 'Deep Ocean',
    description: 'Ivory content with deep navy accents. Premium boutique contrast.',
    config: {
      ...coastalPreset(),
      presetId: 'deep-ocean',
      colors: {
        ...coastalPreset().colors,
        background: '#F8F7F4',
        surface: '#FFFFFF',
        surfaceMuted: '#E8EEF2',
        text: '#1E2A32',
        textSecondary: '#4A5B66',
        textMuted: '#6B7C86',
        heading: '#0B1C28',
        primary: '#123B55',
        primaryHover: '#0C2E43',
        primarySoft: '#D9E6EF',
        accent: '#2F7D8A',
        accentHover: '#246672',
        border: '#D5DEE5',
        headerBg: '#0B1C28',
        headerText: '#F4F8FB',
        footerBg: '#0B1C28',
        footerText: '#F4F8FB',
        footerMuted: '#B7C9D4',
        buttonText: '#FFFFFF',
        link: '#0F4A66',
        announcementBg: '#0B1C28',
        announcementText: '#F4F8FB',
        sale: '#C24B3A',
      },
      typography: {
        ...coastalPreset().typography,
        fontPairId: 'playfair-jakarta',
        headingFont: 'Playfair Display',
        bodyFont: 'Plus Jakarta Sans',
      },
      header: { ...coastalPreset().header, style: 'solid' },
      footer: { style: 'dark', columns: 4 },
    },
  },
  {
    id: 'sunwashed',
    name: 'Sunwashed',
    description: 'Warm cream and sand with muted coastal blue. Relaxed Overberg light.',
    config: {
      ...coastalPreset(),
      presetId: 'sunwashed',
      colors: {
        ...coastalPreset().colors,
        background: '#FBF6EF',
        surface: '#FFFCF8',
        surfaceMuted: '#F3E8DA',
        text: '#3B3228',
        textSecondary: '#6E5F50',
        textMuted: '#8A7A68',
        heading: '#2C241C',
        primary: '#3D6B7A',
        primaryHover: '#315864',
        primarySoft: '#E6F0F3',
        accent: '#D4A574',
        accentHover: '#B88958',
        border: '#E8DCCE',
        headerBg: '#FFFCF8',
        headerText: '#2C241C',
        footerBg: '#3A4F52',
        footerText: '#FBF7F0',
        footerMuted: '#D4C9B8',
        link: '#3D6B7A',
        announcementBg: '#3A4F52',
        announcementText: '#F7F1E8',
        sale: '#B85C3C',
      },
      typography: {
        ...coastalPreset().typography,
        fontPairId: 'instrument-outfit',
        headingFont: 'Instrument Serif',
        bodyFont: 'Outfit',
        scaleHeading: 1.08,
      },
      shape: { ...coastalPreset().shape, buttonRadius: 10, cardRadius: 14 },
    },
  },
];

export function getPresetConfig(presetId: string): ThemeConfig | null {
  const p = THEME_PRESETS.find((x) => x.id === presetId);
  return p ? structuredClone(p.config) : null;
}

export function defaultThemeConfig(): ThemeConfig {
  return structuredClone(THEME_PRESETS[0]!.config);
}

/** Deep-merge unknown JSON into a valid ThemeConfig (validated / clamped). */
export function mergeThemeConfig(raw: unknown): ThemeConfig {
  const base = defaultThemeConfig();
  if (!raw || typeof raw !== 'object') return base;
  const incoming = raw as Partial<ThemeConfig> & Record<string, unknown>;

  // Legacy SiteTheme bridge (old 9-color shape)
  if ('colorBackground' in incoming || 'fontDisplay' in incoming) {
    const legacy = incoming as Record<string, unknown>;
    base.colors.background = normalizeHex(legacy.colorBackground, base.colors.background);
    base.colors.surface = normalizeHex(legacy.colorSurface, base.colors.surface);
    base.colors.text = normalizeHex(legacy.colorText, base.colors.text);
    base.colors.textMuted = normalizeHex(legacy.colorMuted, base.colors.textMuted);
    base.colors.heading = normalizeHex(legacy.colorHeading, base.colors.heading);
    base.colors.primary = normalizeHex(legacy.colorPrimary, base.colors.primary);
    base.colors.primarySoft = normalizeHex(legacy.colorPrimarySoft, base.colors.primarySoft);
    base.colors.accent = normalizeHex(legacy.colorAccent, base.colors.accent);
    base.colors.border = normalizeHex(legacy.colorBorder, base.colors.border);
    const allowedFonts = new Set(THEME_FONT_PAIRS.flatMap((p) => [p.display, p.body]));
    if (typeof legacy.fontDisplay === 'string' && allowedFonts.has(legacy.fontDisplay)) {
      base.typography.headingFont = legacy.fontDisplay;
    }
    if (typeof legacy.fontBody === 'string' && allowedFonts.has(legacy.fontBody)) {
      base.typography.bodyFont = legacy.fontBody;
    }
  }

  if (incoming.colors && typeof incoming.colors === 'object') {
    for (const key of Object.keys(base.colors) as (keyof ThemeConfig['colors'])[]) {
      if (key in incoming.colors) {
        base.colors[key] = normalizeHex(
          (incoming.colors as ThemeConfig['colors'])[key],
          base.colors[key]
        );
      }
    }
  }

  if (incoming.typography && typeof incoming.typography === 'object') {
    const t = incoming.typography as Partial<ThemeConfig['typography']>;
    const pair = THEME_FONT_PAIRS.find((p) => p.id === t.fontPairId);
    if (pair) {
      base.typography.fontPairId = pair.id;
      base.typography.headingFont = pair.display;
      base.typography.bodyFont = pair.body;
    } else {
      const allowed = new Set(THEME_FONT_PAIRS.flatMap((p) => [p.display, p.body]));
      if (typeof t.headingFont === 'string' && allowed.has(t.headingFont)) {
        base.typography.headingFont = t.headingFont;
      }
      if (typeof t.bodyFont === 'string' && allowed.has(t.bodyFont)) {
        base.typography.bodyFont = t.bodyFont;
      }
    }
    if (typeof t.headingWeight === 'number') {
      base.typography.headingWeight = Math.min(800, Math.max(400, Math.round(t.headingWeight)));
    }
    if (typeof t.bodyWeight === 'number') {
      base.typography.bodyWeight = Math.min(700, Math.max(300, Math.round(t.bodyWeight)));
    }
    if (typeof t.scaleHeading === 'number') {
      base.typography.scaleHeading = Math.min(1.25, Math.max(0.9, t.scaleHeading));
    }
    if (typeof t.scaleBody === 'number') {
      base.typography.scaleBody = Math.min(1.15, Math.max(0.9, t.scaleBody));
    }
    if (
      typeof t.letterSpacingHeadings === 'string' &&
      /^-?\d+(\.\d+)?(em|px|rem)$/.test(t.letterSpacingHeadings.trim())
    ) {
      base.typography.letterSpacingHeadings = t.letterSpacingHeadings.trim();
    }
  }

  if (incoming.layout && typeof incoming.layout === 'object') {
    const l = incoming.layout as Partial<ThemeConfig['layout']>;
    const clamp = (n: unknown, min: number, max: number, fb: number) =>
      typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fb;
    base.layout.maxWidth = clamp(l.maxWidth, 960, 1600, base.layout.maxWidth);
    base.layout.pagePadding = clamp(l.pagePadding, 12, 48, base.layout.pagePadding);
    base.layout.sectionSpacing = clamp(l.sectionSpacing, 48, 140, base.layout.sectionSpacing);
    base.layout.cardGap = clamp(l.cardGap, 12, 40, base.layout.cardGap);
    base.layout.gridGap = clamp(l.gridGap, 8, 40, base.layout.gridGap);
    base.layout.headerHeight = clamp(l.headerHeight, 56, 96, base.layout.headerHeight);
    base.layout.footerSpacing = clamp(l.footerSpacing, 32, 96, base.layout.footerSpacing);
  }

  if (incoming.shape && typeof incoming.shape === 'object') {
    const s = incoming.shape as Partial<ThemeConfig['shape']>;
    const clamp = (n: unknown, min: number, max: number, fb: number) =>
      typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fb;
    base.shape.buttonRadius = clamp(s.buttonRadius, 0, 28, base.shape.buttonRadius);
    base.shape.cardRadius = clamp(s.cardRadius, 0, 32, base.shape.cardRadius);
    base.shape.inputRadius = clamp(s.inputRadius, 0, 24, base.shape.inputRadius);
    base.shape.imageRadius = clamp(s.imageRadius, 0, 28, base.shape.imageRadius);
    base.shape.badgeRadius = clamp(s.badgeRadius, 0, 999, base.shape.badgeRadius);
  }

  if (incoming.productCard && typeof incoming.productCard === 'object') {
    const p = incoming.productCard as Partial<ThemeConfig['productCard']>;
    if (p.imageAspect === '4/5' || p.imageAspect === '1/1' || p.imageAspect === '3/4') {
      base.productCard.imageAspect = p.imageAspect;
    }
    if (typeof p.showCategory === 'boolean') base.productCard.showCategory = p.showCategory;
    if (typeof p.hoverLift === 'boolean') base.productCard.hoverLift = p.hoverLift;
    if (typeof p.shadow === 'boolean') base.productCard.shadow = p.shadow;
  }

  if (incoming.header && typeof incoming.header === 'object') {
    const h = incoming.header as Partial<ThemeConfig['header']>;
    if (typeof h.sticky === 'boolean') base.header.sticky = h.sticky;
    if (typeof h.showAnnouncement === 'boolean') base.header.showAnnouncement = h.showAnnouncement;
    if (typeof h.logoScale === 'number') {
      base.header.logoScale = Math.min(1.4, Math.max(0.7, h.logoScale));
    }
    if (h.style === 'light' || h.style === 'transparent' || h.style === 'solid') {
      base.header.style = h.style;
    }
  }

  if (incoming.footer && typeof incoming.footer === 'object') {
    const f = incoming.footer as Partial<ThemeConfig['footer']>;
    if (f.style === 'light' || f.style === 'dark' || f.style === 'brand') base.footer.style = f.style;
    if (f.columns === 3 || f.columns === 4) base.footer.columns = f.columns;
  }

  if (incoming.branding && typeof incoming.branding === 'object') {
    const b = incoming.branding as Partial<ThemeConfig['branding']>;
    const safeUrl = (v: unknown) => {
      if (v == null || v === '') return null;
      if (typeof v !== 'string') return null;
      const t = v.trim().slice(0, 500);
      if (t.startsWith('/') && !t.startsWith('//')) return t;
      try {
        const u = new URL(t);
        if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
      } catch {
        return null;
      }
      return null;
    };
    if ('logoUrl' in b) base.branding.logoUrl = safeUrl(b.logoUrl);
    if ('faviconUrl' in b) base.branding.faviconUrl = safeUrl(b.faviconUrl);
    if ('footerLogoUrl' in b) base.branding.footerLogoUrl = safeUrl(b.footerLogoUrl);
    if (typeof b.logoWidth === 'number') {
      base.branding.logoWidth = Math.min(280, Math.max(80, Math.round(b.logoWidth)));
    }
  }

  if (incoming.sections && typeof incoming.sections === 'object') {
    const s = incoming.sections as Partial<ThemeConfig['sections']>;
    if (s.headingAlign === 'left' || s.headingAlign === 'center') base.sections.headingAlign = s.headingAlign;
    if (s.eyebrowStyle === 'caps' || s.eyebrowStyle === 'plain') base.sections.eyebrowStyle = s.eyebrowStyle;
    if (s.defaultBackground === 'page' || s.defaultBackground === 'surface' || s.defaultBackground === 'soft') {
      base.sections.defaultBackground = s.defaultBackground;
    }
  }

  if (incoming.buttons && typeof incoming.buttons === 'object') {
    const b = incoming.buttons as Partial<ThemeConfig['buttons']>;
    if (b.primaryStyle === 'solid' || b.primaryStyle === 'soft') base.buttons.primaryStyle = b.primaryStyle;
    if (b.secondaryStyle === 'outline' || b.secondaryStyle === 'ghost') {
      base.buttons.secondaryStyle = b.secondaryStyle;
    }
    if (typeof b.height === 'number') base.buttons.height = Math.min(56, Math.max(36, Math.round(b.height)));
    if (typeof b.paddingX === 'number') {
      base.buttons.paddingX = Math.min(40, Math.max(12, Math.round(b.paddingX)));
    }
  }

  if (typeof incoming.presetId === 'string' || incoming.presetId === null) {
    base.presetId = incoming.presetId;
  }

  // Allowlisted shadow strings only (no raw CSS injection)
  const SHADOW_OK = /^(0|-?\d+(\.\d+)?px)(\s+(0|-?\d+(\.\d+)?px)){2,3}\s+rgba?\([\d.,\s%]+\)$/;
  if (incoming.shadows && typeof incoming.shadows === 'object') {
    const sh = incoming.shadows as Partial<ThemeConfig['shadows']>;
    (['card', 'dropdown', 'modal'] as const).forEach((k) => {
      const v = sh[k];
      if (typeof v === 'string' && (v === 'none' || SHADOW_OK.test(v))) base.shadows[k] = v;
    });
  }

  return base;
}

/** Relative luminance for simple contrast checks (sRGB). */
export function relativeLuminance(hex: string): number {
  const h = normalizeHex(hex, '#000000').slice(1);
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
}

export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function themeContrastWarnings(config: ThemeConfig): string[] {
  const w: string[] = [];
  if (contrastRatio(config.colors.text, config.colors.background) < 4.5) {
    w.push('Body text contrast against page background is low.');
  }
  if (contrastRatio(config.colors.buttonText, config.colors.primary) < 3) {
    w.push('Primary button text may be hard to read on the primary colour.');
  }
  if (contrastRatio(config.colors.heading, config.colors.background) < 3) {
    w.push('Heading contrast against page background is low.');
  }
  if (contrastRatio(config.colors.footerText, config.colors.footerBg) < 4.5) {
    w.push('Footer text contrast against footer background is low.');
  }
  if (contrastRatio(config.colors.headerText, config.colors.headerBg) < 3) {
    w.push('Header text contrast against header background is low.');
  }
  return w;
}

export function themeConfigToCssVars(config: ThemeConfig): Record<string, string> {
  const c = mergeThemeConfig(config);
  return {
    '--font-serif': `'${c.typography.headingFont}', Georgia, serif`,
    '--font-sans': `'${c.typography.bodyFont}', system-ui, sans-serif`,
    '--font-heading-weight': String(c.typography.headingWeight),
    '--font-body-weight': String(c.typography.bodyWeight),
    '--tracking-heading': c.typography.letterSpacingHeadings,
    '--scale-heading': String(c.typography.scaleHeading),
    '--scale-body': String(c.typography.scaleBody),

    '--theme-bg': c.colors.background,
    '--theme-surface': c.colors.surface,
    '--theme-surface-muted': c.colors.surfaceMuted,
    '--theme-text': c.colors.text,
    '--theme-text-secondary': c.colors.textSecondary,
    '--theme-muted': c.colors.textMuted,
    '--theme-heading': c.colors.heading,
    '--theme-primary': c.colors.primary,
    '--theme-primary-hover': c.colors.primaryHover,
    '--theme-primary-soft': c.colors.primarySoft,
    '--theme-accent': c.colors.accent,
    '--theme-accent-hover': c.colors.accentHover,
    '--theme-border': c.colors.border,
    '--theme-success': c.colors.success,
    '--theme-warning': c.colors.warning,
    '--theme-error': c.colors.error,
    '--theme-sale': c.colors.sale,
    '--theme-header-bg': c.colors.headerBg,
    '--theme-header-text': c.colors.headerText,
    '--theme-footer-bg': c.colors.footerBg,
    '--theme-footer-text': c.colors.footerText,
    '--theme-footer-muted': c.colors.footerMuted,
    '--theme-button-text': c.colors.buttonText,
    '--theme-link': c.colors.link,
    '--theme-announcement-bg': c.colors.announcementBg,
    '--theme-announcement-text': c.colors.announcementText,

    '--radius-button': `${c.shape.buttonRadius}px`,
    '--radius-card': `${c.shape.cardRadius}px`,
    '--radius-input': `${c.shape.inputRadius}px`,
    '--radius-image': `${c.shape.imageRadius}px`,
    '--radius-badge': `${c.shape.badgeRadius}px`,

    '--shadow-card': c.shadows.card,
    '--shadow-dropdown': c.shadows.dropdown,
    '--shadow-modal': c.shadows.modal,

    '--layout-max': `${c.layout.maxWidth}px`,
    '--layout-pad': `${c.layout.pagePadding}px`,
    '--layout-section': `${c.layout.sectionSpacing}px`,
    '--layout-card-gap': `${c.layout.cardGap}px`,
    '--layout-grid-gap': `${c.layout.gridGap}px`,
    '--header-height': `${c.layout.headerHeight}px`,
    '--footer-spacing': `${c.layout.footerSpacing}px`,

    '--btn-height': `${c.buttons.height}px`,
    '--btn-pad-x': `${c.buttons.paddingX}px`,
    '--logo-width': `${c.branding.logoWidth}px`,
    '--logo-scale': String(c.header.logoScale),
    '--product-aspect': c.productCard.imageAspect.replace('/', ' / '),
  };
}

export function themeRootStyleTag(config: ThemeConfig): string {
  const vars = themeConfigToCssVars(config);
  // !important beats the fallback variables in globals.css, so the published
  // theme is the first paint instead of a second stylesheet winning the cascade.
  // Rendered raw inside <style>: drop any value that could close the tag or the rule.
  return `:root{${Object.entries(vars)
    .filter(([, v]) => !/[<>{};]/.test(v))
    .map(([k, v]) => `${k}:${v}!important`)
    .join(';')}}`;
}

export function googleFontsHrefFromConfig(config: ThemeConfig): string {
  const c = mergeThemeConfig(config);
  const families = [c.typography.headingFont, c.typography.bodyFont]
    .filter((f, i, arr) => arr.indexOf(f) === i)
    .map((name) => `family=${name.replace(/\s+/g, '+')}:ital,wght@0,300..800;1,300..800`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

export function applyThemeConfigToDocument(config: ThemeConfig) {
  if (typeof document === 'undefined') return;
  const vars = themeConfigToCssVars(config);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value, 'important');
  }
  let styleTag = document.getElementById('koekeloer-theme-vars') as HTMLStyleElement | null;
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = 'koekeloer-theme-vars';
    document.head.appendChild(styleTag);
  }
  styleTag.textContent = themeRootStyleTag(config);

  const href = googleFontsHrefFromConfig(config);
  let link = document.getElementById('koekeloer-theme-fonts') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = 'koekeloer-theme-fonts';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.getAttribute('href') !== href) link.setAttribute('href', href);
}

/** Legacy SiteTheme projection for older SiteContent consumers. */
export function themeConfigToLegacySiteTheme(config: ThemeConfig) {
  const c = mergeThemeConfig(config);
  return {
    fontDisplay: c.typography.headingFont,
    fontBody: c.typography.bodyFont,
    colorBackground: c.colors.background,
    colorSurface: c.colors.surface,
    colorText: c.colors.text,
    colorMuted: c.colors.textMuted,
    colorHeading: c.colors.heading,
    colorPrimary: c.colors.primary,
    colorPrimarySoft: c.colors.primarySoft,
    colorAccent: c.colors.accent,
    colorBorder: c.colors.border,
  };
}
