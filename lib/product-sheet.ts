/**
 * Product catalogue spreadsheet.
 * One row per size, colour, or finish. Listing columns are filled on the first
 * row of a product; later rows leave them blank and only fill the option columns.
 * product_id is repeated on every row so sizes stay attached to the product.
 */

import { findSubcategory, matchSubcategoryLabel } from '@/data/subcategories';

export const LISTING_COLUMNS = [
  'product_id',
  'name',
  'slug',
  'sku',
  'category',
  'subcategory',
  'short_description',
  'description',
  'product_images',
  'tags',
  'badges',
  'original_price',
  'price',
  'stock',
  'low_stock_threshold',
  'active',
  'featured',
  'new_arrival',
  'on_sale',
  'track_inventory',
] as const;

export const OPTION_COLUMNS = [
  'option_id',
  'option_type',
  'option_label',
  'option_price',
  'option_stock',
  'option_image',
  'option_active',
] as const;

export const PRODUCT_SHEET_COLUMNS = [...LISTING_COLUMNS, ...OPTION_COLUMNS, 'image_preview'] as const;

const IGNORED_COLUMNS = new Set(['image_preview']);

const HEADER_ALIASES: Record<string, string> = {
  product_id: 'product_id',
  name: 'name',
  title: 'name',
  slug: 'slug',
  sku: 'sku',
  category: 'category',
  subcategory: 'subcategory',
  short_description: 'short_description',
  description: 'description',
  product_images: 'product_images',
  images: 'product_images',
  tags: 'tags',
  badges: 'badges',
  original_price: 'original_price',
  compare_at_price: 'original_price',
  price: 'price',
  stock: 'stock',
  low_stock_threshold: 'low_stock_threshold',
  active: 'active',
  visible: 'active',
  featured: 'featured',
  new_arrival: 'new_arrival',
  on_sale: 'on_sale',
  sale: 'on_sale',
  track_inventory: 'track_inventory',
  option_id: 'option_id',
  option_type: 'option_type',
  option_label: 'option_label',
  option_name: 'option_label',
  option_price: 'option_price',
  option_stock: 'option_stock',
  option_image: 'option_image',
  option_active: 'option_active',
  image_preview: 'image_preview',
};

const REQUIRED_COLUMNS = ['product_id', 'name', 'slug', 'category', 'description', 'product_images'];
const REQUIRED_OPTION_COLUMNS = [
  'option_id',
  'option_type',
  'option_label',
  'option_price',
  'option_stock',
  'option_active',
];

const COLUMN_LABELS: Record<string, string> = {
  name: 'Name',
  slug: 'Slug',
  sku: 'SKU',
  category: 'Category',
  subcategory: 'Subcategory',
  short_description: 'Short description',
  description: 'Description',
  product_images: 'Photos',
  tags: 'Tags',
  badges: 'Badges',
  original_price: 'Compare-at price',
  price: 'Price',
  stock: 'Stock',
  low_stock_threshold: 'Low-stock threshold',
  active: 'Visible',
  featured: 'Featured',
  new_arrival: 'New arrival',
  on_sale: 'On sale',
  track_inventory: 'Track inventory',
};

const MAX_DATA_ROWS = 5000;
const MAX_OPTIONS = 40;
const MAX_IMAGES = 24;

export type SheetOptionType = 'size' | 'color' | 'finish';

export type SheetCatalogueProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  description: string;
  shortDescription: string | null;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  subcategory: string | null;
  subcategorySlug: string | null;
  price: number;
  originalPrice: number | null;
  images: string[];
  badges: string[];
  tags: string[];
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isSale: boolean;
  trackInventory: boolean;
  totalStock: number;
  lowStockThreshold: number;
  variants: Array<{
    id: string;
    title: string;
    priceAdjustment: number;
    stockQuantity: number;
    isActive: boolean;
    attributes: unknown;
  }>;
};

export type SheetCategory = { id: string; name: string; slug: string };

export type PlannedOption = {
  id?: string;
  type: SheetOptionType;
  label: string;
  price: number;
  stock: number;
  image: string;
  active: boolean;
};

export type ProductSheetDraft = {
  name: string;
  slug: string;
  sku: string | null;
  description: string;
  shortDescription: string | null;
  categoryId: string;
  subcategory: string | null;
  subcategorySlug: string | null;
  price: number;
  originalPrice: number | null;
  images: string[];
  badges: string[];
  tags: string[];
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isSale: boolean;
  trackInventory: boolean;
  totalStock: number;
  lowStockThreshold: number;
  touchOptions: boolean;
  options: PlannedOption[];
};

export type PlannedSheetProduct = {
  productId: string | null;
  name: string;
  action: 'create' | 'update' | 'unchanged' | 'error';
  changes: string[];
  errors: string[];
  draft: ProductSheetDraft | null;
};

export type ProductSheetSummary = {
  creates: number;
  updates: number;
  unchanged: number;
  errors: number;
  optionsAdded: number;
  optionsUpdated: number;
  optionsUnpublished: number;
};

export type ProductSheetPlan = {
  canApply: boolean;
  fileErrors: string[];
  warnings: string[];
  summary: ProductSheetSummary;
  products: PlannedSheetProduct[];
};

export type ProductSheetPreview = {
  canApply: boolean;
  fileErrors: string[];
  warnings: string[];
  summary: ProductSheetSummary;
  products: Array<Omit<PlannedSheetProduct, 'draft'>>;
};

