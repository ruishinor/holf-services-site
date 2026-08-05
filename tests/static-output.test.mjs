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

assert.equal(htmlFiles.length, 76, `Expected exactly 76 HTML pages, found ${htmlFiles.length}`);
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
  assert.doesNotMatch(html.toLowerCase(), /review before launch|review this notice|add a kit|legg inn en kit|placeholder|plassholder|lorem ipsum/, `${name}: internal or placeholder copy`);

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
assert.match(enProjects, /Active projects/);
assert.match(enProjects, /Concept Workbench/);
assert.match(noProjects, /Aktive prosjekter/);
assert.match(noProjects, /Konseptverksted/);
assert.doesNotMatch(enProjects, /Tools and software|Analysis and Decision-Making Support \(OSINT\)/);
assert.doesNotMatch(noProjects, /Verktøy og programvare|Analyse og Beslutningsstøtte \(OSINT\)/);
assert.equal((enProjects.match(/class="project-card"/g) ?? []).length, 29);
assert.equal((enProjects.match(/<details class="concept-domain"/g) ?? []).length, 5);
assert.equal((enProjects.match(/data-project-panel=/g) ?? []).length, 6);
assert.match(enProjects, /data-project-panel="active"/);
assert.match(enProjects, /project-index-grid--active project-index-grid--columns-2/);
assert.match(enProjects, /data-concept-domain="analysis-and-decision-support"/);
assert.match(enProjects, /data-concept-domain="community-activity-and-field-tools"/);
assert.match(enProjects, /data-concept-domain="personal-productivity-and-utilities"/);
assert.match(enProjects, /data-concept-domain="reflection-and-journaling"/);
assert.match(enProjects, /data-concept-domain="creative-production"/);
assert.equal((enProjects.match(/project-index-grid--concept-domain project-index-grid--columns-3/g) ?? []).length, 3);
assert.equal((enProjects.match(/project-index-grid--concept-domain project-index-grid--columns-2/g) ?? []).length, 2);
assert.doesNotMatch(enProjects, /<details\b[^>]*data-project-panel[^>]*\sopen(?:\s|>)/);
assert.doesNotMatch(enProjects, /href="\/en\/projects\/polaris-events-and-scenarios\/"/);
assert.doesNotMatch(noProjects, /href="\/no\/prosjekter\/polaris-events-and-scenarios\/"/);
assert.match(enCase, /href="\/no\/prosjekter\/beredskap101\/"/);
assert.match(noCase, /href="\/en\/projects\/beredskap101\/"/);
assert.match(enDrawnBySound, /<h1>Drawn by Sound<\/h1>/);
assert.match(noDrawnBySound, /<h1>Drawn by Sound<\/h1>/);
assert.match(enSwipeClean, /<h1>SwipeClean<\/h1>/);
assert.match(noSwipeClean, /<h1>SwipeClean<\/h1>/);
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
assert.match(enArticles, /class="article-card-media"/);
assert.match(enArticles, /media\/articles\/some-things-are-heavier-than-a-rucksack\.png/);
assert.match(enArticles, /media\/articles\/what-i-mean-when-i-say-tie-your-shoes\.png/);
assert.match(enArticles, /media\/articles\/urban-rucking-the-city-already-is-your-trail\.png/);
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
assert.equal((enHome.match(/class="project-card"/g) ?? []).length, 4, 'Homepage must retain four featured projects');
assert.equal((enHome.match(/data-media-presentation="crop"/g) ?? []).length, 6, 'Featured projects and preview cards must use explicit crops');
assert.equal((enProjects.match(/data-media-presentation="crop"/g) ?? []).length, 29, 'Every visible project-index card must use an explicit crop');
assert.match(enHome, /href="\/en\/projects\/drawn-by-sound\/"/);
assert.doesNotMatch(enHome, /analysis-and-decision-tools|background-preview|preview-card-media-wide/);
assert.equal((enHome.match(/class="preview-card"/g) ?? []).length, 2);
assert.match(enHome, /src="\/media\/community\/polaris-sunset\.webp"[^>]*data-media-presentation="crop"[^>]*data-media-focal-point="50% 35%"/);
assert.match(enHome, /src="\/media\/community\/cabin-reflection\.webp"[^>]*data-media-presentation="crop"[^>]*data-media-focal-point="50% 50%"/);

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
