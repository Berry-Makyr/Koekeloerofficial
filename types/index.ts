export interface PageSeo {
  title?: string;
  description?: string;
  keywords?: string;
  ogImage?: string;
  noIndex?: boolean;
}

export interface SiteSeoConfig {
  siteName: string;
  defaultTitle: string;
  titleTemplate: string;
  defaultDescription: string;
  keywords: string;
  ogImage: string;
  canonicalBase: string;
  twitterHandle?: string;
  robotsIndex: boolean;
  pages: {
    home: PageSeo;
    shop: PageSeo;
    about: PageSeo;
    stores: PageSeo;
    contact: PageSeo;
    checkout: PageSeo;
  };
  /** Per-product SEO overrides keyed by catalog product id */
  products?: Record<string, PageSeo>;
  /** Per-category SEO overrides keyed by category slug */
  categories?: Record<string, PageSeo>;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  subcategory?: string;
  subcategorySlug?: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  description: string;
  shortDescription: string;
  features: string[];
  dimensions?: string;
  materials?: string;
  careInstructions?: string;
  origin?: string;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  stockCount: number;
  images: string[];
  badges?: string[];
  variants?: {
    type: 'size' | 'color' | 'finish';
    options: {
      id: string;
      label: string;
      price: number;
      stock?: number;
      image?: string;
      images?: string[];
    }[];
  }[];
  tags: string[];
  isFeatured?: boolean;
  isSale?: boolean;
  isNewArrival?: boolean;
  /** Optional SEO overrides for this product */
  seo?: PageSeo;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
  featured?: boolean;
  /** Optional SEO overrides for this category */
  seo?: PageSeo;
}

export interface StoreLocation {
  id: string;
  name: string;
  town: string;
  address: string;
  complex?: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours: {
    weekdays: string;
    saturday: string;
    sunday: string;
    publicHolidays: string;
  };
  features: string[];
  mapEmbedUrl: string;
  image: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariant?: Record<string, string>;
}

export interface ProductReview {
  id: string;
  rating: number;
  title?: string | null;
  body: string;
  createdAt: string;
  author: {
    firstName: string;
    lastNameInitial: string;
  };
  isMine?: boolean;
}

/** Storefront Google / store testimonials (not product catalog scores). */
export interface StoreTestimonial {
  id: string;
  author: string;
  location: string;
  rating: number;
  date: string;
  title: string;
  comment: string;
  verified: boolean;
}

export interface HeroSlide {
  id: number;
  title: string;
  subtitle: string;
  tag: string;
  description?: string;
  image: string;
  ctaText: string;
  ctaLink: string;
  secondaryText: string;
  secondaryLink: string;
}

export interface PromoBannerConfig {
  tag: string;
  title: string;
  highlightText: string;
  description: string;
  couponCode: string;
  ctaText: string;
  ctaLink: string;
  footerNote: string;
}

export interface BrandStoryConfig {
  tag: string;
  title: string;
  yearsBadge: string;
  yearsText: string;
  paragraph1: string;
  paragraph2: string;
  features: { title: string; description: string }[];
  images: {
    showroom: string;
    art: string;
    furniture: string;
    boutique: string;
  };
  ctaText: string;
  secondaryCtaText: string;
}

export interface LookbookItem {
  id: number;
  image: string;
  title: string;
  tag: string;
  link?: string;
}

export interface SiteTheme {
  /** Google Font family for headings / serif */
  fontDisplay: string;
  /** Google Font family for body / sans */
  fontBody: string;
  /** Page background */
  colorBackground: string;
  /** Card / elevated surfaces */
  colorSurface: string;
  /** Primary body text */
  colorText: string;
  /** Secondary / muted text */
  colorMuted: string;
  /** Headings */
  colorHeading: string;
  /** Buttons, links, brand accents (coastal) */
  colorPrimary: string;
  /** Soft tint of primary (chips, soft backgrounds) */
  colorPrimarySoft: string;
  /** Sale / highlight accent */
  colorAccent: string;
  /** Borders and dividers */
  colorBorder: string;
}

export interface SiteContent {
  announcement: {
    message: string;
    couponPrompt?: string;
    couponCode?: string;
  };
  heroSlides: HeroSlide[];
  promoBanner: PromoBannerConfig | null;
  brandStory: BrandStoryConfig;
  lookbookTitle: string;
  lookbookSubtitle: string;
  lookbookItems: LookbookItem[];
  footerBio: string;
  seo: SiteSeoConfig;
  theme: SiteTheme;
}

