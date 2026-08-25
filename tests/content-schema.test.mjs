import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const [site, en, no, projects, portfolioGroups, projectDomains, community, communitySections, background, writing, media, disclosure] = await Promise.all([
  readJson('src/content/site.json'),
  readJson('src/content/copy.en.json'),
  readJson('src/content/copy.no.json'),
  readJson('src/content/projects.json'),
  readJson('src/content/portfolio-groups.json'),
  readJson('src/content/project-domains.json'),
  readJson('src/content/community.json'),
  readJson('src/content/community-sections.json'),
  readJson('src/content/background.json'),
  readJson('src/content/writing.json'),
  readJson('src/content/media.json'),
  readJson('src/content/project-disclosure.json')
]);

assert.deepEqual(Object.keys(en).sort(), Object.keys(no).sort(), 'Locale documents expose different top-level fields');
assert.deepEqual(en.nav.map(({ id }) => id), no.nav.map(({ id }) => id), 'Locale navigation schemas differ');
assert.match(site.identity.email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
assert.ok(Array.isArray(projects) && projects.length > 0, 'Projects must be a non-empty array');
assert.equal(new Set(projects.map(({ slug }) => slug)).size, projects.length, 'Project slugs must be unique');
assert.deepEqual(Object.keys(disclosure.projects).sort(), projects.map(({ slug }) => slug).sort(), 'Disclosure schema must cover every project');
for (const [locale, copy] of [['en', en], ['no', no]]) {
  assert.deepEqual(Object.keys(copy.projectGroups).sort(), ['active', 'concepts'], `${locale}: public project groups must be active and concepts`);
  for (const groupId of ['active', 'concepts']) {
    assert.ok(copy.projectGroups[groupId]?.title?.trim(), `${locale}.${groupId}: project-group title is required`);
    assert.ok(copy.projectGroups[groupId]?.intro?.trim(), `${locale}.${groupId}: project-group intro is required`);
  }
}
assert.ok(projects.every(({ group }) => group !== 'tools'), 'The removed tools group is still in use');
assert.ok(!projects.some(({ slug }) => slug === 'analysis-and-decision-tools'), 'Removed umbrella project remains');
assert.ok(!disclosure.projects['analysis-and-decision-tools'], 'Removed umbrella disclosure remains');
assert.ok(!media['/media/projects/analysis-tools.webp'], 'Removed umbrella image remains registered');

assert.ok(Array.isArray(portfolioGroups) && portfolioGroups.length > 0, 'Portfolio groups must be a non-empty array');
assert.equal(new Set(portfolioGroups.map(({ id }) => id)).size, portfolioGroups.length, 'Portfolio group IDs must be unique');
for (const group of portfolioGroups) {
  assert.ok(typeof group.id === 'string' && group.id.length > 0, 'Portfolio groups require an id');
  assert.deepEqual(Object.keys(group.title).sort(), ['en', 'no'], `${group.id}: bilingual title is required`);
  assert.deepEqual(Object.keys(group.intro).sort(), ['en', 'no'], `${group.id}: bilingual intro is required`);
  assert.ok(group.title.en.trim() && group.title.no.trim(), `${group.id}: portfolio-group titles must not be empty`);
  assert.ok(group.intro.en.trim() && group.intro.no.trim(), `${group.id}: portfolio-group intros must not be empty`);
  assert.ok(Array.isArray(group.projects) && group.projects.length > 0, `${group.id}: portfolio group must contain projects`);
}
const configuredPortfolioSlugs = portfolioGroups.flatMap((group) => group.projects);
assert.equal(
  new Set(configuredPortfolioSlugs).size,
  configuredPortfolioSlugs.length,
  'Visible active projects must be assigned to exactly one portfolio group'
);
assert.deepEqual(
  [...configuredPortfolioSlugs].sort(),
  projects
    .filter(({ group, slug }) => group === 'active' && slug !== 'polaris-events-and-scenarios')
    .map(({ slug }) => slug)
    .sort(),
  'Portfolio assignments must cover every visible active project exactly once'
);
assert.ok(
  configuredPortfolioSlugs.every((slug) => projects.find((project) => project.slug === slug)?.group === 'active'),
  'Portfolio groups may contain only active project records'
);
assert.ok(!configuredPortfolioSlugs.includes('polaris-events-and-scenarios'), 'Polaris Events must remain excluded from visible portfolio groups');

const polarisPerformanceKit = projects.find(({ slug }) => slug === 'polaris-performance-kit');
assert.ok(polarisPerformanceKit, 'Polaris Performance Kit is missing');
assert.equal(polarisPerformanceKit.group, 'active');
assert.equal(polarisPerformanceKit.status, 'active');
assert.equal(polarisPerformanceKit.url, 'https://polarisperformancekit.vercel.app/');
assert.equal(polarisPerformanceKit.image, '/media/projects/polaris-performance-kit.webp');

const polarisBrandingProducts = projects.find(({ slug }) => slug === 'polaris-branding-products');
assert.ok(polarisBrandingProducts, 'Polaris branding and physical products project is missing');
assert.equal(polarisBrandingProducts.group, 'active');
assert.equal(polarisBrandingProducts.status, 'active');
assert.equal(polarisBrandingProducts.featured, false);
assert.equal(polarisBrandingProducts.image, '/media/projects/polaris-branding-products/overview.webp');
assert.equal(polarisBrandingProducts.showcase.images.length, 5);
assert.deepEqual(polarisBrandingProducts.showcase.images.map(({ src }) => src), ['/media/projects/polaris-branding-products/neck-gaiter-production-sample.webp','/media/projects/polaris-branding-products/wristbands-finished-run.webp','/media/projects/polaris-branding-products/mobility-band-in-use.webp','/media/projects/polaris-branding-products/massage-ball-detail.webp','/media/community/loaner-rucks.webp']);
assert.deepEqual(disclosure.projects['polaris-branding-products'], { summary: 'public', details: 'public-with-reduced-detail', implementation: 'private' });

const enduringValor = projects.filter(({ slug }) => slug === 'operation-enduring-valor');
assert.equal(enduringValor.length, 1, 'Operation Enduring Valor must exist exactly once');
assert.equal(enduringValor[0].group, 'active');
assert.equal(enduringValor[0].status, 'completed');

assert.ok(Array.isArray(projectDomains) && projectDomains.length > 0, 'Concept domains must be a non-empty array');
assert.equal(new Set(projectDomains.map(({ id }) => id)).size, projectDomains.length, 'Concept domain IDs must be unique');
const conceptSubgroupIds = [];
for (const domain of projectDomains) {
  assert.ok(typeof domain.id === 'string' && domain.id.length > 0, 'Concept domains require an id');
  assert.deepEqual(Object.keys(domain.title).sort(), ['en', 'no'], `${domain.id}: bilingual title is required`);
  assert.deepEqual(Object.keys(domain.intro).sort(), ['en', 'no'], `${domain.id}: bilingual intro is required`);
  assert.ok(domain.title.en.trim() && domain.title.no.trim(), `${domain.id}: concept-domain titles must not be empty`);
  assert.ok(domain.intro.en.trim() && domain.intro.no.trim(), `${domain.id}: concept-domain intros must not be empty`);
  if (domain.subgroups) {
    assert.ok(Array.isArray(domain.subgroups) && domain.subgroups.length > 0, `${domain.id}: subgroups must not be empty`);
    for (const subgroup of domain.subgroups) {
      conceptSubgroupIds.push(subgroup.id);
      assert.ok(typeof subgroup.id === 'string' && subgroup.id.length > 0, `${domain.id}: concept subgroups require an id`);
      assert.deepEqual(Object.keys(subgroup.title).sort(), ['en', 'no'], `${subgroup.id}: bilingual title is required`);
      assert.deepEqual(Object.keys(subgroup.intro).sort(), ['en', 'no'], `${subgroup.id}: bilingual intro is required`);
      assert.ok(subgroup.title.en.trim() && subgroup.title.no.trim(), `${subgroup.id}: concept-subgroup titles must not be empty`);
      assert.ok(subgroup.intro.en.trim() && subgroup.intro.no.trim(), `${subgroup.id}: concept-subgroup intros must not be empty`);
      assert.ok(Array.isArray(subgroup.projects) && subgroup.projects.length > 0, `${subgroup.id}: concept subgroup must contain projects`);
    }
  } else {
    assert.ok(Array.isArray(domain.projects) && domain.projects.length > 0, `${domain.id}: concept domain must contain projects`);
  }
}
assert.equal(new Set(conceptSubgroupIds).size, conceptSubgroupIds.length, 'Concept subgroup IDs must be unique');

const configuredConceptSlugs = projectDomains.flatMap((domain) =>
  domain.subgroups
    ? domain.subgroups.flatMap((subgroup) => subgroup.projects)
    : domain.projects
);
assert.equal(new Set(configuredConceptSlugs).size, configuredConceptSlugs.length, 'Concept projects must be assigned exactly once');
assert.deepEqual(
  [...configuredConceptSlugs].sort(),
  projects.filter(({ group }) => group === 'concepts').map(({ slug }) => slug).sort(),
  'Concept domain assignments must cover every concept project'
);
assert.deepEqual(
  projectDomains.find(({ id }) => id === 'reflection-and-journaling')?.projects,
  ['memento-mori-journal'],
  'Reflection and journaling must contain only Memento Mori Journal'
);
assert.ok(!configuredConceptSlugs.includes('gratitude-journal'), 'Gratitude Journal must remain outside the Concept Workbench');
assert.equal(
  configuredPortfolioSlugs.filter((slug) => slug === 'gratitude-journal').length,
  1,
  'Gratitude Journal must remain assigned to the visible portfolio exactly once'
);

const configuredCommunityIds = communitySections.flatMap((section) => section.items);
assert.equal(new Set(configuredCommunityIds).size, configuredCommunityIds.length, 'Community items must be assigned exactly once');
assert.deepEqual(configuredCommunityIds.sort(), community.map(({ id }) => id).sort());
assert.deepEqual(media['/media/community/cact.webp'], { width: 2048, height: 2048, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-performance-kit.webp'], { width: 1183, height: 880, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-branding-products/overview.webp'], { width: 1200, height: 900, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-branding-products/neck-gaiter-production-sample.webp'], { width: 600, height: 800, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-branding-products/wristbands-finished-run.webp'], { width: 600, height: 800, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-branding-products/mobility-band-in-use.webp'], { width: 480, height: 640, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-branding-products/massage-ball-detail.webp'], { width: 450, height: 800, presentation: 'natural' });
assert.ok(!media['/media/projects/concept-workbench/polaris-performance-kit.webp']);
assert.deepEqual(media['/media/projects/gratitude-journal.webp'], {
  width: 1915,
  height: 979,
  type: 'webp',
  bytes: 50508,
  presentation: 'natural'
});
assert.ok(!media['/media/projects/concept-workbench/gratitude-journal.webp']);
assert.equal(projects.filter(({ featured }) => featured).length, 4, 'Homepage featured-project structure changed');

const allowedPresentations = new Set(['natural', 'contain', 'crop']);
const allowedImageContexts = new Set(['card', 'detail']);
const focalPointPattern = /^(?:0|[1-9]\d?|100)%\s+(?:0|[1-9]\d?|100)%$/;

for (const project of projects) {
  for (const field of ['summary', 'imageAlt', 'stage', 'category']) {
    assert.deepEqual(Object.keys(project[field]).sort(), ['en', 'no'], `${project.slug}.${field}: bilingual values are required`);
    assert.ok(project[field].en.trim() && project[field].no.trim(), `${project.slug}.${field}: values must not be empty`);
  }
  if (project.displayTitle) {
    assert.deepEqual(Object.keys(project.displayTitle).sort(), ['en', 'no'], `${project.slug}.displayTitle: bilingual values are required`);
    assert.ok(project.displayTitle.en.trim() && project.displayTitle.no.trim(), `${project.slug}.displayTitle: values must not be empty`);
  }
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

  if (project.showcase) {
    assert.deepEqual(Object.keys(project.showcase.title).sort(), ['en', 'no']);
    assert.deepEqual(Object.keys(project.showcase.intro).sort(), ['en', 'no']);
    assert.ok(Array.isArray(project.showcase.images) && project.showcase.images.length > 0, `${project.slug}: showcase requires images`);
    for (const [index, image] of project.showcase.images.entries()) {
      assert.ok(media[image.src], `${project.slug}.showcase.images[${index}]: media is absent from the media schema`);
      assert.deepEqual(Object.keys(image.alt).sort(), ['en', 'no']);
      assert.deepEqual(Object.keys(image.caption).sort(), ['en', 'no']);
      const presentation = image.presentation ?? 'natural';
      assert.ok(allowedPresentations.has(presentation), `${project.slug}.showcase.images[${index}]: invalid presentation`);
      if (presentation === 'crop') assert.match(image.focalPoint ?? '', focalPointPattern, `${project.slug}.showcase.images[${index}]: crop requires a valid focalPoint`);
      else assert.ok(!image.focalPoint, `${project.slug}.showcase.images[${index}]: focalPoint is only valid for crop presentation`);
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
  if (item.projectSlug) {
    assert.ok(projects.some(({ slug }) => slug === item.projectSlug), `${item.id}: community projectSlug is missing from projects`);
    assert.equal(item.link, '', `${item.id}: internal project references must not also define an external link`);
  }
  if (item.displayTitle) assert.deepEqual(Object.keys(item.displayTitle).sort(), ['en', 'no']);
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
