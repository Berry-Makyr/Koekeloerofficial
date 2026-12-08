'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Product, CartItem, Category, SiteContent, HeroSlide, LookbookItem, SiteTheme } from '@/types';
import { FREE_SHIPPING_THRESHOLD, COUPON_CODES } from '@/lib/utils';
import { defaultSiteContent } from '@/data/site-content';
import { onlyDatabaseProducts } from '@/lib/storefront-catalog';
import { categories as defaultCategories } from '@/data/categories';
import { sanitizeCatalogProducts } from '@/lib/catalog';
import { normalizeProductImages } from '@/lib/product-images';
import { lineStockCap, selectedUnitPrice } from '@/lib/variant-price';
import { mergeSiteSeo } from '@/lib/seo';
import { mergeSiteTheme } from '@/lib/theme';
import {
  defaultThemeConfig,
  mergeThemeConfig,
  themeConfigToLegacySiteTheme,
  type ThemeConfig,
} from '@/lib/theme-config';
import {
  getDefaultAnnouncementPromo,
  getDefaultPromoBanner,
} from '@/data/promotion';

/** Overlays only — never the full shipped catalogue (avoids localStorage quota wipes). */
const PRODUCTS_STORAGE_KEY = 'koekeloer_product_overlays_v14';
const PRODUCTS_STORAGE_LEGACY = [
  'koekeloer_custom_products_v13',
  'koekeloer_custom_products_v12',
  'koekeloer_custom_products_v11',
  'koekeloer_custom_products_v10',
];
const SITE_CONTENT_KEY = 'koekeloer_site_content_v12';
const SITE_CONTENT_LEGACY = [
  'koekeloer_site_content_v11',
  'koekeloer_site_content_v10',
  'koekeloer_site_content_v9',
];

function sanitizeProducts(list: Product[]): Product[] {
  return onlyDatabaseProducts(sanitizeCatalogProducts(list));
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeLocalStorageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('localStorage write failed (quota or private mode):', key, e);
    return false;
  }
}

function sanitizeSiteContent(raw: Partial<SiteContent> | null | undefined): SiteContent {
  const announcementPromo = getDefaultAnnouncementPromo();
  return {
    ...defaultSiteContent,
    ...(raw || {}),
    announcement: {
      ...defaultSiteContent.announcement,
      ...(raw?.announcement || {}),
      // Keep coupon fields aligned with the active promotion source of truth
      couponPrompt:
        raw?.announcement?.couponPrompt ??
        defaultSiteContent.announcement.couponPrompt ??
        announcementPromo.couponPrompt,
      couponCode:
        raw?.announcement?.couponCode ??
        defaultSiteContent.announcement.couponCode ??
        announcementPromo.couponCode,
    },
    promoBanner:
      raw?.promoBanner !== undefined
        ? raw.promoBanner
        : (defaultSiteContent.promoBanner ?? getDefaultPromoBanner()),
    brandStory: {
      ...defaultSiteContent.brandStory,
      ...(raw?.brandStory || {}),
      images: {
        ...defaultSiteContent.brandStory.images,
        ...(raw?.brandStory?.images || {}),
      },
    },
    seo: mergeSiteSeo(raw?.seo),
    theme: mergeSiteTheme(raw?.theme),
  };
}

