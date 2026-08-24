import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MEDIA_FOCAL_POINTS } from '../src/lib/media-display.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const htmlFiles = [];
const distFiles = [];
const globalCss = await readFile(join(root, 'src/styles/global.css'), 'utf8');
const manifest = JSON.parse(await readFile(join(root, 'public/site.webmanifest'), 'utf8'));
const writing = JSON.parse(await readFile(join(root, 'src/content/writing.json'), 'utf8'));

for (const focalPoint of MEDIA_FOCAL_POINTS) {
  assert.ok(
    globalCss.includes(`[data-media-focal-point='${focalPoint}']`),
    `global.css is missing the focal-point preset: ${focalPoint}`
  );
}

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collect(path);
    else {
      distFiles.push(path);
      if (extname(entry.name) === '.html') htmlFiles.push(path);
    }
  }
}
await collect(dist);

assert.equal(htmlFiles.length, 80, `Expected exactly 80 HTML pages, found ${htmlFiles.length}`);
assert.equal(distFiles.filter((path) => extname(path) === '.map').length, 0, 'Production output contains source maps');

function attribute(html, pattern, label) {
  const value = html.match(pattern)?.[1];
  assert.ok(value, label);
  return value;
}

function jsonLd(html, pageName) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => {
    try {
      return JSON.parse(match[1]);
    } catch (error) {
      throw new Error(`${pageName}: invalid JSON-LD: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
}

function expectedCanonical(pageName) {
  if (pageName === 'index.html') return 'https://holf.services/en/';
  if (pageName === '404.html') return 'https://holf.services/404/';
  return `https://holf.services/${pageName.replace(/index\.html$/, '')}`;
}

const localizedTitles = { en: new Set(), no: new Set() };
const localizedDescriptions = { en: new Set(), no: new Set() };

function localTarget(value) {
  if (!value?.startsWith('/') || value.startsWith('//')) return null;
  const clean = decodeURIComponent(value.split('#', 1)[0].split('?', 1)[0]);
  if (!clean) return null;
  if (clean === '/') return join(dist, 'index.html');
  const relativeTarget = clean.replace(/^\/+/, '');
  if (clean.endsWith('/')) return join(dist, relativeTarget, 'index.html');
  return join(dist, relativeTarget);
}

async function assertLocalReference(value, pageName) {
  const target = localTarget(value);
  if (!target) return;
  try {
    await access(target);
  } catch {
    throw new Error(`${pageName}: local reference does not exist: ${value}`);
  }
}

for (const path of htmlFiles) {
  const html = await readFile(path, 'utf8');
  const name = relative(dist, path).replaceAll('\\', '/');
  assert.doesNotMatch(html, /href=""|src=""|>undefined<|\bundefined\b/, `${name}: empty or undefined output`);
  assert.doesNotMatch(html, /<img\b[^>]*\sstyle=/i, `${name}: image output contains a CSP-incompatible inline style`);
  const description = attribute(html, /<meta name="description" content="([^"]+)"/, `${name}: missing description`);
  const canonical = attribute(html, /<link rel="canonical" href="([^"]+)"/, `${name}: missing canonical URL`);
  assert.equal(canonical, expectedCanonical(name), `${name}: canonical does not match route`);
  const csp = attribute(html, /<meta http-equiv="content-security-policy" content="([^"]+)"/, `${name}: missing Astro CSP`);
  assert.match(csp, /script-src 'self' 'sha256-/, `${name}: CSP does not hash inline scripts`);
  assert.match(csp, /style-src 'self'/, `${name}: CSP does not restrict styles`);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*\.kit\.com|https:\/\/\*/, `${name}: CSP is broader than required`);
  const cspScriptHashes = new Set([...csp.matchAll(/'sha256-([^']+)'/g)].map((match) => match[1]));
  const cspMetaIndex = html.search(/<meta http-equiv="content-security-policy"/i);
  for (const script of html.matchAll(/<script(?![^>]*\bsrc=)(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const isJsonLd = /type="application\/ld\+json"/.test(script[0]);
    const digest = createHash('sha256').update(script[1], 'utf8').digest('base64');
    if (isJsonLd) {
      assert.ok(script.index < cspMetaIndex, `${name}: JSON-LD must stay before the CSP meta so the meta policy never governs it`);
    } else {
      assert.ok(cspScriptHashes.has(digest), `${name}: executable inline script is not covered by the CSP hash list`);
    }
  }
  assert.doesNotMatch(csp, /upgrade-insecure-requests/, `${name}: portable meta CSP must not upgrade the HTTP test preview`);
  assert.doesNotMatch(html, /<script[^>]+src="https?:\/\/|<link[^>]+rel="stylesheet"[^>]+href="https?:\/\//i, `${name}: external script, style or font dependency`);
  assert.doesNotMatch(html, /<meta\b[^>]*name="generator"/i, `${name}: generator metadata exposes build provenance`);
  assert.doesNotMatch(html, /\b(?:gtag|googletagmanager|google-analytics|plausible|segment|hotjar|app\.kit\.com)\b/i, `${name}: unintended analytics or newsletter integration`);
  for (const tag of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(tag[0], /rel="[^"]*noopener[^"]*noreferrer[^"]*"/, `${name}: new-tab link lacks noopener noreferrer`);
  }
  for (const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    assert.ok(Buffer.byteLength(script[1], 'utf8') <= 30_000, `${name}: inline script exceeds 30 kB client budget`);
  }
  if (name !== 'index.html') {
    assert.match(html, /data-default-theme="dark"/, `${name}: missing common theme default`);
    assert.match(html, /<meta property="og:title" content="[^"]+"/, `${name}: missing Open Graph title`);
    assert.match(html, /<meta property="og:description" content="[^"]+"/, `${name}: missing Open Graph description`);
    assert.match(html, /<meta property="og:image" content="https:\/\/holf\.services\//, `${name}: missing Open Graph image`);
    assert.match(html, /<meta property="og:image:alt" content="[^"]+"/, `${name}: missing Open Graph image alt text`);
    assert.match(html, /<link rel="alternate" hreflang="x-default" href="https:\/\/holf\.services\/en\/"/, `${name}: missing x-default language link`);
  }
  if (name === '404.html') assert.match(html, /<meta name="robots" content="noindex, follow"/, '404 must not be indexed');
  if (/^(?:en\/contact|no\/kontakt|en\/privacy|no\/personvern)\//.test(name)) {
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i, `${name}: contact and privacy pages should remain discoverable`);
  }
  const locale = name.startsWith('en/') ? 'en' : name.startsWith('no/') ? 'no' : null;
  if (locale) {
    const title = attribute(html, /<title>([^<]+)<\/title>/, `${name}: missing title`);
    assert.ok(!localizedTitles[locale].has(title), `${name}: duplicate ${locale} title: ${title}`);
    assert.ok(!localizedDescriptions[locale].has(description), `${name}: duplicate ${locale} description`);
    localizedTitles[locale].add(title);
    localizedDescriptions[locale].add(description);
  }
  jsonLd(html, name);
  assert.doesNotMatch(html.toLowerCase(), /supply manifest|secured vault|active entries|mission control/, `${name}: banned copy`);
  assert.doesNotMatch(
    html.replace(/<[^>]*>/g, ' ').toLowerCase(),
    /review before launch|review this notice|add a kit|legg inn en kit|placeholder|plassholder|lorem ipsum/,
    `${name}: internal or placeholder copy`
  );

  const references = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  for (const reference of references) await assertLocalReference(reference, name);
}

const enHome = await readFile(join(dist, 'en/index.html'), 'utf8');
const noHome = await readFile(join(dist, 'no/index.html'), 'utf8');
const enProjects = await readFile(join(dist, 'en/projects/index.html'), 'utf8');
const noProjects = await readFile(join(dist, 'no/prosjekter/index.html'), 'utf8');
const enCase = await readFile(join(dist, 'en/projects/beredskap101/index.html'), 'utf8');
const noCase = await readFile(join(dist, 'no/prosjekter/beredskap101/index.html'), 'utf8');
const enPolarisEvents = await readFile(join(dist, 'en/projects/polaris-events-and-scenarios/index.html'), 'utf8');
const noPolarisEvents = await readFile(join(dist, 'no/prosjekter/polaris-events-and-scenarios/index.html'), 'utf8');
const enDrawnBySound = await readFile(join(dist, 'en/projects/drawn-by-sound/index.html'), 'utf8');
const noDrawnBySound = await readFile(join(dist, 'no/prosjekter/drawn-by-sound/index.html'), 'utf8');
const enSwipeClean = await readFile(join(dist, 'en/projects/swipeclean/index.html'), 'utf8');
const noSwipeClean = await readFile(join(dist, 'no/prosjekter/swipeclean/index.html'), 'utf8');
const enPerformanceKit = await readFile(join(dist, 'en/projects/polaris-performance-kit/index.html'), 'utf8');
const noPerformanceKit = await readFile(join(dist, 'no/prosjekter/polaris-performance-kit/index.html'), 'utf8');
const enPolarisBranding = await readFile(join(dist, 'en/projects/polaris-branding-products/index.html'), 'utf8');
const noPolarisBranding = await readFile(join(dist, 'no/prosjekter/polaris-branding-products/index.html'), 'utf8');
const enEnduringValor = await readFile(join(dist, 'en/projects/operation-enduring-valor/index.html'), 'utf8');
const noEnduringValor = await readFile(join(dist, 'no/prosjekter/operation-enduring-valor/index.html'), 'utf8');
const enGratitudeJournal = await readFile(join(dist, 'en/projects/gratitude-journal/index.html'), 'utf8');
const noGratitudeJournal = await readFile(join(dist, 'no/prosjekter/gratitude-journal/index.html'), 'utf8');
const enCommunity = await readFile(join(dist, 'en/community/index.html'), 'utf8');
const noCommunity = await readFile(join(dist, 'no/fellesskap/index.html'), 'utf8');
const enArticles = await readFile(join(dist, 'en/articles/index.html'), 'utf8');
const enContact = await readFile(join(dist, 'en/contact/index.html'), 'utf8');
const noContact = await readFile(join(dist, 'no/kontakt/index.html'), 'utf8');
const enPrivacy = await readFile(join(dist, 'en/privacy/index.html'), 'utf8');
const noPrivacy = await readFile(join(dist, 'no/personvern/index.html'), 'utf8');

await assert.rejects(access(join(dist, 'en/projects/analysis-and-decision-tools/index.html')));
await assert.rejects(access(join(dist, 'no/prosjekter/analysis-and-decision-tools/index.html')));

assert.match(
  enHome,
  /<title>Alexander Holf — Practical tools, projects and community work<\/title>/
);

assert.match(
  noHome,
  /<title>Alexander Holf — Praktiske verktøy, prosjekter og ideelle aktiviteter<\/title>/
);

assert.match(
  enHome,
  /<meta name="description" content="I design websites, logos and brand products, build practical software tools, and run the non-profit Polaris Rucking Crew\.">/
);

assert.match(
  noHome,
  /<meta name="description" content="Jeg designer nettsider, logoer og profileringsprodukter, utvikler praktiske digitale verktøy og driver den ideelle organisasjonen Polaris Rucking Crew\.">/
);

const homeGraph = jsonLd(enHome, 'en/index.html')[0]['@graph'];
const homeSchemaTypes = homeGraph.map((entry) => entry['@type']);
assert.deepEqual(homeSchemaTypes, ['WebSite', 'Person', 'ProfilePage']);
assert.equal(homeGraph.find((entry) => entry['@type'] === 'Person')['@id'], 'https://holf.services/#person');
assert.equal(jsonLd(enProjects, 'en/projects/index.html')[0]['@type'], 'CollectionPage');
assert.equal(jsonLd(enCase, 'en/projects/beredskap101/index.html')[0]['@type'], 'CreativeWork');
assert.equal(jsonLd(enContact, 'en/contact/index.html').length, 0, 'Contact must not emit indiscriminate Person schema');
assert.equal(jsonLd(enPrivacy, 'en/privacy/index.html').length, 0, 'Privacy must not emit indiscriminate Person schema');

assert.match(enHome, /href="\/en\/projects\/"/);
assert.match(noHome, /href="\/no\/prosjekter\/"/);
assert.doesNotMatch(enHome, /href="#(?:work|community|background|writing|contact)"/);
assert.match(enProjects, /aria-current="page"[^>]*>Projects</);
assert.match(noProjects, /aria-current="page"[^>]*>Prosjekter</);
assert.match(enProjects, /Portfolio projects/);
assert.match(enProjects, /Selected work that is live\/deployed, under development or completed with a documented result\./);
assert.match(enProjects, /Concept Workbench/);
assert.match(noProjects, /Porteføljeprosjekter/);
assert.match(noProjects, /Utvalgt arbeid som er publisert\/utgitt, under utvikling eller fullført med et dokumentert resultat\./);
assert.match(noProjects, /Konseptverksted/);
assert.doesNotMatch(enProjects, /Tools and software|Analysis and Decision-Making Support \(OSINT\)/);
assert.doesNotMatch(noProjects, /Verktøy og programvare|Analyse og Beslutningsstøtte \(OSINT\)/);
assert.equal((enProjects.match(/class="project-card"/g) ?? []).length, 31);
assert.equal((enProjects.match(/<details class="concept-domain"/g) ?? []).length, 5);
assert.equal((enProjects.match(/data-project-panel=/g) ?? []).length, 6);
assert.match(enProjects, /data-project-panel="active"/);
assert.equal((enProjects.match(/project-index-grid--portfolio project-index-grid--columns-3/g) ?? []).length, 2);
assert.equal((enProjects.match(/project-index-grid--portfolio project-index-grid--columns-2/g) ?? []).length, 0);
assert.match(enProjects, /data-portfolio-group="digital-tools-and-software"/);
assert.match(enProjects, /data-portfolio-group="community-events-and-physical-activity"/);
assert.match(enProjects, /data-concept-domain="analysis-and-decision-support"/);
assert.match(enProjects, /data-concept-domain="community-activity-and-field-tools"/);
assert.match(enProjects, /data-concept-domain="personal-productivity-and-utilities"/);
assert.match(enProjects, /data-concept-domain="reflection-and-journaling"/);
assert.match(enProjects, /data-concept-domain="creative-production"/);
assert.equal((enProjects.match(/project-index-grid--concept-domain project-index-grid--columns-3/g) ?? []).length, 4);
assert.equal((enProjects.match(/project-index-grid--concept-domain project-index-grid--columns-2/g) ?? []).length, 2);
assert.equal((enProjects.match(/project-index-grid--concept-domain project-index-grid--columns-1/g) ?? []).length, 1);
assert.match(enProjects, /data-project-panel="active" open/);
assert.match(enProjects, /data-concept-subgroup="information-intake-and-source-review"/);
assert.match(enProjects, /data-concept-subgroup="location-relationships-and-target-analysis"/);
assert.match(enProjects, /data-concept-subgroup="community-operations"/);
assert.match(enProjects, /data-concept-subgroup="leader-and-equipment-support"/);
assert.doesNotMatch(enProjects, /href="\/en\/projects\/polaris-events-and-scenarios\/"/);
assert.doesNotMatch(noProjects, /href="\/no\/prosjekter\/polaris-events-and-scenarios\/"/);
const activePortfolioPanel = enProjects.match(
  /<details\b[^>]*data-project-panel="active"[^>]*>[\s\S]*?<\/details>/
)?.[0] ?? '';
assert.equal((activePortfolioPanel.match(/<details\b/g) ?? []).length, 1, 'Portfolio groups must not add nested accordions');
const digitalPortfolioGroup = activePortfolioPanel.match(
  /<section\b[^>]*data-portfolio-group="digital-tools-and-software"[^>]*>[\s\S]*?<\/section>/
)?.[0] ?? '';
const communityPortfolioGroup = activePortfolioPanel.match(
  /<section\b[^>]*data-portfolio-group="community-events-and-physical-activity"[^>]*>[\s\S]*?<\/section>/
)?.[0] ?? '';
assert.match(digitalPortfolioGroup, /<h3[^>]*>Digital tools and software<\/h3>/);
assert.match(communityPortfolioGroup, /<h3[^>]*>Community, events and physical activity<\/h3>/);
assert.deepEqual(
  [
    ...new Set(
      [...digitalPortfolioGroup.matchAll(/href="\/en\/projects\/([^/]+)\/"/g)]
        .map((match) => match[1])
    )
  ],
  ['beredskap101', 'drawn-by-sound', 'gratitude-journal'],
  'Digital portfolio projects must render in locale-aware alphabetical order'
);

assert.deepEqual(
  [
    ...new Set(
      [...communityPortfolioGroup.matchAll(/href="\/en\/projects\/([^/]+)\/"/g)]
        .map((match) => match[1])
    )
  ],
  ['operation-enduring-valor', 'polaris-branding-products', 'polaris-performance-kit', 'polaris-rucking-crew', 'rucking-revolution'],
  'Community portfolio projects must render in locale-aware alphabetical order'
);
assert.match(enCase, /href="\/no\/prosjekter\/beredskap101\/"/);
assert.match(noCase, /href="\/en\/projects\/beredskap101\/"/);
assert.match(enDrawnBySound, /<h1>Drawn by Sound<\/h1>/);
assert.match(noDrawnBySound, /<h1>Drawn by Sound<\/h1>/);
assert.match(enSwipeClean, /<h1>SwipeClean<\/h1>/);
assert.match(noSwipeClean, /<h1>SwipeClean<\/h1>/);
assert.match(enPerformanceKit, /href="https:\/\/polarisperformancekit\.vercel\.app\/"/);
assert.match(noPerformanceKit, /Aktivt prosjekt/);
assert.match(enPolarisBranding, /<h1>Polaris — Branding &amp; physical products<\/h1>/);
assert.match(noPolarisBranding, /<h1>Polaris — Profilering og fysiske produkter<\/h1>/);
assert.match(noPolarisBranding, /href="\/en\/projects\/polaris-branding-products\/"/);
assert.equal((enPolarisBranding.match(/class="project-showcase-item"/g) ?? []).length, 5);
assert.match(enPolarisBranding, /From design to use/);
assert.match(enPolarisBranding, /neck-gaiter-production-sample\.webp/);
assert.match(enPolarisBranding, /wristbands-finished-run\.webp/);
assert.match(enPolarisBranding, /mobility-band-in-use\.webp/);
assert.match(enPolarisBranding, /massage-ball-detail\.webp/);
assert.match(enPolarisBranding, /media\/community\/loaner-rucks\.webp/);
assert.match(enEnduringValor, /<h1>Operation Enduring Valor<\/h1>/);
assert.match(noEnduringValor, /href="\/en\/projects\/operation-enduring-valor\/"/);
assert.match(enEnduringValor, /Completed project/);
assert.match(enEnduringValor, /Event and print design/);
assert.match(enGratitudeJournal, /<h1>Gratitude Journal<\/h1>/);
assert.match(noGratitudeJournal, /href="\/en\/projects\/gratitude-journal\/"/);
assert.match(enGratitudeJournal, /src="\/media\/projects\/gratitude-journal\.webp"/);
assert.match(enGratitudeJournal, /href="https:\/\/gratitude-journal-web\.vercel\.app\/"[^>]*>[\s\S]*?Open the free web journal/);
assert.match(enGratitudeJournal, /href="https:\/\/ruishinor\.gumroad\.com\/"[^>]*>[\s\S]*?View the downloadable versions/);
assert.match(noGratitudeJournal, /\u00c5pne den gratis nettjournalen/);
assert.match(noGratitudeJournal, /Se de nedlastbare versjonene/);
assert.doesNotMatch(enProjects + noProjects, /concept-workbench\/gratitude-journal\.webp/);
assert.match(enEnduringValor, /A completed design project for an 80 km ruck march, developed as a 14-page mission brief inspired by original Second World War documents\./);
assert.match(noEnduringValor, /Fullført prosjekt/);
assert.match(noEnduringValor, /Design for arrangement og trykksaker/);
assert.match(noEnduringValor, /Et fullført designprosjekt for en 80 km marsj med vekt, utviklet som et 14-siders oppdragshefte inspirert av originale dokumenter fra andre verdenskrig\./);
assert.doesNotMatch(enDrawnBySound + noDrawnBySound, /VibratoFlow/i);
assert.match(enCase, /data-history-back/);
const enCasePageTools = enCase.match(/<nav class="page-tools[^"]*"[\s\S]*?<\/nav>/)?.[0] ?? '';
assert.equal((enCasePageTools.match(/data-history-back/g) ?? []).length, 1);
assert.equal((enCasePageTools.match(/Back to all projects/g) ?? []).length, 1);
assert.equal((enCasePageTools.match(/href="\/en\/projects\/"/g) ?? []).length, 1);
assert.match(enCase, /property="og:image" content="https:\/\/holf\.services\/media\/projects\/beredskap101-workflow\.webp"/);
assert.match(
  enHome,
  /<img\b(?=[^>]*src="\/media\/projects\/beredskap101-workflow\.webp")(?=[^>]*data-media-presentation="crop")(?=[^>]*data-media-focal-point="50% 50%")[^>]*>/,
  'Beredskap101 home card must use its explicit focal crop'
);
assert.match(
  enProjects,
  /<img\b(?=[^>]*src="\/media\/projects\/beredskap101-workflow\.webp")(?=[^>]*data-media-presentation="crop")(?=[^>]*data-media-focal-point="50% 50%")[^>]*>/,
  'Beredskap101 project-index card must use its explicit focal crop'
);
assert.match(
  enCase,
  /<img\b(?=[^>]*src="\/media\/projects\/beredskap101-workflow\.webp")(?=[^>]*data-media-presentation="natural")[^>]*>/,
  'Beredskap101 detail image must preserve its natural composition'
);
assert.match(enPolarisEvents, /href="https:\/\/polarisruckingcrew\.com\/polaris-way\/"[^>]*>\s*Visit The Polaris Way event page ↗\s*<\/a>/);
assert.match(enPolarisEvents, /href="https:\/\/polarisruckingcrew\.com\/cact\/"[^>]*>\s*Visit the CACT event page ↗\s*<\/a>/);
assert.match(noPolarisEvents, /href="https:\/\/polarisruckingcrew\.com\/polaris-way\/"[^>]*>\s*Besøk arrangementssiden for The Polaris Way ↗\s*<\/a>/);
assert.match(noPolarisEvents, /href="https:\/\/polarisruckingcrew\.com\/cact\/"[^>]*>\s*Besøk arrangementssiden for CACT ↗\s*<\/a>/);
const renderedArticleCards = (enArticles.match(/class="article-card"/g) ?? []).length;
assert.equal(renderedArticleCards, writing.length, 'Article index must render every synchronized writing record');
for (const item of writing) {
  assert.ok(enArticles.includes(`href="${item.url}"`), `${item.title}: synchronized article URL is missing from the article index`);
  if (item.featuredImage) {
    assert.ok(enArticles.includes(item.featuredImage.src), `${item.title}: synchronized article image is missing from the article index`);
  }
}
for (const html of [enHome, noHome, enCase, noCase]) {
  assert.match(
    html,
    /<a\b(?=[^>]*class="[^"]*\bbutton-primary\b)(?=[^>]*href="mailto:info@holf\.services")[^>]*>/,
    'Expected a primary mailto button'
  );

  assert.doesNotMatch(
    html,
    /class="contact-band"/,
    'The removed contact band must not return'
  );
}
assert.match(enContact, /Consulting and project work/);
assert.match(noContact, /Konsulent- og prosjektarbeid/);
assert.match(enContact, /href="mailto:info@holf\.services"[^>]*>info@holf\.services<\/a>/);
assert.match(noContact, /href="mailto:info@holf\.services"[^>]*>info@holf\.services<\/a>/);
assert.doesNotMatch(enContact + noContact, /PUBLIC_CONTACT_EMAIL|business umbrella/i);
assert.match(enPrivacy, /Holf Services runs this portfolio site. It uses no analytics, advertising trackers or non-essential cookies, and it receives personal information only when you contact me. Below, you can see what the site and its service providers may handle./i);
assert.match(enPrivacy, /holf-theme/);
assert.match(enPrivacy, /info@holf\.services/);
assert.match(noPrivacy, /bruker ikke analyseverktøy, reklamesporing eller unødvendige informasjonskapsler/i);
assert.match(noPrivacy, /holf-theme/);
assert.match(noPrivacy, /info@holf\.services/);
assert.match(enHome, /<span>EN<\/span>/);
assert.match(noHome, /<span>NO<\/span>/);
assert.match(enHome, /data-mobile-drawer/);
assert.match(enHome, /data-media-presentation="natural"/);
assert.equal((enHome.match(/class="project-card"/g) ?? []).length, 0, 'Homepage must not render full featured project cards');
assert.equal((enHome.match(/data-media-presentation="crop"/g) ?? []).length, 6, 'Featured projects and preview cards must use explicit crops');
assert.equal((enProjects.match(/data-media-presentation="crop"/g) ?? []).length, 31, 'Every visible project-index card must use an explicit crop');
assert.equal((enHome.match(/data-featured-project=/g) ?? []).length, 4);
assert.match(enHome, /preview-project-mosaic preview-project-mosaic--columns-2/);
assert.doesNotMatch(enHome, /featured-projects-title/);
assert.doesNotMatch(enHome, /analysis-and-decision-tools|background-preview|preview-card-media-wide/);
assert.equal((enHome.match(/class="preview-card(?:\s|\")/g) ?? []).length, 3);
assert.match(enHome, /src="\/media\/community\/hjerterom\.webp"[^>]*data-media-presentation="crop"[^>]*data-media-focal-point="50% 35%"/);
assert.match(enHome, /src="\/media\/community\/cabin-reflection\.webp"[^>]*data-media-presentation="crop"[^>]*data-media-focal-point="50% 50%"/);
assert.ok(enHome.indexOf('preview-card--projects') > enHome.indexOf('copy.homePreviews') || enHome.indexOf('preview-card--projects') > enHome.indexOf('/media/community/hjerterom.webp'));

assert.match(enProjects, /Search projects/);
assert.match(noProjects, /Søk i prosjekter/);
assert.match(enProjects, /No projects match this search\./);
assert.doesNotMatch(enProjects, /href="\/en\/projects\/polaris-events-and-scenarios\/"/);
assert.match(enCommunity, /Events and shared experiences/);
assert.match(enCommunity, /Community development/);
assert.match(noCommunity, /Arrangementer og felles opplevelser/);
assert.match(noCommunity, /Fellesskapsutvikling/);
assert.equal((enCommunity.match(/data-community-item=/g) ?? []).length, 5);
assert.match(enCommunity, /src="\/media\/community\/cact\.webp"/);
assert.match(enCommunity, /Branding, products and participant items/);
assert.match(noCommunity, /Profilering, produkter og deltakermateriell/);
assert.match(enCommunity, /href="\/en\/projects\/polaris-branding-products\/"/);
assert.match(noCommunity, /href="\/no\/prosjekter\/polaris-branding-products\/"/);
assert.doesNotMatch(enCommunity, /<div class="item-meta">[^<]*<span>202[456]/);

assert.match(enHome, /href="\/favicon-holf-services\.svg"/);
assert.match(enHome, /href="\/favicon\.ico"/);
assert.match(enHome, /href="\/apple-touch-icon\.png"/);
assert.match(enHome, /src="\/media\/brand\/holf-services-mark-for-dark-background\.svg"/);
assert.match(enHome, /src="\/media\/brand\/holf-services-mark-for-light-background\.svg"/);
assert.match(enHome, /src="\/media\/brand\/holf-services-logo-for-dark-background\.svg"/);
assert.match(enHome, /src="\/media\/brand\/holf-services-logo-for-light-background\.svg"/);
assert.doesNotMatch(enPolarisEvents + noPolarisEvents, /class="status-pill"/);
assert.match(enPolarisEvents, /Event pages/);
assert.match(noPolarisEvents, /Arrangementssider/);
assert.match(noPolarisEvents, /<h1>Polaris-arrangementer og scenarioer<\/h1>/);
assert.match(noPolarisEvents, /Løsningen/);
assert.equal(manifest.icons[0].src, '/favicon-holf-services.svg');
assert.ok(manifest.icons.some((icon) => icon.src === '/icon-192.png'));
assert.ok(manifest.icons.some((icon) => icon.src === '/icon-512.png'));

const sitemap = await readFile(join(dist, 'sitemap-index.xml'), 'utf8');
const robots = await readFile(join(dist, 'robots.txt'), 'utf8');
assert.match(sitemap, /https:\/\/holf\.services\/sitemap-0\.xml/);
assert.match(robots, /User-agent:\s*\*/i);
assert.match(robots, /Sitemap:\s*https:\/\/holf\.services\/sitemap-index\.xml/i);

console.log(`Static-output validation passed: ${htmlFiles.length} HTML pages.`);
