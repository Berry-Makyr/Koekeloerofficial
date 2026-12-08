import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProductSheetCsv,
  parseCsv,
  parseMoney,
  planProductImport,
  PRODUCT_SHEET_COLUMNS,
  type SheetCatalogueProduct,
  type SheetCategory,
} from '../lib/product-sheet.ts';

const SITE = 'https://koekeloer.co.za';

const categories: SheetCategory[] = [{ id: 'cat_bowls', name: 'Bowls', slug: 'bowls' }];

function bowl(overrides: Partial<SheetCatalogueProduct> = {}): SheetCatalogueProduct {
  return {
    id: 'prod_bowl',
    name: 'Wooden bowl',
    slug: 'wooden-bowl',
    sku: 'KK-BOWL',
    description: 'Hand-turned bowl, he said "hello".\nWaxed and ready.',
    shortDescription: 'Hand-turned',
    categoryId: 'cat_bowls',
    categoryName: 'Bowls',
    categorySlug: 'bowls',
    subcategory: null,
    subcategorySlug: null,
    price: 450,
    originalPrice: 500,
    images: ['/api/media/bowl'],
    badges: [],
    tags: ['wood'],
    isActive: true,
    isFeatured: false,
    isNewArrival: false,
    isSale: false,
    trackInventory: true,
    totalStock: 6,
    lowStockThreshold: 5,
    variants: [
      {
        id: 'opt_s',
        title: 'Small',
        priceAdjustment: 0,
        stockQuantity: 4,
        isActive: true,
        attributes: { size: 'Small', image: '/api/media/small', images: ['/api/media/small'] },
      },
      {
        id: 'opt_m',
        title: 'Medium',
        priceAdjustment: 70,
        stockQuantity: 2,
        isActive: true,
        attributes: { size: 'Medium' },
      },
    ],
    ...overrides,
  };
}

function plan(csv: string, products: SheetCatalogueProduct[]) {
  return planProductImport({ csv, siteUrl: SITE, products, categories });
}

test('money cells accept rand signs and decimal commas', () => {
  assert.equal(parseMoney('R450'), 450);
  assert.equal(parseMoney('450,50'), 450.5);
  assert.equal(parseMoney('1,450.00'), 1450);
  assert.equal(parseMoney('1.450,00'), 1450);
});

test('an exported catalogue imports as unchanged, including sizes and image links', () => {
  const product = bowl();
  const csv = buildProductSheetCsv([product], SITE);
  assert.match(csv, /=IMAGE\(""https:\/\/koekeloer\.co\.za\/api\/media\/small""\)/);
  assert.match(csv, /https:\/\/koekeloer\.co\.za\/api\/media\/bowl/);
  const result = plan(csv, [product]);
  assert.deepEqual(result.fileErrors, []);
  assert.equal(result.products[0]?.errors.join('\n'), '');
  assert.equal(result.summary.unchanged, 1);
  assert.equal(result.summary.updates, 0);
  assert.equal(result.canApply, false);
});

test('editing one size price is an update and does not require the listing price', () => {
  const product = bowl();
  const csv = buildProductSheetCsv([product], SITE).replace(',520,', ',540,');
  const result = plan(csv, [product]);
  assert.equal(result.summary.updates, 1);
  assert.equal(result.summary.optionsUpdated, 1);
  assert.equal(result.canApply, true);
  assert.match(result.products[0].changes.join('\n'), /Medium: price R520 → R540/);
  assert.equal(result.products[0].changes.some((change) => change.startsWith('Listing price')), false);
});

test('a size left out of the sheet is taken off sale', () => {
  const product = bowl();
  const table = parseCsv(buildProductSheetCsv([product], SITE)).filter(
    (row, index) => index === 0 || !row.includes('opt_m')
  );
  const csv = table
    .map((row) => row.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(','))
    .join('\r\n');
  const result = plan(csv, [product]);
  assert.equal(result.canApply, true);
  assert.equal(result.summary.optionsUnpublished, 1);
  assert.match(result.products[0].changes.join('\n'), /Take size Medium off sale/);
  assert.match(result.products[0].changes.join('\n'), /Listing stock: 6 → 4/);
});

test('different names on two rows of the same product are rejected', () => {
  const product = bowl();
  const csv = buildProductSheetCsv([product], SITE).replace('\r\nprod_bowl,,', '\r\nprod_bowl,Other bowl,');
  const result = plan(csv, [product]);
  assert.equal(result.canApply, false);
  assert.equal(result.summary.errors, 1);
  assert.match(result.products[0].errors.join('\n'), /Name does not match/);
});

