import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, access } from 'node:fs/promises';
import { join, extname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from 'image-size';
import {
  MEDIA_FOCAL_POINTS,
  MEDIA_IMAGE_CONTEXTS,
  MEDIA_PRESENTATIONS,
  isMediaFocalPoint
} from '../src/lib/media-display.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const mediaSource = await readFile(join(root, 'src/content/media.json'), 'utf8');
const media = JSON.parse(mediaSource);
const site = await readJson('src/content/site.json');
const projects = await readJson('src/content/projects.json');
const community = await readJson('src/content/community.json');
const writing = await readJson('src/content/writing.json');
const allowedPresentations = new Set(MEDIA_PRESENTATIONS);
const allowedImageContexts = new Set(MEDIA_IMAGE_CONTEXTS);
const registeredKeys = [...mediaSource.matchAll(/^\s{2}"([^"]+)":\s*\{/gm)].map((match) => match[1]);
assert.equal(new Set(registeredKeys).size, registeredKeys.length, 'Media registry contains duplicate public identifiers');

const digestToSources = new Map();
const registeredFiles = new Set();
const warnings = [];

for (const [src, entry] of Object.entries(media)) {
  assert.ok(src.startsWith('/media/'), `Media key must start with /media/: ${src}`);
  assert.ok(Number.isInteger(entry.width) && entry.width > 0, `${src}: invalid width`);
  assert.ok(Number.isInteger(entry.height) && entry.height > 0, `${src}: invalid height`);
  const presentation = entry.presentation ?? 'natural';
  assert.ok(allowedPresentations.has(presentation), `${src}: invalid presentation`);
  if (presentation === 'crop') {
    assert.ok(isMediaFocalPoint(entry.focalPoint), `${src}: crop requires a supported focalPoint (${MEDIA_FOCAL_POINTS.join(', ')})`);
  } else {
    assert.ok(!entry.focalPoint, `${src}: focalPoint is only valid with crop presentation`);
  }

  const path = join(root, 'public', src.replace(/^\//, ''));
  await access(path);
  const bytes = await readFile(path);
  assert.ok(
    !bytes.includes(Buffer.from('XML:com.adobe.xmp')),
    `${src}: public PNG contains an XMP metadata chunk that requires explicit review`
  );
  const relativePath = relative(join(root, 'public'), path).split(sep).join('/');
  registeredFiles.add(relativePath);
  const actual = imageSize(bytes);
  assert.equal(actual.width, entry.width, `${src}: registered width differs from file`);
  assert.equal(actual.height, entry.height, `${src}: registered height differs from file`);
  if (entry.type) assert.equal(actual.type, entry.type, `${src}: registered type differs from file`);
  if (entry.bytes) assert.equal(bytes.byteLength, entry.bytes, `${src}: registered byte size differs from file`);

  const article = src.startsWith('/media/articles/');
  const warningLimit = article ? 1_000_000 : 500_000;
  const hardLimit = article ? 2_000_000 : 1_000_000;
  assert.ok(bytes.byteLength <= hardLimit, `${src}: ${bytes.byteLength} bytes exceeds ${hardLimit}-byte hard limit`);
  if (bytes.byteLength > warningLimit) warnings.push(`${src}: ${bytes.byteLength} bytes exceeds ${warningLimit}-byte advisory limit`);

  const digest = createHash('sha256').update(bytes).digest('hex');
  const duplicates = digestToSources.get(digest) ?? [];
  duplicates.push(src);
  digestToSources.set(digest, duplicates);
}

for (const sources of digestToSources.values()) {
  assert.equal(sources.length, 1, `Exact duplicate media files require one canonical path: ${sources.join(', ')}`);
}

const publicMediaFiles = [];
async function collectPublicMedia(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collectPublicMedia(path);
    else publicMediaFiles.push(relative(join(root, 'public'), path).split(sep).join('/'));
  }
}
await collectPublicMedia(join(root, 'public/media'));
for (const file of publicMediaFiles) {
  assert.ok(registeredFiles.has(file), `Public media file is not registered: /${file}`);
}
assert.deepEqual([...registeredFiles].sort(), publicMediaFiles.sort(), 'Registry and public media directory differ');

const requireRegistered = (src, label) => assert.ok(media[src], `${label}: media is not registered: ${src}`);
for (const src of Object.values(site.media)) {
  if (src.startsWith('/media/')) requireRegistered(src, 'site.media');
}
for (const project of projects) {
  requireRegistered(project.image, project.slug);
  const imageDisplay = project.imageDisplay ?? {};
  assert.equal(imageDisplay.card?.presentation, 'crop', `${project.slug}: card presentation must be crop`);
  assert.ok(isMediaFocalPoint(imageDisplay.card?.focalPoint), `${project.slug}: card crop requires an explicit supported focalPoint`);
  assert.equal(imageDisplay.detail?.presentation, 'natural', `${project.slug}: detail presentation must preserve the uncropped source`);
  assert.ok(!imageDisplay.detail?.focalPoint, `${project.slug}: natural detail images must not define a focalPoint`);
  for (const context of Object.keys(imageDisplay)) {
    assert.ok(allowedImageContexts.has(context), `${project.slug}: invalid image display context ${context}`);
    const display = imageDisplay[context];
    const presentation = display.presentation ?? 'natural';
    assert.ok(allowedPresentations.has(presentation), `${project.slug}.${context}: invalid image presentation`);
    if (presentation === 'crop') {
      assert.ok(
        isMediaFocalPoint(display.focalPoint),
        `${project.slug}.${context}: crop requires a supported focalPoint (${MEDIA_FOCAL_POINTS.join(', ')})`
      );
    } else {
      assert.ok(!display.focalPoint, `${project.slug}.${context}: focalPoint is only valid with crop presentation`);
    }
  }


  if (project.showcase) {
    assert.ok(project.showcase.title?.en && project.showcase.title?.no, `${project.slug}: showcase requires a bilingual title`);
    assert.ok(project.showcase.intro?.en && project.showcase.intro?.no, `${project.slug}: showcase requires a bilingual intro`);
    assert.ok(Array.isArray(project.showcase.images) && project.showcase.images.length > 0, `${project.slug}: showcase requires images`);
    for (const [index, image] of project.showcase.images.entries()) {
      requireRegistered(image.src, `${project.slug}.showcase.images[${index}]`);
      assert.ok(image.alt?.en && image.alt?.no, `${project.slug}.showcase.images[${index}]: bilingual alt text is required`);
      assert.ok(image.caption?.en && image.caption?.no, `${project.slug}.showcase.images[${index}]: bilingual caption is required`);
      const presentation = image.presentation ?? 'natural';
      assert.ok(allowedPresentations.has(presentation), `${project.slug}.showcase.images[${index}]: invalid presentation`);
      if (presentation === 'crop') {
        assert.ok(
          isMediaFocalPoint(image.focalPoint),
          `${project.slug}.showcase.images[${index}]: crop requires a supported focalPoint (${MEDIA_FOCAL_POINTS.join(', ')})`
        );
      } else {
        assert.ok(!image.focalPoint, `${project.slug}.showcase.images[${index}]: focalPoint is only valid with crop presentation`);
      }
    }
  }
}
const drawnBySound = projects.find((project) => project.slug === 'drawn-by-sound');
assert.equal(drawnBySound?.title, 'Drawn by Sound', 'Drawn by Sound public project is missing');
assert.equal(drawnBySound?.image, '/media/projects/drawn-by-sound.webp');
const swipeClean = projects.find((project) => project.slug === 'swipeclean');
assert.ok(swipeClean, 'SwipeClean project is missing');
assert.notEqual(swipeClean.image, site.media.heroPortrait, 'SwipeClean must not use the portrait');
assert.match(swipeClean.image, /concept\.svg$/, 'SwipeClean must use the reviewed concept visual');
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

if (warnings.length) {
  console.warn(`Media advisory limits exceeded (non-blocking):\n${warnings.join('\n')}`);
}
assert.doesNotMatch(JSON.stringify({ media, projects }), /vibratoflow/i, 'Old VibratoFlow public references remain');

console.log(`Media validation passed: ${Object.keys(media).length} registered images; hard media limits and integrity checks passed${warnings.length ? `; ${warnings.length} advisory size warning(s) reported` : ''}.`);
