import {
  DEPARTMENT_NAMES,
  findSubcategory,
  type CatalogueSubcategory,
} from '@/data/subcategories';

export type CatalogueSource = {
  id: string;
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  price: number;
  features?: string[];
  tags: string[];
};

export type CatalogueCopyRecord = {
  slug: string;
  category: string;
  categorySlug: string;
  subcategory: string | null;
  subcategorySlug: string | null;
  shortDescription: string;
  description: string;
  features: string[];
  dimensions: string | null;
  capacity: string | null;
  materials: string | null;
  careInstructions: string | null;
};

const BANNED = [
  'teak',
  'reclaimed',
  'driftwood',
  'indonesia',
  'indonesian',
  'suar',
  'oak',
  'mahogany',
  'pine',
  'handmade',
  'handcrafted',
  'hand-crafted',
  'artisan',
  'sustainable',
  'recycled',
  'antique',
  'vintage',
  'rattan',
  'leather',
  'ceramic',
  'bamboo',
  'resin',
  'iron',
  'glass',
  'silicone',
  'polypropylene',
  'cotton',
  'cement',
  'concrete',
  'canvas',
  'shell',
  'raffia',
  'rafia',
  'tin',
  'wood',
  'wooden',
  'steel',
  'mosaic',
];

export function normalizeDecimals(input: string): string {
  return input.replace(/(\d),\s*(\d)(?!\d)/g, '$1.$2');
}

