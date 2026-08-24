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
assert.equal(projects.length, 32);
assert.equal(new Set(projects.map((project) => project.slug)).size, projects.length);
assert.ok(projects.some((project) => project.slug === 'drawn-by-sound' && project.title === 'Drawn by Sound'));
assert.ok(!projects.some((project) => /vibratoflow/i.test(JSON.stringify(project))));
assert.match(projects.find((project) => project.slug === 'swipeclean').image, /swipeclean-concept\.svg$/);
assert.equal(projects.filter((project) => project.featured).length, 4);
assert.deepEqual(Object.keys(en.projectGroups), ['active', 'concepts']);
assert.deepEqual(Object.keys(no.projectGroups), Object.keys(en.projectGroups));
assert.deepEqual(en.projectGroups.active, {
  title: 'Portfolio projects',
  intro: 'Selected work that is live/deployed, under development or completed with a documented result.'
});
assert.deepEqual(no.projectGroups.active, {
  title: 'Porteføljeprosjekter',
  intro: 'Utvalgt arbeid som er publisert/utgitt, under utvikling eller fullført med et dokumentert resultat.'
});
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
assert.equal(en.hero.title, 'From vague ideas to functioning solutions.');
assert.equal(no.hero.title, 'Fra uklare ideer til løsninger som fungerer.');
assert.equal(en.hero.titleLines.join(' '), en.hero.title);
assert.equal(no.hero.titleLines.join(' '), no.hero.title);
assert.equal(en.footer.personalSite, 'This is a portfolio page for Alexander Holf, run by Holf Services.');
assert.equal(no.footer.personalSite, 'Dette er en porteføljeside for Alexander Holf, drevet av Holf Services.');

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
const expectedGroupCounts = { active: 9, concepts: 23 };
for (const [group, count] of Object.entries(expectedGroupCounts)) {
  assert.equal(projects.filter((project) => project.group === group).length, count, `${group}: unexpected project count`);
}
assert.equal(projects.find((project) => project.slug === 'drawn-by-sound').group, 'active');
assert.equal(projects.find((project) => project.slug === 'swipeclean').group, 'concepts');
assert.ok(projects.every((project) => project.group !== 'tools'));
assert.ok(!projects.some((project) => project.slug === 'analysis-and-decision-tools'));
assert.ok(!disclosure.projects['analysis-and-decision-tools']);
assert.ok(!media['/media/projects/analysis-tools.webp']);
await assert.rejects(access(join(root, 'public/media/projects/analysis-tools.webp')));
assert.ok(!media['/media/projects/concept-workbench/polaris-performance-kit.webp']);
await assert.rejects(access(join(root, 'public/media/projects/concept-workbench/polaris-performance-kit.webp')));
assert.deepEqual(
  portfolioGroups.map(({ id, projects }) => ({ id, projects })),
  [
    {
      id: 'digital-tools-and-software',
      projects: ['beredskap101', 'drawn-by-sound', 'gratitude-journal']
    },
    {
      id: 'community-events-and-physical-activity',
      projects: [
        'operation-enduring-valor',
        'polaris-performance-kit',
        'polaris-branding-products',
        'polaris-rucking-crew',
        'rucking-revolution'
      ]
    }
  ]
);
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
assert.equal(projects.filter(({ slug }) => slug !== 'polaris-events-and-scenarios').length, 31);
const gratitudeJournal = projects.find((project) => project.slug === 'gratitude-journal');
assert.equal(projects.filter((project) => project.slug === 'gratitude-journal').length, 1);
assert.equal(gratitudeJournal.group, 'active');
assert.equal(gratitudeJournal.status, 'active');
assert.equal(gratitudeJournal.featured, false);
assert.equal(gratitudeJournal.image, '/media/projects/gratitude-journal.webp');
assert.deepEqual(gratitudeJournal.links, [
  {
    label: { en: 'Open the free web journal', no: 'Åpne den gratis nettjournalen' },
    url: 'https://gratitude-journal-web.vercel.app/'
  },
  {
    label: { en: 'View the downloadable versions', no: 'Se de nedlastbare versjonene' },
    url: 'https://ruishinor.gumroad.com/'
  }
]);
const beredskap101 = projects.find((project) => project.slug === 'beredskap101');
assert.deepEqual(beredskap101.imageDisplay, {
  card: { presentation: 'crop', focalPoint: '50% 50%' },
  detail: { presentation: 'natural' }
});
assert.ok(projects.every((project) => project.imageDisplay?.card?.presentation === 'crop'), 'Every project card must use a controlled crop');
assert.ok(projects.every((project) => isMediaFocalPoint(project.imageDisplay?.card?.focalPoint)), 'Every project card must define a supported focal point');
assert.ok(projects.every((project) => project.imageDisplay?.detail?.presentation === 'natural'), 'Every project detail image must preserve its source composition');
const polarisEvents = projects.find((project) => project.slug === 'polaris-events-and-scenarios');
assert.equal(polarisEvents.url, '');
assert.equal(polarisEvents.displayTitle.no, 'Polaris-arrangementer og scenarioer');
assert.equal(polarisEvents.category.no, 'Lokale arrangementer');
assert.deepEqual(polarisEvents.links, [
  {
    label: { en: 'Visit The Polaris Way event page', no: 'Besøk arrangementssiden for The Polaris Way' },
    url: 'https://polarisruckingcrew.com/polaris-way/'
  },
  {
    label: { en: 'Visit the CACT event page', no: 'Besøk arrangementssiden for CACT' },
    url: 'https://polarisruckingcrew.com/cact/'
  }
]);
assert.deepEqual(polarisEvents.tagsByLanguage.en, [
  'Events',
  'Scenario development',
  'Logistics',
  'Collaboration',
  'Teamwork',
  'Team development',
  'Community',
  'Adversity',
  'Honest effort',
  'Empowerment'
]);

