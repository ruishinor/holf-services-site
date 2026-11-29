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
const projects = JSON.parse(await readFile(join(root, 'src/content/projects.json'), 'utf8'));
const portfolioGroups = JSON.parse(await readFile(join(root, 'src/content/portfolio-groups.json'), 'utf8'));
const projectDomains = JSON.parse(await readFile(join(root, 'src/content/project-domains.json'), 'utf8'));
const community = JSON.parse(await readFile(join(root, 'src/content/community.json'), 'utf8'));
const communitySections = JSON.parse(await readFile(join(root, 'src/content/community-sections.json'), 'utf8'));
const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
const configuredPortfolioSlugs = portfolioGroups.flatMap((group) => group.projects);
const configuredConceptSlugs = projectDomains.flatMap((domain) =>
  domain.subgroups ? domain.subgroups.flatMap((subgroup) => subgroup.projects) : (domain.projects ?? [])
);
const renderedProjectSlugs = [...new Set([...configuredPortfolioSlugs, ...configuredConceptSlugs])];
const featuredProjectCount = projects.filter((project) => project.featured).length;
const englishTitle = (project) => project.displayTitle?.en ?? project.title;
const englishCollator = new Intl.Collator('en-GB', { sensitivity: 'base', numeric: true });
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

const fixedHtmlRoutes = [
  '404.html',
  'index.html',
  'en/index.html',
  'en/articles/index.html',
  'en/background/index.html',
  'en/community/index.html',
  'en/contact/index.html',
  'en/privacy/index.html',
  'en/projects/index.html',
  'no/index.html',
  'no/artikler/index.html',
  'no/bakgrunn/index.html',
  'no/fellesskap/index.html',
  'no/kontakt/index.html',
  'no/personvern/index.html',
  'no/prosjekter/index.html',
  'en/simpleutility/index.html',
  'no/simpleutility/index.html',
  'en/simpleutility/powershell/index.html',
  'no/simpleutility/powershell/index.html',
  'utilities/diagramstudio/index.html',
  'utilities/diagramstudio/en/index.html',
  'utilities/simpleutility/interactive-checklist/index.html',
  'utilities/simpleutility/release-report-v1-5/index.html',
  'utilities/simpleutility/diagram-studio-v1-5/index.html',
  'utilities/simpleutility/visual-report-kit/index.html',
  'utilities/simpleutility/github-profile-card-generator/index.html'
];
const expectedHtmlRoutes = [
  ...fixedHtmlRoutes,
  ...projects.flatMap((project) => [
    `en/projects/${project.slug}/index.html`,
    `no/prosjekter/${project.slug}/index.html`
  ])
].sort();
const actualHtmlRoutes = htmlFiles.map((path) => relative(dist, path).replaceAll('\\', '/')).sort();
assert.deepEqual(
  actualHtmlRoutes,
  expectedHtmlRoutes,
  'Generated HTML route inventory must match fixed site routes plus both localized routes for every configured project'
);

