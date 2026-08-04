import assert from 'node:assert/strict';
import { readdir, stat } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const files = [];

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collect(path);
    else files.push({
      path: relative(dist, path).split(sep).join('/'),
      bytes: (await stat(path)).size,
      extension: extname(entry.name).toLowerCase()
    });
  }
}

await collect(dist);
const sum = (selected) => selected.reduce((total, file) => total + file.bytes, 0);
const byExtension = (extension) => files.filter((file) => file.extension === extension);
const mediaFiles = files.filter((file) => file.path.startsWith('media/'));
const htmlFiles = byExtension('.html');
const cssFiles = byExtension('.css');
const scriptFiles = byExtension('.js');

const budgets = [
  ['complete static output', sum(files), 7_000_000],
  ['registered media output', sum(mediaFiles), 4_750_000],
  ['HTML output', sum(htmlFiles), 1_700_000],
  ['CSS output', sum(cssFiles), 50_000],
  ['external JavaScript output', sum(scriptFiles), 150_000]
];

for (const [label, actual, limit] of budgets) {
  assert.ok(actual <= limit, `${label}: ${actual} bytes exceeds ${limit}-byte release budget`);
}
for (const file of htmlFiles) assert.ok(file.bytes <= 100_000, `${file.path}: HTML exceeds 100,000 bytes`);
for (const file of cssFiles) assert.ok(file.bytes <= 40_000, `${file.path}: CSS exceeds 40,000 bytes`);
for (const file of scriptFiles) assert.ok(file.bytes <= 100_000, `${file.path}: JavaScript exceeds 100,000 bytes`);

console.log(`Asset-budget validation passed: ${files.length} files, ${sum(files)} total bytes, all release budgets respected.`);
