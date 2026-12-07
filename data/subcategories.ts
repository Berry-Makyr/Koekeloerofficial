export type CatalogueSubcategory = {
  slug: string;
  name: string;
  description: string;
};

/** Two-level catalogue. Keys are department slugs. A department is listed only when it has children. */
export const subcategoriesByDepartment: Record<string, CatalogueSubcategory[]> = {
  furniture: [
    {
      slug: 'tables',
      name: 'Tables',
      description: 'Dining, coffee, console, side, and dressing tables.',
    },
    {
      slug: 'seating',
      name: 'Seating',
      description: 'Chairs, benches, stools, and day beds.',
    },
    {
      slug: 'cabinets-storage',
      name: 'Cabinets and Storage',
      description: 'Cupboards, sideboards, chests, and media cabinets.',
    },
    {
      slug: 'bedside-tables',
      name: 'Bedside Tables',
      description: 'Bedside cupboards and pedestals.',
    },
    {
      slug: 'dining-sets',
      name: 'Dining Sets',
      description: 'Tables sold together with their chairs or benches.',
    },
    {
      slug: 'wine-storage',
      name: 'Wine Storage',
      description: 'Wine racks, wine cabinets, and bottle stands.',
    },
    {
      slug: 'screens-dividers',
      name: 'Screens and Dividers',
      description: 'Folding screens and carved room dividers.',
    },
    {
      slug: 'outdoor-umbrellas',
      name: 'Outdoor Umbrellas',
      description: 'Shade umbrellas for a patio or outdoor table.',
    },
  ],
  textiles: [
    {
      slug: 'cushions',
      name: 'Cushions',
      description: 'Filled cushions for sofas, chairs, and beds.',
    },
    {
      slug: 'cushion-covers',
      name: 'Cushion Covers',
      description: 'Covers in coastal, graphic, and floral prints.',
    },
    {
      slug: 'throws-blankets',
      name: 'Throws and Blankets',
      description: 'Throws for sofas, chairs, and beds.',
    },
    {
      slug: 'poufs',
      name: 'Poufs',
      description: 'Floor poufs.',
    },
    {
      slug: 'rugs',
      name: 'Rugs',
      description: 'Floor rugs, runners, and mats.',
    },
    {
      slug: 'table-linens',
      name: 'Table Linens',
      description: 'Tablecloths and table runners.',
    },
  ],
  decor: [
    {
      slug: 'baskets',
      name: 'Baskets',
      description: 'Rattan and shell baskets for storage or display.',
    },
    {
      slug: 'planters',
      name: 'Planters',
      description: 'Pots and planters for indoor plants.',
    },
    {
      slug: 'candles-holders',
      name: 'Candles and Holders',
      description: 'Candles, candelabras, and candle holders.',
    },
    {
      slug: 'home-fragrance',
      name: 'Home Fragrance',
      description: 'Diffusers, incense, and room sprays.',
    },
    {
      slug: 'ornaments',
      name: 'Ornaments and Sculptures',
      description: 'Figures, bowls, and decorative objects.',
    },
    {
      slug: 'bowls-and-trays',
      name: 'Bowls and Trays',
      description: 'Mosaic bowls, platters, and carved trays.',
    },
    {
      slug: 'glass-and-driftwood',
      name: 'Glass and Driftwood',
      description: 'Glass bowls and vases set in driftwood.',
    },
    {
      slug: 'parasols',
      name: 'Parasols',
      description: 'Tiered parasols and parasol bases.',
    },
    {
      slug: 'wall-decor',
      name: 'Wall Décor',
      description: 'Wall clocks, hooks, and hanging ornaments.',
    },
  ],
  lamps: [
    {
      slug: 'lamps',
      name: 'Lamps',
      description: 'Floor and table lamps.',
    },
    {
      slug: 'lampshades',
      name: 'Lampshades',
      description: 'Shades sized to suit a lamp base.',
    },
    {
      slug: 'pendant-lights',
      name: 'Pendant Lights',
      description: 'Lights and shades that hang from the ceiling.',
    },
    {
      slug: 'lanterns',
      name: 'Lanterns',
      description: 'Lanterns for a table, floor, or covered stoep.',
    },
  ],
  mirrors: [
    {
      slug: 'wall-mirrors',
      name: 'Wall Mirrors',
      description: 'Rectangular and shaped mirrors for a wall.',
    },
    {
      slug: 'round-mirrors',
      name: 'Round Mirrors',
      description: 'Round mirrors, including rattan frames.',
    },
    {
      slug: 'shutter-mirrors',
      name: 'Shutter and Door Mirrors',
      description: 'Mirrors set in shutters or window frames.',
    },
    {
      slug: 'floor-mirrors',
      name: 'Floor Mirrors',
      description: 'Tall mirrors that stand on the floor.',
    },
  ],
  paintings: [
    {
      slug: 'coastal-birds',
      name: 'Coastal and Birds',
      description: 'Canvas works of birds, boats, shells, and the shore.',
    },
    {
      slug: 'flowers',
      name: 'Flowers',
      description: 'Floral canvas paintings.',
    },
    {
      slug: 'figures',
      name: 'Figures',
      description: 'Canvas paintings of people.',
    },
    {
      slug: 'other-artwork',
      name: 'Other Artwork',
      description: 'Canvas pieces whose subject is not named in the title.',
    },
  ],
  nauticals: [
    {
      slug: 'boats',
      name: 'Boats',
      description: 'Decorative wooden and tin boats.',
    },
    {
      slug: 'fish-sea-life',
      name: 'Fish and Sea Life',
      description: 'Fish, dolphins, turtles, penguins, and other shore creatures.',
    },
    {
      slug: 'mermaids',
      name: 'Mermaids',
      description: 'Mermaid ornaments.',
    },
    {
      slug: 'lighthouses',
      name: 'Lighthouses',
      description: 'Decorative wooden lighthouses.',
    },
    {
      slug: 'wheels-shore',
      name: 'Wheels and Shore Pieces',
      description: 'Ships’ wheels and other shore ornaments.',
    },
  ],
  'kitchenware-dining': [
    {
      slug: 'spice-drawers',
      name: 'Spice Drawers',
      description: 'Ceramic drawers for spices.',
    },
    {
      slug: 'tableware',
      name: 'Tableware',
      description: 'Mugs, bowls, jugs, and ceramic serving pieces.',
    },
    {
      slug: 'cookware-tools',
      name: 'Cookware and Kitchen Tools',
      description: 'Pans, boards, lids, and air-fryer accessories.',
    },
  ],
  'boutique-apparel': [
    {
      slug: 'bags',
      name: 'Bags',
      description: 'Leather bags, satchels, and sling bags.',
    },
    {
      slug: 'wallets-purses',
      name: 'Wallets and Purses',
      description: 'Leather wallets and purses.',
    },
    {
      slug: 'accessories',
      name: 'Accessories',
      description: 'Helmets and other boutique accessories.',
    },
  ],
  'one-of-a-kind': [
    {
      slug: 'stone-basins',
      name: 'Stone Basins',
      description: 'Rock basins and wash pieces.',
    },
  ],
  gifts: [
    {
      slug: 'candle-holders',
      name: 'Candle Holders',
      description: 'Candle holders and candlesticks.',
    },
    {
      slug: 'carved-figures',
      name: 'Carved Figures',
      description: 'Carved elephants, animals, and small sculptures.',
    },
    {
      slug: 'gift-bowls',
      name: 'Bowls',
      description: 'Hand bowls and small gift bowls.',
    },
    {
      slug: 'wall-pieces',
      name: 'Wall Pieces',
      description: 'Carved hangings for a wall.',
    },
  ],
  'washing-basins': [
    {
      slug: 'vessel-basins',
      name: 'Vessel Basins',
      description: 'Stone, marble, and travertine wash basins.',
    },
  ],
};

