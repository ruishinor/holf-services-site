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
assert.equal(new Set(projects.map(({ slug }) => slug)).size, projects.length, 'Project slugs must be unique');
assert.deepEqual(Object.keys(disclosure.projects).sort(), projects.map(({ slug }) => slug).sort(), 'Disclosure schema must cover every project');

for (const project of projects) {
  assert.deepEqual(Object.keys(project.summary).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(project.imageAlt).sort(), ['en', 'no']);
  assert.deepEqual(Object.keys(project.details).sort(), ['built', 'evidence', 'limits', 'problem', 'role']);
  assert.ok(media[project.image], `${project.slug}: project image is absent from the media schema`);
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