type SheetRecord = { line: number; cells: Record<string, string> };
type SheetOption = PlannedOption & { id: string };

export function publicProductSheetPlan(plan: ProductSheetPlan): ProductSheetPreview {
  return {
    canApply: plan.canApply,
    fileErrors: plan.fileErrors,
    warnings: plan.warnings,
    summary: plan.summary,
    products: plan.products
      .filter((product) => product.action !== 'unchanged')
      .map(({ draft: _draft, ...product }) => product),
  };
}

export function toAbsoluteImageUrl(url: string, siteUrl: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `${siteUrl.replace(/\/$/, '')}${trimmed}`;
  }
  return trimmed;
}

export function toStoredImageUrl(url: string, siteUrl: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) return trimmed;
  try {
    const incoming = new URL(trimmed);
    const site = new URL(siteUrl);
    if (
      incoming.host === site.host &&
      (incoming.protocol === 'http:' || incoming.protocol === 'https:')
    ) {
      return `${incoming.pathname}${incoming.search}`;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}

export function parseMoney(raw: string): number | null {
  let value = raw.trim().replace(/^r/i, '').replace(/\s/g, '');
  if (!value) return null;
  if (value.includes(',') && value.includes('.')) {
    if (value.lastIndexOf(',') > value.lastIndexOf('.')) {
      value = value.replace(/\./g, '').replace(',', '.');
    } else {
      value = value.replace(/,/g, '');
    }
  } else if (value.includes(',')) {
    const parts = value.split(',');
    if (parts.length !== 2) return null;
    value = parts[1].length <= 2 ? `${parts[0]}.${parts[1]}` : parts.join('');
  }
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100) / 100;
}

export function detectDelimiter(text: string): ',' | ';' {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] || '';
  const commas = (firstLine.match(/,/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  return semis > commas ? ';' : ',';
}

export function parseCsv(text: string, delimiter: ',' | ';' = ','): string[][] {
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = '';
      continue;
    }
    if (char === '\n') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      continue;
    }
    field += char;
  }

  if (field.length || row.length) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  }
  return rows;
}

export function optionsFromCatalogue(product: SheetCatalogueProduct): SheetOption[] {
  const rank: Record<string, number> = { small: 0, medium: 1, large: 2 };
  return product.variants
    .map((variant) => {
      const attrs = attributeRecord(variant.attributes);
      const type =
        (['size', 'color', 'finish'] as const).find((key) => typeof attrs[key] === 'string') || 'size';
      const image =
        typeof attrs.image === 'string'
          ? attrs.image
          : Array.isArray(attrs.images) && typeof attrs.images[0] === 'string'
            ? attrs.images[0]
            : '';
      return {
        id: variant.id,
        type,
        label: typeof attrs[type] === 'string' ? attrs[type] : variant.title,
        price: Math.round((product.price + variant.priceAdjustment) * 100) / 100,
        stock: variant.stockQuantity,
        image,
        active: variant.isActive,
      };
    })
    .sort(
      (a, b) =>
        (rank[a.label.toLowerCase()] ?? 9) - (rank[b.label.toLowerCase()] ?? 9) ||
        a.label.localeCompare(b.label)
    );
}

export function buildProductSheetCsv(products: SheetCatalogueProduct[], siteUrl: string): string {
  const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const rows: string[][] = [PRODUCT_SHEET_COLUMNS.map((column) => column)];
  for (const product of sorted) {
    const options = optionsFromCatalogue(product);
    const images = product.images.map((url) => toAbsoluteImageUrl(url, siteUrl)).filter(Boolean);
    if (!options.length) {
      rows.push(sheetRow(listingRecord(product, images, true), emptyOptionRecord(), images[0] || ''));
      continue;
    }
    options.forEach((option, index) => {
      const listing =
        index === 0 ? listingRecord(product, images, false) : continuationRecord(product.id);
      const preview = toAbsoluteImageUrl(option.image, siteUrl) || (index === 0 ? images[0] || '' : '');
      rows.push(sheetRow(listing, optionRecord(option, siteUrl), preview));
    });
  }
  return `\uFEFF${rows
    .map((row) =>
      row
        .map((cell, index) => escapeCell(cell, PRODUCT_SHEET_COLUMNS[index] === 'image_preview'))
        .join(',')
    )
    .join('\r\n')}\r\n`;
}

export function planProductImport(input: {
  csv: string;
  siteUrl: string;
  products: SheetCatalogueProduct[];
  categories: SheetCategory[];
}): ProductSheetPlan {
  const parsed = parseSheet(input.csv);
  if (parsed.fileErrors.length) {
    return emptyPlan(parsed.fileErrors, parsed.warnings);
  }

  const { groups, errors: groupErrors } = groupRows(parsed.rows);
  const fileErrors = [...groupErrors];
  const warnings = [...parsed.warnings];
  let ignoredListingNumbers = false;
  const planned: PlannedSheetProduct[] = [];

  for (const group of groups) {
    const result = planGroup(group, {
      siteUrl: input.siteUrl,
      products: input.products,
      categories: input.categories,
      present: parsed.present,
      optionsInSheet: parsed.optionsInSheet,
    });
    if (result.ignoredListingNumbers) ignoredListingNumbers = true;
    planned.push(result.product);
  }

  assignIdentityConflicts(planned, input.products);

  if (ignoredListingNumbers) {
    warnings.push(
      'Price and stock cells are ignored on products that have sizes. The listing price is the lowest size on sale, and stock is the sum of those sizes.'
    );
  }

  const summary = summarize(planned);
  const hasErrors = fileErrors.length > 0 || summary.errors > 0;
  const hasWrites = summary.creates > 0 || summary.updates > 0;
  return {
    canApply: !hasErrors && hasWrites,
    fileErrors,
    warnings,
    summary,
    products: planned,
  };
}

