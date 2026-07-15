import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const htmlFiles = [];

async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collect(path);
    else if (extname(entry.name) === '.html') htmlFiles.push(path);
  }
}
await collect(dist);

assert.ok(htmlFiles.length >= 36, `Expected at least 36 HTML pages, found ${htmlFiles.length}`);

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
  assert.match(html, /<meta name="description" content="[^"]+"/, `${name}: missing description`);
  assert.match(html, /<link rel="canonical" href="https:\/\/holf\.services\//, `${name}: missing canonical URL`);
  if (name !== 'index.html') {
    assert.match(html, /data-default-theme="dark"/, `${name}: missing common theme default`);
  }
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
const enDrawnBySound = await readFile(join(dist, 'en/projects/drawn-by-sound/index.html'), 'utf8');
const noDrawnBySound = await readFile(join(dist, 'no/prosjekter/drawn-by-sound/index.html'), 'utf8');
const enArticles = await readFile(join(dist, 'en/articles/index.html'), 'utf8');
const enContact = await readFile(join(dist, 'en/contact/index.html'), 'utf8');
const noContact = await readFile(join(dist, 'no/kontakt/index.html'), 'utf8');

assert.match(enHome, /<title>Alexander Holf — Tools, projects and community work<\/title>/);
assert.match(noHome, /<title>Alexander Holf — Verktøy, prosjekter og fellesskapsarbeid<\/title>/);
assert.match(enHome, /<meta name="description" content="Alexander Holf develops digital tools,[^"]+"/);
assert.match(noHome, /<meta name="description" content="Alexander Holf utvikler digitale verktøy,[^"]+"/);

assert.match(enHome, /href="\/en\/projects\/"/);
assert.match(noHome, /href="\/no\/prosjekter\/"/);
assert.doesNotMatch(enHome, /href="#(?:work|community|background|writing|contact)"/);
assert.match(enProjects, /aria-current="page"[^>]*>Projects</);
assert.match(noProjects, /aria-current="page"[^>]*>Prosjekter</);
assert.match(enProjects, /Active work and communities/);
assert.match(enProjects, /Tools and software/);
assert.match(enProjects, /Concepts and experiments/);
assert.match(noProjects, /Aktivt arbeid og fellesskap/);
assert.match(noProjects, /Verktøy og programvare/);
assert.match(noProjects, /Konsepter og eksperimenter/);
assert.equal((enProjects.match(/class="project-card"/g) ?? []).length, 10);
assert.match(enCase, /href="\/no\/prosjekter\/beredskap101\/"/);
assert.match(noCase, /href="\/en\/projects\/beredskap101\/"/);
assert.match(enDrawnBySound, /<h1>Drawn by Sound<\/h1>/);
assert.match(noDrawnBySound, /<h1>Drawn by Sound<\/h1>/);
assert.doesNotMatch(enDrawnBySound + noDrawnBySound, /VibratoFlow/i);
assert.match(enCase, /data-history-back/);
const enCasePageTools = enCase.match(/<nav class="page-tools[^"]*"[\s\S]*?<\/nav>/)?.[0] ?? '';
assert.equal((enCasePageTools.match(/data-history-back/g) ?? []).length, 1);
assert.equal((enCasePageTools.match(/Back to all projects/g) ?? []).length, 1);
assert.equal((enCasePageTools.match(/href="\/en\/projects\/"/g) ?? []).length, 1);
assert.match(enCase, /property="og:image" content="https:\/\/holf\.services\/media\/projects\/beredskap101\.webp"/);
assert.match(enArticles, /class="article-card-media"/);
assert.match(enArticles, /media\/articles\/some-things-are-heavier-than-a-rucksack\.png/);
assert.match(enArticles, /media\/articles\/what-i-mean-when-i-say-tie-your-shoes\.png/);
assert.match(enArticles, /media\/articles\/urban-rucking-the-city-already-is-your-trail\.png/);
for (const html of [enHome, noHome, enCase, noCase]) {
  assert.match(html, /href="mailto:info@holf\.services"[^>]*>info@holf\.services<\/a>/);
  assert.match(html, /class="contact-band"/);
}
assert.match(enContact, /Consulting or project work/);
assert.match(noContact, /Konsulent- eller prosjektarbeid/);
assert.match(enContact, /href="mailto:info@holf\.services"[^>]*>info@holf\.services<\/a>/);
assert.match(noContact, /href="mailto:info@holf\.services"[^>]*>info@holf\.services<\/a>/);
assert.doesNotMatch(enContact + noContact, /PUBLIC_CONTACT_EMAIL|business umbrella/i);
assert.match(enHome, /<span>EN<\/span>/);
assert.match(noHome, /<span>NO<\/span>/);
assert.match(enHome, /data-mobile-drawer/);
assert.match(enHome, /data-media-presentation="natural"/);
assert.doesNotMatch(enHome, /data-media-presentation="crop"/);

await readFile(join(dist, 'sitemap-index.xml'), 'utf8');
await readFile(join(dist, 'robots.txt'), 'utf8');

console.log(`Static-output validation passed: ${htmlFiles.length} HTML pages.`);
