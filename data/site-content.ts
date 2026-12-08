import type { HeroSlide, SiteContent } from '@/types';
import { getDefaultAnnouncementPromo, getDefaultPromoBanner } from '@/data/promotion';

const CATALOG_IMG = {
  mirror80: 'https://firebasestorage.stagebeta.kyte.site/v0/b/kyte-7c484.appspot.com/o/nEZmozvtjjbthh1ahjDLWQQg4fA2%2Fd38146d7-a324-4ef4-98d9-92d93b29cca3.jpg?alt=media',
  mirrorCategory: 'https://firebasestorage.stagebeta.kyte.site/v0/b/kyte-7c484.appspot.com/o/nEZmozvtjjbthh1ahjDLWQQg4fA2%2F14adb641-ca2c-45f6-b80e-7dd0cb49efbf.jpg?alt=media',
  furnitureSet: 'https://firebasestorage.stagebeta.kyte.site/v0/b/kyte-7c484.appspot.com/o/nEZmozvtjjbthh1ahjDLWQQg4fA2%2Fb0509e53-8a01-4379-b3c4-ba329f84311d.jpg?alt=media',
  cabinet: 'https://firebasestorage.stagebeta.kyte.site/v0/b/kyte-7c484.appspot.com/o/nEZmozvtjjbthh1ahjDLWQQg4fA2%2Fe33ce3ad-f4f7-45e8-a82c-5550674636ef.jpg?alt=media',
  leatherBag: 'https://firebasestorage.stagebeta.kyte.site/v0/b/kyte-7c484.appspot.com/o/nEZmozvtjjbthh1ahjDLWQQg4fA2%2F185cc96b-762e-4128-a040-28d49eae4078.jpg?alt=media',
  showroom: '/fb-images/606030198_24884683841210437_5271712182053158002_n.jpg',
  wallArt: '/fb-images/618282172_25073502085661944_8993232252802069912_n.jpg',
  serveware: '/fb-images/492373032_9116281311810610_8492129485937537585_n.jpg',
};

export const defaultHeroSlides: HeroSlide[] = [
  {
    id: 1,
    title: 'Welcome to Koekeloer',
    subtitle: 'Gansbaai & Struisbaai • Overberg Coast',
    tag: 'Interiors for Coastal Living',
    description: 'From handcrafted furniture and coastal décor to textiles, nautical accents, and boutique apparel. Every piece captures the effortless beauty of the shore.',
    image: '/brand/heroes/welcome.jpg',
    ctaText: 'Explore Collections',
    ctaLink: '/shop',
    secondaryText: 'Our Store',
    secondaryLink: '/stores',
  },
  {
    id: 2,
    title: 'Handcrafted Furniture & Living',
    subtitle: 'Gansbaai & Struisbaai',
    tag: 'Signature Living',
    description: 'Solid wood dining sets, carved cabinets, benches, and signature living pieces crafted for laid-back coastal comfort.',
    image: '/brand/heroes/furniture.jpg',
    ctaText: 'Shop Furniture',
    ctaLink: '/shop?category=furniture',
    secondaryText: 'WhatsApp In-Store',
    secondaryLink: 'https://wa.me/27787030250',
  },
  {
    id: 3,
    title: 'Mirrors, Art & Nautical Accents',
    subtitle: 'Curated Coastal Collections',
    tag: 'Mirrors & Paintings',
    description: 'Statement framed mirrors, original canvas paintings, and nautical keepsakes that bring the coast into your home.',
    image: '/brand/heroes/mirrors.jpg',
    ctaText: 'Shop Mirrors',
    ctaLink: '/shop?category=mirrors',
    secondaryText: 'Boutique Apparel',
    secondaryLink: '/shop?category=boutique-apparel',
  }
];

