/** The old seed file uses these ids. They are not the shop catalogue. */
export function isSeedCatalogProduct(product: {
  id?: string | null;
  tags?: string[] | null;
}): boolean {
  const id = product?.id || '';
  if (id.startsWith('kkl-prod-')) return true;
  return (product?.tags || []).some((tag) => tag.toLowerCase() === 'kyte catalog');
}

export function onlyDatabaseProducts<T extends { id?: string | null; tags?: string[] | null }>(
  list: T[] | null | undefined
): T[] {
  if (!Array.isArray(list)) return [];
  return list.filter((item) => item && !isSeedCatalogProduct(item));
}