function expandWords(input: string): string {
  return input
    .replace(/\bwdn\b/gi, 'wooden')
    .replace(/\bcer\b/gi, 'ceramic')
    .replace(/\bsml\b/gi, 'small')
    .replace(/\bmed\b/gi, 'medium')
    .replace(/\blrg\b/gi, 'large')
    .replace(/\bgeniune\b/gi, 'genuine')
    .replace(/\bpenquin\b/gi, 'penguin')
    .replace(/\bstringray\b/gi, 'stingray')
    .replace(/\bw\//gi, 'with ')
    .replace(/\bf\//gi, ' ')
    .replace(/\b4pc\b/gi, 'four-piece')
    .replace(/\b3pc\b/gi, 'three-piece')
    .replace(/\b2pc\b/gi, 'two-piece')
    .replace(/\b5pc\b/gi, 'five-piece')
    .replace(/2x/gi, 'two ');
}

const CLUSTER =
  /\b(?:(?:dia(?:meter)?|height|width|depth|length|top|bottom|[hwdltb])\s*)?\d+(?:\.\d+)?\s*(?:mm|cm|m)?(?:\s*[x×]\s*(?:(?:dia(?:meter)?|height|width|depth|length|top|bottom|[hwdltb])\s*)?\d+(?:\.\d+)?\s*(?:mm|cm|m)?)+\b/gi;

const COMMA_LIST = /\b\d+(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)+\s*(?:mm|cm|m)\b/gi;
const SINGLE = /\b\d+(?:\.\d+)?\s*(?:mm|cm|m)\b/gi;
const CAPACITY = /\b\d+(?:\.\d+)?\s*(?:ml|lt|ltr|litres|liters|litre|liter)\b/gi;

const PART =
  /^(?:(dia(?:meter)?|height|width|depth|length|top|bottom|[hwdltb])\s*)?(\d+(?:\.\d+)?)(?:\s*(mm|cm|m))?$/i;

const LABEL_NAME: Record<string, string> = {
  h: 'Height',
  w: 'Width',
  d: 'Depth',
  l: 'Length',
  t: 'Top',
  b: 'Bottom',
  dia: 'Diameter',
  diameter: 'Diameter',
  height: 'Height',
  width: 'Width',
  depth: 'Depth',
  length: 'Length',
  top: 'Top',
  bottom: 'Bottom',
};

type SizePart = { label: string | null; value: string; unit: string | null };

function parsePart(raw: string): SizePart | null {
  const match = raw.trim().match(PART);
  if (!match) return null;
  const labelKey = match[1]?.toLowerCase() || null;
  return {
    label: labelKey ? LABEL_NAME[labelKey] || null : null,
    value: match[2],
    unit: match[3]?.toLowerCase() || null,
  };
}

function formatParts(parts: SizePart[]): string | null {
  if (!parts.length) return null;
  const explicit = parts.find((part) => part.unit)?.unit || null;
  const unit = explicit || (parts.every((part) => !part.unit) ? 'cm' : null);
  const filled = parts.map((part) => ({
    ...part,
    unit: part.unit || unit,
  }));
  const labelled = filled.some((part) => part.label);
  if (!labelled) {
    const shared = filled.every((part) => part.unit === filled[0].unit) ? filled[0].unit : null;
    const body = filled.map((part) => part.value).join(' × ');
    return shared ? `Listed size: ${body} ${shared}` : `Listed size: ${body}`;
  }
  return filled
    .map((part) => `${part.label || 'Listed'} ${part.value}${part.unit ? ` ${part.unit}` : ''}`)
    .join(' × ');
}

function formatCommaList(raw: string): string | null {
  const match = raw.trim().match(/^(.*)\s+(mm|cm|m)$/i) || raw.trim().match(/^(.*?)(mm|cm|m)$/i);
  if (!match) return null;
  const unit = match[2].toLowerCase();
  const numbers = match[1]
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (numbers.length < 2) return null;
  return `Listed sizes: ${numbers.map((value) => `${value} ${unit}`).join(', ')}`;
}

export function extractMeasurements(name: string): {
  dimensions: string | null;
  capacity: string | null;
  spans: string[];
} {
  const normalized = normalizeDecimals(name);
  const spans: string[] = [];
  let working = normalized;
  const chunks: string[] = [];

  working = working.replace(COMMA_LIST, (span) => {
    const formatted = formatCommaList(span);
    if (formatted) {
      chunks.push(formatted);
      spans.push(span);
    }
    return ' ';
  });

  working = working.replace(CLUSTER, (span) => {
    const parts = span
      .split(/\s*[x×]\s*/)
      .map(parsePart)
      .filter((part): part is SizePart => Boolean(part));
    const formatted = formatParts(parts);
    if (formatted) {
      chunks.push(formatted);
      spans.push(span);
    }
    return ' ';
  });

  working = working.replace(SINGLE, (span, offset: number, source: string) => {
    const after = source.slice(offset + span.length);
    const round = /^\s+round\b/i.test(after);
    const formatted = formatParts([parsePart(span)!].filter(Boolean));
    if (formatted) {
      chunks.push(round ? `${formatted} round` : formatted);
      spans.push(span);
      if (round) {
        const roundWord = after.match(/^\s+round\b/i);
        if (roundWord) spans.push(roundWord[0]);
      }
    }
    return ' ';
  });

  let capacity: string | null = null;
  const capacityMatch = normalized.match(CAPACITY);
  if (capacityMatch) {
    const raw = capacityMatch[0];
    const parsed = raw.match(/(\d+(?:\.\d+)?)\s*(ml|lt|ltr|litres|liters|litre|liter)/i);
    if (parsed) {
      const unit = /^ml/i.test(parsed[2]) ? 'ml' : 'litres';
      capacity = `${parsed[1]} ${unit}`;
      spans.push(raw);
    }
  }

  return {
    dimensions: chunks.length ? chunks.join('. ') : null,
    capacity,
    spans,
  };
}

function cleanTitle(name: string, spans: string[]): string {
  let text = normalizeDecimals(name);
  for (const span of spans) {
    if (!span.trim()) continue;
    text = text.replace(span.trim(), ' ');
  }
  text = expandWords(text)
    .replace(/\((?:limited stock)\)/gi, ' ')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  text = text.replace(/^(?:wooden\s+)+/, 'wooden ');
  text = text.replace(/\s+/g, ' ').trim();
  text = text.replace(/^[,.\-–]+|[,.\-–]+$/g, '').trim();
  return text || name.trim().toLowerCase();
}

function materialsFrom(name: string): string[] {
  const expanded = expandWords(name);
  const found: string[] = [];
  const add = (label: string) => {
    if (!found.includes(label)) found.push(label);
  };
  const mango = /mango\s*wood/i.test(expanded);
  if (mango) add('Mango wood');
  if (/stainless\s*steel/i.test(expanded)) add('Stainless steel');
  if (/sea\s*glass/i.test(expanded)) add('Sea glass');
  else if (/\bglass\b/i.test(expanded)) add('Glass');
  if (/driftwood/i.test(expanded)) add('Driftwood');
  if (/polyprop/i.test(expanded)) add('Polypropylene');
  if (/rattan/i.test(expanded)) add('Rattan');
  if (/leather/i.test(expanded)) add('Leather');
  if (/\bceramic\b/i.test(expanded)) add('Ceramic');
  if (/bamboo/i.test(expanded)) add('Bamboo');
  if (/\bresin\b/i.test(expanded)) add('Resin');
  if (/\biron\b/i.test(expanded)) add('Iron');
  if (/silicone/i.test(expanded)) add('Silicone');
  if (/\bcotton\b/i.test(expanded)) add('Cotton');
  if (/cement/i.test(expanded)) add('Cement');
  if (/concrete/i.test(expanded)) add('Concrete');
  if (/\bteak\b/i.test(expanded)) add('Teak');
  if (/raff?ia/i.test(expanded)) add('Raffia');
  if (/\btin\b/i.test(expanded)) add('Tin');
  if (/\bcanvas\b/i.test(name)) add('Canvas');
  if (/\bwood(?:en)?\b/i.test(expanded) && !mango) add('Wood');
  if (!/\bcanvas\b/i.test(name) && /\bshells?\b/i.test(expanded)) add('Shell');
  return found;
}

function finishesFrom(name: string): string[] {
  const n = name.toLowerCase();
  const out: string[] = [];
  if (/\bcarved\b/.test(n)) out.push('carved');
  if (/\bpainted\b/.test(n)) out.push('painted');
  if (/\btufted\b/.test(n)) out.push('tufted');
  if (/\bwoven\b/.test(n)) out.push('woven');
  if (/\bembroidered\b/.test(n)) out.push('embroidered');
  if (/\bmosaic\b/.test(n)) out.push('mosaic');
  if (/\binlay\b/.test(n)) out.push('inlay');
  if (/powder\s*coated/.test(n)) out.push('powder-coated');
  if (/\bwaterproof\b/.test(n)) out.push('waterproof');
  if (/\bcrochet\b/.test(n)) out.push('crochet');
  return out;
}

const COLOUR_RULES: Array<[RegExp, string]> = [
  [/dark\s+grey|dark\s+gray/i, 'dark grey'],
  [/blue\s+and\s+mustard/i, 'blue and mustard'],
  [/animal\s+print/i, 'animal print'],
  [/\bnavy\b/i, 'navy'],
  [/\bbeige\b/i, 'beige'],
  [/\bcream\b/i, 'cream'],
  [/\baqua\b/i, 'aqua'],
  [/\bmustard\b/i, 'mustard'],
  [/\bbrown\b/i, 'brown'],
  [/\bbronze\b/i, 'bronze'],
  [/\bsilver\b/i, 'silver'],
  [/\bcopper\b/i, 'copper'],
  [/\bgold\b/i, 'gold'],
  [/\bnatural\b/i, 'natural'],
  [/\bblack\b/i, 'black'],
  [/\bwhite\b/i, 'white'],
  [/\bgreen\b/i, 'green'],
  [/\bpink\b/i, 'pink'],
  [/\bblue\b/i, 'blue'],
  [/\bred\b/i, 'red'],
  [/\bgrey\b|\bgray\b/i, 'grey'],
  [/\byellow\b/i, 'yellow'],
  [/\bcamo\b/i, 'camo'],
  [/\bleopard\b/i, 'leopard'],
];

function coloursFrom(name: string): string[] {
  const found: string[] = [];
  for (const [pattern, label] of COLOUR_RULES) {
    if (pattern.test(name) && !found.includes(label)) found.push(label);
  }
  return found;
}

function extrasFrom(name: string, subcategorySlug: string | null): string[] {
  const n = name.toLowerCase();
  const out: string[] = [];
  if (/handles/.test(n)) out.push('handles');
  if (/fringe/.test(n)) out.push('fringe');
  if (/limited stock/.test(n)) out.push('limited stock noted in the name');
  if (/with doors|shutters/.test(n)) out.push('doors or shutters');
  if (/\bmirror\b/.test(n) && subcategorySlug && !subcategorySlug.includes('mirror') && /\binlay\b/.test(n)) {
    out.push('mirror inlay');
  }
  const pack = n.match(/\b(\d+)\s*pc\b/);
  if (pack && /liner|disposable/.test(n)) out.push(`a pack of ${pack[1]}`);
  return out;
}

function furnitureSub(name: string): string | null {
  const n = name.toLowerCase();
  if (/4pc set|2xchairs|2 chairs and 1 table|chairs and 1 table/.test(n)) return 'dining-sets';
  if (/bedside/.test(n)) return 'bedside-tables';
  if (/wine/.test(n)) return 'wine-storage';
  if (/umbrella/.test(n)) return 'outdoor-umbrellas';
  if (/screen|room div/.test(n)) return 'screens-dividers';
  if (/chair|bench|stool|couch|day bed|footstool/.test(n)) return 'seating';
  if (/table/.test(n)) return 'tables';
  if (/sideboard|cabinet|cupboard|almirah|chest|drawer|plasma|display|dumschiya|server/.test(n)) {
    return 'cabinets-storage';
  }
  return null;
}

function paintingSub(name: string): string {
  const n = name.toLowerCase();
  if (/flower/.test(n)) return 'flowers';
  if (/boy|girl|lady|ladies|figure|princess/.test(n)) return 'figures';
  if (/bird|beach|boat|dolphin|lighthouse|shell|albatross|harbour|harbor|offshore|whale|fish/.test(n)) {
    return 'coastal-birds';
  }
  return 'other-artwork';
}

function nauticalSub(name: string): string {
  const n = name.toLowerCase();
  if (/mermaid/.test(n)) return 'mermaids';
  if (/boat/.test(n)) return 'boats';
  if (/wheel|anchor|compass/.test(n)) return 'wheels-shore';
  if (/fish|dolphin|turtle|penquin|penguin|stingray|stringray|whale|shell|seahorse|crab|starfish|nautilus|sea ball/.test(n)) {
    return 'fish-sea-life';
  }
  return 'wheels-shore';
}

function lampSub(name: string, tag: string): string {
  if (tag === 'Lanterns') return 'lanterns';
  if (/lampshade|lamp shade/i.test(name)) return 'lampshades';
  if (/hanging|pendant|ceiling/i.test(name)) return 'pendant-lights';
  return 'lamps';
}

function mirrorSub(name: string): string {
  const n = name.toLowerCase();
  if (/round/.test(n)) return 'round-mirrors';
  if (/shutter|door/.test(n)) return 'shutter-mirrors';
  return 'wall-mirrors';
}

function decorSub(name: string, tag: string): string {
  if (tag === 'Baskets') return 'baskets';
  if (tag === 'Planters') return 'planters';
  if (tag === 'Candles & Holders') return 'candles-holders';
  if (tag === 'Diffusers & Refills' || tag === 'Incense' || tag === 'Room & Linen Spray') {
    return 'home-fragrance';
  }
  if (tag === 'Clocks Wall' || tag === 'Hooks & Knobs') return 'wall-decor';
  if (/wall|clock|hook|bracket/i.test(name)) return 'wall-decor';
  return 'ornaments';
}

function kitchenSub(name: string): string {
  const n = name.toLowerCase();
  if (/spice/.test(n)) return 'spice-drawers';
  if (/air ?fry|cutting board|knife|knives|kettle|\blid\b|roaster|lasagne|silicone/.test(n)) {
    return 'cookware-tools';
  }
  return 'tableware';
}

function boutiqueSub(name: string): string {
  const n = name.toLowerCase();
  if (/wallet|purse/.test(n)) return 'wallets-purses';
  if (/bag|satchel|ruck/.test(n)) return 'bags';
  return 'accessories';
}

export function assignProduct(product: CatalogueSource): {
  categorySlug: string;
  category: string;
  subcategorySlug: string | null;
  subcategory: string | null;
} {
  let categorySlug = product.categorySlug;
  if (/^canvas\b/i.test(product.name)) categorySlug = 'paintings';
  const tag = product.tags?.[0] || '';
  let subcategorySlug: string | null = null;

  switch (categorySlug) {
    case 'gifts':
      subcategorySlug = null;
      break;
    case 'furniture':
      subcategorySlug = furnitureSub(product.name);
      break;
    case 'textiles':
      subcategorySlug =
        {
          'Cushion Covers': 'cushion-covers',
          Cushions: 'cushions',
          'Throws & Blankets': 'throws-blankets',
          Rugs: 'rugs',
          'Table Runners': 'table-linens',
          Tablecloths: 'table-linens',
        }[tag] || null;
      break;
    case 'decor':
      subcategorySlug = decorSub(product.name, tag);
      break;
    case 'lamps':
      subcategorySlug = lampSub(product.name, tag);
      break;
    case 'mirrors':
      subcategorySlug = mirrorSub(product.name);
      break;
    case 'paintings':
      subcategorySlug = paintingSub(product.name);
      break;
    case 'nauticals':
      subcategorySlug = nauticalSub(product.name);
      break;
    case 'kitchenware-dining':
      subcategorySlug = kitchenSub(product.name);
      break;
    case 'boutique-apparel':
      subcategorySlug = boutiqueSub(product.name);
      break;
    case 'one-of-a-kind':
      subcategorySlug = 'stone-basins';
      break;
    default:
      subcategorySlug = null;
  }

  const sub = subcategorySlug ? findSubcategory(categorySlug, subcategorySlug) : undefined;
  if (subcategorySlug && !sub) subcategorySlug = null;
  return {
    categorySlug,
    category: DEPARTMENT_NAMES[categorySlug] || product.category,
    subcategorySlug,
    subcategory: sub?.name || null,
  };
}

function useFor(name: string, sub: string | null): string {
  const n = name.toLowerCase();
  if (!sub) {
    if (/voucher/.test(n)) {
      const amount = n.match(/r\s?(\d+)/i);
      return amount ? `a gift of R${amount[1]} to spend in store` : 'a gift to spend in store';
    }
    return 'the purpose named in the title';
  }
  switch (sub) {
    case 'tables':
      if (/coffee/.test(n)) return 'a living room, in front of a sofa';
      if (/console/.test(n)) return 'an entrance or a wall that needs a narrow table';
      if (/dining/.test(n)) return 'meals in a dining room';
      if (/dressing/.test(n)) return 'a bedroom dressing area';
      if (/side/.test(n)) return 'the side of a sofa or a chair';
      return 'a room that needs a tabletop';
    case 'seating':
      if (/bar/.test(n)) return 'a counter or a high table';
      if (/bench/.test(n)) return 'a dining table, an entrance, or the foot of a bed';
      if (/day bed|couch/.test(n)) return 'a living room or a covered stoep';
      if (/footstool|stool/.test(n)) return 'extra seating or a footrest';
      if (/chair/.test(n)) return 'a dining table or a desk';
      return 'seating';
    case 'cabinets-storage':
      if (/tv|plasma/.test(n)) return 'a television corner';
      if (/sideboard|server/.test(n)) return 'a dining room or living room';
      if (/display|glass cabinet/.test(n)) return 'display';
      if (/chest|drawer/.test(n)) return 'folded storage in a bedroom or living room';
      return 'storage in a living room, dining room, or bedroom';
    case 'bedside-tables':
      return 'the side of a bed';
    case 'dining-sets':
      return 'shared meals, as a table with its seating';
    case 'wine-storage':
      return 'storing wine bottles';
    case 'screens-dividers':
      return 'dividing a room';
    case 'outdoor-umbrellas':
      return 'shade on a patio or over an outdoor table';
    case 'cushions':
      return 'a sofa, chair, or bed';
    case 'cushion-covers':
      return 'a cushion you already have';
    case 'throws-blankets':
      return 'a sofa, chair, or bed';
    case 'rugs':
      return /runner/.test(n) ? 'a passage or the length of a room' : 'a floor';
    case 'table-linens':
      return /runner/.test(n) ? 'the centre of a dining table' : 'a dining table';
    case 'baskets':
      return 'storage or display';
    case 'planters':
      return 'a plant indoors';
    case 'candles-holders':
      return /candle/.test(n) && !/holder|stand|candelabra/.test(n)
        ? 'a table or a quiet corner'
        : 'a candle on a stable surface';
    case 'home-fragrance':
      return 'scenting a room';
    case 'ornaments':
      return 'a shelf, table, or floor';
    case 'wall-decor':
      return 'a wall';
    case 'lamps':
      return /floor/.test(n) ? 'ambient light from the floor' : 'ambient light on a table or the floor';
    case 'lampshades':
      return 'a lamp base you already have';
    case 'pendant-lights':
      return 'hanging light from a ceiling';
    case 'lanterns':
      return 'a table, the floor, or a covered outdoor corner';
    case 'wall-mirrors':
    case 'round-mirrors':
    case 'shutter-mirrors':
      return 'a wall';
    case 'coastal-birds':
    case 'flowers':
    case 'figures':
    case 'other-artwork':
      return 'a wall';
    case 'boats':
    case 'fish-sea-life':
    case 'mermaids':
    case 'wheels-shore':
      return 'a shelf or wall in a coastal room';
    case 'spice-drawers':
      return 'spices in the kitchen';
    case 'tableware':
      if (/hanging/.test(n)) return 'a kitchen or dining-room wall';
      if (/vase/.test(n)) return 'flowers or display on a table';
      return 'serving or everyday use at the table';
    case 'cookware-tools':
      if (/air ?fry/.test(n)) return 'an air fryer';
      if (/knife|knives/.test(n)) return 'food preparation';
      if (/board/.test(n)) return 'chopping';
      if (/kettle/.test(n)) return 'boiling water';
      if (/lid/.test(n)) return 'covering a pot';
      if (/roaster|lasagne|pan/.test(n)) return 'the oven';
      return 'everyday kitchen work';
    case 'bags':
      if (/laptop|business/.test(n)) return 'work, with room for papers or a laptop';
      if (/travel/.test(n)) return 'travel';
      if (/sling|moon|ruck|satchel/.test(n)) return 'a daily carry';
      return 'carrying everyday things';
    case 'wallets-purses':
      return 'cards, notes, and small daily essentials';
    case 'accessories':
      return /helmet/.test(n) ? 'wear as a helmet' : 'everyday use';
    case 'stone-basins':
      return /wash|bath/.test(n) && !/basin/.test(n) ? 'a bathroom' : 'a bathroom or wash area';
    default:
      return 'everyday use';
  }
}

function practicalLine(name: string, sub: string | null): string {
  const n = name.toLowerCase();
  switch (sub) {
    case 'tables':
      return 'The top gives you a surface for things you set down.';
    case 'seating':
      return 'It is a seat.';
    case 'cabinets-storage':
      return 'It is storage furniture.';
    case 'bedside-tables':
      return 'Keep a lamp or a book on it beside the bed.';
    case 'dining-sets':
      return 'The table and its seating are listed together as one set.';
    case 'wine-storage':
      return 'Use it to hold wine bottles.';
    case 'screens-dividers':
      return 'Stand it on the floor to divide a space.';
    case 'outdoor-umbrellas':
      return 'Open it when you want shade outdoors.';
    case 'cushions':
      return 'Lay it against the back of a sofa or chair, or on a bed.';
    case 'cushion-covers':
      return 'Slip it over a cushion.';
    case 'throws-blankets':
      return 'Drape it over a sofa, chair, or bed.';
    case 'rugs':
      return 'Lay it on the floor.';
    case 'table-linens':
      return 'Spread it on a dining table.';
    case 'baskets':
      return 'Use it to hold or display small things.';
    case 'planters':
      return 'Set a plant in it.';
    case 'candles-holders':
      return /candle/.test(n) && !/holder|stand|candelabra/.test(n)
        ? 'Burn it on a stable, heat-safe surface.'
        : 'Set a candle in it on a stable surface.';
    case 'home-fragrance':
      return 'Use it to scent a room.';
    case 'ornaments':
      return 'Place it where it can be seen.';
    case 'wall-decor':
      return 'Fix it to a wall.';
    case 'lamps':
      return 'Use it for ambient light.';
    case 'lampshades':
      return 'Fit the shade to a lamp base.';
    case 'pendant-lights':
      return 'Hang it from the ceiling.';
    case 'lanterns':
      return 'Set it on a table or the floor.';
    case 'wall-mirrors':
    case 'round-mirrors':
    case 'shutter-mirrors':
      return 'Hang it on a wall.';
    case 'coastal-birds':
    case 'flowers':
    case 'figures':
      return 'Hang the canvas on a wall.';
    case 'other-artwork':
      return /^canvas$/i.test(name.trim())
        ? 'Hang the canvas on a wall. The picture is not named in the title.'
        : 'Hang the canvas on a wall.';
    case 'boats':
      return 'It is a decorative boat for a shelf or the floor.';
    case 'fish-sea-life':
      return 'It is a decorative sea-life ornament.';
    case 'mermaids':
      return 'It is a decorative mermaid for a shelf.';
    case 'wheels-shore':
      return 'It is a shore ornament for a shelf or wall.';
    case 'spice-drawers':
      return 'Keep spices in the drawers.';
    case 'tableware':
      return /hanging/.test(n) ? 'Hang it on a wall.' : 'Use it at the table or on display.';
    case 'cookware-tools':
      return 'Use it for the kitchen job named in the title.';
    case 'bags':
      return 'Carry it by hand or over a shoulder.';
    case 'wallets-purses':
      return 'Slip cards and notes inside.';
    case 'accessories':
      return /helmet/.test(n) ? 'The size and finish are the ones named in the title.' : 'Wear or carry it as named.';
    case 'stone-basins':
      return /\bbasin\b|\brock\b/.test(n) ? 'Use it as a wash basin.' : 'Use it in a bathroom.';
    default:
      return /voucher/.test(n)
        ? 'Ask the shop to redeem it against a purchase in store.'
        : 'The listing follows the product name.';
  }
}

function careFor(name: string, materials: string[], sub: string | null): string | null {
  const n = name.toLowerCase();
  if (/voucher/.test(n)) {
    return 'Redeem this voucher in store at Koekeloer in Gansbaai. It is gift credit for a purchase in the shop.';
  }
  if (/diffuser|incense|spray|mist|refill/.test(n)) {
    return 'Follow the directions on the packaging. Keep it away from children and open flames.';
  }
  if (/\bcandle\b/.test(n) && !/holder|stand|candelabra|lantern/.test(n)) {
    return 'Burn it on a stable, heat-safe surface, keep the wick trimmed, and stay in the room while the flame is lit.';
  }
  if (materials.includes('Canvas') || /^canvas\b/i.test(name)) {
    return 'Dust it lightly with a soft dry cloth. Hang it away from damp and long hours of direct sun.';
  }
  if (materials.some((item) => ['Wood', 'Teak', 'Mango wood', 'Bamboo', 'Rattan', 'Raffia', 'Driftwood'].includes(item))) {
    return 'Dust with a soft dry cloth. Keep it out of standing water and long hours of direct sun.';
  }
  if (materials.includes('Leather')) {
    return 'Wipe with a dry cloth. Keep it away from prolonged rain and direct heat.';
  }
  if (materials.includes('Silicone')) {
    return 'Wash it in warm water and let it dry before storing it.';
  }
  if (materials.includes('Stainless steel')) {
    return 'Wash it and dry it so water does not sit on the surface.';
  }
  if (
    materials.some((item) =>
      ['Ceramic', 'Glass', 'Sea glass', 'Resin', 'Cement', 'Concrete', 'Shell', 'Tin'].includes(item)
    )
  ) {
    return 'Wipe with a soft damp cloth and dry it. Avoid hard knocks.';
  }
  if (
    materials.some((item) => ['Cotton', 'Polypropylene'].includes(item)) ||
    ['cushions', 'cushion-covers', 'throws-blankets', 'rugs', 'table-linens'].includes(sub || '')
  ) {
    return 'Clean it gently and air it in the shade. Skip bleach unless a sewn-in label allows it.';
  }
  if (sub === 'stone-basins' && /\brock\b|\bbasin\b/i.test(name)) {
    return 'Wipe with a soft cloth. Avoid harsh abrasive powders.';
  }
  return null;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] || '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function articleFor(phrase: string): string {
  return /^[aeiou]/i.test(phrase) ? 'An' : 'A';
}

function readableLead(lead: string, name: string, colours: string[], sub: string | null): string {
  if (/^voucher\b/i.test(name)) {
    const amount = name.match(/r\s?(\d+)/i);
    return amount ? `R${amount[1]} gift voucher` : 'gift voucher';
  }
  if (/^\d*[A-Z]{2,}\d+$/.test(name.trim())) {
    const noun =
      sub === 'cushions' ? 'cushion' : sub === 'rugs' ? 'rug' : sub === 'throws-blankets' ? 'throw' : 'piece';
    return `${noun} listed as ${name.trim()}`;
  }
  let phrase = lead;
  for (const colour of [...colours].sort((a, b) => b.length - a.length)) {
    phrase = phrase.replace(new RegExp(`\\b${colour.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), ' ');
  }
  const frontRank = [
    'round',
    'oval',
    'carved',
    'painted',
    'tufted',
    'woven',
    'embroidered',
    'mosaic',
    'teak',
    'leather',
    'rattan',
    'ceramic',
    'wooden',
    'bamboo',
    'resin',
  ];
  const pulled: string[] = [];
  const rest: string[] = [];
  for (const word of phrase.split(/\s+/).filter(Boolean)) {
    if (frontRank.includes(word)) pulled.push(word);
    else rest.push(word.replace('spicedrawer', 'spice drawer'));
  }
  pulled.sort((a, b) => frontRank.indexOf(a) - frontRank.indexOf(b));
  phrase = [...pulled, ...rest].join(' ').replace(/\s+/g, ' ').trim();
  if (/^canvas\b/.test(phrase) && phrase !== 'canvas') {
    phrase = `${phrase.replace(/^canvas\s+/, '')} canvas`;
  }
  return phrase || lead;
}

function capitalise(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function catalogueCode(features: string[] | undefined): string | null {
  const line = (features || []).find((feature) => /catalog item code/i.test(feature));
  if (!line) return null;
  const code = line.split(':').slice(1).join(':').trim();
  return code || null;
}

function buildParagraphs(input: {
  lead: string;
  use: string;
  materials: string[];
  finishes: string[];
  colours: string[];
  dimensions: string | null;
  capacity: string | null;
  extras: string[];
  practical: string;
}): { description: string; shortDescription: string } {
  const first: string[] = [`${articleFor(input.lead)} ${input.lead} for ${input.use}.`];
  if (input.materials.length === 1) {
    first.push(`The material named on this piece is ${input.materials[0].toLowerCase()}.`);
  } else if (input.materials.length > 1) {
    first.push(
      `The materials named on this piece are ${joinList(input.materials.map((item) => item.toLowerCase()))}.`
    );
  }
  if (input.finishes.length) first.push(`The name notes ${joinList(input.finishes)}.`);
  if (input.colours.length === 1) first.push(`The colour named on it is ${input.colours[0]}.`);
  else if (input.colours.length > 1) first.push(`The colours named on it are ${joinList(input.colours)}.`);

  const second: string[] = [];
  if (input.dimensions) second.push(`${input.dimensions}.`);
  if (input.capacity) second.push(`Listed capacity: ${input.capacity}.`);
  if (input.extras.length) second.push(`The name also notes ${joinList(input.extras)}.`);
  second.push(input.practical);

  const detailParts = [input.dimensions, input.capacity ? `Listed capacity: ${input.capacity}` : '']
    .filter(Boolean);
  if (input.colours.length) detailParts.push(`Colour: ${joinList(input.colours)}`);
  const detail = detailParts.length ? ` ${detailParts.join('. ')}.` : '';
  let shortDescription = `${articleFor(input.lead)} ${input.lead} for ${input.use}.${detail}`.replace(/\.\./g, '.');
  if (shortDescription.length > 240) {
    shortDescription = `${shortDescription.slice(0, 237).replace(/\s+\S*$/, '')}…`;
  }

  return {
    description: `${first.join(' ')}\n\n${second.join(' ')}`,
    shortDescription,
  };
}

export function buildCatalogueCopy(product: CatalogueSource): CatalogueCopyRecord {
  const assigned = assignProduct(product);
  const measured = extractMeasurements(product.name);
  const materials = materialsFrom(product.name);
  const finishes = finishesFrom(product.name);
  const colours = coloursFrom(product.name);
  const extras = extrasFrom(product.name, assigned.subcategorySlug);
  const lead = readableLead(cleanTitle(product.name, measured.spans), product.name, colours, assigned.subcategorySlug);
  const copy = buildParagraphs({
    lead,
    use: useFor(product.name, assigned.subcategorySlug),
    materials,
    finishes,
    colours,
    dimensions: measured.dimensions,
    capacity: measured.capacity,
    extras,
    practical: practicalLine(product.name, assigned.subcategorySlug),
  });
  const code = catalogueCode(product.features);
  const features = [capitalise(lead)];
  if (measured.dimensions) features.push(measured.dimensions);
  if (measured.capacity) features.push(`Listed capacity: ${measured.capacity}`);
  if (materials.length) features.push(`Material: ${joinList(materials)}`);
  if (colours.length) features.push(`Colour: ${joinList(colours)}`);
  if (finishes.length) features.push(`Noted in the name: ${joinList(finishes)}`);
  if (code) features.push(`Catalogue code: ${code}`);

  return {
    slug: product.slug,
    category: assigned.category,
    categorySlug: assigned.categorySlug,
    subcategory: assigned.subcategory,
    subcategorySlug: assigned.subcategorySlug,
    shortDescription: copy.shortDescription,
    description: copy.description,
    features,
    dimensions: measured.dimensions,
    capacity: measured.capacity,
    materials: materials.length ? materials.join(', ') : null,
    careInstructions: careFor(product.name, materials, assigned.subcategorySlug),
  };
}

function numbersIn(value: string): string[] {
  return value.match(/\d+(?:\.\d+)?/g) || [];
}

function wordPresent(haystack: string, word: string): boolean {
  const pattern = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return pattern.test(haystack);
}

export function validateCatalogueCopy(
  records: CatalogueCopyRecord[],
  products: CatalogueSource[]
): string[] {
  const errors: string[] = [];
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  if (records.length !== products.length) {
    errors.push(`Expected ${products.length} copy records, got ${records.length}.`);
  }
  const seen = new Map<string, string>();
  for (const record of records) {
    const product = bySlug.get(record.slug);
    if (!product) {
      errors.push(`Copy for unknown slug ${record.slug}.`);
      continue;
    }
    if (seen.has(record.description)) {
      errors.push(`Duplicate description for ${record.slug} and ${seen.get(record.description)}.`);
    } else {
      seen.set(record.description, record.slug);
    }
    if (!record.description.includes('\n\n')) errors.push(`${record.slug}: description needs two paragraphs.`);
    if (/geskenkwinkel|curated with care for beautiful home living|indonesia|eight degrees/i.test(record.description)) {
      errors.push(`${record.slug}: description still uses template or reference-store wording.`);
    }
    if (record.shortDescription.length < 10 || record.shortDescription.length > 500) {
      errors.push(`${record.slug}: short description length ${record.shortDescription.length}.`);
    }
    if (record.description.length < 40) errors.push(`${record.slug}: description is too short.`);
    if (record.categorySlug !== 'gifts' && !record.subcategorySlug) {
      errors.push(`${record.slug}: missing subcategory in ${record.categorySlug}.`);
    }
    if (record.categorySlug === 'gifts' && record.subcategorySlug) {
      errors.push(`${record.slug}: gifts should not have a subcategory.`);
    }
    if (record.subcategorySlug && !findSubcategory(record.categorySlug, record.subcategorySlug)) {
      errors.push(`${record.slug}: unknown subcategory ${record.subcategorySlug}.`);
    }
    const rawTitle = normalizeDecimals(product.name).toLowerCase();
    const title = expandWords(rawTitle).toLowerCase();
    const allowed = new Set<string>([
      ...title.split(/[^a-z0-9]+/),
      ...(record.materials || '').toLowerCase().split(/[^a-z0-9]+/),
    ]);
    if (/\bwdn\b|\bwooden\b|\bwood\b/i.test(title)) {
      allowed.add('wood');
      allowed.add('wooden');
    }
    if (/\bcer\b|\bceramic\b/i.test(title)) allowed.add('ceramic');
    if (/raff?ia/i.test(title)) {
      allowed.add('raffia');
      allowed.add('rafia');
    }
    if (/polyprop/i.test(title)) allowed.add('polypropylene');
    if (/geniune|genuine/i.test(title)) allowed.add('genuine');
    if (/penquin|penguin/i.test(title)) allowed.add('penguin');
    if (/stringray|stingray/i.test(title)) allowed.add('stingray');
    const blob = `${record.description}\n${record.shortDescription}\n${record.features.join('\n')}\n${record.materials || ''}\n${record.careInstructions || ''}`;
    for (const word of BANNED) {
      if (wordPresent(blob, word) && !allowed.has(word) && !wordPresent(title, word)) {
        errors.push(`${record.slug}: mentions ${word}, which is not in the title.`);
      }
    }
    const titleNumbers = new Set(numbersIn(rawTitle));
    for (const value of numbersIn(record.dimensions || '')) {
      if (!titleNumbers.has(value)) errors.push(`${record.slug}: dimension ${value} is not in the title.`);
    }
    for (const value of numbersIn(record.capacity || '')) {
      if (!titleNumbers.has(value)) errors.push(`${record.slug}: capacity ${value} is not in the title.`);
    }
  }
  const productSlugs = new Set(products.map((product) => product.slug));
  for (const slug of productSlugs) {
    if (!records.some((record) => record.slug === slug)) errors.push(`Missing copy for ${slug}.`);
  }
  return errors;
}

export function disambiguateDescriptions(records: CatalogueCopyRecord[], products: CatalogueSource[]): void {
  const codes = new Map(products.map((product) => [product.slug, catalogueCode(product.features) || product.id]));
  const seen = new Map<string, string>();
  for (const record of records) {
    let description = record.description;
    if (seen.has(description)) {
      const ref = codes.get(record.slug) || record.slug;
      description = `${description}\n\nShop reference ${ref}.`;
      record.description = description;
    }
    seen.set(description, record.slug);
  }
}

export function subcategoryNames(record: { categorySlug: string; subcategorySlug: string | null }): CatalogueSubcategory | null {
  if (!record.subcategorySlug) return null;
  return findSubcategory(record.categorySlug, record.subcategorySlug) || null;
}