interface ShopContextType {
  // Products Management
  products: Product[];
  addProduct: (product: Product) => void;
  updateProduct: (id: string, updated: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  resetProducts: () => void;

  // Categories Management (Admin & Shop)
  categories: Category[];
  addCategory: (category: Category) => void;
  updateCategory: (id: string, updated: Partial<Category>) => void;
  deleteCategory: (id: string) => void;
  resetCategories: () => void;
  /** Reload categories from the live database (public API). */
  reloadCategories: () => Promise<void>;

  // Site Content & Banners Management
  siteContent: SiteContent;
  updateSiteContent: (updated: Partial<SiteContent>) => void;
  /** Persist homepage marketing (hero/story/lookbook/etc) to the live database. */
  publishMarketingContent: (override?: Partial<SiteContent>) => Promise<void>;
  updateHeroSlide: (index: number, slide: Partial<HeroSlide>) => void;
  addHeroSlide: (slide: HeroSlide) => void;
  deleteHeroSlide: (index: number) => void;
  updateLookbookItem: (index: number, item: Partial<LookbookItem>) => void;
  resetSiteContent: () => void;

  // Cart
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, selectedVariant?: Record<string, string>) => void;
  removeFromCart: (productId: string, variantKey?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantKey?: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
  discountAmount: number;
  cartTotal: number;
  freeShippingRemaining: number;
  freeShippingProgress: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  
  // Wishlist
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;

  // Quick View Modal
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;

  // Search Modal
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;

  // Coupon
  activeCoupon: string | null;
  couponError: string | null;
  applyCoupon: (code: string) => boolean;
  removeCoupon: () => void;
  couponDiscountPercent: number;

  /** True after localStorage + server SEO/theme hydrate finishes */
  isHydrated: boolean;
  /** Set when catalog/site hydrate fails — shop UI should show an error, not spin forever */
  hydrateError: string | null;

  /** Full published ThemeConfig (design tokens) */
  themeConfig: ThemeConfig;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

function getVariantKey(variants?: Record<string, string>): string {
  if (!variants || Object.keys(variants).length === 0) return 'default';
  return Object.entries(variants)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join('|');
}

export function ShopProvider({
  children,
  initialTheme,
  initialThemeConfig,
}: {
  children: React.ReactNode;
  /** Server-persisted theme so first client render matches SSR (no flash). */
  initialTheme?: SiteTheme;
  initialThemeConfig?: ThemeConfig;
}) {
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() =>
    mergeThemeConfig(initialThemeConfig || defaultThemeConfig())
  );
  const [siteContentState, setSiteContentState] = useState<SiteContent>(() =>
    sanitizeSiteContent({
      ...defaultSiteContent,
      theme:
        initialTheme ||
        themeConfigToLegacySiteTheme(mergeThemeConfig(initialThemeConfig)) ||
        defaultSiteContent.theme,
    })
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [activeCoupon, setActiveCoupon] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [hydrateError, setHydrateError] = useState<string | null>(null);

  // Single catalogue source: database via /api/products (+ /api/categories).
  // Admin Products panel uses the same DB — shop and admin stay in sync.
  // An empty DB catalogue is valid (shows empty shop). Never fall back to static data/products.ts.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!cancelled) {
        setHydrateError(null);
      }

      let liveTheme = initialTheme || defaultSiteContent.theme;
      try {
        const themeRes = await fetch('/api/theme', {
          signal: AbortSignal.timeout(8000),
          cache: 'no-store',
        });
        if (themeRes.ok && !cancelled) {
          const themeData = await themeRes.json();
          if (themeData?.config) {
            const cfg = mergeThemeConfig(themeData.config);
            setThemeConfig(cfg);
            liveTheme = themeData.theme || themeConfigToLegacySiteTheme(cfg);
          } else if (themeData?.theme) {
            liveTheme = mergeSiteTheme(themeData.theme);
          }
        }
      } catch {
        // The server already painted the published theme.
      }

      try {
        let dbProducts: Product[] = [];
        let dbCategories: Category[] = [];
        let productsLoaded = false;
        let categoriesLoaded = false;

        try {
          const catalogRes = await fetch('/api/products', {
            signal: AbortSignal.timeout(20000),
            cache: 'no-store',
          });
          if (catalogRes.ok) {
            const catalogData = await catalogRes.json();
            if (Array.isArray(catalogData?.products)) {
              dbProducts = sanitizeProducts(catalogData.products);
              productsLoaded = true;
            }
          } else if (!cancelled) {
            setHydrateError('Could not load the product catalogue from the server.');
          }
        } catch (e) {
          console.error('Failed to load /api/products', e);
          if (!cancelled) {
            setHydrateError('Could not load the product catalogue from the server.');
          }
        }

        try {
          const catRes = await fetch('/api/categories', {
            signal: AbortSignal.timeout(12000),
            cache: 'no-store',
          });
          if (catRes.ok) {
            const catData = await catRes.json();
            if (Array.isArray(catData?.categories)) {
              dbCategories = catData.categories.map(
                (c: {
                  id: string;
                  name: string;
                  slug: string;
                  description?: string | null;
                  image?: string | null;
                  _count?: { products?: number };
                }) => ({
                  id: c.id,
                  name: c.name,
                  slug: c.slug,
                  description: c.description || '',
                  image: c.image || '',
                  itemCount: c._count?.products ?? 0,
                  featured: true,
                })
              );
              categoriesLoaded = true;
            }
          }
        } catch (e) {
          console.error('Failed to load /api/categories', e);
        }

        if (!cancelled) {
          // Empty array is intentional when the live catalogue is empty.
          if (productsLoaded) {
            setProductsList(dbProducts);
          } else {
            setProductsList([]);
          }
          setCategoriesList(categoriesLoaded ? dbCategories : []);
        }

        // Cache last DB response (including empty) so we never resurrect a stale static dump
        safeLocalStorageSet(
          'koekeloer_db_catalog_cache_v2',
          JSON.stringify({
            products: productsLoaded ? dbProducts : [],
            categories: categoriesLoaded ? dbCategories : [],
            at: Date.now(),
          })
        );
        try {
          localStorage.removeItem('koekeloer_db_catalog_cache_v1');
        } catch {
          /* ignore */
        }

        // Clear legacy browser product-edit dumps so they cannot diverge from DB
        for (const key of [PRODUCTS_STORAGE_KEY, ...PRODUCTS_STORAGE_LEGACY]) {
          try {
            localStorage.removeItem(key);
          } catch {
            // ignore
          }
        }
        try {
          localStorage.removeItem('koekeloer_custom_categories_v7');
        } catch {
          // ignore
        }

        // Site Content (SEO/theme/settings — not the product catalogue)
        const hadCurrentSiteContent = Boolean(localStorage.getItem(SITE_CONTENT_KEY));
        let savedContent: string | null = localStorage.getItem(SITE_CONTENT_KEY);
        let migratedFromLegacySiteContent = false;
        if (!savedContent) {
          for (const key of SITE_CONTENT_LEGACY) {
            savedContent = localStorage.getItem(key);
            if (savedContent) {
              migratedFromLegacySiteContent = true;
              break;
            }
          }
        }
        const bootTheme = liveTheme;
        let nextContent = sanitizeSiteContent({
          ...defaultSiteContent,
          theme: bootTheme,
        });
        if (savedContent) {
          const parsed = safeParseJson<Partial<SiteContent>>(savedContent);
          if (parsed && typeof parsed === 'object') {
            nextContent = sanitizeSiteContent({
              ...parsed,
              theme: bootTheme,
              heroSlides: defaultSiteContent.heroSlides,
              brandStory: {
                ...defaultSiteContent.brandStory,
                ...(parsed.brandStory || {}),
                images: defaultSiteContent.brandStory.images,
              },
              lookbookItems: defaultSiteContent.lookbookItems,
              ...(migratedFromLegacySiteContent || !hadCurrentSiteContent
                ? {
                    announcement: {
                      ...(parsed.announcement || {}),
                      message:
                        parsed.announcement?.message ||
                        defaultSiteContent.announcement.message,
                      ...getDefaultAnnouncementPromo(),
                    },
                    promoBanner: getDefaultPromoBanner(),
                  }
                : {}),
            });
          }
        }
        try {
          const seoRes = await fetch('/api/seo', { signal: AbortSignal.timeout(8000) });
          if (seoRes.ok) {
            const seoData = await seoRes.json();
            if (seoData?.seo) {
              nextContent = sanitizeSiteContent({ ...nextContent, seo: seoData.seo });
            }
          }
        } catch {
          // offline / first load — local defaults are fine
        }
        try {
          const settingsRes = await fetch('/api/settings', { signal: AbortSignal.timeout(8000) });
          if (settingsRes.ok) {
            const settingsData = await settingsRes.json();
            if (settingsData?.promoBanner) {
              nextContent = sanitizeSiteContent({
                ...nextContent,
                promoBanner: {
                  ...nextContent.promoBanner,
                  tag: settingsData.promoBanner.tag || '',
                  title: settingsData.promoBanner.title || '',
                  highlightText: settingsData.promoBanner.highlightText || '',
                  description: settingsData.promoBanner.description || '',
                  couponCode: settingsData.promoBanner.couponCode || '',
                  ctaText: settingsData.promoBanner.ctaText || 'Shop now',
                  ctaLink: settingsData.promoBanner.ctaLink || '/shop',
                  footerNote: settingsData.promoBanner.footerNote || '',
                },
              });
            }
          }
        } catch {
          // keep defaults
        }
        try {
          const marketingRes = await fetch('/api/marketing', {
            signal: AbortSignal.timeout(8000),
            cache: 'no-store',
          });
          if (marketingRes.ok) {
            const marketingData = await marketingRes.json();
            if (marketingData?.marketing) {
              const m = marketingData.marketing;
              const slides = Array.isArray(m.heroSlides)
                ? m.heroSlides.filter(
                    (slide: { image?: string; title?: string } | null) =>
                      slide && (slide.image || slide.title)
                  )
                : [];
              const story = m.brandStory;
              const hasStory = !!(
                story &&
                (story.title || story.paragraph1 || story.images?.showroom)
              );
              const lookbook = Array.isArray(m.lookbookItems)
                ? m.lookbookItems.filter((item: { image?: string } | null) => item?.image)
                : [];
              nextContent = sanitizeSiteContent({
                ...nextContent,
                announcement: m.announcement?.message ? m.announcement : nextContent.announcement,
                heroSlides: slides.length > 0 ? slides : nextContent.heroSlides,
                brandStory: hasStory ? story : nextContent.brandStory,
                lookbookTitle: m.lookbookTitle || nextContent.lookbookTitle,
                lookbookSubtitle: m.lookbookSubtitle || nextContent.lookbookSubtitle,
                lookbookItems: lookbook.length > 0 ? lookbook : nextContent.lookbookItems,
                footerBio: m.footerBio || nextContent.footerBio,
              });
            }
          }
        } catch {
          // keep local / defaults
        }

        if (!cancelled) {
          setSiteContentState(nextContent);
        }
        safeLocalStorageSet(SITE_CONTENT_KEY, JSON.stringify(nextContent));
        for (const key of SITE_CONTENT_LEGACY) {
          try {
            localStorage.removeItem(key);
          } catch {
            // ignore
          }
        }

        // Cart & Wishlist — clamp against live catalogue
        const catalogById = new Map(dbProducts.map((p) => [p.id, p]));
        const savedCart = safeParseJson<CartItem[]>(localStorage.getItem('koekeloer_cart'));
        if (Array.isArray(savedCart)) {
          const sanitizedCart = savedCart
            .filter((item) => item?.product?.id && item.quantity > 0)
            .map((item) => {
              const product = catalogById.get(item.product.id);
              if (!product || product.stockStatus === 'out_of_stock') return null;
              const maxStock = lineStockCap(product, item.selectedVariant);
              if (maxStock <= 0) return null;
              return {
                ...item,
                product,
                quantity: Math.min(maxStock, Math.max(1, item.quantity)),
              } as CartItem;
            })
            .filter(Boolean) as CartItem[];
          if (!cancelled) setCart(sanitizedCart);
        }

        const savedWishlist = safeParseJson<string[]>(localStorage.getItem('koekeloer_wishlist'));
        if (Array.isArray(savedWishlist) && !cancelled) {
          setWishlist(savedWishlist.filter((id) => catalogById.has(id)));
        }

        const savedCoupon = localStorage.getItem('koekeloer_coupon');
        const savedCouponCode = savedCoupon?.trim().toUpperCase() || '';
        if (savedCouponCode && COUPON_CODES[savedCouponCode] && !cancelled) {
          setActiveCoupon(savedCouponCode);
        } else if (savedCoupon) {
          localStorage.removeItem('koekeloer_coupon');
        }
      } catch (e) {
        console.error('Error hydrating store', e);
        if (!cancelled) {
          setProductsList([]);
          setCategoriesList([]);
          setHydrateError('Could not load the store catalogue. Please refresh.');
        }
      }
      if (!cancelled) setIsHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [initialTheme, initialThemeConfig]);

