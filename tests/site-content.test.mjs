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
const disclosure = await readJson('src/content/project-disclosure.json');
const packageJson = await readJson('package.json');
const vercel = await readJson('vercel.json');
const css = await readText('src/styles/global.css');
const header = await readText('src/components/SiteHeader.astro');
const homePage = await readText('src/components/HomePage.astro');
const baseLayout = await readText('src/layouts/BaseLayout.astro');
const siteScript = await readText('src/scripts/site.ts');
const astroConfig = await readText('astro.config.mjs');
const contactPage = await readText('src/components/ContactPage.astro');
const workflow = await readText('.github/workflows/validate.yml');
const readme = await readText('README.md');
const releaseRecord = await readText('docs/releases/v1.3.0.md');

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

function assertNoEmptyStrings(value, path) {
  if (typeof value === 'string') {
    assert.ok(value.trim(), `${path}: empty public copy`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoEmptyStrings(item, `${path}[${index}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) assertNoEmptyStrings(item, `${path}.${key}`);
  }
}

assertNoEmptyStrings(en, 'copy.en');
assertNoEmptyStrings(no, 'copy.no');
assert.notEqual(en.meta.title, no.meta.title);
assert.notEqual(en.meta.description, no.meta.description);
assert.equal(en.hero.title, 'I turn difficult information into clear tools and workflows.');
assert.equal(no.hero.title, 'Jeg gjør vanskelig informasjon om til tydelige verktøy og arbeidsflyter.');
assert.equal(`${en.hero.titleLines.join(' ')} ${en.hero.titleAccent}`, en.hero.title);
assert.equal(`${no.hero.titleLines.join(' ')} ${no.hero.titleAccent}`, no.hero.title);
assert.equal(en.footer.personalSite, 'Alexander Holf’s personal site. Operated by Holf Services.');
assert.equal(no.footer.personalSite, 'Alexander Holfs personlige nettsted. Drevet av Holf Services.');

const assertHttpsOrEmpty = (value, label) => {
  if (value === '') return;
  const parsed = new URL(value);
  assert.equal(parsed.protocol, 'https:', `${label}: expected HTTPS URL or blank value`);
};

assert.ok(['/en/', '/no/'].includes(en.alternateLanguageHref), 'copy.en: invalid alternate language route');
assert.ok(['/en/', '/no/'].includes(no.alternateLanguageHref), 'copy.no: invalid alternate language route');
assert.ok(en.ui.privacy && no.ui.privacy, 'privacy navigation labels are required');

for (const [name, value] of Object.entries(site.links)) assertHttpsOrEmpty(value, `site.links.${name}`);

const allowedProjectGroups = new Set(['active', 'tools', 'concepts']);
const allowedProjectStatuses = new Set(['active', 'working-build', 'in-development', 'concept', 'paused', 'archived']);
const expectedGroupCounts = { active: 4, tools: 4, concepts: 2 };
for (const [group, count] of Object.entries(expectedGroupCounts)) {
  assert.equal(projects.filter((project) => project.group === group).length, count, `${group}: unexpected project count`);
}
assert.equal(projects.find((project) => project.slug === 'drawn-by-sound').group, 'tools');

const disclosureLevels = new Set(disclosure.levels);
assert.deepEqual(Object.keys(disclosure.projects).sort(), projects.map((project) => project.slug).sort());
for (const [slug, fields] of Object.entries(disclosure.projects)) {
  assert.deepEqual(Object.keys(fields), ['summary', 'details', 'implementation'], `${slug}: incomplete disclosure record`);
  for (const [field, level] of Object.entries(fields)) {
    assert.ok(disclosureLevels.has(level), `${slug}.${field}: invalid disclosure level`);
  }
}

for (const project of projects) {
  assert.ok(project.title && project.slug && project.image);
  assert.ok(allowedProjectGroups.has(project.group), `${project.slug}: invalid public group`);
  assert.ok(allowedProjectStatuses.has(project.status), `${project.slug}: invalid public status`);
  assert.ok(project.summary.en && project.summary.no);
  assert.ok(project.imageAlt.en && project.imageAlt.no, `${project.slug}: missing bilingual image alt text`);
  assertHttpsOrEmpty(project.url, `${project.slug}.url`);
  for (const key of ['problem', 'built', 'role', 'evidence', 'limits']) {
    assert.ok(project.details[key].en && project.details[key].no, `${project.slug}: missing ${key}`);
  }
  assert.ok(!('next' in project.details), `${project.slug}: public record contains a non-rendered roadmap field`);
  for (const banned of ['architecture', 'securityControls', 'internalRoadmap', 'privateRepository']) {
    assert.ok(!(banned in project), `${project.slug}: public record contains banned internal field ${banned}`);
  }
  await access(join(root, 'public', project.image.replace(/^\//, '')));
}

for (const item of community) {
  assert.ok(item.title && item.image && item.text.en && item.text.no && item.imageAlt.en && item.imageAlt.no);
  assertHttpsOrEmpty(item.link, `${item.id}.link`);
  await access(join(root, 'public', item.image.replace(/^\//, '')));
}

const articleLocalImages = new Set();
const articleSourceImages = new Set();
for (const item of writing) {
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(item.date), `${item.title}: date must be ISO YYYY-MM-DD`);
  assertHttpsOrEmpty(item.url, `${item.title}.url`);
  if (item.featuredImage) {
    assert.ok(item.featuredImage.alt?.en && item.featuredImage.alt?.no, `${item.title}: image requires bilingual alt text`);
    assert.equal(item.featuredImage.sourcePage, item.url, `${item.title}: source page must be the article URL`);
    assert.ok(item.featuredImage.sourceImage.startsWith('https://polarisruckingcrew.com/wp-content/uploads/'), `${item.title}: unexpected image provenance`);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(item.featuredImage.lastVerified), `${item.title}: lastVerified must be ISO YYYY-MM-DD`);
    assert.equal(item.featuredImage.presentation, 'contain', `${item.title}: article images must preserve full composition`);
    assert.ok(!articleLocalImages.has(item.featuredImage.src), `${item.title}: duplicate local article image identifier`);
    assert.ok(!articleSourceImages.has(item.featuredImage.sourceImage), `${item.title}: duplicate source article image identifier`);
    articleLocalImages.add(item.featuredImage.src);
    articleSourceImages.add(item.featuredImage.sourceImage);
    await access(join(root, 'public', item.featuredImage.src.replace(/^\//, '')));
  }
}

for (const mediaPath of Object.values(site.media)) await access(join(root, 'public', mediaPath.replace(/^\//, '')));

assert.deepEqual(Object.keys(packageJson.dependencies).sort(), ['@astrojs/sitemap', 'astro']);
assert.deepEqual(Object.keys(packageJson.devDependencies).sort(), ['@astrojs/check', '@axe-core/playwright', '@playwright/test', 'image-size', 'typescript']);
for (const script of ['security:scan', 'content:schema', 'budget:check', 'preview:verify', 'production:verify']) {
  assert.ok(packageJson.scripts[script], `Missing release script: ${script}`);
}

const validationOrder = [
  'security:scan', 'media:check', 'content:schema', 'check', 'test:unit', 'test:content',
  'build:site', 'test:dist', 'test:e2e', 'links:verify', 'budget:check'
];
let previousValidationIndex = -1;
for (const command of validationOrder) {
  const index = packageJson.scripts.validate.indexOf(`npm run ${command}`);
  assert.ok(index > previousValidationIndex, `validate script runs ${command} out of release order`);
  previousValidationIndex = index;
}

const workflowOrder = [
  'Install dependencies', 'Scan tracked files for sensitive content', 'Validate media registry and budgets',
  'Validate content schemas', 'Run static analysis and Astro diagnostics', 'Run unit tests',
  'Run public content tests', 'Build production output', 'Validate static production output',
  'Install required browser matrix', 'Validate browser behavior, accessibility, console and page errors',
  'Check public external links', 'Enforce built-asset budgets'
];
let previousWorkflowIndex = -1;
for (const step of workflowOrder) {
  const index = workflow.indexOf(`name: ${step}`);
  assert.ok(index > previousWorkflowIndex, `CI runs ${step} out of release order`);
  previousWorkflowIndex = index;
}
assert.match(workflow, /actions\/checkout@v7/);
assert.match(workflow, /actions\/setup-node@v6/);
assert.match(workflow, /actions\/upload-artifact@v7/);
assert.match(workflow, /if:\s*failure\(\)/);
assert.doesNotMatch(readme, /PUBLIC_KIT_FORM_ACTION|newsletter section is rendered|\.env\.example/i);
assert.match(releaseRecord, /dpl_FtYZmxmZ8DsakTdaFMYmXRUQqSta/);
assert.match(releaseRecord, /ec10848/);

assert.match(header, /\/en\/projects\//);
assert.match(header, /\/no\/prosjekter\//);
assert.match(header, /data-mobile-drawer/);
assert.match(header, /currentLanguageCode/);
assert.doesNotMatch(header, /copy\.alternateLanguageCode/);
assert.doesNotMatch(header, /href={`?#/);
assert.doesNotMatch(homePage, /href="#(?:work|community|background|writing|contact)"/);
assert.match(homePage, /presentation="natural"/);
assert.match(baseLayout, /data-default-theme/);
assert.match(baseLayout, /schemaKind === 'profile'/);
assert.match(baseLayout, /schemaKind === 'collection'/);
assert.match(baseLayout, /schemaKind === 'creative'/);
assert.match(astroConfig, /security:\s*{\s*csp:/s);
assert.match(astroConfig, /syntaxHighlight:\s*false/);
assert.match(astroConfig, /inlineStylesheets:\s*'never'/);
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
assert.doesNotMatch(css, /\.newsletter\b/);
assert.doesNotMatch(contactPage, /PUBLIC_KIT_FORM_ACTION|app\.kit\.com|<form\b/i);

const redirectSources = vercel.redirects.map((item) => item.source);
assert.ok(redirectSources.includes('/en/work/:path*'));
assert.ok(redirectSources.includes('/no/arbeid/:path*'));
assert.ok(redirectSources.includes('/en/work/'));
assert.ok(redirectSources.includes('/no/arbeid/'));
assert.ok(redirectSources.includes('/en/projects/vibratoflow/'));
assert.ok(redirectSources.includes('/no/prosjekter/vibratoflow/'));
const globalHeaders = vercel.headers.find((entry) => entry.source === '/(.*)')?.headers ?? [];
const headerValue = (key) => globalHeaders.find((headerEntry) => headerEntry.key.toLowerCase() === key)?.value ?? '';
assert.equal(headerValue('x-content-type-options'), 'nosniff');
assert.equal(headerValue('referrer-policy'), 'strict-origin-when-cross-origin');
assert.match(headerValue('permissions-policy'), /camera=\(\).*microphone=\(\).*geolocation=\(\)/);
assert.match(headerValue('strict-transport-security'), /max-age=31536000/);
assert.match(headerValue('content-security-policy'), /frame-ancestors 'none'/);
assert.match(headerValue('content-security-policy'), /upgrade-insecure-requests/);
assert.doesNotMatch(headerValue('content-security-policy'), /unsafe-inline|unsafe-eval|\*\.kit\.com/);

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
assert.doesNotMatch(sourceText, /PUBLIC_KIT_FORM_ACTION|holf-language/);

function collectStringValues(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStringValues(item, output));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectStringValues(item, output));
  return output;
}

const publicCopy = collectStringValues({ en, no, projects, community, background, writing }).join('\n').toLowerCase();
assert.equal(en.hero.primary, 'Discuss work or collaboration');
assert.equal(no.hero.primary, 'Snakk om arbeid eller samarbeid');
assert.equal(en.footer.contactPrompt, 'Relevant role, project or collaboration?');
assert.equal(no.footer.contactPrompt, 'Aktuell rolle, prosjekt eller samarbeid?');
assert.ok(!publicCopy.includes('business umbrella'));
assert.ok(!publicCopy.includes('virksomheten bak dette nettstedet'));
assert.doesNotMatch(publicCopy, /review before launch|review this notice|add a kit|legg inn en kit|placeholder|plassholder|lorem ipsum|\btodo\b|\btbd\b/);
assert.match(en.privacy.intro, /does not use analytics/i);
assert.match(no.privacy.intro, /bruker ikke analyseverktøy/i);
assert.ok(en.privacy.sections.some((section) => section.text.includes('holf-theme')));
assert.ok(no.privacy.sections.some((section) => section.text.includes('holf-theme')));
assert.ok(en.privacy.sections.some((section) => section.text.includes('info@holf.services')));
assert.ok(no.privacy.sections.some((section) => section.text.includes('info@holf.services')));
for (const phrase of [
  'supply manifest', 'secured vault', 'active entries', 'field equipment',
  'equipment configured', 'supply inventory', 'deallocated', 'tactical stack',
  'arsenal', 'command center', 'field system', 'mission control', 'levende fellesskapsarbeid'
]) {
  assert.ok(!publicCopy.includes(phrase), `Banned public phrase found: ${phrase}`);
}

console.log(`Source validation passed: ${projects.length} projects, ${community.length} community items, ${writing.length} articles, ${sourceFiles.length} source files.`);
