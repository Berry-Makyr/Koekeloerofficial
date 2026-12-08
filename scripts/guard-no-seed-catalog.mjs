import fs from 'fs';
import path from 'path';

const ROOTS = ['app', 'components', 'context', 'lib'];
const IMPORT_PATTERN = /from\s+['"](?:@\/data\/products|(?:\.\.\/)+data\/products)['"]/;

export function findSeedCatalogImports(root = process.cwd()) {
  const hits = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(ts|tsx|js|mjs|jsx)$/.test(entry.name)) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (IMPORT_PATTERN.test(text)) hits.push(path.relative(root, full));
    }
  }

  for (const name of ROOTS) walk(path.join(root, name));
  return hits;
}

const hits = findSeedCatalogImports();
if (hits.length) {
  const message = [
    'Refusing to build: the shop must not import data/products.ts.',
    'That file is the old seed catalogue, not the products in the database.',
    ...hits.map((file) => `  ${file}`),
  ].join('\n');
  throw new Error(message);
}
