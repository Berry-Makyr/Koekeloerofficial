import type { SiteTheme } from '@/types';

export const defaultSiteTheme: SiteTheme = {
  fontDisplay: 'Cormorant Garamond',
  fontBody: 'DM Sans',
  colorBackground: '#F7F4EF',
  colorSurface: '#FFFFFF',
  colorText: '#2C2925',
  colorMuted: '#7A7268',
  colorHeading: '#14303A',
  colorPrimary: '#1F5A6E',
  colorPrimarySoft: '#E4F1F4',
  colorAccent: '#C4845A',
  colorBorder: '#E4DDD4',
};

/** Curated Google Font pairs — expressive, not generic AI defaults. */
export const THEME_FONT_OPTIONS: {
  id: string;
  label: string;
  display: string;
  body: string;
}[] = [
  {
    id: 'playfair-jakarta',
    label: 'Playfair + Jakarta (default)',
    display: 'Playfair Display',
    body: 'Plus Jakarta Sans',
  },
  {
    id: 'cormorant-dm',
    label: 'Cormorant + DM Sans',
    display: 'Cormorant Garamond',
    body: 'DM Sans',
  },
  {
    id: 'fraunces-nunito',
    label: 'Fraunces + Nunito Sans',
    display: 'Fraunces',
    body: 'Nunito Sans',
  },
  {
    id: 'libre-source',
    label: 'Libre Baskerville + Source Sans 3',
    display: 'Libre Baskerville',
    body: 'Source Sans 3',
  },
  {
    id: 'lora-karla',
    label: 'Lora + Karla',
    display: 'Lora',
    body: 'Karla',
  },
  {
    id: 'instrument-outfit',
    label: 'Instrument Serif + Outfit',
    display: 'Instrument Serif',
    body: 'Outfit',
  },
  {
    id: 'spectral-manrope',
    label: 'Spectral + Manrope',
    display: 'Spectral',
    body: 'Manrope',
  },
];

export const THEME_PRESETS: {
  id: string;
  label: string;
  description: string;
  theme: SiteTheme;
}[] = [
  {
    id: 'blue-ocean',
    label: 'Blue Ocean',
    description: 'Sea-mist pages, ocean-blue actions, and deep-water chrome.',
    theme: {
      fontDisplay: 'Spectral',
      fontBody: 'Manrope',
      colorBackground: '#EAF1F3',
      colorSurface: '#F3F7F8',
      colorText: '#163248',
      colorMuted: '#5A7A8C',
      colorHeading: '#082C46',
      colorPrimary: '#0E74AE',
      colorPrimarySoft: '#E4EEF1',
      colorAccent: '#149A96',
      colorBorder: '#D5E0E4',
    },
  },
  {
    id: 'ocean-gansbaai',
    label: 'Ocean Gansbaai',
    description: 'Sea-glass blues, misty foam, and softer coastal neutrals.',
    theme: {
      fontDisplay: 'Cormorant Garamond',
      fontBody: 'DM Sans',
      colorBackground: '#F2F8FA',
      colorSurface: '#FFFFFF',
      colorText: '#24404A',
      colorMuted: '#5E7C87',
      colorHeading: '#0F2E3A',
      colorPrimary: '#1D5A72',
      colorPrimarySoft: '#DFF0F5',
      colorAccent: '#E08E64',
      colorBorder: '#CFE2E8',
    },
  },
  {
    id: 'harbour-dawn',
    label: 'Harbour Dawn',
    description: 'Calm early-morning surf with pale sand and stone blue.',
    theme: {
      fontDisplay: 'Fraunces',
      fontBody: 'Nunito Sans',
      colorBackground: '#F7FBFC',
      colorSurface: '#FFFFFF',
      colorText: '#31454C',
      colorMuted: '#718991',
      colorHeading: '#173540',
      colorPrimary: '#3B7488',
      colorPrimarySoft: '#E8F3F6',
      colorAccent: '#CC7A52',
      colorBorder: '#D9E8EC',
    },
  },
  {
    id: 'kelp-sand',
    label: 'Kelp & Sand',
    description: 'A grounded Overberg palette with driftwood depth and shoreline sage.',
    theme: {
      fontDisplay: 'Lora',
      fontBody: 'Karla',
      colorBackground: '#F6F5F0',
      colorSurface: '#FFFDFC',
      colorText: '#3A372F',
      colorMuted: '#716A5C',
      colorHeading: '#223841',
      colorPrimary: '#355966',
      colorPrimarySoft: '#E6EEF0',
      colorAccent: '#B8744F',
      colorBorder: '#DED8CB',
    },
  },
];