export const defaultSiteContent: SiteContent = {
  announcement: {
    message: 'Nationwide courier available',
    ...getDefaultAnnouncementPromo(),
  },
  heroSlides: defaultHeroSlides,
  promoBanner: getDefaultPromoBanner(),
  brandStory: {
    tag: 'Our Story • Since 2012',
    title: 'A Journey of Coastal Discovery in the Overberg',
    yearsBadge: '40+',
    yearsText: 'Years of Retail Heritage',
    paragraph1: "In 2012, Koekeloer opened its doors at the Great White Junction in Gansbaai. Founded by Nelia Koekemoer with four decades of retail mastery, we created a lifestyle emporium where every corner reveals something extraordinary.",
    paragraph2: "The uniqueness of our store is our wide, vibrant variety, from driftwood décor and hand-painted ceramics to nautical accents, coastal art, and boutique fashion. We cater to sophisticated interior decorators and anyone looking to bring authentic warmth into their home.",
    features: [
      {
        title: 'Handcrafted & Curated Décor',
        description: 'Solid wood furniture, carved cabinets, ceramic ware, and handwoven rattan homeware.',
      },
      {
        title: 'Gansbaai & Struisbaai Stores',
        description: 'Visit us at Great White Junction in Gansbaai or on Main Road in Struisbaai for styling tips and new arrivals.',
      },
      {
        title: 'Mirrors & Paintings',
        description: 'Statement framed mirrors, original canvas artwork, and decorative coastal wall pieces.',
      },
      {
        title: 'Boutique Apparel & Accessories',
        description: 'Resort linen wear, leather bags, footwear, jewellery, and curated coastal fashion.',
      }
    ],
    images: {
      showroom: '/fb-images/616021815_25039359379076215_1756254157454596129_n.jpg',
      art: CATALOG_IMG.wallArt,
      furniture: '/fb-images/615833673_25039360082409478_6904760111975843436_n.jpg',
      boutique: 'https://rsurnu4qyjohcrl1.public.blob.vercel-storage.com/koekeloer/uploads/img-1789318684892-7fa6qn.jpg',
    },
    ctaText: 'Read Our Full Story',
    secondaryCtaText: 'Visit Our Store',
  },
  lookbookTitle: 'Follow @koekeloer.winkel',
  lookbookSubtitle: 'Shop online or visit us in Gansbaai & Struisbaai. Join thousands of home decorators across the Overberg.',
  lookbookItems: [
    {
      id: 1,
      image: '/fb-images/616021815_25039359379076215_1756254157454596129_n.jpg',
      title: 'Gansbaai Gift Shop Showroom',
      tag: '#KoekeloerGansbaai',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 2,
      image: CATALOG_IMG.mirror80,
      title: 'Statement Floor & Wall Mirrors',
      tag: '#CoastalMirrors',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 3,
      image: CATALOG_IMG.cabinet,
      title: 'Solid Wood Cabinets & Storage',
      tag: '#CoastalFurniture',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 4,
      image: CATALOG_IMG.furnitureSet,
      title: 'Handcrafted Dining & Living Sets',
      tag: '#FurnitureLiving',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 5,
      image: CATALOG_IMG.wallArt,
      title: 'Original Marine Art & Window Mirrors',
      tag: '#CoastalLiving',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 6,
      image: CATALOG_IMG.serveware,
      title: 'Entertaining Serveware & Tabletop',
      tag: '#GiftingGansbaai',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 7,
      image: CATALOG_IMG.mirrorCategory,
      title: 'Framed Mirrors & Wall Décor',
      tag: '#WallArt',
      link: 'https://www.facebook.com/koekeloer.winkel',
    },
    {
      id: 8,
      image: CATALOG_IMG.leatherBag,
      title: 'Handcrafted Genuine Leather Bags',
      tag: '#LeatherBags',
      link: 'https://www.facebook.com/koekeloer.winkel',
    }
  ],
  footerBio: 'Interiors for coastal living: artisanal gifts, décor, handcrafted furniture, textiles, nautical accents, mirrors, lamps, and boutique apparel. Visit us in Gansbaai (Great White Junction) or Struisbaai (Main Road), Western Cape.',
  seo: {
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
  },
  theme: {
    fontDisplay: 'Playfair Display',
    fontBody: 'Plus Jakarta Sans',
    colorBackground: '#FAF8F5',
    colorSurface: '#FFFFFF',
    colorText: '#28221D',
    colorMuted: '#6C5D4F',
    colorHeading: '#0C1C24',
    colorPrimary: '#142E3B',
    colorPrimarySoft: '#F0F6F8',
    colorAccent: '#D55C3E',
    colorBorder: '#E9DDD2',
  },
};