function planGroup(
  group: { productId: string; rows: SheetRecord[] },
  ctx: {
    siteUrl: string;
    products: SheetCatalogueProduct[];
    categories: SheetCategory[];
    present: Set<string>;
    optionsInSheet: boolean;
  }
): { product: PlannedSheetProduct; ignoredListingNumbers: boolean } {
  const existing = ctx.products.find((product) => product.id === group.productId) || null;
  const errors: string[] = [];
  const where = `Row ${group.rows[0]?.line ?? '?'}`;

  if (group.productId && !existing) {
    errors.push(
      `${where}: no product matches id ${group.productId}. Leave product_id blank to create a new product.`
    );
  }

  const name = readText(group, 'name', ctx.present, errors);
  const slugRaw = readText(group, 'slug', ctx.present, errors);
  const skuRaw = readText(group, 'sku', ctx.present, errors);
  const categoryRaw = readText(group, 'category', ctx.present, errors);
  const shortRaw = readText(group, 'short_description', ctx.present, errors);
  const descriptionRaw = readText(group, 'description', ctx.present, errors);
  const imagesRaw = readText(group, 'product_images', ctx.present, errors);
  const tagsRaw = readText(group, 'tags', ctx.present, errors);
  const badgesRaw = readText(group, 'badges', ctx.present, errors);
  const originalRaw = readText(group, 'original_price', ctx.present, errors);
  const lowStockRaw = readText(group, 'low_stock_threshold', ctx.present, errors);

  const resolvedName = name.present ? name.value : existing?.name || '';
  const resolvedSlug = (slugRaw.present ? slugRaw.value : existing?.slug || '').toLowerCase();
  const resolvedSku = skuRaw.present ? skuRaw.value : existing?.sku || '';
  const resolvedShort = shortRaw.present ? shortRaw.value : existing?.shortDescription || '';
  const resolvedDescription = descriptionRaw.present ? descriptionRaw.value : existing?.description || '';

  if (resolvedName.length < 2) errors.push(`${where}: enter a product name (at least 2 characters).`);
  if (resolvedName.length > 200) errors.push(`${where}: product name must be 200 characters or fewer.`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(resolvedSlug)) {
    errors.push(`${where}: slug must be lowercase letters, numbers, and hyphens.`);
  }
  if (resolvedSku.length > 100) errors.push(`${where}: SKU must be 100 characters or fewer.`);
  if (resolvedShort.length > 500) errors.push(`${where}: short description must be 500 characters or fewer.`);
  if (resolvedDescription.length < 10) {
    errors.push(`${where}: description must be at least 10 characters.`);
  }
  if (resolvedDescription.length > 20000) {
    errors.push(`${where}: description is too long.`);
  }

  let categoryId = existing?.categoryId || '';
  let categoryName = existing?.categoryName || '';
  let categorySlug = existing?.categorySlug || '';
  if (categoryRaw.present) {
    if (!categoryRaw.value) {
      errors.push(`${where}: choose a category.`);
    } else {
      const matched = matchCategory(categoryRaw.value, ctx.categories);
      if ('error' in matched) errors.push(`${where}: ${matched.error}`);
      else {
        categoryId = matched.id;
        categoryName = matched.name;
        categorySlug = matched.slug;
      }
    }
  } else if (!existing) {
    errors.push(`${where}: choose a category.`);
  }

  const subRaw = readText(group, 'subcategory', ctx.present, errors);
  let subcategory = existing?.subcategory || null;
  let subcategorySlug = existing?.subcategorySlug || null;
  if (subRaw.present) {
    if (!subRaw.value) {
      subcategory = null;
      subcategorySlug = null;
    } else {
      const matched = matchSubcategoryLabel(categorySlug, subRaw.value);
      if ('error' in matched) errors.push(`${where}: ${matched.error}`);
      else {
        subcategory = matched.name;
        subcategorySlug = matched.slug;
      }
    }
  } else if (subcategorySlug && !findSubcategory(categorySlug, subcategorySlug)) {
    subcategory = null;
    subcategorySlug = null;
  }

  let images = existing?.images || [];
  if (imagesRaw.present) {
    const links = imagesRaw.value
      .split(/\n|\|/)
      .map((url) => toStoredImageUrl(url, ctx.siteUrl))
      .filter(Boolean);
    if (!links.length) errors.push(`${where}: add at least one image link.`);
    if (links.length > MAX_IMAGES) errors.push(`${where}: a product can have up to ${MAX_IMAGES} photos.`);
    const bad = links.find((url) => !isAcceptableImageUrl(url));
    if (bad) errors.push(`${where}: image links must be a site path or an http(s) URL.`);
    images = links;
  } else if (!existing) {
    errors.push(`${where}: add at least one image link.`);
  }

  const tags = tagsRaw.present
    ? splitList(tagsRaw.value).map((tag) => tag.toLowerCase())
    : existing?.tags || [];
  const badges = badgesRaw.present ? splitList(badgesRaw.value) : existing?.badges || [];
  if (tags.some((tag) => tag.length > 40) || tags.length > 30) {
    errors.push(`${where}: use up to 30 tags, each 40 characters or fewer.`);
  }
  if (badges.some((badge) => badge.length > 40) || badges.length > 12) {
    errors.push(`${where}: use up to 12 badges, each 40 characters or fewer.`);
  }

  let originalPrice: number | null = existing?.originalPrice ?? null;
  if (originalRaw.present) {
    if (!originalRaw.value) originalPrice = null;
    else {
      const parsed = parseMoney(originalRaw.value);
      if (parsed === null || parsed <= 0) errors.push(`${where}: compare-at price must be greater than zero, or blank.`);
      else originalPrice = parsed;
    }
  }

  const active = readBool(group, 'active', ctx.present, existing?.isActive ?? true, errors);
  const featured = readBool(group, 'featured', ctx.present, existing?.isFeatured ?? false, errors);
  const newArrival = readBool(group, 'new_arrival', ctx.present, existing?.isNewArrival ?? false, errors);
  const onSale = readBool(group, 'on_sale', ctx.present, existing?.isSale ?? false, errors);
  const trackInventory = readBool(
    group,
    'track_inventory',
    ctx.present,
    existing?.trackInventory ?? true,
    errors
  );

  let lowStockThreshold = existing?.lowStockThreshold ?? 5;
  if (lowStockRaw.present && lowStockRaw.value) {
    const parsed = parseStock(lowStockRaw.value);
    if (parsed === null) errors.push(`${where}: low-stock threshold must be a whole number, 0 or more.`);
    else lowStockThreshold = parsed;
  } else if (lowStockRaw.present && !lowStockRaw.value && !existing) {
    lowStockThreshold = 5;
  }

  const optionRows = ctx.optionsInSheet ? group.rows.filter(isOptionRow) : [];
  const parsedOptions: PlannedOption[] = [];
  if (ctx.optionsInSheet) {
    for (const row of optionRows) {
      const parsed = parseOptionRow(row, ctx.present, ctx.siteUrl);
      errors.push(...parsed.errors);
      if (parsed.option) parsedOptions.push(parsed.option);
    }
  }
  if (parsedOptions.length > MAX_OPTIONS) {
    errors.push(`${where}: a product can have up to ${MAX_OPTIONS} options.`);
  }
  const labels = parsedOptions.map((option) => option.label.trim().toLowerCase());
  if (new Set(labels).size !== labels.length) {
    errors.push(`${where}: option names must be different.`);
  }
  const explicitIds = parsedOptions.map((option) => option.id).filter((id): id is string => Boolean(id));
  if (new Set(explicitIds).size !== explicitIds.length) {
    errors.push(`${where}: the same option id is used on more than one row.`);
  }

  const existingOptions = existing ? optionsFromCatalogue(existing) : [];
  if (!existing) {
    for (const option of parsedOptions) {
      if (option.id) {
        errors.push(`${where}: leave option_id blank when adding a new product.`);
        break;
      }
    }
  } else {
    const known = new Set(existingOptions.map((option) => option.id));
    for (const option of parsedOptions) {
      if (option.id && !known.has(option.id)) {
        errors.push(`${where}: option id ${option.id} is not on this product.`);
      }
    }
    const used = new Set(explicitIds);
    for (const option of parsedOptions) {
      if (option.id) continue;
      const matches = existingOptions.filter(
        (current) => current.label.trim().toLowerCase() === option.label.trim().toLowerCase() && !used.has(current.id)
      );
      if (matches.length === 1) {
        option.id = matches[0].id;
        used.add(matches[0].id);
      }
    }
    if (!ctx.present.has('option_image')) {
      for (const option of parsedOptions) {
        const previous = existingOptions.find((current) => current.id === option.id);
        if (previous) option.image = previous.image;
      }
    }
  }

  const optionDiff = ctx.optionsInSheet
    ? optionChangeLines(existingOptions, parsedOptions)
    : { lines: [] as string[] };
  const optionsChanged = optionDiff.lines.length > 0;

  const hasOptions = parsedOptions.length > 0;
  let ignoredListingNumbers = false;
  if (hasOptions && ctx.present.has('price')) {
    const filled = group.rows.map((row) => cell(row, 'price')).filter(Boolean);
    if (filled.length) ignoredListingNumbers = true;
  }
  if (hasOptions && ctx.present.has('stock')) {
    const filled = group.rows.map((row) => cell(row, 'stock')).filter(Boolean);
    if (filled.length) ignoredListingNumbers = true;
  }

  let price = existing?.price ?? 0;
  let totalStock = existing?.totalStock ?? 0;
  if (hasOptions && (optionsChanged || !existing)) {
    const selling = parsedOptions.filter((option) => option.active);
    const priced = selling.length ? selling : parsedOptions;
    price = Math.min(...priced.map((option) => option.price));
    totalStock = selling.reduce((sum, option) => sum + option.stock, 0);
  } else if (!hasOptions) {
    const priceRaw = readText(group, 'price', ctx.present, errors);
    const stockRaw = readText(group, 'stock', ctx.present, errors);
    if (priceRaw.present && priceRaw.value) {
      const parsed = parseMoney(priceRaw.value);
      const keepsExistingZero = Boolean(existing && moneyEqual(existing.price, 0) && parsed === 0);
      if (parsed === null || parsed < 0) errors.push(`${where}: price must be greater than zero.`);
      else if (parsed === 0 && !keepsExistingZero) errors.push(`${where}: price must be greater than zero.`);
      else price = parsed;
    } else if (!existing) {
      errors.push(`${where}: enter a price, or add a size with its own price.`);
    }
    if (stockRaw.present && stockRaw.value) {
      const parsed = parseStock(stockRaw.value);
      if (parsed === null) errors.push(`${where}: stock must be a whole number, 0 or more.`);
      else totalStock = parsed;
    } else if (!existing) {
      totalStock = 0;
    }
  }

  const draft: ProductSheetDraft = {
    name: resolvedName.trim(),
    slug: resolvedSlug,
    sku: resolvedSku.trim() || null,
    description: resolvedDescription.trim(),
    shortDescription: resolvedShort.trim() || null,
    categoryId,
    subcategory,
    subcategorySlug,
    price,
    originalPrice,
    images,
    badges,
    tags,
    isActive: active,
    isFeatured: featured,
    isNewArrival: newArrival,
    isSale: onSale,
    trackInventory,
    totalStock,
    lowStockThreshold,
    touchOptions: optionsChanged,
    options: parsedOptions,
  };

  if (errors.length || !categoryId) {
    return {
      ignoredListingNumbers,
      product: {
        productId: existing?.id || null,
        name: resolvedName || resolvedSlug || group.productId || 'Product',
        action: 'error',
        changes: [],
        errors,
        draft: null,
      },
    };
  }

  if (!existing) {
    const optionSummary = parsedOptions.length
      ? `Options: ${parsedOptions.map((option) => `${option.label} (${zar(option.price)})`).join(', ')}`
      : `Price ${zar(price)}, stock ${totalStock}`;
    return {
      ignoredListingNumbers,
      product: {
        productId: null,
        name: draft.name,
        action: 'create',
        changes: [`New product in ${categoryName}`, optionSummary],
        errors: [],
        draft,
      },
    };
  }

  const changes = [...listingChanges(existing, draft, categoryName), ...optionDiff.lines];
  return {
    ignoredListingNumbers,
    product: {
      productId: existing.id,
      name: draft.name,
      action: changes.length ? 'update' : 'unchanged',
      changes,
      errors: [],
      draft: changes.length ? draft : null,
    },
  };
}

