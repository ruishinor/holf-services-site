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
assert.equal(projects.length, 31, 'Expected exactly 31 project records');
assert.equal(new Set(projects.map(({ slug }) => slug)).size, projects.length, 'Project slugs must be unique');
assert.deepEqual(Object.keys(disclosure.projects).sort(), projects.map(({ slug }) => slug).sort(), 'Disclosure schema must cover every project');
assert.deepEqual(Object.keys(en.projectGroups), ['active', 'concepts'], 'English project groups must match the public index');
assert.deepEqual(Object.keys(no.projectGroups), ['active', 'concepts'], 'Norwegian project groups must match the public index');
assert.deepEqual(en.projectGroups.active, {
  title: 'Portfolio projects',
  intro: 'Selected work that is live/deployed, under development or completed with a documented result.'
});
assert.deepEqual(no.projectGroups.active, {
  title: 'Porteføljeprosjekter',
  intro: 'Utvalgt arbeid som er publisert/utgitt, under utvikling eller fullført med et dokumentert resultat.'
});
assert.equal(projects.filter(({ group }) => group === 'active').length, 7, 'Expected seven active project records');
assert.equal(projects.filter(({ group, slug }) => group === 'active' && slug !== 'polaris-events-and-scenarios').length, 6, 'Expected six visible active project records');
assert.equal(projects.filter(({ group }) => group === 'concepts').length, 24, 'Expected 24 concept project records');
assert.ok(projects.every(({ group }) => group !== 'tools'), 'The removed tools group is still in use');
assert.ok(!projects.some(({ slug }) => slug === 'analysis-and-decision-tools'), 'Removed umbrella project remains');
assert.ok(!disclosure.projects['analysis-and-decision-tools'], 'Removed umbrella disclosure remains');
assert.ok(!media['/media/projects/analysis-tools.webp'], 'Removed umbrella image remains registered');

const expectedPortfolioGroups = [
  {
    id: 'digital-tools-and-software',
    title: {
      en: 'Digital tools and software',
      no: 'Digitale verktøy og programvare'
    },
    intro: {
      en: 'Projects built as digital tools, software or interactive systems.',
      no: 'Prosjekter utviklet som digitale verktøy, programvare eller interaktive systemer.'
    },
    projects: ['beredskap101', 'drawn-by-sound']
  },
  {
    id: 'community-events-and-physical-activity',
    title: {
      en: 'Community, events and physical activity',
      no: 'Fellesskap, arrangementer og fysisk aktivitet'
    },
    intro: {
      en: 'Projects developed around community work, events, rucking and practical activity.',
      no: 'Prosjekter utviklet rundt fellesskapsarbeid, arrangementer, rucking og praktisk aktivitet.'
    },
    projects: [
      'operation-enduring-valor',
      'polaris-performance-kit',
      'polaris-rucking-crew',
      'rucking-revolution'
    ]
  }
];
assert.deepEqual(portfolioGroups, expectedPortfolioGroups, 'Portfolio groups must retain the exact bilingual schema and assignments');
assert.deepEqual(
  portfolioGroups.map(({ id }) => id),
  ['digital-tools-and-software', 'community-events-and-physical-activity'],
  'Portfolio group IDs must be exact'
);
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
assert.deepEqual(polarisPerformanceKit.stage, { en: 'Active project', no: 'Aktivt prosjekt' });

