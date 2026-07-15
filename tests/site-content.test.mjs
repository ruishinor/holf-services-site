import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const readText = async (path) => readFile(join(root, path), 'utf8');

const site = await readJson('src/content/site.json');
const en = await readJson('src/content/copy.en.json');
const no = await readJson('src/content/copy.no.json');
const projects = await readJson('src/content/projects.json');
const community = await readJson('src/content/community.json');
const background = await readJson('src/content/background.json');
const writing = await readJson('src/content/writing.json');
const packageJson = await readJson('package.json');
const vercel = await readJson('vercel.json');
const css = await readText('src/styles/global.css');
const header = await readText('src/components/SiteHeader.astro');
const homePage = await readText('src/components/HomePage.astro');
const baseLayout = await readText('src/layouts/BaseLayout.astro');
const siteScript = await readText('src/scripts/site.ts');

assert.equal(site.identity.name, 'Alexander Holf');
assert.equal(site.identity.domain, 'holf.services');
assert.equal(site.identity.email, 'info@holf.services');
assert.equal(site.theme.default, 'dark');
assert.equal(site.theme.accent.toUpperCase(), '#8B1C1C');
assert.equal(packageJson.version, '1.3.0');
assert.equal(en.languageCode, 'EN');
assert.equal(no.languageCode, 'NO');
assert.deepEqual(en.nav.map((item) => item.id), ['home', 'projects', 'community', 'background', 'articles', 'contact']);
assert.deepEqual(no.nav.map((item) => item.id), en.nav.map((item) => item.id));
assert.ok(en.pages.projects.title && no.pages.projects.title);
assert.ok(en.ui.previousPage && no.ui.previousPage);
assert.ok(en.ui.home && no.ui.home);
assert.ok(en.ui.languageEnglish && en.ui.languageNorwegian);
assert.ok(projects.length >= 10);
assert.equal(new Set(projects.map((project) => project.slug)).size, projects.length);
assert.ok(projects.some((project) => project.slug === 'drawn-by-sound' && project.title === 'Drawn by Sound'));
assert.ok(!projects.some((project) => /vibratoflow/i.test(JSON.stringify(project))));
assert.match(projects.find((project) => project.slug === 'swipeclean').image, /swipeclean-concept\.svg$/);
assert.equal(projects.filter((project) => project.featured).length, 6);
assert.deepEqual(Object.keys(en.projectGroups), ['active', 'tools', 'concepts']);
assert.deepEqual(Object.keys(no.projectGroups), Object.keys(en.projectGroups));
assert.ok(community.length >= 4);
assert.ok(background.length >= 4);
assert.ok(writing.length >= 1);

const assertHttpsOrEmpty = (value, label) => {
  assert.ok(value === '' || value.startsWith('https://'), `${label}: expected HTTPS URL or blank value`);
};

for (const [name, value] of Object.entries(site.links)) assertHttpsOrEmpty(value, `site.links.${name}`);

const allowedProjectGroups = new Set(['active', 'tools', 'concepts']);
const allowedProjectStatuses = new Set(['active', 'working-build', 'in-development', 'concept', 'paused', 'archived']);
const expectedGroupCounts = { active: 4, tools: 4, concepts: 2 };
for (const [group, count] of Object.entries(expectedGroupCounts)) {
  assert.equal(projects.filter((project) => project.group === group).length, count, `${group}: unexpected project count`);
}
assert.equal(projects.find((project) => project.slug === 'drawn-by-sound').group, 'tools');

