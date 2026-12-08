import { PageSeo, SiteSeoConfig } from '@/types';

export const defaultSiteSeo: SiteSeoConfig = {
  siteName: 'Koekeloer',
  defaultTitle: 'Koekeloer | Coastal Décor, Solid Wood Furniture & Gifts Gansbaai',
  titleTemplate: '%s | Koekeloer Gansbaai',
  defaultDescription:
    'Gansbaai lifestyle emporium at Great White Junction. Discover artisan home décor, handcrafted wooden furniture, coastal mirrors, genuine leather bags, and curated gifts.',
  keywords:
    'Koekeloer, Gansbaai decor, Great White Junction Gansbaai, Gansbaai gift shop, coastal furniture South Africa, coastal living decor, leather bags Gansbaai, Struisbaai shop',
  ogImage:
    'https://firebasestorage.stagebeta.kyte.site/v0/b/kyte-7c484.appspot.com/o/nEZmozvtjjbthh1ahjDLWQQg4fA2%2Fb0509e53-8a01-4379-b3c4-ba329f84311d.jpg?alt=media',
  canonicalBase: 'https://koekeloerofficial.vercel.app',
  twitterHandle: '',
  robotsIndex: true,
  pages: {
    home: {
      title: 'Koekeloer | Coastal Décor, Furniture & Gifts in Gansbaai',
      description:
        'Shop coastal décor, solid wood furniture, mirrors, textiles, and gifts. Visit Koekeloer in Gansbaai & Struisbaai or order online for nationwide courier.',
      keywords: 'Koekeloer Gansbaai, coastal decor shop, Overberg furniture',
    },
    shop: {
      title: 'Shop Coastal Décor & Furniture',
      description:
        'Browse the full Koekeloer catalog: furniture, textiles, mirrors, lamps, décor, kitchenware, gifts, and boutique apparel.',
      keywords: 'shop Koekeloer, buy coastal furniture, Gansbaai online shop',
    },
    about: {
      title: 'Our Story',
      description:
        'Founded in 2012 by Nelia Koekemoer, Koekeloer is a coastal lifestyle emporium rooted in four decades of Overberg retail heritage.',
      keywords: 'about Koekeloer, Nelia Koekemoer, Gansbaai gift shop story',
    },
    stores: {
      title: 'Stores in Gansbaai & Struisbaai',
      description:
        'Visit Koekeloer at Great White Junction in Gansbaai or on Main Road in Struisbaai. Hours, maps, and WhatsApp contact details.',
      keywords: 'Koekeloer store locator, Gansbaai shop, Struisbaai Main Road',
    },
    contact: {
      title: 'Contact Us',
      description:
        'Get in touch with Koekeloer Gansbaai for product enquiries, orders, and store visits. Phone, WhatsApp, and email support.',
      keywords: 'contact Koekeloer, WhatsApp Gansbaai gift shop',
    },
    checkout: {
      title: 'Checkout',
      description: 'Secure checkout for Koekeloer online orders.',
      noIndex: true,
    },
  },
  products: {},
  categories: {},
};

export function emptyPageSeo(): PageSeo {
  return {
    title: '',
    description: '',
    keywords: '',
    ogImage: '',
    noIndex: false,
  };
}

export function mergePageSeo(base?: PageSeo | null, override?: PageSeo | null): PageSeo {
  return {
    title: override?.title?.trim() || base?.title?.trim() || '',
    description: override?.description?.trim() || base?.description?.trim() || '',
    keywords: override?.keywords?.trim() || base?.keywords?.trim() || '',
    ogImage: override?.ogImage?.trim() || base?.ogImage?.trim() || '',
    noIndex: override?.noIndex ?? base?.noIndex ?? false,
  };
}

export function mergeSiteSeo(partial?: Partial<SiteSeoConfig> | null): SiteSeoConfig {
  const p = partial || {};
  return {
    ...defaultSiteSeo,
    ...p,
    pages: {
      ...defaultSiteSeo.pages,
      ...(p.pages || {}),
      home: { ...defaultSiteSeo.pages.home, ...(p.pages?.home || {}) },
      shop: { ...defaultSiteSeo.pages.shop, ...(p.pages?.shop || {}) },
      about: { ...defaultSiteSeo.pages.about, ...(p.pages?.about || {}) },
      stores: { ...defaultSiteSeo.pages.stores, ...(p.pages?.stores || {}) },
      contact: { ...defaultSiteSeo.pages.contact, ...(p.pages?.contact || {}) },
      checkout: { ...defaultSiteSeo.pages.checkout, ...(p.pages?.checkout || {}) },
    },
    products: { ...(defaultSiteSeo.products || {}), ...(p.products || {}) },
    categories: { ...(defaultSiteSeo.categories || {}), ...(p.categories || {}) },
  };
}