test('a blank product id with two size rows creates one product', () => {
  const header = PRODUCT_SHEET_COLUMNS.join(',');
  const first = [
    '',
    'Serving board',
    'serving-board',
    '',
    'Bowls',
    '',
    '',
    'A long serving board for the table.',
    '/api/media/board',
    '',
    '',
    '',
    '',
    '',
    '5',
    'yes',
    'no',
    'no',
    'no',
    'yes',
    '',
    'size',
    'Small',
    '300',
    '2',
    '',
    'yes',
    '',
  ].join(',');
  const second = [
    '',
    '',
    'serving-board',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'size',
    'Large',
    '420',
    '1',
    '',
    'yes',
    '',
  ].join(',');
  const result = plan(`${header}\n${first}\n${second}\n`, []);
  assert.equal(result.products[0]?.errors.join('\n'), '');
  assert.equal(result.summary.creates, 1);
  assert.equal(result.summary.optionsAdded, 2);
  assert.equal(result.canApply, true);
  assert.equal(result.products[0].draft?.price, 300);
  assert.equal(result.products[0].draft?.totalStock, 3);
  assert.equal(result.products[0].draft?.options.length, 2);
  assert.equal(result.products[0].draft?.touchOptions, true);
});

test('an existing zero price and inactive sizes reimport without changes', () => {
  const unpriced = bowl({
    id: 'prod_throw',
    name: 'Chunky throw',
    slug: 'chunky-throw',
    sku: 'KK-THROW',
    price: 0,
    originalPrice: null,
    totalStock: 1,
    variants: [],
    description: 'A chunky throw for the couch.',
  });
  const lighthouse = bowl({
    id: 'prod_light',
    name: 'Navy lighthouse',
    slug: 'navy-lighthouse',
    sku: 'KK-LIGHT',
    price: 90,
    originalPrice: null,
    totalStock: 3,
    variants: [
      {
        id: 'opt_s',
        title: 'Small',
        priceAdjustment: 0,
        stockQuantity: 1,
        isActive: false,
        attributes: { size: 'Small' },
      },
    ],
  });
  const csv = buildProductSheetCsv([unpriced, lighthouse], SITE);
  const result = plan(csv, [unpriced, lighthouse]);
  assert.deepEqual(result.fileErrors, []);
  assert.equal(
    result.products.flatMap((product) => product.errors).join('\n'),
    ''
  );
  assert.equal(result.summary.unchanged, 2);
  assert.equal(result.summary.updates, 0);
  assert.equal(result.canApply, false);
});

test('a semicolon sheet with a decimal comma updates the price', () => {
  const product = bowl({
    variants: [],
    price: 450,
    totalStock: 3,
    description: 'Hand-turned bowl for the table.',
  });
  const cells = PRODUCT_SHEET_COLUMNS.map((column) => {
    const values: Record<string, string> = {
      product_id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku || '',
      category: 'Bowls',
      short_description: 'Hand-turned',
      description: product.description,
      product_images: `${SITE}/api/media/bowl`,
      tags: 'wood',
      original_price: '500',
      price: '480,50',
      stock: '3',
      low_stock_threshold: '5',
      active: 'yes',
      featured: 'no',
      new_arrival: 'no',
      on_sale: 'no',
      track_inventory: 'yes',
    };
    return values[column] || '';
  });
  const result = plan(`${PRODUCT_SHEET_COLUMNS.join(';')}\n${cells.join(';')}\n`, [product]);
  assert.equal(result.products[0]?.errors.join('\n'), '');
  assert.equal(result.canApply, true);
  assert.match(result.products[0].changes.join('\n'), /Listing price: R450 → R480\.50/);
});

test('an unknown category and a product missing from the file are handled safely', () => {
  const product = bowl();
  const other = bowl({
    id: 'prod_plate',
    name: 'Plate',
    slug: 'plate',
    sku: 'KK-PLATE',
    variants: [],
    price: 200,
    totalStock: 1,
    description: 'A small plate for the table.',
  });
  const csv = buildProductSheetCsv([product], SITE).replace(',Bowls,', ',Missing,');
  const result = plan(csv, [product, other]);
  assert.equal(result.canApply, false);
  assert.match(result.products[0].errors.join('\n'), /Unknown category/);
  assert.equal(result.products.some((item) => item.productId === 'prod_plate'), false);
});
