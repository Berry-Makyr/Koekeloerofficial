import assert from 'node:assert/strict';
import test from 'node:test';
import { compareShopProducts, productFamilyKey, type ShopOrderItem } from '../lib/shop-order.ts';

const CATEGORIES = ['furniture', 'nauticals', 'paintings'];

function item(overrides: Partial<ShopOrderItem> & Pick<ShopOrderItem, 'name'>): ShopOrderItem {
  return {
    categorySlug: 'nauticals',
    price: 100,
    ...overrides,
  };
}

function names(items: ShopOrderItem[], sort = 'featured'): string[] {
  return [...items]
    .sort((a, b) => compareShopProducts(a, b, sort, CATEGORIES))
    .map((entry) => entry.name);
}

test('groups sailboats together and keeps fishing boats with other plain boats', () => {
  const ordered = names([
    item({ name: 'Navy Seahorse', subcategorySlug: 'fish-sea-life', tags: ['seahorse', 'sculpture'] }),
    item({ name: 'Two-Sail Turquoise Boat', subcategorySlug: 'boats', tags: ['boat', 'sailboat'] }),
    item({ name: 'Tall Carved Penguin', subcategorySlug: 'fish-sea-life', tags: ['penguin', 'sculpture'] }),
    item({ name: 'Striped Fishing Boat', subcategorySlug: 'boats', tags: ['boat'] }),
    item({ name: 'Striped Sail Wooden Boat', subcategorySlug: 'boats', tags: ['boat', 'sailboat'] }),
    item({ name: 'King Penguin', subcategorySlug: 'fish-sea-life', tags: ['penguin', 'sculpture'] }),
  ]);

  assert.deepEqual(ordered, [
    'Striped Fishing Boat',
    'Striped Sail Wooden Boat',
    'Two-Sail Turquoise Boat',
    'King Penguin',
    'Tall Carved Penguin',
    'Navy Seahorse',
  ]);
});

test('orders a type from the largest measurement to the smallest, then by size words', () => {
  const ordered = names([
    item({
      name: 'Unsized cabinet',
      categorySlug: 'furniture',
      subcategorySlug: 'cabinets-storage',
      tags: ['cabinet', 'furniture'],
    }),
    item({
      name: 'Shorter cabinet',
      categorySlug: 'furniture',
      subcategorySlug: 'cabinets-storage',
      tags: ['cabinet', 'furniture'],
      dimensions: 'H 148 cm × W 80 cm × D 41 cm',
    }),
    item({
      name: 'Large named cabinet',
      categorySlug: 'furniture',
      subcategorySlug: 'cabinets-storage',
      tags: ['cabinet', 'furniture'],
    }),
    item({
      name: 'Tallest cabinet',
      categorySlug: 'furniture',
      subcategorySlug: 'cabinets-storage',
      tags: ['cabinet', 'furniture'],
      dimensions: 'H 195 cm × W 106 cm × D 59 cm',
    }),
  ]);

  assert.deepEqual(ordered, [
    'Tallest cabinet',
    'Shorter cabinet',
    'Large named cabinet',
    'Unsized cabinet',
  ]);
});

test('uses featured then name when no size is known', () => {
  const ordered = names([
    item({ name: 'Zebra ornament', tags: ['ornament'], isFeatured: false }),
    item({ name: 'Amber ornament', tags: ['ornament'], isFeatured: true }),
    item({ name: 'Marble ornament', tags: ['ornament'], isFeatured: false }),
  ]);

  assert.deepEqual(ordered, ['Amber ornament', 'Marble ornament', 'Zebra ornament']);
});

test('reads the largest size variant when the product itself has no dimensions', () => {
  const small = item({
    name: 'Blue crackle whale',
    tags: ['whale'],
    variants: [{ type: 'size', options: [{ label: 'Small' }] }],
  });
  const large = item({
    name: 'White whale',
    tags: ['whale'],
    variants: [{ type: 'size', options: [{ label: 'Small' }, { label: 'Large' }] }],
  });
  const measured = item({
    name: 'Mirror',
    tags: ['round-mirror'],
    variants: [{ type: 'size', options: [{ label: '45 × 45 cm' }, { label: '80 × 80 cm' }] }],
  });

  assert.ok(compareShopProducts(large, small, 'featured') < 0);
  assert.equal(productFamilyKey(measured), 'round-mirror');
  assert.ok(compareShopProducts(measured, large, 'featured') < 0);
});

test('price sort stays primary and only groups ties', () => {
  const ordered = names(
    [
      item({ name: 'Expensive sailboat', tags: ['sailboat'], price: 400, subcategorySlug: 'boats' }),
      item({ name: 'Cheap penguin', tags: ['penguin'], price: 50, subcategorySlug: 'fish-sea-life' }),
      item({ name: 'Cheap sailboat', tags: ['sailboat'], price: 50, subcategorySlug: 'boats' }),
    ],
    'price-asc'
  );

  assert.deepEqual(ordered, ['Cheap sailboat', 'Cheap penguin', 'Expensive sailboat']);
});

test('family key prefers the more specific tag', () => {
  assert.equal(
    productFamilyKey(item({ name: 'Striped Sail Wooden Boat', tags: ['boat', 'sailboat'] })),
    'sailboat'
  );
  assert.equal(
    productFamilyKey(item({ name: 'Navy Seahorse', tags: ['seahorse', 'sculpture', 'nautical'] })),
    'seahorse'
  );
});
