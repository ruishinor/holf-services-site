import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MEDIA_FOCAL_POINTS,
  MEDIA_IMAGE_CONTEXTS,
  MEDIA_PRESENTATIONS,
  isMediaFocalPoint
} from '../src/lib/media-display.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const [site, en, no, projects, community, background, writing, media, disclosure] = await Promise.all([
  readJson('src/content/site.json'),
  readJson('src/content/copy.en.json'),
  readJson('src/content/copy.no.json'),
  readJson('src/content/projects.json'),
  readJson('src/content/community.json'),
  readJson('src/content/background.json'),
  readJson('src/content/writing.json'),
  readJson('src/content/media.json'),
  readJson('src/content/project-disclosure.json')
]);

assert.deepEqual(Object.keys(en).sort(), Object.keys(no).sort(), 'Locale documents expose different top-level fields');
assert.deepEqual(en.nav.map(({ id }) => id), no.nav.map(({ id }) => id), 'Locale navigation schemas differ');
assert.match(site.identity.email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
assert.equal(new Set(projects.map(({ slug }) => slug)).size, projects.length, 'Project slugs must be unique');
assert.deepEqual(Object.keys(disclosure.projects).sort(), projects.map(({ slug }) => slug).sort(), 'Disclosure schema must cover every project');

const allowedPresentations = new Set(MEDIA_PRESENTATIONS);
const allowedImageContexts = new Set(MEDIA_IMAGE_CONTEXTS);

for (const project of projects) {
  assert.deepEqual(Object.keys(project.summary).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(project.imageAlt).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(project.details).sort(), ['built', 'evidence', 'limits', 'problem', 'role']);
  assert.ok(media[project.image], `${project.slug}: project image is absent from the media schema`);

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
      assert.ok(!display.focalPoint, `${project.slug}.${context}: focalPoint is only valid for crop presentation`);
    }
  }

  assert.ok(project.tagsByLanguage, `${project.slug}: localized tags are required`);
  assert.deepEqual(Object.keys(project.tagsByLanguage).sort(), ['en', 'no'], `${project.slug}: localized tags require English and Norwegian`);
  assert.ok(project.tagsByLanguage.en.length > 0, `${project.slug}: localized tag lists must not be empty`);
  assert.equal(project.tagsByLanguage.no.length, project.tagsByLanguage.en.length, `${project.slug}: Norwegian tags must mirror the English list in order and length`);

  if (project.links) {
    assert.equal(project.url, '', `${project.slug}: use either url or links, not both`);
    assert.ok(Array.isArray(project.links) && project.links.length > 0, `${project.slug}: links must be a non-empty array`);
    for (const [index, link] of project.links.entries()) {
      assert.deepEqual(Object.keys(link.label).sort(), ['en', 'no'], `${project.slug}.links[${index}]: bilingual label is required`);
      assert.equal(new URL(link.url).protocol, 'https:', `${project.slug}.links[${index}]: HTTPS URL is required`);
    }
  }
}
for (const item of community) {
  assert.deepEqual(Object.keys(item.text).sort(), ['en', 'no']);
  assert.ok(media[item.image], `${item.id}: community image is absent from the media schema`);
}
for (const item of background) assert.deepEqual(Object.keys(item.text).sort(), ['en', 'no']);
for (const item of writing) {
  assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
  if (item.featuredImage) assert.ok(media[item.featuredImage.src], `${item.title}: article image is absent from the media schema`);
}

console.log(`Content-schema validation passed: 2 locales, ${projects.length} projects, ${community.length} community records and ${writing.length} articles.`);
