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
  ['registered media output', sum(mediaFiles), 5_000_000],
  ['HTML output', sum(htmlFiles), 1_700_000],
  ['CSS output', sum(cssFiles), 50_000],
  ['external JavaScript output', sum(scriptFiles), 150_000]
];
const fileBudgets = [
  ...htmlFiles.map((file) => [file.path, file.bytes, 100_000]),
  ...cssFiles.map((file) => [file.path, file.bytes, 40_000]),
  ...scriptFiles.map((file) => [file.path, file.bytes, 100_000])
];
const advisoryWarnings = [...budgets, ...fileBudgets]
  .filter(([, actual, limit]) => actual > limit)
  .map(([label, actual, limit]) => `${label}: ${actual} bytes exceeds ${limit}-byte advisory budget`);
if (advisoryWarnings.length) {
  console.warn(`Asset budget advisory limits exceeded (non-blocking):\n${advisoryWarnings.join('\n')}`);
}

console.log(`Asset-budget check passed: ${files.length} files, ${sum(files)} total bytes${advisoryWarnings.length ? `; ${advisoryWarnings.length} advisory warning(s) reported` : '; all advisory budgets respected'}.`);
