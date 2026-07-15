import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const deployment = process.argv[2];
assert.ok(deployment, 'Usage: npm run preview:verify -- <deployment-id-or-url>');
assert.match(deployment, /^(?:dpl_[A-Za-z0-9]+|https:\/\/[A-Za-z0-9.-]+\.vercel\.app)$/, 'Invalid Vercel deployment identifier');

function commandForPlatform(args) {
  if (process.platform !== 'win32') return { command: 'vercel', args };
  return {
    command: process.env.ComSpec ?? 'cmd.exe',
    args: ['/d', '/c', 'vercel', ...args]
  };
}

function request(path) {
  const vercelArgs = [
    'curl', path, '--deployment', deployment, '--',
    '--silent', '--show-error', '--include', '--max-redirs', '0'
  ];
  const invocation = commandForPlatform(vercelArgs);
  const result = spawnSync(invocation.command, invocation.args, {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${path}: vercel curl failed\n${result.stderr}`);
  const boundary = result.stdout.search(/\r?\n\r?\n/);
  assert.ok(boundary >= 0, `${path}: response headers were not returned`);
  const separator = result.stdout.match(/\r?\n\r?\n/)?.[0] ?? '\n\n';
  const headerText = result.stdout.slice(0, boundary);
  const body = result.stdout.slice(boundary + separator.length);
  const status = Number(headerText.match(/^HTTP\/\S+\s+(\d{3})/i)?.[1]);
  const headers = new Map();
  for (const line of headerText.split(/\r?\n/).slice(1)) {
    const index = line.indexOf(':');
    if (index > 0) headers.set(line.slice(0, index).toLowerCase(), line.slice(index + 1).trim());
  }
  return { status, headers, body };
}

const pages = ['/en/', '/no/', '/en/projects/', '/no/prosjekter/', '/en/contact/', '/no/kontakt/', '/en/privacy/', '/no/personvern/'];
for (const path of pages) {
  const response = request(path);
  assert.equal(response.status, 200, `${path}: expected HTTP 200, received ${response.status}`);
  assert.match(response.body, /<title>[^<]+<\/title>/, `${path}: missing title`);
  assert.match(response.body, /<meta name="description" content="[^"]+"/, `${path}: missing description`);
  assert.match(response.body, /<link rel="canonical" href="https:\/\/holf\.services\//, `${path}: missing production canonical`);
  assert.match(response.body, /<link rel="alternate" hreflang="(?:en|nb)" href="https:\/\/holf\.services\//, `${path}: missing language alternate`);
  assert.match(response.body, /<meta property="og:title" content="[^"]+"/, `${path}: missing Open Graph title`);
  const metaCsp = response.body.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1] ?? '';
  assert.match(metaCsp, /script-src 'self' 'sha256-/, `${path}: missing hashed script policy`);
  assert.doesNotMatch(metaCsp, /unsafe-inline|unsafe-eval/, `${path}: unsafe inline execution remains`);
}

const home = request('/en/');
const requiredHeaders = {
  'x-content-type-options': /^nosniff$/,
  'referrer-policy': /^strict-origin-when-cross-origin$/,
  'permissions-policy': /camera=\(\).*microphone=\(\).*geolocation=\(\)/,
  'strict-transport-security': /max-age=31536000/i,
  'content-security-policy': /frame-ancestors 'none'/
};
for (const [name, pattern] of Object.entries(requiredHeaders)) {
  assert.match(home.headers.get(name) ?? '', pattern, `Preview header ${name} is missing or incorrect`);
}
assert.doesNotMatch(home.headers.get('content-security-policy') ?? '', /unsafe-inline|unsafe-eval|\*/, 'Preview CSP header is broader than required');
assert.equal(home.headers.get('x-robots-tag'), 'noindex', 'Protected preview should remain noindex');

for (const [source, destination] of [
  ['/en/projects/vibratoflow/', '/en/projects/drawn-by-sound/'],
  ['/no/prosjekter/vibratoflow/', '/no/prosjekter/drawn-by-sound/'],
  ['/en/work/', '/en/projects/'],
  ['/no/arbeid/', '/no/prosjekter/']
]) {
  const response = request(source);
  assert.ok([301, 308].includes(response.status), `${source}: expected permanent redirect, received ${response.status}`);
  assert.equal(new URL(response.headers.get('location'), 'https://preview.invalid').pathname, destination, `${source}: wrong redirect destination`);
}

assert.equal(request('/module-7-verification-route-that-does-not-exist/').status, 404, 'Missing preview route must return 404');
const robots = request('/robots.txt');
assert.equal(robots.status, 200, 'Preview robots.txt is unavailable');
assert.match(robots.body, /Sitemap:\s*https:\/\/holf\.services\/sitemap-index\.xml/i);
const sitemap = request('/sitemap-index.xml');
assert.equal(sitemap.status, 200, 'Preview sitemap-index.xml is unavailable');
assert.match(sitemap.body, /https:\/\/holf\.services\/sitemap-0\.xml/);

console.log(`Protected Vercel preview verification passed for ${deployment}: pages, headers, CSP, metadata, redirects, sitemap, robots and 404 status.`);
