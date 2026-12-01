import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MEDIA_FOCAL_POINTS,
  MEDIA_IMAGE_CONTEXTS,
  MEDIA_PRESENTATIONS,
  isMediaFocalPoint
} from '../src/lib/media-display.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const readText = async (path) => readFile(join(root, path), 'utf8');

const site = await readJson('src/content/site.json');
const en = await readJson('src/content/copy.en.json');
const no = await readJson('src/content/copy.no.json');
const projects = await readJson('src/content/projects.json');
const portfolioGroups = await readJson('src/content/portfolio-groups.json');
const projectDomains = await readJson('src/content/project-domains.json');
const community = await readJson('src/content/community.json');
const communitySections = await readJson('src/content/community-sections.json');
const background = await readJson('src/content/background.json');
const writing = await readJson('src/content/writing.json');
const media = await readJson('src/content/media.json');
const disclosure = await readJson('src/content/project-disclosure.json');
const packageJson = await readJson('package.json');
const vercel = await readJson('vercel.json');
const css = await readText('src/styles/global.css');
const header = await readText('src/components/SiteHeader.astro');
const footer = await readText('src/components/SiteFooter.astro');
const manifest = await readJson('public/site.webmanifest');
const homePage = await readText('src/components/HomePage.astro');
const projectsPage = await readText('src/components/ProjectsPage.astro');
const projectCard = await readText('src/components/ProjectCard.astro');
const communityPage = await readText('src/components/CommunityPage.astro');
const backgroundPage = await readText('src/components/BackgroundPage.astro');
const baseLayout = await readText('src/layouts/BaseLayout.astro');
const siteScript = await readText('src/scripts/site.ts');
const astroConfig = await readText('astro.config.mjs');
const i18n = await readText('src/lib/i18n.ts');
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
assert.ok(Array.isArray(projects) && projects.length > 0);
assert.equal(new Set(projects.map((project) => project.slug)).size, projects.length);
assert.ok(projects.some((project) => project.slug === 'drawn-by-sound'));
assert.ok(!projects.some((project) => /vibratoflow/i.test(JSON.stringify(project))));
assert.match(projects.find((project) => project.slug === 'swipeclean').image, /swipeclean-concept\.svg$/);
assert.equal(projects.filter((project) => project.featured).length, 4, 'Homepage featured-project structure changed');
assert.deepEqual(Object.keys(en.projectGroups).sort(), ['active', 'concepts']);
assert.deepEqual(Object.keys(no.projectGroups).sort(), Object.keys(en.projectGroups).sort());
for (const [locale, copy] of [['en', en], ['no', no]]) {
  for (const groupId of ['active', 'concepts']) {
    assert.ok(copy.projectGroups[groupId]?.title?.trim(), `${locale}.${groupId}: project-group title is required`);
    assert.ok(copy.projectGroups[groupId]?.intro?.trim(), `${locale}.${groupId}: project-group intro is required`);
  }
}
assert.deepEqual(Object.keys(en.homePreviews), ['community', 'background']);
assert.deepEqual(Object.keys(no.homePreviews), Object.keys(en.homePreviews));
assert.ok(community.length >= 4);
assert.ok(
  Array.isArray(background.sections) &&
  background.sections.flatMap((section) => section.items).length >= 4
);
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
assert.equal(en.hero.titleLines.join(' '), en.hero.title);
assert.equal(no.hero.titleLines.join(' '), no.hero.title);

const assertHttpsOrEmpty = (value, label) => {
  if (value === '') return;
  const parsed = new URL(value);
  assert.equal(parsed.protocol, 'https:', `${label}: expected HTTPS URL or blank value`);
};

assert.ok(['/en/', '/no/'].includes(en.alternateLanguageHref), 'copy.en: invalid alternate language route');
assert.ok(['/en/', '/no/'].includes(no.alternateLanguageHref), 'copy.no: invalid alternate language route');
assert.ok(en.ui.privacy && no.ui.privacy, 'privacy navigation labels are required');