  // Product list is DB-backed — do not sync edits into localStorage overlays.
  // (addProduct/updateProduct remain for legacy Website Editor tools only; prefer Admin → Products.)

  // Categories come from /api/categories on each load (same DB as admin).

  // Sync site content to localStorage
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(SITE_CONTENT_KEY, JSON.stringify(siteContentState));
    } catch (e) {
      console.error('Error saving site content', e);
    }
  }, [siteContentState, isHydrated]);

  // Sync cart & wishlist
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem('koekeloer_cart', JSON.stringify(cart));
    } catch (e) {
      console.error('Error saving cart', e);
    }
  }, [cart, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem('koekeloer_wishlist', JSON.stringify(wishlist));
    } catch (e) {
      console.error('Error saving wishlist', e);
    }
  }, [wishlist, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      if (activeCoupon) {
        localStorage.setItem('koekeloer_coupon', activeCoupon);
      } else {
        localStorage.removeItem('koekeloer_coupon');
      }
    } catch (e) {
      console.error('Error saving coupon', e);
    }
  }, [activeCoupon, isHydrated]);

  // Product Management Operations
  const addProduct = (product: Product) => {
    setProductsList((prev) => [
      { ...product, images: normalizeProductImages(product.images) },
      ...prev,
    ]);
  };

  const updateProduct = (id: string, updated: Partial<Product>) => {
    setProductsList((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...updated };
        if (updated.images) {
          next.images = normalizeProductImages(updated.images);
        }
        return next;
      })
    );
  };

  const deleteProduct = (id: string) => {
    setProductsList((prev) => prev.filter((p) => p.id !== id));
    setCart((prev) => prev.filter((item) => item.product.id !== id));
    setWishlist((prev) => prev.filter((wId) => wId !== id));
  };

  const resetProducts = () => {
    // Reload from DB — local reset is not authoritative
    void fetch('/api/products', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.products)) {
          setProductsList(sanitizeProducts(data.products));
        } else {
          setProductsList([]);
        }
      })
      .catch(() => {
        setProductsList([]);
        setHydrateError('Could not reload products from the server.');
      });
  };

  // Category Management Operations
  const mapDbCategories = (rows: unknown[]): Category[] =>
    (rows as Array<{
      id: string;
      name: string;
      slug: string;
      description?: string | null;
      image?: string | null;
      _count?: { products?: number };
    }>).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description || '',
      image: c.image || '',
      itemCount: c._count?.products ?? 0,
      featured: true,
    }));

  const reloadCategories = async () => {
    try {
      const catRes = await fetch('/api/categories', {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      });
      if (!catRes.ok) throw new Error('Failed to reload categories');
      const catData = await catRes.json();
      if (Array.isArray(catData?.categories)) {
        setCategoriesList(mapDbCategories(catData.categories));
      }
    } catch (e) {
      console.error(e);
      setHydrateError('Could not reload categories from the server.');
    }
  };

  const addCategory = (category: Category) => {
    setCategoriesList((prev) => [...prev, category]);
  };

  const updateCategory = (id: string, updated: Partial<Category>) => {
    setCategoriesList((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updated } : c))
    );
  };

  const deleteCategory = (id: string) => {
    setCategoriesList((prev) => prev.filter((c) => c.id !== id));
  };

  const resetCategories = () => {
    // Never resurrect static seed data — reload authoritative DB catalogue
    void reloadCategories();
  };

  // Site Content Management Operations
  const updateSiteContent = (updated: Partial<SiteContent>) => {
    setSiteContentState((prev) => sanitizeSiteContent({ ...prev, ...updated }));
  };

  const publishMarketingContent = async (override?: Partial<SiteContent>) => {
    const snapshot = sanitizeSiteContent({ ...siteContentState, ...override });
    const payload = {
      announcement: snapshot.announcement,
      heroSlides: snapshot.heroSlides,
      brandStory: snapshot.brandStory,
      lookbookTitle: snapshot.lookbookTitle,
      lookbookSubtitle: snapshot.lookbookSubtitle,
      lookbookItems: snapshot.lookbookItems,
      footerBio: snapshot.footerBio,
    };
    const res = await fetch('/api/admin/marketing', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ marketing: payload }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error || 'Failed to publish website content');
    }
    setSiteContentState(snapshot);
  };

  const updateHeroSlide = (index: number, updatedSlide: Partial<HeroSlide>) => {
    setSiteContentState((prev) => {
      const slides = [...prev.heroSlides];
      if (slides[index]) {
        slides[index] = { ...slides[index], ...updatedSlide };
      }
      return { ...prev, heroSlides: slides };
    });
  };

  const addHeroSlide = (slide: HeroSlide) => {
    setSiteContentState((prev) => ({
      ...prev,
      heroSlides: [...prev.heroSlides, slide],
    }));
  };

  const deleteHeroSlide = (index: number) => {
    setSiteContentState((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.filter((_, i) => i !== index),
    }));
  };

  const updateLookbookItem = (index: number, item: Partial<LookbookItem>) => {
    setSiteContentState((prev) => {
      const items = [...prev.lookbookItems];
      if (items[index]) {
        items[index] = { ...items[index], ...item };
      }
      return { ...prev, lookbookItems: items };
    });
  };

  const resetSiteContent = () => {
    setSiteContentState(sanitizeSiteContent(defaultSiteContent));
    try {
      localStorage.setItem(SITE_CONTENT_KEY, JSON.stringify(defaultSiteContent));
      for (const key of SITE_CONTENT_LEGACY) {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const addToCart = (product: Product, quantity = 1, selectedVariant?: Record<string, string>) => {
    if (product.stockStatus === 'out_of_stock') {
      return;
    }
    const maxStock = lineStockCap(product, selectedVariant);
    if (maxStock <= 0) return;

    const variantKey = getVariantKey(selectedVariant);
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id && getVariantKey(item.selectedVariant) === variantKey
      );

      if (existingIndex > -1) {
        const updated = [...prev];
        const nextQty = Math.min(maxStock, updated[existingIndex].quantity + quantity);
        updated[existingIndex] = {
          ...updated[existingIndex],
          product,
          quantity: nextQty,
        };
        return updated;
      }

      return [
        ...prev,
        { product, quantity: Math.min(maxStock, Math.max(1, quantity)), selectedVariant },
      ];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (productId: string, variantKey = 'default') => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.product.id === productId && getVariantKey(item.selectedVariant) === variantKey)
      )
    );
  };

  const updateQuantity = (productId: string, quantity: number, variantKey = 'default') => {
    if (quantity <= 0) {
      removeFromCart(productId, variantKey);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId && getVariantKey(item.selectedVariant) === variantKey) {
          const maxStock = lineStockCap(item.product, item.selectedVariant);
          if (maxStock <= 0) {
            return item;
          }
          return { ...item, quantity: Math.min(maxStock, quantity) };
        }
        return item;
      }).filter((item) => {
        if (item.product.id !== productId) return true;
        if (getVariantKey(item.selectedVariant) !== variantKey) return true;
        return item.product.stockStatus !== 'out_of_stock';
      })
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const isInWishlist = (productId: string) => wishlist.includes(productId);

  const applyCoupon = (code: string): boolean => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setCouponError('Enter a promotion code');
      return false;
    }
    const match = COUPON_CODES[normalized];
    if (!match) {
      setActiveCoupon(null);
      setCouponError('This promotion code is not valid');
      return false;
    }
    setActiveCoupon(normalized);
    setCouponError(null);
    return true;
  };

  const removeCoupon = () => {
    setActiveCoupon(null);
    setCouponError(null);
  };

  const couponDiscountPercent = activeCoupon && COUPON_CODES[activeCoupon] ? COUPON_CODES[activeCoupon].discountPercent : 0;

  const cartCount = useMemo(() => cart.reduce((total, item) => total + item.quantity, 0), [cart]);

  const cartSubtotal = useMemo(
    () => cart.reduce((total, item) => total + selectedUnitPrice(item.product, item.selectedVariant) * item.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(
    () => (cartSubtotal * couponDiscountPercent) / 100,
    [cartSubtotal, couponDiscountPercent]
  );

  const cartTotal = useMemo(() => Math.max(0, cartSubtotal - discountAmount), [cartSubtotal, discountAmount]);

  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);
  const freeShippingProgress = Math.min(100, Math.round((cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <ShopContext.Provider
      value={{
        products: productsList,
        addProduct,
        updateProduct,
        deleteProduct,
        resetProducts,
        categories: categoriesList,
        addCategory,
        updateCategory,
        deleteCategory,
        resetCategories,
        reloadCategories,
        siteContent: siteContentState,
        updateSiteContent,
        publishMarketingContent,
        updateHeroSlide,
        addHeroSlide,
        deleteHeroSlide,
        updateLookbookItem,
        resetSiteContent,
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        cartSubtotal,
        discountAmount,
        cartTotal,
        freeShippingRemaining,
        freeShippingProgress,
        isCartOpen,
        setIsCartOpen,
        wishlist,
        toggleWishlist,
        isInWishlist,
        quickViewProduct,
        setQuickViewProduct,
        isSearchOpen,
        setIsSearchOpen,
        activeCoupon,
        couponError,
        applyCoupon,
        removeCoupon,
        couponDiscountPercent,
        isHydrated,
        hydrateError,
        themeConfig,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
}