const enduringValor = projects.filter(({ slug }) => slug === 'operation-enduring-valor');
assert.equal(enduringValor.length, 1, 'Operation Enduring Valor must exist exactly once');
assert.equal(enduringValor[0].group, 'active');
assert.equal(enduringValor[0].status, 'completed');
assert.deepEqual(
  {
    stage: enduringValor[0].stage,
    category: enduringValor[0].category,
    summary: enduringValor[0].summary,
    details: enduringValor[0].details
  },
  {
    stage: {
      en: 'Completed project',
      no: 'Fullført prosjekt'
    },
    category: {
      en: 'Event and print design',
      no: 'Design for arrangement og trykksaker'
    },
    summary: {
      en: 'A completed design project for an 80 km ruck march, developed as a 14-page mission brief inspired by original Second World War documents.',
      no: 'Et fullført designprosjekt for en 80 km marsj med vekt, utviklet som et 14-siders oppdragshefte inspirert av originale dokumenter fra andre verdenskrig.'
    },
    details: {
      problem: {
        en: 'A long endurance event can easily become only a distance to finish. In practice, that was essentially all it was—without any context beyond what participants had read up on themselves. I wanted to give participants something that could shift their mindset, connect the march to its historical context, and make the experience something “more”.',
        no: 'Et langt utholdenhetsarrangement kan lett bli redusert til en distanse som skal fullføres. Dette var i all praksis bare det, uten noe kontekstuelt rundt det man selv leste seg opp på. Jeg ønsket å gi deltakere noe som kunne endre tankesettet, knytte marsjen til den historiske rammen og gjøre opplevelsen til noe "mer".'
      },
      built: {
        en: 'I researched original documents from the period (content, structure, the documents’ texture, and typography), adapted Eisenhower’s message for the group and designed a 14-page mission brief. For the historical route overview, I also mapped out the points of interest visually after creating the relevant GPX file. The package included the adapted letter, supporting material designed in the style of period documents and a separate two-sided version of the letter that could be carried during the march.',
        no: 'Jeg undersøkte originale dokumenter fra perioden (innhold, oppbygging, dokumentenes tekstur og typograpfi), tilpasset Eisenhowers budskap til gruppen og utformet et 14-siders oppdragshefte. For oversikten over den historiske ruten kartla jeg også disse visuelt etter å ha laget den relevante GPX-filen. Pakken inneholdt det tilpassede brevet, støttemateriell utformet i samme stil som dokumenter fra perioden og en egen tosidig versjon av brevet som kunne tas med under marsjen.'
      },
      role: {
        en: 'I developed the idea, researched the source material, wrote and adapted the text content, designed the pages in Photoshop and arranged the printing.',
        no: 'Jeg utviklet ideen, undersøkte kildematerialet, skrev og tilpasset teksten, utformet sidene i Photoshop og organiserte trykkingen.'
      },
      evidence: {
        en: 'A limited print run of the full mission brief was produced for the 80 km group. The separate motivational letter was also produced as a durable physical item. Early feedback described the letter as motivating and well suited to the march.',
        no: 'Et begrenset antall eksemplarer av hele oppdragsheftet ble produsert for 80 km-gruppen. Motivasjonsbrevet ble også laget som en egen og slitesterk trykksak. Tidlige tilbakemeldinger beskrev brevet som motiverende og godt egnet til marsjen.'
      },
      limits: {
        en: 'This was an independent motivational and design project inspired by historical documents. It was not an official event publication, and the adapted material was not intended to reproduce the original documents word for word.',
        no: 'Dette var et selvstendig motivasjons- og designprosjekt inspirert av historiske dokumenter. Det var ikke en offisiell publikasjon for arrangementet, og det tilpassede materialet var ikke ment som en ordrett gjengivelse av originaldokumentene.'
      }
    }
  },
  'Operation Enduring Valor scoped copy must be exact'
);
assert.deepEqual(disclosure.projects['operation-enduring-valor'], {
  summary: 'public',
  details: 'public-with-reduced-detail',
  implementation: 'private'
});

const configuredConceptSlugs = projectDomains.flatMap((domain) =>
  domain.subgroups
    ? domain.subgroups.flatMap((subgroup) => subgroup.projects)
    : domain.projects
);
assert.equal(configuredConceptSlugs.length, 24);
assert.equal(new Set(configuredConceptSlugs).size, configuredConceptSlugs.length, 'Concept projects must be assigned exactly once');
assert.deepEqual(
  [...configuredConceptSlugs].sort(),
  projects.filter(({ group }) => group === 'concepts').map(({ slug }) => slug).sort(),
  'Concept domain assignments must cover every concept project'
);

const configuredCommunityIds = communitySections.flatMap((section) => section.items);
assert.equal(new Set(configuredCommunityIds).size, configuredCommunityIds.length, 'Community items must be assigned exactly once');
assert.deepEqual(configuredCommunityIds.sort(), community.map(({ id }) => id).sort());
assert.deepEqual(media['/media/community/cact.webp'], { width: 2048, height: 2048, presentation: 'natural' });
assert.deepEqual(media['/media/projects/polaris-performance-kit.webp'], { width: 1183, height: 880, presentation: 'natural' });
assert.ok(!media['/media/projects/concept-workbench/polaris-performance-kit.webp']);
assert.equal(projects.filter(({ featured }) => featured).length, 4);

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