const HEX = /^#([0-9a-fA-F]{6})$/;

function normalizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (HEX.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function normalizeFont(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  const trimmed = value.trim().slice(0, 80);
  // Reject CSS/HTML breakout characters before allowlisting
  if (/[<>"'`;{}\\]/.test(trimmed)) return fallback;

  const allowed = new Set<string>();
  for (const opt of THEME_FONT_OPTIONS) {
    allowed.add(opt.display);
    allowed.add(opt.body);
  }
  allowed.add(defaultSiteTheme.fontDisplay);
  allowed.add(defaultSiteTheme.fontBody);
  for (const preset of THEME_PRESETS) {
    allowed.add(preset.theme.fontDisplay);
    allowed.add(preset.theme.fontBody);
  }

  if (!allowed.has(trimmed)) return fallback;
  return trimmed;
}

export function mergeSiteTheme(partial?: Partial<SiteTheme> | null): SiteTheme {
  return {
    fontDisplay: normalizeFont(partial?.fontDisplay, defaultSiteTheme.fontDisplay),
    fontBody: normalizeFont(partial?.fontBody, defaultSiteTheme.fontBody),
    colorBackground: normalizeHex(partial?.colorBackground, defaultSiteTheme.colorBackground),
    colorSurface: normalizeHex(partial?.colorSurface, defaultSiteTheme.colorSurface),
    colorText: normalizeHex(partial?.colorText, defaultSiteTheme.colorText),
    colorMuted: normalizeHex(partial?.colorMuted, defaultSiteTheme.colorMuted),
    colorHeading: normalizeHex(partial?.colorHeading, defaultSiteTheme.colorHeading),
    colorPrimary: normalizeHex(partial?.colorPrimary, defaultSiteTheme.colorPrimary),
    colorPrimarySoft: normalizeHex(
      partial?.colorPrimarySoft,
      defaultSiteTheme.colorPrimarySoft
    ),
    colorAccent: normalizeHex(partial?.colorAccent, defaultSiteTheme.colorAccent),
    colorBorder: normalizeHex(partial?.colorBorder, defaultSiteTheme.colorBorder),
  };
}

export function themeToCssVars(theme: SiteTheme): Record<string, string> {
  const t = mergeSiteTheme(theme);
  return {
    '--font-serif': `'${t.fontDisplay}', Georgia, serif`,
    '--font-sans': `'${t.fontBody}', system-ui, sans-serif`,
    '--theme-bg': t.colorBackground,
    '--theme-surface': t.colorSurface,
    '--theme-text': t.colorText,
    '--theme-muted': t.colorMuted,
    '--theme-heading': t.colorHeading,
    '--theme-primary': t.colorPrimary,
    '--theme-primary-soft': t.colorPrimarySoft,
    '--theme-accent': t.colorAccent,
    '--theme-border': t.colorBorder,
  };
}

export function themeCssVarsToInlineStyle(theme: SiteTheme): string {
  return Object.entries(themeToCssVars(theme))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
}

/** Critical CSS block for first paint (before client JS). */
export function themeRootStyleTag(theme: SiteTheme): string {
  return `:root{${themeCssVarsToInlineStyle(theme)}}`;
}

/** Build Google Fonts CSS2 URL for the selected pair. */
export function googleFontsHref(theme: SiteTheme): string {
  const t = mergeSiteTheme(theme);
  const families = [t.fontDisplay, t.fontBody]
    .filter((f, i, arr) => arr.indexOf(f) === i)
    .map((name) => {
      const encoded = name.replace(/\s+/g, '+');
      return `family=${encoded}:ital,wght@0,300..800;1,300..800`;
    })
    .join('&');
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

export function applyThemeToDocument(theme: SiteTheme) {
  if (typeof document === 'undefined') return;
  const vars = themeToCssVars(theme);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }

  // Keep the critical style tag in sync (used for first paint / soft navigations)
  let styleTag = document.getElementById('koekeloer-theme-vars') as HTMLStyleElement | null;
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.id = 'koekeloer-theme-vars';
    document.head.appendChild(styleTag);
  }
  styleTag.textContent = themeRootStyleTag(theme);

  const href = googleFontsHref(theme);
  let link = document.getElementById('koekeloer-theme-fonts') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = 'koekeloer-theme-fonts';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.getAttribute('href') !== href) {
    link.setAttribute('href', href);
  }
}