assert.deepEqual(polarisEvents.tagsByLanguage.no, [
  'Arrangementer',
  'Scenarioutvikling',
  'Logistikk',
  'Samarbeid',
  'Teamutvikling',
  'Fellesskap',
  'Motgang',
  'Ærlig innsats',
  'Delte utfordringer',
  'Mestring'
]);
assert.match(polarisEvents.summary.en, /Development and organisation of events for the rucking community, with a focus on fostering a sense of community, resilience and belonging amongst participants through shared effort and working together to overcome challenges\./);
assert.match(polarisEvents.summary.no, /Utvikling og organisering av arrangementer for det rucking-miljøet med fokus på å fremme fellesskapsfølelse, resiliens og tilhørighet blant deltakerne gjennom felles innsats og samarbeid for å overkomme utfordringer\./);
assert.match(polarisEvents.details.problem.en, /^Weekly activities are where people get to know one another, build trust and learn what Polaris values in practice. They establish habits, mindsets and shared expectations in terms of behaviour that shape the way we interact, encourage, assist and support each other.\n\nLonger events build on that foundation by giving the team more time together, more demanding tasks and a clearer sense of how participants respond when fatigue sets in and doing less becomes the easier choice. Such events create situations where people must step up for their team members, contribute to the team’s progress through each evolution and put the needs of the group before their own comfort. What starts as a group of individuals will eventually become a team\./);
assert.match(polarisEvents.details.problem.no, /^Ukentlige aktiviteter er der folk blir kjent med hverandre, bygger tillit og lærer hva Polaris verdsetter i praksis. De etablerer normer, tankesett og felles forventninger til atferd som former hvordan vi samhandler, oppmuntrer, hjelper og støtter hverandre.\n\nLengre arrangementer bygger på dette grunnlaget ved å gi teamet mer tid sammen, mer krevende oppgaver og en tydeligere forståelse av hvordan deltakerne reagerer når tretthet setter inn og det å gjøre mindre blir det enklere valget. Slike arrangementer skaper situasjoner der folk må trå til for sine lagkamerater, bidra til teamets fremgang gjennom hver evolusjon og sette gruppens behov foran sin egen komfort. Det som starter som en gruppe individer vil til slutt bli et team\./);
assert.match(polarisEvents.details.evidence.en, /The CACT and The Polaris Way have public event pages that explain what participants can expect. The Polaris Way is a scheduled annual testing ground. The CACT is arranged when there is enough interest or when enough people want to take part and can commit to the effort\./);
assert.match(polarisEvents.details.evidence.no, /CACT og The Polaris Way har åpne arrangementssider som forklarer hva deltakerne kan forvente. The Polaris Way er en årlig mulighet til å teste seg selv. CACT arrangeres på forespørsel eller når det er nok interesse eller når nok folk ønsker å delta og kan forplikte seg til arrangementet\./);
assert.match(polarisEvents.details.built.en, /^Created reusable event formats with routes, team tasks, participant information, safety and logistics plans, equipment lists and ways to close and reflect on the experience together\./);
assert.match(polarisEvents.details.built.no, /Utviklet arrangementsopplegg som kan brukes igjen, med ruter, teamoppgaver, deltakerinformasjon, planer for sikkerhet og logistikk, utstyrslister og måter å avslutte og reflektere over opplevelsen sammen\./);

const polarisPerformanceKit = projects.find((project) => project.slug === 'polaris-performance-kit');
assert.equal(polarisPerformanceKit.group, 'active');
assert.equal(polarisPerformanceKit.status, 'active');
assert.equal(polarisPerformanceKit.url, 'https://polarisperformancekit.vercel.app/');
assert.equal(polarisPerformanceKit.image, '/media/projects/polaris-performance-kit.webp');
assert.deepEqual(polarisPerformanceKit.stage, { en: 'Active project', no: 'Aktivt prosjekt' });

