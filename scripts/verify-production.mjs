import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? process.env.VERIFY_BASE_URL ?? 'https://holf.services');
assert.equal(base.protocol, 'https:', 'Production verifier requires an HTTPS base URL');

async function request(path, redirect = 'manual') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    return await fetch(new URL(path, base), {
      redirect,
      signal: controller.signal,
      headers: { 'user-agent': 'holf-services-production-verifier/1.3' }
    });
  } finally {
    clearTimeout(timeout);
  }
}

const pages = ['/en/', '/no/', '/en/projects/', '/no/prosjekter/', '/en/contact/', '/no/kontakt/', '/en/privacy/', '/no/personvern/'];
for (const path of pages) {
  const response = await request(path, 'follow');
  assert.equal(response.status, 200, `${path}: expected HTTP 200, received ${response.status}`);
  const html = await response.text();
  assert.match(html, /<title>[^<]+<\/title>/, `${path}: missing title`);
  assert.match(html, /<meta name="description" content="[^"]+"/, `${path}: missing description`);
  assert.match(html, /<link rel="canonical" href="https:\/\/holf\.services\//, `${path}: missing production canonical`);
  assert.match(html, /<link rel="alternate" hreflang="(?:en|nb)" href="https:\/\/holf\.services\//, `${path}: missing language alternate`);
  assert.match(html, /<meta property="og:title" content="[^"]+"/, `${path}: missing Open Graph title`);
  assert.match(html, /<meta property="og:image" content="https:\/\/holf\.services\//, `${path}: missing Open Graph image`);
  const metaCsp = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1] ?? '';
  assert.match(metaCsp, /script-src 'self' 'sha256-/, `${path}: missing hashed script policy`);
  assert.doesNotMatch(metaCsp, /unsafe-inline|unsafe-eval/, `${path}: unsafe inline execution remains`);
}

const home = await request('/en/', 'follow');
const requiredHeaders = {
  'x-content-type-options': /^nosniff$/,
  'referrer-policy': /^strict-origin-when-cross-origin$/,
  'permissions-policy': /camera=\(\).*microphone=\(\).*geolocation=\(\)/,
  'strict-transport-security': /max-age=31536000/i,
  'content-security-policy': /frame-ancestors 'none'/
};
for (const [name, pattern] of Object.entries(requiredHeaders)) {
  const value = home.headers.get(name) ?? '';
  assert.match(value, pattern, `Production header ${name} is missing or incorrect`);
}
assert.doesNotMatch(home.headers.get('content-security-policy') ?? '', /unsafe-inline|unsafe-eval|\*/, 'Production CSP header is broader than required');

for (const [source, destination] of [
  ['/en/projects/vibratoflow/', '/en/projects/drawn-by-sound/'],
  ['/no/prosjekter/vibratoflow/', '/no/prosjekter/drawn-by-sound/'],
  ['/en/work/', '/en/projects/'],
  ['/no/arbeid/', '/no/prosjekter/']
]) {
  const response = await request(source);
  assert.ok([301, 308].includes(response.status), `${source}: expected permanent redirect, received ${response.status}`);
  const location = response.headers.get('location');
  assert.ok(location, `${source}: redirect has no Location header`);
  assert.equal(new URL(location, base).pathname, destination, `${source}: wrong redirect destination`);
}

const missing = await request('/module-7-verification-route-that-does-not-exist', 'follow');
assert.equal(missing.status, 404, `Missing route returned ${missing.status}, expected 404`);

const robots = await request('/robots.txt', 'follow');
assert.equal(robots.status, 200, 'robots.txt is unavailable');
assert.match(await robots.text(), /Sitemap:\s*https:\/\/holf\.services\/sitemap-index\.xml/i);
const sitemap = await request('/sitemap-index.xml', 'follow');
assert.equal(sitemap.status, 200, 'sitemap-index.xml is unavailable');
assert.match(await sitemap.text(), /https:\/\/holf\.services\/sitemap-0\.xml/);

console.log(`Production verification passed for ${base.origin}: pages, headers, CSP, metadata, redirects, sitemap, robots and 404 status.`);