for (const project of projects) {
  await access(join(dist, 'en', 'projects', project.slug, 'index.html'));
  await access(join(dist, 'no', 'prosjekter', project.slug, 'index.html'));
}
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

  if (name.startsWith('utilities/simpleutility/')) {
    const slug = name.split('/')[2];
    assert.ok(['interactive-checklist','release-report-v1-5','diagram-studio-v1-5','visual-report-kit','github-profile-card-generator'].includes(slug), name);
    const policy = attribute(html, /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i, name + ': missing utility CSP').replaceAll('&#x27;', "'");
    assert.match(policy, /default-src 'none'/);
    if (slug === 'github-profile-card-generator') assert.match(policy, /connect-src https:\/\/api\.github\.com https:\/\/avatars\.githubusercontent\.com;/);
    else assert.match(policy, /connect-src 'none'/);
    assert.match(policy, /object-src 'none'/);
    assert.match(policy, /base-uri 'none'/);
    assert.match(policy, /form-action 'none'/);
    const scripts = policy.match(/(?:^|;\s*)script-src ([^;]+)/)?.[1];
    assert.ok(scripts && /^(?:'sha256-[A-Za-z0-9+/=]+'\s*)+$/.test(scripts), name + ': script policy must be hash-only');
    assert.doesNotMatch(policy, /unsafe-eval/);
    assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+rel="stylesheet"[^>]+href="https?:\/\//i);
    const declared = new Set([...scripts.matchAll(/'sha256-([^']+)'/g)].map(m=>m[1]));
    for (const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
      assert.ok(declared.has(createHash('sha256').update(match[1],'utf8').digest('base64')), name + ': inline script hash mismatch');
    }
    assert.match(html, /Developed by Holf Services/);
    const license = await readFile(join(dist,'utilities','simpleutility',slug,'LICENSE.txt'),'utf8');
    assert.match(license, /Non-Commercial Software License/i);
    const zip = await readFile(join(dist,'utilities','simpleutility',slug,'download.zip'));
    assert.equal(zip.subarray(0,4).toString('hex'),'504b0304');
    continue;
  }

  if (name.startsWith('utilities/diagramstudio/')) {
    assert.match(html, /<title>Diagramstudio/);
    assert.match(html, /class="site-header"/);
    assert.match(html, /class="site-footer/);
    assert.match(html, /data-language-menu/);
    assert.match(html, /data-mobile-drawer/);
    assert.match(html, /favicon-holf-services\.svg/);
    assert.match(html, /id="generate"/);
    assert.match(html, /utilities\/diagramstudio\/app\.js/);
    assert.doesNotMatch(html, /Utvidet MVP|Reverse engineering|Avgrensning/);
    if (name.includes('/en/')) assert.match(html, /lang="en"/);
    else assert.match(html, /lang="nb"/);
    for (const item of ['app.js','extensions.js','manifest.webmanifest','service-worker.js'])
      await access(join(dist,'utilities','diagramstudio',item));
    // Check the Astro page policy; the previous special-case skipped it entirely.
    const utilityCsp = attribute(html, /<meta http-equiv="content-security-policy" content="([^"]+)"/, `${name}: missing CSP`);
    assert.match(utilityCsp, /worker-src 'self'/, `${name}: same-origin utility service worker must be allowed`);
    assert.match(utilityCsp, /img-src 'self' data:/, `${name}: SVG rasterization needs data: images`);
    assert.doesNotMatch(utilityCsp, /unsafe-inline|unsafe-eval/, `${name}: CSP must not allow unsafe inline code`);
    continue;
  }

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

// ProgressPal is an access-request-only portfolio entry in both languages.
const accessOnlyProject = projects.find(project => project.slug === 'progresspal');
assert.ok(accessOnlyProject);
assert.equal(accessOnlyProject.url, '');
assert.equal(accessOnlyProject.links, undefined);
for (const [route, label] of [
  ['en/projects/progresspal/index.html', 'Request access'],
  ['no/prosjekter/progresspal/index.html', 'Be om tilgang']
]) {
  const html = await readFile(join(dist, route), 'utf8');
  const actions = html.match(/<div class="project-detail-action-links">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(actions, route + ': missing access-request actions');
  assert.equal((actions.match(/<a\b/g) ?? []).length, 1, route + ': must expose only the access-request action');
  assert.match(actions, /href="mailto:[^"?]+\?subject=[^"&]+&(?:amp;)?body=[^"]+"/);
  assert.ok(actions.includes(label), route + ': missing localized access-request label');
  assert.doesNotMatch(actions, /href="https?:\/\//);
}


for (const [label, html] of Object.entries({ enHome, noHome, enProjects, noProjects })) {
  assert.match(html, /data-github-activity/, `${label}: missing GitHub activity section`);
  assert.match(html, /https:\/\/github\.com\/ruishinor/, `${label}: missing GitHub profile link`);
}
for (const [label, html] of Object.entries({ enProjects, noProjects })) {
  const support = html.indexOf('data-projects-support');
  const utility = html.indexOf('utility-card--featured', support);
  const activity = html.indexOf('data-github-activity', support);
  const search = html.indexOf('data-project-search', support);
  assert.ok(support > 0, `${label}: missing shared supporting section`);
  const category = html.indexOf('data-project-category-picker', support);
  assert.ok(utility > support && activity > utility && category > activity && search > category, `${label}: support cards must precede category and search controls in reading order`);
  assert.match(html.slice(support, activity), /data-utility-count/);
  assert.match(html.slice(support, activity + 60), /github-activity--compact/, `${label}: missing compact GitHub activity variant`);
  assert.equal(html.match(/data-github-activity/g)?.length, 1, `${label}: GitHub activity must be rendered exactly once`);
}
for (const [locale, projectsHtml, toolHref] of [
  ['en', enProjects, '/utilities/diagramstudio/en/'],
  ['no', noProjects, '/utilities/diagramstudio/']
]) {
  const hubHref = `/${locale}/simpleutility/`;
  const hub = await readFile(join(dist, locale, 'simpleutility/index.html'), 'utf8');
  assert.ok(projectsHtml.includes(`href="${hubHref}"`));
  assert.ok(!projectsHtml.includes(`href="${toolHref}"`));
  assert.match(hub, /<h1>SimpleUtility<\/h1>/);
  assert.ok(hub.includes(`href="${toolHref}"`));
  for (const slug of ['interactive-checklist','release-report-v1-5','diagram-studio-v1-5','visual-report-kit','github-profile-card-generator']) {
    const base = '/utilities/simpleutility/' + slug + '/';
    assert.ok(hub.includes('href="' + base + '"'), locale + ': missing tool ' + slug);
    assert.ok(hub.includes('href="' + base + 'download.zip"'), locale + ': missing download ' + slug);
    assert.ok(hub.includes('href="' + base + 'LICENSE.txt"'), locale + ': missing license ' + slug);
  }
  assert.ok(hub.includes(`href="/${locale === 'en' ? 'no' : 'en'}/simpleutility/"`));
}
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

for (const project of projects) {
  const enDetail = await readFile(join(dist, 'en/projects', project.slug, 'index.html'), 'utf8');
  const noDetail = await readFile(join(dist, 'no/prosjekter', project.slug, 'index.html'), 'utf8');
  assert.ok(enDetail.includes(`src="${project.image}"`), `${project.slug}: English detail page must render the configured image`);
  assert.ok(noDetail.includes(`src="${project.image}"`), `${project.slug}: Norwegian detail page must render the configured image`);
  assert.ok(enDetail.includes(`href="/no/prosjekter/${project.slug}/"`), `${project.slug}: English detail page must link to Norwegian route`);
  assert.ok(noDetail.includes(`href="/en/projects/${project.slug}/"`), `${project.slug}: Norwegian detail page must link to English route`);
  if (project.url) {
    assert.ok(enDetail.includes(`href="${project.url}"`), `${project.slug}: English detail page is missing configured project URL`);
    assert.ok(noDetail.includes(`href="${project.url}"`), `${project.slug}: Norwegian detail page is missing configured project URL`);
  }
  for (const link of project.links ?? []) {
    assert.ok(enDetail.includes(`href="${link.url}"`), `${project.slug}: English detail page is missing configured external action`);
    assert.ok(noDetail.includes(`href="${link.url}"`), `${project.slug}: Norwegian detail page is missing configured external action`);
  }
}

await assert.rejects(access(join(dist, 'en/projects/analysis-and-decision-tools/index.html')));
await assert.rejects(access(join(dist, 'no/prosjekter/analysis-and-decision-tools/index.html')));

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
assert.match(enProjects, /<a\b(?=[^>]*href="\/en\/projects\/")(?=[^>]*aria-current="page")[^>]*>/);
assert.match(noProjects, /<a\b(?=[^>]*href="\/no\/prosjekter\/")(?=[^>]*aria-current="page")[^>]*>/);
assert.match(enProjects, /data-project-search/);
assert.match(noProjects, /data-project-search/);
assert.doesNotMatch(enProjects, /Tools and software|Analysis and Decision-Making Support \(OSINT\)/);
assert.doesNotMatch(noProjects, /Verktøy og programvare|Analyse og Beslutningsstøtte \(OSINT\)/);
assert.equal(
  (enProjects.match(/class="project-card"/g) ?? []).length,
  renderedProjectSlugs.length,
  'Project index must render every project assigned through portfolio groups or concept domains exactly once'
);
assert.equal((enProjects.match(/<details class="concept-domain"/g) ?? []).length, projectDomains.length);
assert.equal((enProjects.match(/data-project-panel=/g) ?? []).length, projectDomains.length + 1);
assert.match(enProjects, /data-project-panel="active"/);
assert.equal(
  (enProjects.match(/project-index-grid--portfolio project-index-grid--columns-3/g) ?? []).length,
  portfolioGroups.length,
  'Every portfolio group must use the portfolio desktop grid contract'
);
assert.equal((enProjects.match(/project-index-grid--portfolio project-index-grid--columns-2/g) ?? []).length, 0);
for (const group of portfolioGroups) {
  assert.match(enProjects, new RegExp(`data-portfolio-group="${escapeRegExp(group.id)}"`));
}
for (const domain of projectDomains) {
  assert.match(enProjects, new RegExp(`data-concept-domain="${escapeRegExp(domain.id)}"`));
  for (const subgroup of domain.subgroups ?? []) {
    assert.match(enProjects, new RegExp(`data-concept-subgroup="${escapeRegExp(subgroup.id)}"`));
  }
}
const expectedConceptGridCount = projectDomains.reduce(
  (count, domain) => count + (domain.subgroups?.length ?? 1),
  0
);
assert.equal(
  (enProjects.match(/project-index-grid--concept-domain/g) ?? []).length,
  expectedConceptGridCount,
  'Every configured concept domain/subgroup must render one concept grid'
);
assert.doesNotMatch(
  enProjects,
  /project-index-grid--concept-domain[^"]*project-index-grid--columns-(?:0|[4-9]|[1-9]\d+)/,
  'Concept grids must remain within the supported one-to-three-column range'
);
assert.match(enProjects, /data-project-panel="active" open/);
assert.doesNotMatch(enProjects, /href="\/en\/projects\/polaris-events-and-scenarios\/"/);
assert.doesNotMatch(noProjects, /href="\/no\/prosjekter\/polaris-events-and-scenarios\/"/);
const activePortfolioPanel = enProjects.match(
  /<details\b[^>]*data-project-panel="active"[^>]*>[\s\S]*?<\/details>/
)?.[0] ?? '';
assert.equal((activePortfolioPanel.match(/<details\b/g) ?? []).length, 1, 'Portfolio groups must not add nested accordions');
for (const group of portfolioGroups) {
  const section = activePortfolioPanel.match(
    new RegExp(`<section\\b[^>]*data-portfolio-group="${escapeRegExp(group.id)}"[^>]*>[\\s\\S]*?<\\/section>`)
  )?.[0] ?? '';
  assert.ok(section, `${group.id}: configured portfolio group did not render`);
  const renderedSlugs = [
    ...new Set([...section.matchAll(/href="\/en\/projects\/([^/]+)\/"/g)].map((match) => match[1]))
  ];
  const expectedSlugs = [...group.projects].sort((left, right) =>
    englishCollator.compare(englishTitle(projectBySlug.get(left)), englishTitle(projectBySlug.get(right)))
  );
  assert.deepEqual(renderedSlugs, expectedSlugs, `${group.id}: projects must render in locale-aware alphabetical order`);
}
assert.match(enCase, /href="\/no\/prosjekter\/beredskap101\/"/);
assert.match(noCase, /href="\/en\/projects\/beredskap101\/"/);
assert.match(enPerformanceKit, /href="https:\/\/polarisperformancekit\.vercel\.app\/"/);
assert.match(noPolarisBranding, /href="\/en\/projects\/polaris-branding-products\/"/);
assert.equal((enPolarisBranding.match(/class="project-showcase-item"/g) ?? []).length, 5);
assert.match(enPolarisBranding, /neck-gaiter-production-sample\.webp/);
assert.match(enPolarisBranding, /wristbands-finished-run\.webp/);
assert.match(enPolarisBranding, /mobility-band-in-use\.webp/);
assert.match(enPolarisBranding, /massage-ball-detail\.webp/);
assert.match(enPolarisBranding, /media\/community\/loaner-rucks\.webp/);
assert.match(noEnduringValor, /href="\/en\/projects\/operation-enduring-valor\/"/);
assert.match(noGratitudeJournal, /href="\/en\/projects\/gratitude-journal\/"/);
assert.match(enGratitudeJournal, /src="\/media\/projects\/gratitude-journal\.webp"/);
assert.doesNotMatch(enProjects + noProjects, /concept-workbench\/gratitude-journal\.webp/);
assert.doesNotMatch(enDrawnBySound + noDrawnBySound, /VibratoFlow/i);
assert.match(enCase, /data-history-back/);
const enCasePageTools = enCase.match(/<nav class="page-tools[^"]*"[\s\S]*?<\/nav>/)?.[0] ?? '';
assert.equal((enCasePageTools.match(/data-history-back/g) ?? []).length, 1);
assert.equal((enCasePageTools.match(/href="\/en\/projects\/"/g) ?? []).length, 1);
assert.match(enCase, /property="og:image" content="https:\/\/holf\.services\/media\/projects\/beredskap101-workflow\.webp"/);
for (const project of projects.filter(item => item.featured)) {
  const image = escapeRegExp(project.image);
  const focal = escapeRegExp(project.imageDisplay.card.focalPoint);
  const crop = new RegExp(`<img\\b(?=[^>]*src="${image}")(?=[^>]*data-media-presentation="crop")(?=[^>]*data-media-focal-point="${focal}")[^>]*>`);
  for (const [locale, html] of [['en', enHome], ['no', noHome]]) {
    assert.match(html, crop, `${locale}: ${project.slug} featured image must use its explicit focal crop`);
  }
}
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
assert.match(enContact, /href="mailto:info@holf\.services"/);
assert.match(noContact, /href="mailto:info@holf\.services"/);
assert.doesNotMatch(enContact + noContact, /PUBLIC_CONTACT_EMAIL|business umbrella/i);
assert.match(enPrivacy, /holf-theme/);
assert.match(enPrivacy, /info@holf\.services/);
assert.match(noPrivacy, /holf-theme/);
assert.match(noPrivacy, /info@holf\.services/);
assert.match(enHome, /<span>EN<\/span>/);
assert.match(noHome, /<span>NO<\/span>/);
assert.match(enHome, /data-mobile-drawer/);
assert.match(enHome, /data-media-presentation="natural"/);
assert.equal((enHome.match(/class="project-card"/g) ?? []).length, 0, 'Homepage must not render full featured project cards');
assert.equal((enHome.match(/data-media-presentation="crop"/g) ?? []).length, featuredProjectCount + 2, 'Featured projects and the two preview cards must use explicit crops');
assert.equal((enProjects.match(/data-media-presentation="crop"/g) ?? []).length, renderedProjectSlugs.length, 'Every rendered project-index card must use an explicit crop');
assert.equal((enHome.match(/data-featured-project=/g) ?? []).length, featuredProjectCount);
assert.match(enHome, /preview-project-mosaic preview-project-mosaic--columns-2/);
assert.doesNotMatch(enHome, /featured-projects-title/);
assert.doesNotMatch(enHome, /analysis-and-decision-tools|background-preview|preview-card-media-wide/);
assert.equal((enHome.match(/class="preview-card(?:\s|\")/g) ?? []).length, 3);
assert.match(enHome, /src="\/media\/community\/hjerterom\.webp"[^>]*data-media-presentation="crop"[^>]*data-media-focal-point="50% 35%"/);
assert.match(enHome, /src="\/media\/community\/cabin-reflection\.webp"[^>]*data-media-presentation="crop"[^>]*data-media-focal-point="50% 50%"/);
assert.ok(enHome.indexOf('preview-card--projects') > enHome.indexOf('copy.homePreviews') || enHome.indexOf('preview-card--projects') > enHome.indexOf('/media/community/hjerterom.webp'));

assert.match(enProjects, /data-project-search-input/);
assert.match(noProjects, /data-project-search-input/);
assert.match(enProjects, /data-project-search-status/);
assert.match(noProjects, /data-project-search-status/);
assert.doesNotMatch(enProjects, /href="\/en\/projects\/polaris-events-and-scenarios\/"/);
assert.equal((enCommunity.match(/data-community-item=/g) ?? []).length, community.length);
assert.equal((noCommunity.match(/data-community-item=/g) ?? []).length, community.length);
for (const section of communitySections) {
  assert.match(enCommunity, new RegExp(`data-community-section="${escapeRegExp(section.id)}"`));
  assert.match(noCommunity, new RegExp(`data-community-section="${escapeRegExp(section.id)}"`));
}
for (const item of community) {
  assert.match(enCommunity, new RegExp(`data-community-item="${escapeRegExp(item.id)}"`));
  assert.match(noCommunity, new RegExp(`data-community-item="${escapeRegExp(item.id)}"`));
}
assert.match(enCommunity, /src="\/media\/community\/cact\.webp"/);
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
assert.equal(manifest.icons[0].src, '/favicon-holf-services.svg');
assert.ok(manifest.icons.some((icon) => icon.src === '/icon-192.png'));
assert.ok(manifest.icons.some((icon) => icon.src === '/icon-512.png'));

const sitemap = await readFile(join(dist, 'sitemap-index.xml'), 'utf8');
const robots = await readFile(join(dist, 'robots.txt'), 'utf8');
assert.match(sitemap, /https:\/\/holf\.services\/sitemap-0\.xml/);
assert.match(robots, /User-agent:\s*\*/i);
assert.match(robots, /Sitemap:\s*https:\/\/holf\.services\/sitemap-index\.xml/i);

console.log(`Static-output validation passed: ${htmlFiles.length} HTML pages.`);