for (const [name, value] of Object.entries(site.links)) assertHttpsOrEmpty(value, `site.links.${name}`);

const allowedProjectGroups = new Set(['active', 'concepts']);
const allowedProjectStatuses = new Set(['active', 'working-build', 'in-development', 'concept', 'completed', 'paused', 'archived']);
const allowedImagePresentations = new Set(MEDIA_PRESENTATIONS);
const allowedImageContexts = new Set(MEDIA_IMAGE_CONTEXTS);
assert.ok(projects.every((project) => allowedProjectGroups.has(project.group)), 'Every project must use an allowed public group');
assert.ok(projects.every((project) => allowedProjectStatuses.has(project.status)), 'Every project must use an allowed public status');
assert.equal(projects.find((project) => project.slug === 'drawn-by-sound')?.group, 'active');
assert.equal(projects.find((project) => project.slug === 'swipeclean')?.group, 'concepts');
assert.ok(projects.every((project) => project.group !== 'tools'));
assert.ok(!projects.some((project) => project.slug === 'analysis-and-decision-tools'));
assert.ok(!disclosure.projects['analysis-and-decision-tools']);
assert.ok(!media['/media/projects/analysis-tools.webp']);
await assert.rejects(access(join(root, 'public/media/projects/analysis-tools.webp')));
assert.ok(!media['/media/projects/concept-workbench/polaris-performance-kit.webp']);
await assert.rejects(access(join(root, 'public/media/projects/concept-workbench/polaris-performance-kit.webp')));

assert.ok(Array.isArray(portfolioGroups) && portfolioGroups.length > 0, 'Portfolio groups must be configured');
assert.equal(new Set(portfolioGroups.map(({ id }) => id)).size, portfolioGroups.length, 'Portfolio group IDs must be unique');
for (const group of portfolioGroups) {
  assert.ok(typeof group.id === 'string' && group.id.length > 0, 'Portfolio groups require an id');
  assert.ok(group.title?.en?.trim() && group.title?.no?.trim(), `${group.id}: bilingual title is required`);
  assert.ok(group.intro?.en?.trim() && group.intro?.no?.trim(), `${group.id}: bilingual intro is required`);
  assert.ok(Array.isArray(group.projects) && group.projects.length > 0, `${group.id}: portfolio group must contain projects`);
}
const configuredPortfolioSlugs = portfolioGroups.flatMap((group) => group.projects);
assert.equal(new Set(configuredPortfolioSlugs).size, configuredPortfolioSlugs.length);
assert.deepEqual(
  [...configuredPortfolioSlugs].sort(),
  projects
    .filter(({ group, slug }) => group === 'active' && slug !== 'polaris-events-and-scenarios')
    .map(({ slug }) => slug)
    .sort()
);
assert.ok(!configuredPortfolioSlugs.includes('polaris-events-and-scenarios'));
assert.ok(projects.every((project) => project.imageDisplay?.card?.presentation === 'crop'), 'Every project card must use a controlled crop');
assert.ok(projects.every((project) => isMediaFocalPoint(project.imageDisplay?.card?.focalPoint)), 'Every project card must define a supported focal point');
assert.ok(projects.every((project) => project.imageDisplay?.detail?.presentation === 'natural'), 'Every project detail image must preserve its source composition');
const polarisEvents = projects.find((project) => project.slug === 'polaris-events-and-scenarios');
assert.ok(polarisEvents, 'Hidden Polaris events project must exist');
assert.equal(polarisEvents.url, '');
assert.deepEqual(
  polarisEvents.links?.map(({ url }) => url),
  ['https://polarisruckingcrew.com/polaris-way/', 'https://polarisruckingcrew.com/cact/'],
  'Polaris event action URLs changed'
);

const gratitudeJournal = projects.find((project) => project.slug === 'gratitude-journal');
assert.ok(gratitudeJournal, 'Gratitude Journal project must exist');
assert.equal(gratitudeJournal.group, 'active');
assert.equal(gratitudeJournal.status, 'active');
assert.deepEqual(
  gratitudeJournal.links?.map(({ url }) => url),
  ['https://gratitude-journal-web.vercel.app/', 'https://ruishinor.gumroad.com/'],
  'Gratitude Journal action URLs changed'
);

