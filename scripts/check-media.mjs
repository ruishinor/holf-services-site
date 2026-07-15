import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from 'image-size';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const media = await readJson('src/content/media.json');
const site = await readJson('src/content/site.json');
const projects = await readJson('src/content/projects.json');
const community = await readJson('src/content/community.json');
const writing = await readJson('src/content/writing.json');
const allowedPresentations = new Set(['natural', 'contain', 'crop']);

for (const [src, entry] of Object.entries(media)) {
  assert.ok(src.startsWith('/media/'), `Media key must start with /media/: ${src}`);
  assert.ok(Number.isInteger(entry.width) && entry.width > 0, `${src}: invalid width`);
  assert.ok(Number.isInteger(entry.height) && entry.height > 0, `${src}: invalid height`);
  assert.ok(allowedPresentations.has(entry.presentation ?? 'natural'), `${src}: invalid presentation`);
  if (entry.presentation === 'crop') assert.ok(entry.focalPoint, `${src}: crop requires focalPoint`);

  const path = join(root, 'public', src.replace(/^\//, ''));
  await access(path);
  const bytes = await readFile(path);
  const actual = imageSize(bytes);
  assert.equal(actual.width, entry.width, `${src}: registered width differs from file`);
  assert.equal(actual.height, entry.height, `${src}: registered height differs from file`);
}

const requireRegistered = (src, label) => assert.ok(media[src], `${label}: media is not registered: ${src}`);
for (const src of Object.values(site.media)) {
  if (src.startsWith('/media/')) requireRegistered(src, 'site.media');
}
for (const project of projects) requireRegistered(project.image, project.slug);
for (const item of community) requireRegistered(item.image, item.id);
for (const item of writing) {
  const image = item.featuredImage;
  if (!image) continue;
  requireRegistered(image.src, item.title);
  assert.ok(image.alt?.en && image.alt?.no, `${item.title}: bilingual alt text is required`);
  assert.equal(new URL(image.sourcePage).protocol, 'https:', `${item.title}: sourcePage must use HTTPS`);
  assert.equal(new URL(image.sourceImage).protocol, 'https:', `${item.title}: sourceImage must use HTTPS`);
  assert.equal(new URL(image.sourcePage).hostname, new URL(item.url).hostname, `${item.title}: source page must match article host`);
  assert.ok(allowedPresentations.has(image.presentation), `${item.title}: invalid image presentation`);
}

const componentFiles = [];
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collect(path);
    else if (extname(entry.name) === '.astro') componentFiles.push(path);
  }
}
await collect(join(root, 'src/components'));
for (const path of componentFiles) {
  if (path.endsWith('MediaImage.astro')) continue;
  const source = await readFile(path, 'utf8');
  assert.doesNotMatch(source, /<img\b/i, `${path}: use MediaImage instead of raw <img>`);
}

console.log(`Media validation passed: ${Object.keys(media).length} registered images, no implicit crops.`);