for (const project of projects) {
  assert.ok(project.title && project.slug && project.image);
  assert.ok(allowedProjectGroups.has(project.group), `${project.slug}: invalid public group`);
  assert.ok(allowedProjectStatuses.has(project.status), `${project.slug}: invalid public status`);
  assert.ok(project.summary.en && project.summary.no);
  assertHttpsOrEmpty(project.url, `${project.slug}.url`);
  for (const key of ['problem', 'built', 'role', 'evidence', 'limits', 'next']) {
    assert.ok(project.details[key].en && project.details[key].no, `${project.slug}: missing ${key}`);
  }
  for (const banned of ['architecture', 'securityControls', 'internalRoadmap', 'privateRepository']) {
    assert.ok(!(banned in project), `${project.slug}: public record contains banned internal field ${banned}`);
  }
  await access(join(root, 'public', project.image.replace(/^\//, '')));
}

for (const item of community) {
  assert.ok(item.title && item.image && item.text.en && item.text.no);
  assertHttpsOrEmpty(item.link, `${item.id}.link`);
  await access(join(root, 'public', item.image.replace(/^\//, '')));
}

for (const item of writing) {
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(item.date), `${item.title}: date must be ISO YYYY-MM-DD`);
  assertHttpsOrEmpty(item.url, `${item.title}.url`);
  if (item.featuredImage) {
    assert.ok(item.featuredImage.alt?.en && item.featuredImage.alt?.no, `${item.title}: image requires bilingual alt text`);
    assert.equal(item.featuredImage.sourcePage, item.url, `${item.title}: source page must be the article URL`);
    assert.ok(item.featuredImage.sourceImage.startsWith('https://polarisruckingcrew.com/wp-content/uploads/'), `${item.title}: unexpected image provenance`);
    assert.equal(item.featuredImage.presentation, 'contain', `${item.title}: article images must preserve full composition`);
    await access(join(root, 'public', item.featuredImage.src.replace(/^\//, '')));
  }
}

for (const mediaPath of Object.values(site.media)) await access(join(root, 'public', mediaPath.replace(/^\//, '')));

assert.deepEqual(Object.keys(packageJson.dependencies).sort(), ['@astrojs/sitemap', 'astro']);
assert.deepEqual(Object.keys(packageJson.devDependencies).sort(), ['@astrojs/check', '@axe-core/playwright', '@playwright/test', 'image-size', 'typescript']);

assert.match(header, /\/en\/projects\//);
assert.match(header, /\/no\/prosjekter\//);
assert.match(header, /data-mobile-drawer/);
assert.match(header, /currentLanguageCode/);
assert.doesNotMatch(header, /copy\.alternateLanguageCode/);
assert.doesNotMatch(header, /href={`?#/);
assert.doesNotMatch(homePage, /href="#(?:work|community|background|writing|contact)"/);
assert.match(homePage, /presentation="natural"/);
assert.match(baseLayout, /data-default-theme/);
assert.match(siteScript, /window\.addEventListener\('pageshow'/);
assert.match(siteScript, /window\.addEventListener\('storage'/);
assert.match(css, /--accent:\s*#8b1c1c/i);
assert.doesNotMatch(css, /#f58f7c|#f08d78|240\s*,\s*141\s*,\s*120/i);
assert.match(css, /\.site-header[^}]*z-index:\s*200/s);
assert.match(css, /\.menu-backdrop[^}]*z-index:\s*300/s);
assert.match(css, /\.mobile-drawer[^}]*z-index:\s*310/s);
assert.match(css, /grid-template-areas:\s*'visual'\s*'profile'\s*'copy'/s);
assert.match(css, /\.project-card > a[^}]*height:\s*100%/s);
assert.match(css, /\.media-image--natural[^}]*height:\s*auto/s);
assert.doesNotMatch(css, /object-position:\s*50%/i);
assert.doesNotMatch(css, /project-card[^}]*[\s\S]{0,500}transform:\s*scale\(/i);

const redirectSources = vercel.redirects.map((item) => item.source);
assert.ok(redirectSources.includes('/en/work/:path*'));
assert.ok(redirectSources.includes('/no/arbeid/:path*'));
assert.ok(redirectSources.includes('/en/projects/vibratoflow/'));
assert.ok(redirectSources.includes('/no/prosjekter/vibratoflow/'));

const envExample = await readText('.env.example');
assert.doesNotMatch(envExample, /gemini|google[_-]?genai|api[_-]?key/i);
assert.match(envExample, /PUBLIC_KIT_FORM_ACTION/);
assert.doesNotMatch(envExample, /PUBLIC_CONTACT_EMAIL/);

const sourceFiles = [];
async function collectFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collectFiles(path);
    else if (['.astro', '.ts', '.json', '.mjs'].includes(extname(entry.name))) sourceFiles.push(path);
  }
}
await collectFiles(join(root, 'src'));

const sourceText = (await Promise.all(sourceFiles.map((path) => readFile(path, 'utf8')))).join('\n');
assert.doesNotMatch(sourceText, /@google\/genai|MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API|Google AI Studio/i);
assert.doesNotMatch(sourceText, /Foundational layers, not a separate identity|Grunnlag, ikke en separat identitet/i);

const publicCopy = JSON.stringify({ en, no, projects, community, background, writing }).toLowerCase();
assert.equal(en.hero.primary, 'Discuss work or collaboration');
assert.equal(no.hero.primary, 'Snakk om arbeid eller samarbeid');
assert.equal(en.footer.contactPrompt, 'Relevant role, project or collaboration?');
assert.equal(no.footer.contactPrompt, 'Aktuell rolle, prosjekt eller samarbeid?');
assert.ok(!publicCopy.includes('business umbrella'));
assert.ok(!publicCopy.includes('virksomheten bak dette nettstedet'));
for (const phrase of [
  'supply manifest', 'secured vault', 'active entries', 'field equipment',
  'equipment configured', 'supply inventory', 'deallocated', 'tactical stack',
  'arsenal', 'command center', 'field system', 'mission control', 'levende fellesskapsarbeid'
]) {
  assert.ok(!publicCopy.includes(phrase), `Banned public phrase found: ${phrase}`);
}

console.log(`Source validation passed: ${projects.length} projects, ${community.length} community items, ${writing.length} articles, ${sourceFiles.length} source files.`);