function assignIdentityConflicts(planned: PlannedSheetProduct[], products: SheetCatalogueProduct[]) {
  const slugOwner = new Map(products.map((product) => [product.slug, product.id]));
  const skuOwner = new Map(
    products.filter((product) => product.sku).map((product) => [product.sku as string, product.id])
  );

  for (const item of planned) {
    if (!item.draft || !item.productId) continue;
    const current = products.find((product) => product.id === item.productId);
    if (!current) continue;
    if (current.slug !== item.draft.slug) slugOwner.delete(current.slug);
    if (current.sku && current.sku !== item.draft.sku) skuOwner.delete(current.sku);
  }

  for (const item of planned) {
    if (!item.draft) continue;
    const slugTaken = slugOwner.get(item.draft.slug);
    if (slugTaken && slugTaken !== item.productId) {
      fail(item, `Slug "${item.draft.slug}" is already used by another product.`);
    } else {
      slugOwner.set(item.draft.slug, item.productId || `new:${item.draft.slug}`);
    }
    if (item.draft.sku) {
      const skuTaken = skuOwner.get(item.draft.sku);
      if (skuTaken && skuTaken !== item.productId) {
        fail(item, `SKU "${item.draft.sku}" is already used by another product.`);
      } else {
        skuOwner.set(item.draft.sku, item.productId || `new:${item.draft.slug}`);
      }
    }
  }
}