export const DEPARTMENT_NAMES: Record<string, string> = {
  furniture: 'Furniture',
  textiles: 'Textiles',
  nauticals: 'Nauticals',
  paintings: 'Paintings',
  mirrors: 'Mirrors',
  lamps: 'Lamps',
  decor: 'Décor',
  'kitchenware-dining': 'Kitchenware & Dining',
  gifts: 'Gifts',
  'boutique-apparel': 'Boutique Apparel',
  'one-of-a-kind': 'One of a Kind',
};

export function subcategoriesFor(departmentSlug: string): CatalogueSubcategory[] {
  return subcategoriesByDepartment[departmentSlug] || [];
}

/** Subcategories that at least one loaded product in this department actually uses. */
export function subcategoriesInUse(
  departmentSlug: string,
  products: { categorySlug?: string; subcategorySlug?: string | null }[]
): CatalogueSubcategory[] {
  const used = new Set(
    products
      .filter((product) => product.categorySlug === departmentSlug && product.subcategorySlug)
      .map((product) => product.subcategorySlug as string)
  );
  return subcategoriesFor(departmentSlug).filter((sub) => used.has(sub.slug));
}

export function findSubcategory(
  departmentSlug: string,
  subSlug: string
): CatalogueSubcategory | undefined {
  return subcategoriesFor(departmentSlug).find((sub) => sub.slug === subSlug);
}

export function matchSubcategoryLabel(
  departmentSlug: string,
  value: string
): CatalogueSubcategory | { error: string } {
  const needle = value.trim().toLowerCase();
  if (!needle) return { error: 'Choose a subcategory or leave the cell blank.' };
  const options = subcategoriesFor(departmentSlug);
  if (!options.length) {
    return { error: 'This department has no subcategories. Leave the cell blank.' };
  }
  const match = options.find(
    (sub) => sub.slug === needle || sub.name.trim().toLowerCase() === needle
  );
  if (!match) {
    return {
      error: `Unknown subcategory "${value.trim()}". Use one of: ${options.map((sub) => sub.name).join(', ')}.`,
    };
  }
  return match;
}
