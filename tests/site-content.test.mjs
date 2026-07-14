import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));

const site = await readJson('src/content/site.json');
const en = await readJson('src/content/copy.en.json');
const no = await readJson('src/content/copy.no.json');
const projects = await readJson('src/content/projects.json');
const community = await readJson('src/content/community.json');

assert.equal(site.identity.name, 'Alexander Holf');
assert.equal(en.nav.length, no.nav.length);
assert.ok(en.nav.every((item, index) => item.id === no.nav[index].id));
assert.ok(projects.length >= 6);
assert.equal(new Set(projects.map((project) => project.slug)).size, projects.length);
assert.ok(projects.filter((project) => project.featured).length === 6);
assert.ok(community.length >= 4);

for (const project of projects) {
  assert.ok(project.title && project.slug && project.image);
  assert.ok(project.summary.en && project.summary.no);
  for (const key of ['problem', 'built', 'role', 'evidence', 'limits', 'next']) {
    assert.ok(project.details[key].en && project.details[key].no, `${project.slug}: missing ${key}`);
  }
  await access(join(root, 'public', project.image.replace(/^\//, '')));
}

for (const mediaPath of Object.values(site.media)) {
  await access(join(root, 'public', mediaPath.replace(/^\//, '')));
}

console.log(`Content validation passed: ${projects.length} projects, ${community.length} community items.`);
