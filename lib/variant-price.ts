import type { Product } from '@/types';

type Selected = Record<string, string> | undefined;

function chosenOption(product: Product, selected: Selected) {
  if (!product.variants?.length) return undefined;
  for (const group of product.variants) {
    const label = selected?.[group.type];
    const match = group.options.find((option) => option.label === label);
    if (match) return match;
  }
  return product.variants[0]?.options[0];
}

export function selectedUnitPrice(product: Product, selected?: Selected): number {
  return chosenOption(product, selected)?.price ?? product.price;
}

export function selectedVariantId(product: Product, selected?: Selected): string | undefined {
  return chosenOption(product, selected)?.id;
}

export function selectedVariantImage(product: Product, selected?: Selected): string | undefined {
  return chosenOption(product, selected)?.image;
}

export function selectedVariantGallery(product: Product, selected?: Selected): string[] | undefined {
  const option = chosenOption(product, selected);
  if (option?.images?.length) return option.images;
  if (option?.image) return [option.image];
  return undefined;
}

export function lineStockCap(product: Product, selected?: Selected): number {
  const stock = chosenOption(product, selected)?.stock;
  if (typeof stock === 'number') return Math.max(0, stock);
  if (typeof product.stockCount === 'number' && product.stockCount >= 0) return product.stockCount;
  return product.stockStatus === 'out_of_stock' ? 0 : 99;
}

export function priceStartsFrom(product: Product): boolean {
  const prices = product.variants?.flatMap((group) => group.options.map((option) => option.price)) ?? [];
  if (prices.length < 2) return false;
  return Math.min(...prices) !== Math.max(...prices);
}
