'use client';

import React, { useEffect, useMemo } from 'react';
import {
  googleFontsHrefFromConfig,
  themeConfigToCssVars,
  type ThemeConfig,
} from '@/lib/theme-config';
import { useShop } from '@/context/ShopContext';
import { cn } from '@/lib/utils';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_WIDTH: Record<PreviewViewport, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

const FALLBACK_PRODUCTS = [
  { name: 'Coastal Linen Throw', category: 'Home', price: 689, originalPrice: 849, isSale: true },
  { name: 'Sea Glass Candle', category: 'Lifestyle', price: 245, isSale: false },
  { name: 'Driftwood Frame', category: 'Decor', price: 420, isSale: false },
];

type PreviewProduct = {
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  isSale?: boolean;
  image?: string;
};

export default function ThemeStudioPreview({
  config,
  viewport,
}: {
  config: ThemeConfig;
  viewport: PreviewViewport;
}) {
  const { products } = useShop();

  const previewProducts: PreviewProduct[] = useMemo(() => {
    if (products?.length) {
      return products.slice(0, 3).map((p) => ({
        name: p.name,
        category: p.category || 'Shop',
        price: p.price,
        originalPrice: p.originalPrice,
        isSale: Boolean(p.isSale || (p.originalPrice && p.originalPrice > p.price)),
        image: p.images?.[0],
      }));
    }
    return FALLBACK_PRODUCTS;
  }, [products]);

  const cssVars = useMemo(() => themeConfigToCssVars(config), [config]);

  useEffect(() => {
    const href = googleFontsHrefFromConfig(config);
    let link = document.getElementById('koekeloer-theme-studio-preview-fonts') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = 'koekeloer-theme-studio-preview-fonts';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  }, [config]);

  const headerBg =
    config.header.style === 'transparent' ? 'transparent' : 'var(--theme-header-bg)';
  const headerText =
    config.header.style === 'solid' ? 'var(--theme-footer-text)' : 'var(--theme-heading)';

  const sectionBg =
    config.sections.defaultBackground === 'surface'
      ? 'var(--theme-surface)'
      : config.sections.defaultBackground === 'soft'
        ? 'var(--theme-surface-muted)'
        : 'var(--theme-bg)';

  const align = config.sections.headingAlign === 'center' ? 'text-center' : 'text-left';
  const eyebrow =
    config.sections.eyebrowStyle === 'caps'
      ? 'uppercase tracking-[0.18em] text-[10px]'
      : 'tracking-normal text-xs';

  const primaryBtn =
    config.buttons.primaryStyle === 'soft'
      ? {
          background: 'var(--theme-primary-soft)',
          color: 'var(--theme-primary)',
        }
      : {
          background: 'var(--theme-primary)',
          color: 'var(--theme-button-text)',
        };

  const secondaryBtn =
    config.buttons.secondaryStyle === 'ghost'
      ? {
          background: 'transparent',
          color: 'var(--theme-primary)',
          border: 'none',
        }
      : {
          background: 'transparent',
          color: 'var(--theme-primary)',
          border: `${config.borders.width}px solid var(--theme-border)`,
        };

  return (
    <div className="h-full w-full flex justify-center bg-sand-100/80 overflow-auto p-3 sm:p-4">
      <div
        className="transition-all duration-300 ease-out shadow-soft border border-sand-300/80 overflow-hidden bg-white self-start"
        style={{
          width: VIEWPORT_WIDTH[viewport],
          maxWidth: '100%',
          borderRadius: 12,
        }}
      >
        <div
          className="theme-studio-preview origin-top"
          style={
            {
              ...cssVars,
              background: 'var(--theme-bg)',
              color: 'var(--theme-text)',
              fontFamily: 'var(--font-sans)',
              fontWeight: 'var(--font-body-weight)' as unknown as number,
              fontSize: `calc(14px * var(--scale-body))`,
            } as React.CSSProperties
          }
        >
          {config.header.showAnnouncement && (
            <div
              className="px-4 py-2 text-center text-[11px] font-medium"
              style={{
                background: 'var(--theme-announcement-bg)',
                color: 'var(--theme-announcement-text)',
              }}
            >
              Free local delivery on orders over R1&nbsp;500 · Gansbaai &amp; surrounds
            </div>
          )}

          <header
            className="flex items-center justify-between px-4 sm:px-6 border-b"
            style={{
              height: 'var(--header-height)',
              background: headerBg,
              color: headerText,
              borderColor: 'var(--theme-border)',
              position: config.header.sticky ? 'sticky' : 'relative',
              top: 0,
              zIndex: 10,
            }}
          >
            <div
              className="font-semibold tracking-tight whitespace-nowrap"
              style={{
                fontFamily: 'var(--font-serif)',
                fontWeight: 'var(--font-heading-weight)' as unknown as number,
                fontSize: `calc(1.15rem * var(--logo-scale))`,
                color: headerText,
              }}
            >
              {config.branding.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={config.branding.logoUrl}
                  alt="Logo"
                  style={{
                    width: 'var(--logo-width)',
                    maxHeight: 40,
                    objectFit: 'contain',
                  }}
                />
              ) : (
                'KOEKELOER'
              )}
            </div>
            <nav
              className="hidden sm:flex items-center text-[12px] font-medium"
              style={{ gap: config.header.navSpacing }}
            >
              {['Shop', 'About', 'Stores', 'Contact'].map((item) => (
                <span key={item} style={{ color: headerText, opacity: 0.9 }}>
                  {item}
                </span>
              ))}
            </nav>
            <div className="flex items-center gap-3 text-[12px]" style={{ color: headerText }}>
              <span>Bag</span>
              <span>Bag</span>
            </div>
          </header>

          {/* Hero */}
          <section
            className="relative px-4 sm:px-8 py-10 sm:py-14 overflow-hidden"
            style={{ background: sectionBg }}
          >
            <div
              className="absolute inset-0 opacity-40"
              style={{
                background:
                  'linear-gradient(135deg, var(--theme-primary-soft) 0%, transparent 55%, var(--theme-surface-muted) 100%)',
              }}
            />
            <div className={cn('relative max-w-xl space-y-3', align)}>
              <p className={cn(eyebrow, 'font-semibold')} style={{ color: 'var(--theme-accent)' }}>
                Overberg coastal living
              </p>
              <h1
                className="leading-[1.15]"
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 'var(--font-heading-weight)' as unknown as number,
                  letterSpacing: 'var(--tracking-heading)',
                  color: 'var(--theme-heading)',
                  fontSize: `calc(2rem * var(--scale-heading))`,
                }}
              >
                Soft ocean light for every room
              </h1>
              <p className="text-[13px] leading-relaxed max-w-md" style={{ color: 'var(--theme-text-secondary)' }}>
                Curated homeware and gifts inspired by Gansbaai&apos;s shoreline: ivory, seafoam, and
                driftwood warmth.
              </p>
              <div
                className={cn('flex flex-wrap gap-2 pt-2', config.sections.headingAlign === 'center' && 'justify-center')}
              >
                <button
                  type="button"
                  className="inline-flex items-center justify-center text-[12px] font-semibold"
                  style={{
                    ...primaryBtn,
                    height: 'var(--btn-height)',
                    paddingInline: 'var(--btn-pad-x)',
                    borderRadius: 'var(--radius-button)',
                  }}
                >
                  Shop the collection
                </button>
                <button
                  type="button"
                  className="inline-flex items-center justify-center text-[12px] font-semibold"
                  style={{
                    ...secondaryBtn,
                    height: 'var(--btn-height)',
                    paddingInline: 'var(--btn-pad-x)',
                    borderRadius: 'var(--radius-button)',
                  }}
                >
                  Visit stores
                </button>
              </div>
            </div>
          </section>

          {/* Category tiles */}
          <section className="px-4 sm:px-6 py-8" style={{ background: 'var(--theme-bg)' }}>
            <div className={cn('mb-4', align)}>
              <p className={cn(eyebrow, 'font-semibold mb-1')} style={{ color: 'var(--theme-muted)' }}>
                Browse
              </p>
              <h2
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 'var(--font-heading-weight)' as unknown as number,
                  color: 'var(--theme-heading)',
                  fontSize: `calc(1.35rem * var(--scale-heading))`,
                  letterSpacing: 'var(--tracking-heading)',
                }}
              >
                Shop by mood
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3" style={{ gap: 'var(--layout-grid-gap)' }}>
              {['Coastal', 'Linen', 'Gifts'].map((label, i) => (
                <div
                  key={label}
                  className="aspect-[4/3] flex items-end p-3"
                  style={{
                    borderRadius: 'var(--radius-image)',
                    background:
                      i === 0
                        ? 'var(--theme-primary-soft)'
                        : i === 1
                          ? 'var(--theme-surface-muted)'
                          : 'linear-gradient(160deg, var(--theme-accent)22, var(--theme-surface-muted))',
                    border: `${config.borders.width}px solid var(--theme-border)`,
                  }}
                >
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: 'var(--theme-heading)', fontFamily: 'var(--font-serif)' }}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Product cards */}
          <section className="px-4 sm:px-6 pb-8" style={{ background: 'var(--theme-bg)' }}>
            <div className={cn('mb-4', align)}>
              <h2
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 'var(--font-heading-weight)' as unknown as number,
                  color: 'var(--theme-heading)',
                  fontSize: `calc(1.35rem * var(--scale-heading))`,
                }}
              >
                Featured pieces
              </h2>
            </div>
            <div
              className="grid grid-cols-1 sm:grid-cols-3"
              style={{ gap: 'var(--layout-card-gap)' }}
            >
              {previewProducts.map((p) => (
                <article
                  key={p.name}
                  className="overflow-hidden transition-transform"
                  style={{
                    borderRadius: 'var(--radius-card)',
                    background: 'var(--theme-surface)',
                    border: `${config.borders.width}px solid var(--theme-border)`,
                    boxShadow: config.productCard.shadow ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  <div
                    className="relative w-full overflow-hidden"
                    style={{
                      aspectRatio: 'var(--product-aspect)',
                      background: 'var(--theme-surface-muted)',
                      borderRadius: `var(--radius-image) var(--radius-image) 0 0`,
                    }}
                  >
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image} alt="" className="theme-product-photo absolute inset-0" />
                    ) : (
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(145deg, var(--theme-primary-soft), var(--theme-surface-muted) 60%, var(--theme-border))',
                        }}
                      />
                    )}
                    {p.isSale && (
                      <span
                        className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          background: 'var(--theme-sale)',
                          color: '#fff',
                          borderRadius: 'var(--radius-badge)',
                        }}
                      >
                        Sale
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-1">
                    {config.productCard.showCategory && (
                      <p className="text-[10px] font-medium" style={{ color: 'var(--theme-muted)' }}>
                        {p.category}
                      </p>
                    )}
                    <h3
                      className="text-[13px] leading-snug"
                      style={{
                        fontFamily: 'var(--font-serif)',
                        color: 'var(--theme-heading)',
                        fontWeight: 600,
                      }}
                    >
                      {p.name}
                    </h3>
                    <div className="flex items-baseline gap-2 pt-0.5">
                      <span className="text-[13px] font-semibold" style={{ color: 'var(--theme-text)' }}>
                        R{p.price.toLocaleString('en-ZA')}
                      </span>
                      {p.originalPrice && p.originalPrice > p.price && (
                        <span
                          className="text-[11px] line-through"
                          style={{ color: 'var(--theme-muted)' }}
                        >
                          R{p.originalPrice.toLocaleString('en-ZA')}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Text section */}
          <section
            className="px-4 sm:px-8 py-10"
            style={{
              background: 'var(--theme-surface-muted)',
              borderTop: `${config.borders.width}px solid var(--theme-border)`,
            }}
          >
            <div className={cn('max-w-lg mx-auto space-y-3', align)}>
              <h2
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontWeight: 'var(--font-heading-weight)' as unknown as number,
                  color: 'var(--theme-heading)',
                  fontSize: `calc(1.4rem * var(--scale-heading))`,
                }}
              >
                A boutique rooted in the Overberg
              </h2>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--theme-text-secondary)' }}>
                From linen throws to coastal gifts, every piece is chosen for calm textures and lasting
                quality, ready for your home by the sea.
              </p>
              <a
                href="#preview"
                className="inline-block text-[12px] font-semibold underline-offset-2"
                style={{ color: 'var(--theme-link)' }}
                onClick={(e) => e.preventDefault()}
              >
                Read our story
              </a>
            </div>
          </section>

          {/* Newsletter */}
          <section className="px-4 sm:px-6 py-8" style={{ background: 'var(--theme-bg)' }}>
            <div
              className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between"
              style={{
                background: 'var(--theme-primary-soft)',
                borderRadius: 'var(--radius-card)',
                border: `${config.borders.width}px solid var(--theme-border)`,
              }}
            >
              <div>
                <h3
                  className="text-[15px]"
                  style={{
                    fontFamily: 'var(--font-serif)',
                    color: 'var(--theme-heading)',
                    fontWeight: 600,
                  }}
                >
                  Stay in the swell
                </h3>
                <p className="text-[12px] mt-1" style={{ color: 'var(--theme-text-secondary)' }}>
                  New arrivals and store notes. No spam.
                </p>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <input
                  readOnly
                  placeholder="you@email.com"
                  className="flex-1 sm:w-44 px-3 text-[12px] outline-none"
                  style={{
                    height: 'var(--btn-height)',
                    borderRadius: 'var(--radius-input)',
                    border: `${config.borders.width}px solid var(--theme-border)`,
                    background: 'var(--theme-surface)',
                    color: 'var(--theme-text)',
                  }}
                />
                <button
                  type="button"
                  className="shrink-0 text-[12px] font-semibold px-4"
                  style={{
                    ...primaryBtn,
                    height: 'var(--btn-height)',
                    borderRadius: 'var(--radius-button)',
                  }}
                >
                  Join
                </button>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer
            className="px-4 sm:px-6"
            style={{
              background:
                config.footer.style === 'light'
                  ? 'var(--theme-surface)'
                  : config.footer.style === 'brand'
                    ? 'var(--theme-primary)'
                    : 'var(--theme-footer-bg)',
              color:
                config.footer.style === 'light'
                  ? 'var(--theme-text)'
                  : 'var(--theme-footer-text)',
              paddingBlock: 'var(--footer-spacing)',
            }}
          >
            <div
              className="grid gap-6 text-[11px]"
              style={{
                gridTemplateColumns: `repeat(${config.footer.columns}, minmax(0, 1fr))`,
              }}
            >
              <div className="space-y-2 col-span-full sm:col-span-1">
                <p
                  className="text-sm font-semibold"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  Koekeloer
                </p>
                <p className="opacity-80 leading-relaxed">
                  Coastal boutique living from Gansbaai.
                </p>
              </div>
              {['Shop', 'Visit', 'Help'].slice(0, config.footer.columns - 1).map((col) => (
                <div key={col} className="space-y-1.5 hidden sm:block">
                  <p className="font-semibold mb-2 opacity-90">{col}</p>
                  <p className="opacity-70">Link one</p>
                  <p className="opacity-70">Link two</p>
                  <p className="opacity-70">Link three</p>
                </div>
              ))}
            </div>
            <div
              className="mt-8 pt-4 text-[10px] opacity-60"
              style={{
                borderTop: `${config.borders.width}px solid currentColor`,
                opacity: config.borders.dividerOpacity,
              }}
            >
              © Koekeloer · Theme Studio preview
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
