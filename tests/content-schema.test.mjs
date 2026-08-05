import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
assert.equal(projects.length, 30, 'Expected exactly 30 project records');
assert.equal(new Set(projects.map(({ slug }) => slug)).size, projects.length, 'Project slugs must be unique');
assert.deepEqual(Object.keys(disclosure.projects).sort(), projects.map(({ slug }) => slug).sort(), 'Disclosure schema must cover every project');
assert.deepEqual(Object.keys(en.projectGroups), ['active', 'concepts'], 'English project groups must match the public index');
assert.deepEqual(Object.keys(no.projectGroups), ['active', 'concepts'], 'Norwegian project groups must match the public index');
assert.equal(projects.filter(({ group }) => group === 'active').length, 5, 'Expected five active project records');
assert.equal(projects.filter(({ group }) => group === 'concepts').length, 25, 'Expected 25 concept project records');
assert.ok(projects.every(({ group }) => group !== 'tools'), 'The removed tools group is still in use');
assert.ok(!projects.some(({ slug }) => slug === 'analysis-and-decision-tools'), 'Removed umbrella project remains');
assert.ok(!disclosure.projects['analysis-and-decision-tools'], 'Removed umbrella disclosure remains');
assert.ok(!media['/media/projects/analysis-tools.webp'], 'Removed umbrella image remains registered');

const allowedPresentations = new Set(['natural', 'contain', 'crop']);
const allowedImageContexts = new Set(['card', 'detail']);
const focalPointPattern = /^(?:0|[1-9]\d?|100)%\s+(?:0|[1-9]\d?|100)%$/;

for (const project of projects) {
  assert.deepEqual(Object.keys(project.summary).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(project.imageAlt).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(project.details).sort(), ['built', 'evidence', 'limits', 'problem', 'role']);
  assert.ok(media[project.image], `${project.slug}: project image is absent from the media schema`);

  const imageDisplay = project.imageDisplay ?? {};
  for (const context of Object.keys(imageDisplay)) {
    assert.ok(allowedImageContexts.has(context), `${project.slug}: invalid image display context ${context}`);
    const display = imageDisplay[context];
    const presentation = display.presentation ?? 'natural';
    assert.ok(allowedPresentations.has(presentation), `${project.slug}.${context}: invalid image presentation`);
    if (presentation === 'crop') {
      assert.match(display.focalPoint ?? '', focalPointPattern, `${project.slug}.${context}: crop requires a valid focalPoint`);
    } else {
      assert.ok(!display.focalPoint, `${project.slug}.${context}: focalPoint is only valid for crop presentation`);
    }
  }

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

assert.ok(Array.isArray(background.sections), 'Background schema must expose a sections array');
for (const section of background.sections) {
  assert.ok(typeof section.id === 'string' && section.id.length > 0, 'Background section requires an id');
  assert.deepEqual(Object.keys(section.title).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(section.intro).sort(), ['en', 'no']);
  assert.ok(Array.isArray(section.items) && section.items.length > 0, `${section.id}: background section requires items`);

  for (const item of section.items) {
    assert.deepEqual(Object.keys(item.title).sort(), ['en', 'no']);
    assert.deepEqual(Object.keys(item.text).sort(), ['en', 'no']);
  }
}

for (const item of writing) {
  assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
  if (item.featuredImage) assert.ok(media[item.featuredImage.src], `${item.title}: article image is absent from the media schema`);
}

console.log(`Content-schema validation passed: 2 locales, ${projects.length} projects, ${community.length} community records and ${writing.length} articles.`);
