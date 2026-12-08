import assert from 'node:assert/strict';
import test from 'node:test';
import { findCatalogueMutationsInBuild, findSeedCatalogImports } from '../scripts/guard-no-seed-catalog.mjs';
import { isSeedCatalogProduct, onlyDatabaseProducts } from '../lib/storefront-catalog.ts';

test('storefront code does not import the seed catalogue', () => {
  assert.deepEqual(findSeedCatalogImports(), []);
});

test('install and build do not create or rewrite listings', () => {
  assert.deepEqual(findCatalogueMutationsInBuild(), []);
});

test('seed catalogue rows are dropped before they can be shown', () => {
  const kept = onlyDatabaseProducts([
    { id: 'kkl-prod-0001', name: 'Leather Business Bag', tags: ['Kyte Catalog'] },
    { id: 'cm123real', name: 'Round Rattan Tray', tags: ['tray'] },
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].name, 'Round Rattan Tray');
  assert.equal(isSeedCatalogProduct({ id: 'cm123', tags: ['Kyte Catalog'] }), true);
  assert.equal(isSeedCatalogProduct({ id: 'cm123', tags: ['gift'] }), false);
});