function fail(item: PlannedSheetProduct, message: string) {
  item.action = 'error';
  item.errors.push(message);
  item.changes = [];
  item.draft = null;
}

function listingChanges(
  current: SheetCatalogueProduct,
  draft: ProductSheetDraft,
  categoryName: string
): string[] {
  const changes: string[] = [];
  if (current.name !== draft.name) changes.push(`Name: ${current.name} → ${draft.name}`);
  if (current.slug !== draft.slug) changes.push(`Slug: ${current.slug} → ${draft.slug}`);
  if ((current.sku || '') !== (draft.sku || '')) {
    changes.push(draft.sku ? `SKU: ${current.sku || 'blank'} → ${draft.sku}` : 'SKU cleared');
  }
  if (current.categoryId !== draft.categoryId) {
    changes.push(`Category: ${current.categoryName} → ${categoryName}`);
  }
  if ((current.subcategorySlug || '') !== (draft.subcategorySlug || '')) {
    changes.push(
      `Subcategory: ${current.subcategory || 'blank'} → ${draft.subcategory || 'blank'}`
    );
  }
  if ((current.shortDescription || '') !== (draft.shortDescription || '')) {
    changes.push('Short description updated');
  }
  if (current.description !== draft.description) changes.push('Description updated');
  if (!sameList(current.images, draft.images)) changes.push('Photos updated');
  if (!sameList([...current.tags].sort(), [...draft.tags].sort())) changes.push('Tags updated');
  if (!sameList(current.badges, draft.badges)) changes.push('Badges updated');
  if (!sameMoney(current.originalPrice, draft.originalPrice)) {
    changes.push(
      `Compare-at price: ${current.originalPrice ? zar(current.originalPrice) : 'blank'} → ${
        draft.originalPrice ? zar(draft.originalPrice) : 'blank'
      }`
    );
  }
  if (!moneyEqual(current.price, draft.price)) {
    changes.push(`Listing price: ${zar(current.price)} → ${zar(draft.price)}`);
  }
  if (current.totalStock !== draft.totalStock) {
    changes.push(`Listing stock: ${current.totalStock} → ${draft.totalStock}`);
  }
  if (current.lowStockThreshold !== draft.lowStockThreshold) {
    changes.push(`Low-stock threshold: ${current.lowStockThreshold} → ${draft.lowStockThreshold}`);
  }
  if (current.isActive !== draft.isActive) changes.push(`Visible: ${yesNo(current.isActive)} → ${yesNo(draft.isActive)}`);
  if (current.isFeatured !== draft.isFeatured) {
    changes.push(`Featured: ${yesNo(current.isFeatured)} → ${yesNo(draft.isFeatured)}`);
  }
  if (current.isNewArrival !== draft.isNewArrival) {
    changes.push(`New arrival: ${yesNo(current.isNewArrival)} → ${yesNo(draft.isNewArrival)}`);
  }
  if (current.isSale !== draft.isSale) changes.push(`On sale: ${yesNo(current.isSale)} → ${yesNo(draft.isSale)}`);
  if (current.trackInventory !== draft.trackInventory) {
    changes.push(`Track inventory: ${yesNo(current.trackInventory)} → ${yesNo(draft.trackInventory)}`);
  }
  return changes;
}

