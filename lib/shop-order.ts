import { subcategoriesFor } from '@/data/subcategories';

/**
 * Shop listing order.
 *
 * The default "featured" sort groups the same kind of product together
 * (department, then subcategory, then a type taken from tags or the title)
 * and lists larger pieces first. Price, rating, and newest stay primary
 * when the shopper picks them; grouping only breaks ties.
 */

export type ShopOrderItem = {
  id?: string;
  name: string;
  categorySlug: string;
  subcategorySlug?: string | null;
  tags?: string[] | null;
  dimensions?: string | null;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  price: number;
  rating?: number;
  variants?: {
    type: string;
    options: Array<string | { label: string }>;
  }[] | null;
};

/** Tags that describe a finish, material, or department rather than the object. */
const GENERIC_TAGS = new Set([
  'gift',
  'gifts',
  'decor',
  'décor',
  'nautical',
  'coastal',
  'sculpture',
  'furniture',
  'textile',
  'textiles',
  'bathroom',
  'home',
  'wood',
  'glass',
  'rattan',
  'wicker',
  'driftwood',
  'carved',
  'distressed',
  'painted',
  'mosaic',
  'whitewash',
  'natural-wood',
  'floral',
  'geometric',
  'canvas',
  'painting',
  'wall art',
  'wall decor',
  'handmade',
  'lamp',
  'mirror',
  'pair',
  'animal',
  'beach house',
  'blue',
  'teal',
  'turquoise',
  'navy',
  'red',
  'green',
  'black',
  'white',
  'cream',
  'gold',
  'grey',
  'gray',
  'yellow',
  'pink',
  'brown',
  'charcoal',
  'sage',
]);

const WORD_RANKS: { pattern: RegExp; rank: number }[] = [
  { pattern: /\b(x-?small|xs|mini)\b/i, rank: 1 },
  { pattern: /\bsmall\b/i, rank: 2 },
  { pattern: /\bmedium\b/i, rank: 3 },
  { pattern: /\b(large|tall)\b/i, rank: 4 },
  { pattern: /\b(extra[\s-]?large|x-?large|xxl|xl|king)\b/i, rank: 5 },
];

const NAME_NOISE =
  /\b(?:extra[\s-]?large|x-?large|x-?small|xxl|xl|xs|small|medium|large|mini|tall|king|queen|navy|teal|turquoise|whitewashed|white|blue|black|red|green|yellow|cream|sage|grey|gray|charcoal|natural|distressed|pale|dark|gold|silver|pink|brown|carved|wooden|wood|striped|painted|mosaic|ceramic|the|and|with|for|set|pair)\b/gi;

function measurementPattern(): RegExp {
  return /(\d+(?:\.\d+)?)\s*(mm|cm|m)\b/gi;
}

export function productFamilyKey(item: ShopOrderItem): string {
  const tags = (item.tags ?? [])
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag) => tag && !GENERIC_TAGS.has(tag));
  const specific = tags.filter(
    (tag) => !tags.some((other) => other !== tag && other.includes(tag))
  );
  if (specific.length === 1) return specific[0];
  if (specific.length > 1) {
    const name = item.name.toLowerCase();
    const mentioned = specific.filter((tag) => name.includes(tag));
    const pool = mentioned.length > 0 ? mentioned : specific;
    return [...pool].sort((a, b) => b.length - a.length || a.localeCompare(b))[0];
  }
  return nameFamily(item.name);
}

function nameFamily(name: string): string {
  const stripped = name
    .toLowerCase()
    .replace(measurementPattern(), ' ')
    .replace(NAME_NOISE, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = stripped.split(' ').filter((word) => word.length > 2);
  if (!words.length) return name.trim().toLowerCase();
  return words.slice(-3).join(' ');
}

/** Largest listed measurement, in centimetres. Size words are a separate tier. */
export function productSizeScore(item: ShopOrderItem): { tier: number; value: number } {
  const texts = [item.dimensions || '', item.name];
  for (const variant of item.variants ?? []) {
    if (variant.type !== 'size') continue;
    for (const option of variant.options) {
      texts.push(typeof option === 'string' ? option : option.label);
    }
  }

  let centimetres = 0;
  for (const text of texts) {
    centimetres = Math.max(centimetres, maxCentimetres(text));
  }
  if (centimetres > 0) return { tier: 2, value: centimetres };

  let word = 0;
  for (const text of texts) word = Math.max(word, wordRank(text));
  if (word > 0) return { tier: 1, value: word };
  return { tier: 0, value: 0 };
}

function maxCentimetres(text: string): number {
  let max = 0;
  for (const match of text.matchAll(measurementPattern())) {
    let value = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (unit === 'mm') value /= 10;
    if (unit === 'm') value *= 100;
    if (value > max) max = value;
  }
  return max;
}

function wordRank(text: string): number {
  let best = 0;
  for (const { pattern, rank } of WORD_RANKS) {
    if (pattern.test(text)) best = Math.max(best, rank);
  }
  return best;
}

function categoryRank(slug: string, order: readonly string[]): number {
  const index = order.indexOf(slug);
  return index === -1 ? order.length : index;
}

function subcategoryRank(categorySlug: string, subSlug: string | null | undefined): number {
  const list = subcategoriesFor(categorySlug);
  if (!subSlug) return list.length + 1;
  const index = list.findIndex((sub) => sub.slug === subSlug);
  return index === -1 ? list.length : index;
}

function compareSizeDesc(a: ShopOrderItem, b: ShopOrderItem): number {
  const left = productSizeScore(a);
  const right = productSizeScore(b);
  if (left.tier !== right.tier) return right.tier - left.tier;
  if (left.value !== right.value) return right.value - left.value;
  return 0;
}

/** Grouped, largest-first order used for the default shop sort and for ties. */
function curatedOrder(a: ShopOrderItem, b: ShopOrderItem, categoryOrder: readonly string[]): number {
  const category =
    categoryRank(a.categorySlug, categoryOrder) - categoryRank(b.categorySlug, categoryOrder);
  if (category !== 0) return category;
  if (a.categorySlug !== b.categorySlug) return a.categorySlug.localeCompare(b.categorySlug);

  const sub =
    subcategoryRank(a.categorySlug, a.subcategorySlug) -
    subcategoryRank(b.categorySlug, b.subcategorySlug);
  if (sub !== 0) return sub;
  const subSlug = (a.subcategorySlug || '').localeCompare(b.subcategorySlug || '');
  if (subSlug !== 0) return subSlug;

  const family = productFamilyKey(a).localeCompare(productFamilyKey(b));
  if (family !== 0) return family;

  const size = compareSizeDesc(a, b);
  if (size !== 0) return size;

  const featured = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
  if (featured !== 0) return featured;

  const name = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  if (name !== 0) return name;
  return (a.id || '').localeCompare(b.id || '');
}

function primaryOrder(a: ShopOrderItem, b: ShopOrderItem, sort: string): number {
  if (sort === 'price-asc') return a.price - b.price;
  if (sort === 'price-desc') return b.price - a.price;
  if (sort === 'rating') return (b.rating ?? 0) - (a.rating ?? 0);
  if (sort === 'newest') return Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival));
  return 0;
}

export function compareShopProducts(
  a: ShopOrderItem,
  b: ShopOrderItem,
  sort: string,
  categoryOrder: readonly string[] = []
): number {
  const primary = primaryOrder(a, b, sort);
  if (primary !== 0) return primary;
  return curatedOrder(a, b, categoryOrder);
}