const polarisPerformanceKit = projects.find((project) => project.slug === 'polaris-performance-kit');
assert.equal(polarisPerformanceKit.group, 'active');
assert.equal(polarisPerformanceKit.status, 'active');
assert.equal(polarisPerformanceKit.url, 'https://polarisperformancekit.vercel.app/');
assert.equal(polarisPerformanceKit.image, '/media/projects/polaris-performance-kit.webp');

const polarisBrandingProducts = projects.find((project) => project.slug === 'polaris-branding-products');
assert.ok(polarisBrandingProducts);
assert.equal(polarisBrandingProducts.group, 'active');
assert.equal(polarisBrandingProducts.status, 'active');
assert.equal(polarisBrandingProducts.featured, false);
assert.equal(polarisBrandingProducts.image, '/media/projects/polaris-branding-products/overview.webp');
assert.equal(polarisBrandingProducts.showcase.images.length, 5);
assert.deepEqual(disclosure.projects['polaris-branding-products'], { summary: 'public', details: 'public-with-reduced-detail', implementation: 'private' });

const enduringValor = projects.filter((project) => project.slug === 'operation-enduring-valor');
assert.equal(enduringValor.length, 1);
assert.equal(enduringValor[0].group, 'active');
assert.equal(enduringValor[0].status, 'completed');
assert.equal(enduringValor[0].image, community.find((item) => item.id === 'enduring-valor').image);
assert.deepEqual(disclosure.projects['operation-enduring-valor'], {
  summary: 'public',
  details: 'public-with-reduced-detail',
  implementation: 'private'
});