function optionChangeLines(existing: SheetOption[], incoming: PlannedOption[]) {
  const lines: string[] = [];
  let optionsAdded = 0;
  let optionsUpdated = 0;
  let optionsUnpublished = 0;
  const existingById = new Map(existing.map((option) => [option.id, option]));
  const seen = new Set<string>();

  for (const option of incoming) {
    const word = typeWord(option.type);
    const previous = option.id ? existingById.get(option.id) : undefined;
    if (!previous) {
      optionsAdded++;
      lines.push(`Add ${word} ${option.label} at ${zar(option.price)}, stock ${option.stock}`);
      continue;
    }
    seen.add(previous.id);
    const bits: string[] = [];
    if (previous.label !== option.label) bits.push(`name ${previous.label} → ${option.label}`);
    if (previous.type !== option.type) bits.push(`type ${typeWord(previous.type)} → ${word}`);
    if (!moneyEqual(previous.price, option.price)) {
      bits.push(`price ${zar(previous.price)} → ${zar(option.price)}`);
    }
    if (previous.stock !== option.stock) bits.push(`stock ${previous.stock} → ${option.stock}`);
    if ((previous.image || '') !== (option.image || '')) bits.push('photo updated');
    if (previous.active !== option.active) bits.push(option.active ? 'back on sale' : 'taken off sale');
    if (bits.length) {
      optionsUpdated++;
      lines.push(`${capitalize(word)} ${option.label}: ${bits.join(', ')}`);
    }
  }

  for (const previous of existing) {
    if (seen.has(previous.id) || !previous.active) continue;
    optionsUnpublished++;
    lines.push(`Take ${typeWord(previous.type)} ${previous.label} off sale`);
  }

  return { lines, optionsAdded, optionsUpdated, optionsUnpublished };
}

function summarize(products: PlannedSheetProduct[]): ProductSheetSummary {
  const summary: ProductSheetSummary = {
    creates: 0,
    updates: 0,
    unchanged: 0,
    errors: 0,
    optionsAdded: 0,
    optionsUpdated: 0,
    optionsUnpublished: 0,
  };
  for (const product of products) {
    if (product.action === 'create') {
      summary.creates++;
      summary.optionsAdded += product.draft?.options.length || 0;
    } else if (product.action === 'update') summary.updates++;
    else if (product.action === 'unchanged') summary.unchanged++;
    else summary.errors++;
    for (const change of product.changes) {
      if (change.startsWith('Add ')) summary.optionsAdded++;
      else if (change.startsWith('Take ')) summary.optionsUnpublished++;
      else if (/^(Size|Colour|Finish) /.test(change)) summary.optionsUpdated++;
    }
  }
  return summary;
}