const polarisBrandingProducts = projects.find((project) => project.slug === 'polaris-branding-products');
assert.ok(polarisBrandingProducts);
assert.equal(polarisBrandingProducts.group, 'active');
assert.equal(polarisBrandingProducts.status, 'active');
assert.equal(polarisBrandingProducts.featured, false);
assert.equal(polarisBrandingProducts.image, '/media/projects/polaris-branding-products/overview.webp');
assert.equal(polarisBrandingProducts.showcase.images.length, 5);
assert.match(polarisBrandingProducts.details.role.en, /supplier selection, procurement, communication with manufacturers, sample review, production follow-up and distribution/);
assert.match(polarisBrandingProducts.details.limits.en, /small-scale product development and procurement/);
assert.deepEqual(disclosure.projects['polaris-branding-products'], { summary: 'public', details: 'public-with-reduced-detail', implementation: 'private' });

const enduringValor = projects.filter((project) => project.slug === 'operation-enduring-valor');
assert.equal(enduringValor.length, 1);
assert.equal(enduringValor[0].group, 'active');
assert.equal(enduringValor[0].status, 'completed');
assert.equal(enduringValor[0].image, community.find((item) => item.id === 'enduring-valor').image);
assert.deepEqual(enduringValor[0].stage, { en: 'Completed project', no: 'Fullført prosjekt' });
assert.deepEqual(enduringValor[0].category, {
  en: 'Event and print design',
  no: 'Design for arrangement og trykksaker'
});
assert.deepEqual(enduringValor[0].summary, {
  en: 'A completed design project for an 80 km ruck march, developed as a 14-page mission brief inspired by original Second World War documents.',
  no: 'Et fullført designprosjekt for en 80 km marsj med vekt, utviklet som et 14-siders oppdragshefte inspirert av originale dokumenter fra andre verdenskrig.'
});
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
assert.deepEqual(projectDomains.find(({ id }) => id === 'reflection-and-journaling').projects, ['memento-mori-journal']);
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
  assert.ok(project.summary.en && project.summary.no);
  assert.ok(project.imageAlt.en && project.imageAlt.no, `${project.slug}: missing bilingual image alt text`);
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
  'build:site', 'test:dist', 'test:e2e', 'budget:check'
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
  'Enforce built-asset budgets', 'Check public external links'
];
let previousWorkflowIndex = -1;
for (const step of workflowOrder) {
  const index = workflow.indexOf(`name: ${step}`);
  assert.ok(index > previousWorkflowIndex, `CI runs ${step} out of release order`);
  previousWorkflowIndex = index;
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
assert.match(projectsPage, /new Intl\.Collator\(lang === 'no' \? 'nb-NO' : 'en-GB'/);
assert.match(projectsPage, /\[\.\.\.items\]\.sort/);
assert.match(projectsPage, /data-project-panel/);
assert.match(projectsPage, /performance\.getEntriesByType\('navigation'\)/);
assert.match(projectsPage, /project-domains\.json/);
assert.match(projectsPage, /portfolio-groups\.json/);
assert.doesNotMatch(projectsPage, /Analysis, information and decision support|Personal productivity and utilities|ner-ocr-vista/);
assert.doesNotMatch(projectsPage, /Digital tools and software|Community, events and physical activity/);
assert.doesNotMatch(
  projectsPage,
  /['"](?:beredskap101|drawn-by-sound|operation-enduring-valor|polaris-performance-kit|polaris-branding-products|polaris-rucking-crew|rucking-revolution)['"]/,
  'Portfolio project assignments must not be hard-coded in ProjectsPage.astro'
);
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
assert.match(css, /grid-template-areas:\s*'visual'\s*'profile'\s*'copy'/s);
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
assert.equal(en.hero.primary, 'Discuss a project');
assert.equal(no.hero.primary, 'Ta kontakt');
assert.equal(en.footer.contactPrompt, 'Have a project, collaboration or role in mind?');
assert.equal(no.footer.contactPrompt, 'Har du et prosjekt, et samarbeid eller en rolle i tankene?');
assert.ok(!publicCopy.includes('business umbrella'));
assert.ok(!publicCopy.includes('virksomheten bak dette nettstedet'));
assert.doesNotMatch(publicCopy, /review before launch|review this notice|add a kit|legg inn en kit|placeholder|plassholder|lorem ipsum|\btodo\b|\btbd\b/);
assert.match(en.privacy.intro, /Holf Services runs this portfolio site. It uses no analytics, advertising trackers or non-essential cookies, and it receives personal information only when you contact me. Below, you can see what the site and its service providers may handle./i);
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