const configuredConceptSlugs = projectDomains.flatMap((domain) =>
  domain.subgroups ? domain.subgroups.flatMap((subgroup) => subgroup.projects) : domain.projects
);
assert.equal(new Set(configuredConceptSlugs).size, configuredConceptSlugs.length);
assert.deepEqual(configuredConceptSlugs.sort(), projects.filter(({ group }) => group === 'concepts').map(({ slug }) => slug).sort());
assert.deepEqual(projectDomains.find(({ id }) => id === 'reflection-and-journaling')?.projects, ['memento-mori-journal']);
assert.ok(!configuredConceptSlugs.includes('gratitude-journal'));
const configuredCommunityIds = communitySections.flatMap((section) => section.items);
assert.equal(new Set(configuredCommunityIds).size, configuredCommunityIds.length);
assert.deepEqual(configuredCommunityIds.sort(), community.map(({ id }) => id).sort());
assert.equal(community.find((item) => item.id === 'cact').image, '/media/community/cact.webp');
assert.deepEqual(media['/media/community/cact.webp'], { width: 2048, height: 2048, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-performance-kit.webp'], { width: 1183, height: 880, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-branding-products/overview.webp'], { width: 1200, height: 900, presentation: 'natural' });
assert.deepEqual(media['/media/projects/gratitude-journal.webp'], {
  width: 1915,
  height: 979,
  type: 'webp',
  bytes: 50508,
  presentation: 'natural'
});
assert.ok(!media['/media/projects/concept-workbench/gratitude-journal.webp']);
await assert.rejects(access(join(root, 'public/media/projects/concept-workbench/gratitude-journal.webp')));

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
  for (const field of ['summary', 'imageAlt', 'stage', 'category']) {
    assert.ok(project[field]?.en?.trim() && project[field]?.no?.trim(), `${project.slug}.${field}: bilingual non-empty values are required`);
  }
  if (project.displayTitle) {
    assert.ok(project.displayTitle.en?.trim() && project.displayTitle.no?.trim(), `${project.slug}.displayTitle: bilingual non-empty values are required`);
  }
  assertHttpsOrEmpty(project.url, `${project.slug}.url`);
  const imageDisplay = project.imageDisplay ?? {};
  assert.equal(imageDisplay.card?.presentation, 'crop', `${project.slug}: card presentation must be crop`);
  assert.ok(isMediaFocalPoint(imageDisplay.card?.focalPoint), `${project.slug}: card crop requires an explicit supported focalPoint`);
  assert.equal(imageDisplay.detail?.presentation, 'natural', `${project.slug}: detail presentation must preserve the uncropped source`);
  assert.ok(!imageDisplay.detail?.focalPoint, `${project.slug}: natural detail images must not define a focalPoint`);
  for (const context of Object.keys(imageDisplay)) {
    assert.ok(allowedImageContexts.has(context), `${project.slug}: invalid image display context ${context}`);
    const display = imageDisplay[context];
    const presentation = display.presentation ?? 'natural';
    assert.ok(allowedImagePresentations.has(presentation), `${project.slug}.${context}: invalid image presentation`);
    if (presentation === 'crop') {
      assert.ok(
        isMediaFocalPoint(display.focalPoint),
        `${project.slug}.${context}: crop requires a supported focalPoint (${MEDIA_FOCAL_POINTS.join(', ')})`
      );
    } else {
      assert.ok(!display.focalPoint, `${project.slug}.${context}: focalPoint is only valid for crop presentation`);
    }
  }
  if (project.showcase) {
    assert.ok(project.showcase.title.en && project.showcase.title.no, `${project.slug}: showcase requires bilingual title`);
    assert.ok(project.showcase.intro.en && project.showcase.intro.no, `${project.slug}: showcase requires bilingual intro`);
    assert.ok(project.showcase.images.length > 0, `${project.slug}: showcase requires images`);
    for (const [index, image] of project.showcase.images.entries()) {
      assert.ok(media[image.src], `${project.slug}.showcase.images[${index}]: media is not registered`);
      assert.ok(image.alt.en && image.alt.no, `${project.slug}.showcase.images[${index}]: bilingual alt text is required`);
      assert.ok(image.caption.en && image.caption.no, `${project.slug}.showcase.images[${index}]: bilingual caption is required`);
      const presentation = image.presentation ?? 'natural';
      assert.ok(allowedImagePresentations.has(presentation), `${project.slug}.showcase.images[${index}]: invalid presentation`);
      if (presentation === 'crop') assert.ok(isMediaFocalPoint(image.focalPoint), `${project.slug}.showcase.images[${index}]: crop requires a supported focal point`);
      else assert.ok(!image.focalPoint, `${project.slug}.showcase.images[${index}]: focalPoint is only valid for crop presentation`);
      await access(join(root, 'public', image.src.replace(/^\//, '')));
    }
  }
  assert.ok(project.tagsByLanguage, `${project.slug}: localized tags are required`);
  assert.deepEqual(Object.keys(project.tagsByLanguage).sort(), ['en', 'no'], `${project.slug}: localized tags require English and Norwegian`);
  assert.ok(project.tagsByLanguage.en.length > 0 && project.tagsByLanguage.no.length > 0, `${project.slug}: localized tag lists must not be empty`);
  if (project.links) {
    assert.equal(project.url, '', `${project.slug}: use either url or links, not both`);
    assert.ok(project.links.length > 0, `${project.slug}: links must not be empty`);
    for (const [index, link] of project.links.entries()) {
      assert.ok(link.label.en && link.label.no, `${project.slug}.links[${index}]: bilingual label is required`);
      assertHttpsOrEmpty(link.url, `${project.slug}.links[${index}].url`);
    }
  }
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
  if (item.projectSlug) {
    assert.ok(projects.some((project) => project.slug === item.projectSlug), `${item.id}: projectSlug must resolve to a project`);
    assert.equal(item.link, '', `${item.id}: internal project references must not also define an external link`);
  }
  if (item.displayTitle) assert.ok(item.displayTitle.en && item.displayTitle.no, `${item.id}: displayTitle must be bilingual`);
  await access(join(root, 'public', item.image.replace(/^\//, '')));
}

for (const item of writing) {
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(item.date), `${item.title}: date must be ISO YYYY-MM-DD`);
  assertHttpsOrEmpty(item.url, `${item.title}.url`);
  if (item.featuredImage) {
    assert.ok(item.featuredImage.alt?.en && item.featuredImage.alt?.no, `${item.title}: image requires bilingual alt text`);
    assert.equal(item.featuredImage.sourcePage, item.url, `${item.title}: source page must be the article URL`);
    assert.equal(new URL(item.featuredImage.sourceImage).protocol, 'https:', `${item.title}: source image must use HTTPS`);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(item.featuredImage.lastVerified), `${item.title}: lastVerified must be ISO YYYY-MM-DD`);
    assert.equal(item.featuredImage.presentation, 'contain', `${item.title}: article images must preserve full composition`);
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
  'build:site', 'test:dist', 'test:e2e', 'budget:check'
];
let previousValidationIndex = -1;
for (const command of validationOrder) {
  const index = packageJson.scripts.validate.indexOf(`npm run ${command}`);
  assert.ok(index > previousValidationIndex, `validate script runs ${command} out of release order`);
  previousValidationIndex = index;
}

// CI regression tests must enforce commands and safeguards, not cosmetic step names.
// PRs run the focused browser tier; pushes run the full release matrix.
const workflowSteps = workflow
  .split(/\r?\n(?= {6}- name: )/)
  .filter(step => /^ {6}- name: /.test(step));
const stepFor = command => workflowSteps.findIndex(step =>
  step.split(/\r?\n/).some(line => {
    const value = line.trim();
    return value === `run: ${command}` || value === command;
  })
);
const requiredCommands = [
  'npm ci',
  'npm audit --audit-level=high',
  'npm run security:scan',
  'npm run articles:sync',
  'npm run media:check',
  'npm run content:schema',
  'npm run check',
  'npm run test:unit',
  'node tests/diagramstudio-tests/smoke.mjs',
  'node tests/diagramstudio-tests/service-worker.mjs',
  'npm run test:content',
  'npm run build:site',
  'npm run test:dist',
  'npm run budget:check'
];
let previousCommandPosition = -1;
for (const command of requiredCommands) {
  const index = stepFor(command);
  assert.ok(index >= 0, `CI must execute ${command}`);
  const step = workflowSteps[index];
  const position = workflow.indexOf(step) + step.indexOf(command);
  assert.ok(position > previousCommandPosition, `CI must execute ${command} in release order`);
  assert.doesNotMatch(step, /continue-on-error:\s*true/, `CI must not bypass ${command}`);
  previousCommandPosition = position;
}
// Browser setup supports either a blocking installation or a verified preinstalled
// browser matrix. Both must preserve the blocking release-validation contract.
const browserInstallCommand = 'npx playwright install --with-deps chromium firefox webkit';
const browserInstallStep = stepFor(browserInstallCommand);
const preinstalledStep = workflowSteps.findIndex(step =>
  /^ {6}- name: Verify preinstalled browser matrix\s*$/m.test(step)
);
assert.ok((browserInstallStep >= 0) !== (preinstalledStep >= 0),
  'CI must select exactly one browser setup strategy');
const browserSetupIndex = browserInstallStep >= 0 ? browserInstallStep : preinstalledStep;
assert.ok(browserSetupIndex > stepFor('npm run test:dist') &&
  browserSetupIndex < stepFor('npm run budget:check'),
  'Browser setup must follow static-output checks and precede asset budgets');
const browserSetup = workflowSteps[browserSetupIndex];
assert.doesNotMatch(browserSetup, /continue-on-error:\s*true/,
  'Browser setup must not be non-blocking');
if (preinstalledStep >= 0) {
  const installedVersion = packageJson.devDependencies['@playwright/test'].replace(/^[^\d]*/, '');
  assert.ok(workflow.includes(`image: mcr.microsoft.com/playwright:v${installedVersion}-noble`),
    'CI container must match the installed Playwright version');
  assert.match(browserSetup, /chromium,\s*firefox,\s*webkit/,
    'The preinstalled browser check must cover all three engines');
  assert.match(browserSetup, /browser\.executablePath\(\)/,
    'The preinstalled browser check must resolve each executable');
  assert.match(browserSetup, /fs\.existsSync\(executable\)/,
    'The preinstalled browser check must verify executable existence');
  assert.match(browserSetup, /process\.exitCode\s*=\s*1/,
    'Missing browser binaries must fail validation');
}
const browserGates = workflowSteps
  .map((step, index) => ({step, index}))
  .filter(({step}) => step.split(/\r?\n/).some(line => line.trim() === 'run: npm run test:e2e:matrix'));
assert.equal(browserGates.length, 2, 'Separate routine and deliberate full-audit browser gates are required');
const conditionFor = step => step.match(/^\s*if:\s*(.+)$/m)?.[1].trim();
const prGate = browserGates.find(({step}) => conditionFor(step) === "github.event_name != 'workflow_dispatch'");
const releaseGate = browserGates.find(({step}) => conditionFor(step) === "github.event_name == 'workflow_dispatch' || steps.audit_scope.outputs.full == 'true'");
assert.ok(prGate, 'Routine browser gate must cover PRs and all pushes, including main');
assert.ok(releaseGate, 'Full browser gate must cover manual and validation-policy certification');
const auditScope = workflowSteps.find(step => /^ {6}- name: Select additional full audit for validation-policy changes\s*$/m.test(step));
assert.ok(auditScope, 'Changes to the validation policy must trigger a full audit');
assert.match(auditScope, /id:\s*audit_scope/);
assert.match(auditScope, /full=true/);
assert.match(auditScope, /git diff --quiet "\$BASE_SHA" HEAD -- \.github\/workflows\/validate\.yml playwright\.config\.mjs scripts\/run-e2e\.mjs tests\/site-content\.test\.mjs/);
assert.match(auditScope, /echo "full=\$full" >> "\$GITHUB_OUTPUT"/);
assert.doesNotMatch(auditScope, /continue-on-error:\s*true/);
assert.match(workflow, /fetch-depth:\s*0/);
assert.match(prGate.step, /^\s*HOLF_E2E_TIER:\s*pr\s*$/m, 'Development gate must select focused tier');
assert.doesNotMatch(releaseGate.step, /HOLF_E2E_TIER:\s*pr/, 'Release gate must not inherit focused PR tier');
assert.match(workflow, /^  push:\s*\n    branches: \['\*\*'\]\s*\n  pull_request:\s*\n  workflow_dispatch:/m, 'Validation must cover all branches, PRs and manual certification');
assert.equal(vercel.git?.deploymentEnabled, false, 'Automatic Git-triggered deployments must remain disabled');
for (const {step, index} of browserGates) {
  assert.ok(index > stepFor('npm run test:dist') && index < stepFor('npm run budget:check'),
    'Browser gates must follow built output validation and precede asset budgets');
  assert.doesNotMatch(step, /continue-on-error:\s*true/, 'Browser gates must remain blocking');
}

const externalLinkStep =
  workflow.match(
    /- name: Check public external links[\s\S]*?(?=\n\s*-\s+name:|\n\s*$)/
  )?.[0] ?? '';

assert.match(
  externalLinkStep,
  /continue-on-error:\s*true/,
  'External availability monitoring must not block deterministic validation'
);

assert.match(
  externalLinkStep,
  /run:\s*npm run links:verify/,
  'External availability monitoring must retain the live link checker'
);
assert.match(externalLinkStep, /if:\s*github\.event_name == 'workflow_dispatch'/,
  'External link monitoring is deliberate rather than repeated on every push');
assert.match(workflow, /actions\/checkout@9c091bb21b7c1c1d1991bb908d89e4e9dddfe3e0 # v7/);
assert.match(workflow, /actions\/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38 # v6/);
assert.match(workflow, /actions\/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a # v7/);
assert.match(workflow, /if:\s*failure\(\)/);
assert.doesNotMatch(readme, /PUBLIC_KIT_FORM_ACTION|newsletter section is rendered|\.env\.example/i);
assert.match(releaseRecord, /dpl_FtYZmxmZ8DsakTdaFMYmXRUQqSta/);
assert.match(releaseRecord, /ec10848/);

assert.match(header, /routesFor\(lang\)/);
assert.match(i18n, /\/en\/projects\//);
assert.match(i18n, /\/no\/prosjekter\//);
assert.match(header, /data-mobile-drawer/);
assert.match(header, /site\.media\.brandMarkDark/);
assert.match(header, /site\.media\.brandMarkLight/);
assert.doesNotMatch(header, /<span>A<\/span><span>H<\/span>/);
assert.match(footer, /site\.media\.brandLockupDark/);
assert.match(footer, /site\.media\.brandLockupLight/);
assert.equal(manifest.icons[0].src, '/favicon-holf-services.svg');
assert.ok(manifest.icons.some((icon) => icon.src === '/icon-192.png' && icon.sizes === '192x192'));
assert.ok(manifest.icons.some((icon) => icon.src === '/icon-512.png' && icon.sizes === '512x512'));
assert.match(baseLayout, /href="\/favicon-holf-services\.svg"/);
assert.match(baseLayout, /href="\/favicon\.ico"/);
assert.match(baseLayout, /href="\/apple-touch-icon\.png"/);
assert.match(header, /currentLanguageCode/);
assert.doesNotMatch(header, /copy\.alternateLanguageCode/);
assert.doesNotMatch(header, /href={`?#/);
assert.doesNotMatch(homePage, /href="#(?:work|community|background|writing|contact)"/);
assert.match(homePage, /presentation="natural"/);
assert.match(homePage, /projects\.filter\(\(project\) => project\.featured\)/);
assert.doesNotMatch(homePage, /featuredOrder/);
assert.match(homePage, /src=\{communityLead\.image\}/);
assert.match(homePage, /alt=\{local\(communityLead\.imageAlt, lang\)\}/);
assert.doesNotMatch(homePage, /analysis-and-decision-tools|backgroundData|backgroundItems|background-preview|preview-card-media-wide/);
assert.match(homePage, /copy\.homePreviews\.community\.title/);
assert.match(homePage, /copy\.homePreviews\.background\.title/);
assert.doesNotMatch(homePage, /copy\.bridge\./);
assert.match(backgroundPage, /copy\.bridge\.eyebrow/);
assert.match(backgroundPage, /copy\.bridge\.title/);
assert.match(backgroundPage, /copy\.bridge\.intro/);
assert.match(projectsPage, /new Intl\.Collator\(lang === 'no' \? 'nb-NO' : 'en-GB'/);
assert.match(projectsPage, /\[\.\.\.items\]\.sort/);
assert.match(projectsPage, /data-project-panel/);
assert.match(projectsPage, /performance\.getEntriesByType\('navigation'\)/);
assert.match(projectsPage, /project-domains\.json/);
assert.match(projectsPage, /portfolio-groups\.json/);
assert.doesNotMatch(projectsPage, /Analysis, information and decision support|Personal productivity and utilities|ner-ocr-vista/);
assert.doesNotMatch(projectsPage, /Digital tools and software|Community, events and physical activity/);
for (const slug of configuredPortfolioSlugs) {
  assert.ok(
    !projectsPage.includes(`'${slug}'`) && !projectsPage.includes(`"${slug}"`),
    `${slug}: portfolio assignment must come from portfolio-groups.json, not ProjectsPage.astro`
  );
}
assert.match(projectsPage, /missingPortfolioSlugs/);
assert.match(projectsPage, /duplicatePortfolioSlugs/);
assert.match(projectsPage, /unassignedPortfolioSlugs/);
assert.match(projectsPage, /nonActivePortfolioSlugs/);
assert.match(projectsPage, /hiddenPortfolioSlugs/);
assert.match(projectsPage, /data-project-search/);
assert.match(projectsPage, /class="portfolio-group portfolio-project-group"/);
assert.match(communityPage, /community-sections\.json/);
assert.match(communityPage, /projectHref\(item\.projectSlug\)/);
assert.match(communityPage, /displayTitle/);
assert.doesNotMatch(communityPage, /Events and shared experiences|hjerterom/);
assert.match(await readText('src/components/ProjectDetail.astro'), /project-showcase/);
assert.doesNotMatch(projectsPage, /standardGroups|projectGroups\.tools/);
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
// The current homepage intentionally places copy first on desktop and
// separates the lead and body around the visual on smaller screens.
// Verify the actual responsive contract instead of a superseded grid order.
assert.match(
  css,
  /\.hero-shell\s*\{[^}]*grid-template-areas:\s*'copy visual profile'/s,
  'Desktop hero must display copy, visual, and profile in that order'
);
assert.match(
  css,
  /@media\s*\(max-width:\s*1200px\)\s*\{\s*\.hero-shell\s*\{[^}]*grid-template-areas:\s*'copy visual'\s*'profile profile'/s,
  'Medium viewport must retain two-column hero and full-width profile'
);
assert.match(
  css,
  /@media\s*\(max-width:\s*980px\)[\s\S]*?\.hero-shell\s*\{[^}]*grid-template-areas:\s*'lead'\s*'visual'\s*'profile'\s*'body'/s,
  'Mobile hero must show lead, visual, profile, and body in order'
);
assert.match(css, /\.project-card\s*\{[^}]*align-self:\s*start/s);
assert.match(
  css,
  /\.project-summary--collapsible\s*\{[^}]*-webkit-line-clamp:\s*[1-9]\d*/s,
  'Collapsed project summaries must retain a positive line clamp'
);
assert.match(projectCard, /data-project-summary-toggle/);
assert.match(projectCard, /aria-expanded="false"/);
assert.match(css, /\.portfolio-project-group,\s*\.community-section\s*\{[^}]*width:\s*min\(100%,\s*1080px\)[^}]*margin-inline:\s*auto/s);
assert.doesNotMatch(css, /\.section-shell\s*\{[^}]*1080px/s, 'The desktop density correction must remain scoped');
assert.match(css, /\.media-image--natural[^}]*height:\s*auto/s);
assert.doesNotMatch(
  css,
  /\.media-image--crop\s*\{[^}]*object-position:/i,
  'Crop focal positions must be selected by an explicit data-media-focal-point rule'
);
for (const focalPoint of MEDIA_FOCAL_POINTS) {
  assert.ok(
    css.includes(
      `.media-image--crop[data-media-focal-point='${focalPoint}'] { object-position: ${focalPoint}; }`
    ),
    `global.css is missing the exact focal-point mapping: ${focalPoint}`
  );
}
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
const enAnalysisRedirect = vercel.redirects.find((item) => item.source === '/en/projects/analysis-and-decision-tools/');
const noAnalysisRedirect = vercel.redirects.find((item) => item.source === '/no/prosjekter/analysis-and-decision-tools/');
assert.deepEqual(enAnalysisRedirect, {
  source: '/en/projects/analysis-and-decision-tools/',
  destination: '/en/projects/',
  permanent: true
});
assert.deepEqual(noAnalysisRedirect, {
  source: '/no/prosjekter/analysis-and-decision-tools/',
  destination: '/no/prosjekter/',
  permanent: true
});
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
assert.doesNotMatch(sourceText, /Foundational layers, not a separate identity|Grunnlag, ikke en separat identitet/i);
assert.doesNotMatch(sourceText, /PUBLIC_KIT_FORM_ACTION|holf-language/);

function collectStringValues(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStringValues(item, output));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectStringValues(item, output));
  return output;
}

const publicCopy = collectStringValues({ en, no, projects, community, background, writing }).join('\n').toLowerCase();
assert.ok(!publicCopy.includes('business umbrella'));
assert.ok(!publicCopy.includes('virksomheten bak dette nettstedet'));
assert.doesNotMatch(publicCopy, /review before launch|review this notice|add a kit|legg inn en kit|placeholder|plassholder|lorem ipsum|\btodo\b|\btbd\b/);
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