function parseSheet(csv: string): {
  fileErrors: string[];
  warnings: string[];
  present: Set<string>;
  rows: SheetRecord[];
  optionsInSheet: boolean;
} {
  const fileErrors: string[] = [];
  const warnings: string[] = [];
  if (!csv.trim()) {
    return { fileErrors: ['The sheet is empty.'], warnings, present: new Set(), rows: [], optionsInSheet: false };
  }

  const delimiter = detectDelimiter(csv);
  let table = parseCsv(csv, delimiter);
  if (table[0]?.length === 1 && /^sep=.$/i.test(table[0][0].trim())) table = table.slice(1);
  if (!table.length) {
    return { fileErrors: ['The sheet is empty.'], warnings, present: new Set(), rows: [], optionsInSheet: false };
  }

  const present = new Set<string>();
  const indexToKey: Array<string | null> = [];
  table[0].forEach((header) => {
    const key = canonicalHeader(header);
    if (!key) {
      if (header.trim()) warnings.push(`Ignored unknown column "${header.trim()}".`);
      indexToKey.push(null);
      return;
    }
    if (present.has(key)) fileErrors.push(`The ${key} column appears twice.`);
    present.add(key);
    indexToKey.push(key);
  });

  for (const key of REQUIRED_COLUMNS) {
    if (!present.has(key)) fileErrors.push(`Missing the ${key} column. Export a fresh sheet and keep the header row.`);
  }
  const optionsInSheet = OPTION_COLUMNS.some((key) => present.has(key));
  if (optionsInSheet) {
    for (const key of REQUIRED_OPTION_COLUMNS) {
      if (!present.has(key)) fileErrors.push(`Missing the ${key} column.`);
    }
  }
  if (fileErrors.length) {
    return { fileErrors, warnings, present, rows: [], optionsInSheet };
  }

  const rows = table
    .slice(1)
    .map((columns, index) => {
      const cells: Record<string, string> = {};
      columns.forEach((value, columnIndex) => {
        const key = indexToKey[columnIndex];
        if (!key || IGNORED_COLUMNS.has(key)) return;
        cells[key] = cleanCell(value).trim();
      });
      return { line: index + 2, cells };
    })
    .filter((row) => Object.values(row.cells).some((value) => value !== ''));

  if (!rows.length) fileErrors.push('The sheet has no product rows.');
  if (rows.length > MAX_DATA_ROWS) fileErrors.push(`The sheet has more than ${MAX_DATA_ROWS} rows.`);
  return { fileErrors, warnings, present, rows: fileErrors.length ? [] : rows, optionsInSheet };
}

function groupRows(rows: SheetRecord[]) {
  const groups: Array<{ productId: string; rows: SheetRecord[] }> = [];
  const byId = new Map<string, { productId: string; rows: SheetRecord[] }>();
  const errors: string[] = [];
  let current: { productId: string; rows: SheetRecord[] } | null = null;

  for (const row of rows) {
    const productId = cell(row, 'product_id');
    const slug = cell(row, 'slug').toLowerCase();
    if (productId) {
      let group = byId.get(productId);
      if (!group) {
        group = { productId, rows: [] };
        byId.set(productId, group);
        groups.push(group);
      }
      group.rows.push(row);
      current = group;
      continue;
    }
    if (slug && current && !current.productId && groupSlug(current) === slug) {
      current.rows.push(row);
      continue;
    }
    if (slug) {
      current = { productId: '', rows: [row] };
      groups.push(current);
      continue;
    }
    if (current) {
      current.rows.push(row);
      continue;
    }
    errors.push(`Row ${row.line}: this row is not under a product. Add a product id, or place it under a new product.`);
  }

  return { groups, errors };
}

function groupSlug(group: { rows: SheetRecord[] }) {
  for (const row of group.rows) {
    const slug = cell(row, 'slug').toLowerCase();
    if (slug) return slug;
  }
  return '';
}

function parseOptionRow(row: SheetRecord, present: Set<string>, siteUrl: string) {
  const errors: string[] = [];
  const label = cell(row, 'option_label');
  const type = parseOptionType(cell(row, 'option_type'));
  const price = parseMoney(cell(row, 'option_price'));
  const stock = parseStock(cell(row, 'option_stock'));
  const activeRaw = cell(row, 'option_active');
  const active = activeRaw ? parseYesNo(activeRaw) : null;
  const imageRaw = present.has('option_image') ? cell(row, 'option_image') : '';
  const image = imageRaw ? toStoredImageUrl(imageRaw, siteUrl) : '';

  if (!label) errors.push(`Row ${row.line}: every option needs a name.`);
  else if (label.length > 80) errors.push(`Row ${row.line}: option name must be 80 characters or fewer.`);
  if (!type) errors.push(`Row ${row.line}: option type must be size, colour, or finish.`);
  if (price === null || price <= 0) errors.push(`Row ${row.line}: option price must be greater than zero.`);
  if (stock === null) errors.push(`Row ${row.line}: option stock must be a whole number, 0 or more.`);
  if (active === null) errors.push(`Row ${row.line}: option active must be yes or no.`);
  if (image && !isAcceptableImageUrl(image)) {
    errors.push(`Row ${row.line}: option image must be a site path or an http(s) URL.`);
  }
  if (errors.length || !type || price === null || stock === null || active === null) {
    return { option: null, errors };
  }
  const id = cell(row, 'option_id');
  return {
    option: {
      ...(id ? { id } : {}),
      type,
      label,
      price,
      stock,
      image: image && isAcceptableImageUrl(image) ? image : '',
      active,
    } satisfies PlannedOption,
    errors,
  };
}

function readText(
  group: { rows: SheetRecord[] },
  column: string,
  present: Set<string>,
  errors: string[]
) {
  if (!present.has(column)) return { present: false, value: '' };
  const values: string[] = [];
  for (const row of group.rows) {
    const value = cell(row, column);
    if (!value) continue;
    if (!values.includes(value)) values.push(value);
  }
  if (values.length > 1) {
    errors.push(
      `${COLUMN_LABELS[column] || column} does not match on every row (${clip(values[0])} vs ${clip(values[1])}). Edit it on one row and leave the others blank.`
    );
  }
  return { present: true, value: values[0] || '' };
}

function readBool(
  group: { rows: SheetRecord[] },
  column: string,
  present: Set<string>,
  fallback: boolean,
  errors: string[]
) {
  const read = readText(group, column, present, errors);
  if (!read.present || !read.value) return fallback;
  const parsed = parseYesNo(read.value);
  if (parsed === null) {
    errors.push(`${COLUMN_LABELS[column] || column} must be yes or no.`);
    return fallback;
  }
  return parsed;
}

function isOptionRow(row: SheetRecord) {
  return OPTION_COLUMNS.some((key) => cell(row, key) !== '');
}

function matchCategory(value: string, categories: SheetCategory[]) {
  const needle = value.trim().toLowerCase();
  const byName = categories.filter((category) => category.name.trim().toLowerCase() === needle);
  if (byName.length === 1) return byName[0];
  if (byName.length > 1) return { error: `More than one category is named "${value.trim()}".` };
  const bySlug = categories.filter((category) => category.slug.trim().toLowerCase() === needle);
  if (bySlug.length === 1) return bySlug[0];
  return { error: `Unknown category "${value.trim()}". Use a category name from the shop.` };
}

function listingRecord(product: SheetCatalogueProduct, images: string[], withNumbers: boolean) {
  return {
    product_id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku || '',
    category: product.categoryName,
    subcategory: product.subcategory || '',
    short_description: product.shortDescription || '',
    description: product.description,
    product_images: images.join('\n'),
    tags: product.tags.join(', '),
    badges: product.badges.join(', '),
    original_price: product.originalPrice == null ? '' : formatPlain(product.originalPrice),
    price: withNumbers ? formatPlain(product.price) : '',
    stock: withNumbers ? String(product.totalStock) : '',
    low_stock_threshold: String(product.lowStockThreshold ?? 5),
    active: yesNo(product.isActive),
    featured: yesNo(product.isFeatured),
    new_arrival: yesNo(product.isNewArrival),
    on_sale: yesNo(product.isSale),
    track_inventory: yesNo(product.trackInventory),
  };
}

function continuationRecord(productId: string) {
  return Object.fromEntries(LISTING_COLUMNS.map((column) => [column, column === 'product_id' ? productId : '']));
}

function optionRecord(option: SheetOption, siteUrl: string) {
  return {
    option_id: option.id,
    option_type: option.type === 'color' ? 'colour' : option.type,
    option_label: option.label,
    option_price: formatPlain(option.price),
    option_stock: String(option.stock),
    option_image: option.image ? toAbsoluteImageUrl(option.image, siteUrl) : '',
    option_active: yesNo(option.active),
  };
}

function emptyOptionRecord() {
  return Object.fromEntries(OPTION_COLUMNS.map((column) => [column, '']));
}

function sheetRow(
  listing: Record<string, string>,
  option: Record<string, string>,
  previewUrl: string
) {
  const record: Record<string, string> = {
    ...listing,
    ...option,
    image_preview: imageFormula(previewUrl),
  };
  return PRODUCT_SHEET_COLUMNS.map((column) => record[column] ?? '');
}

function imageFormula(url: string) {
  if (!url || url.includes('"')) return '';
  return `=IMAGE("${url}")`;
}

function escapeCell(value: string, keepFormula: boolean) {
  const safe = !keepFormula && /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function canonicalHeader(header: string) {
  const key = header.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return HEADER_ALIASES[key] || null;
}

function cleanCell(value: string) {
  if (value.startsWith("'") && /^[=+\-@]/.test(value.slice(1))) return value.slice(1);
  return value;
}

function cell(row: SheetRecord, key: string) {
  return (row.cells[key] || '').trim();
}

function parseOptionType(value: string): SheetOptionType | null {
  const normalized = value.trim().toLowerCase();
  if (normalized === 'size') return 'size';
  if (normalized === 'color' || normalized === 'colour') return 'color';
  if (normalized === 'finish') return 'finish';
  return null;
}

function parseYesNo(value: string): boolean | null {
  const normalized = value.trim().toLowerCase();
  if (['yes', 'y', 'true', '1'].includes(normalized)) return true;
  if (['no', 'n', 'false', '0'].includes(normalized)) return false;
  return null;
}

function parseStock(raw: string): number | null {
  const amount = parseMoney(raw);
  if (amount === null || amount < 0 || !Number.isInteger(amount)) return null;
  return amount;
}

function splitList(value: string) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function isAcceptableImageUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('data:')) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function attributeRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function yesNo(value: boolean) {
  return value ? 'yes' : 'no';
}

function formatPlain(amount: number) {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function zar(amount: number) {
  return `R${formatPlain(amount)}`;
}

function moneyEqual(a: number, b: number) {
  return Math.abs(a - b) < 0.001;
}

function sameMoney(a: number | null, b: number | null) {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return moneyEqual(a, b);
}

function sameList(a: string[], b: string[]) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function typeWord(type: SheetOptionType) {
  return type === 'color' ? 'colour' : type;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function clip(value: string) {
  const oneLine = value.replace(/\s+/g, ' ');
  return oneLine.length > 40 ? `${oneLine.slice(0, 40)}…` : oneLine;
}

function emptyPlan(fileErrors: string[], warnings: string[]): ProductSheetPlan {
  return {
    canApply: false,
    fileErrors,
    warnings,
    summary: {
      creates: 0,
      updates: 0,
      unchanged: 0,
      errors: 0,
      optionsAdded: 0,
      optionsUpdated: 0,
      optionsUnpublished: 0,
    },
    products: [],
  };
}
