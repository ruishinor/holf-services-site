import assert from 'node:assert/strict';

const EXPECTED_ORIGIN = 'https://holf.services';

const suppliedBase = new URL(
  process.argv[2] ??
    process.env.VERIFY_BASE_URL ??
    EXPECTED_ORIGIN
);

assert.equal(
  suppliedBase.protocol,
  'https:',
  'Production verifier requires an HTTPS base URL'
);

assert.equal(
  suppliedBase.origin,
  EXPECTED_ORIGIN,
  `Production verifier must run against the canonical origin ${EXPECTED_ORIGIN}`
);

const base = new URL(`${EXPECTED_ORIGIN}/`);

async function requestUrl(url, redirect = 'manual') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    return await fetch(url, {
      redirect,
      signal: controller.signal,
      headers: {
        'user-agent': 'holf-services-production-verifier/1.3'
      }
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function request(path, redirect = 'manual') {
  return requestUrl(new URL(path, base), redirect);
}

function assertCanonicalResponse(response, context) {
  const finalUrl = new URL(response.url);

  assert.equal(
    finalUrl.origin,
    EXPECTED_ORIGIN,
    `${context}: response ended on noncanonical origin ${finalUrl.origin}`
  );
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getAttribute(tag, name) {
  const pattern = new RegExp(
    `\\b${escapeRegExp(name)}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'i'
  );
  const match = tag.match(pattern);

  return match?.[1] ?? match?.[2] ?? null;
}

function attributeMatches(actual, expected) {
  if (actual === null) {
    return false;
  }

  if (expected instanceof RegExp) {
    expected.lastIndex = 0;
    return expected.test(actual);
  }

  return actual === expected;
}

function findTag(html, tagName, expectedAttributes) {
  const tagPattern = new RegExp(
    `<${escapeRegExp(tagName)}\\b[^>]*>`,
    'gi'
  );
  const tags = html.match(tagPattern) ?? [];

  return tags.find((tag) =>
    Object.entries(expectedAttributes).every(([name, expected]) =>
      attributeMatches(getAttribute(tag, name), expected)
    )
  );
}

const pages = [
  '/en/',
  '/no/',
  '/en/projects/',
  '/no/prosjekter/',
  '/en/contact/',
  '/no/kontakt/',
  '/en/privacy/',
  '/no/personvern/'
];

let homeResponse;

for (const path of pages) {
  const response = await request(path, 'follow');

  if (path === '/en/') {
    homeResponse = response;
  }

  assert.equal(
    response.status,
    200,
    `${path}: expected HTTP 200, received ${response.status}`
  );

  assertCanonicalResponse(response, path);

  const html = await response.text();
  const expectedCanonical = new URL(path, EXPECTED_ORIGIN).href;

  assert.match(
    html,
    /<title>[^<]+<\/title>/,
    `${path}: missing title`
  );

  assert.ok(
    findTag(html, 'meta', {
      name: 'description',
      content: /\S/
    }),
    `${path}: missing description`
  );

  assert.ok(
    findTag(html, 'link', {
      rel: 'canonical',
      href: expectedCanonical
    }),
    `${path}: missing or incorrect production canonical`
  );

  assert.ok(
    findTag(html, 'link', {
      rel: 'alternate',
      hreflang: /^(?:en|nb)$/,
      href: /^https:\/\/holf\.services\//
    }),
    `${path}: missing language alternate`
  );

  assert.ok(
    findTag(html, 'meta', {
      property: 'og:title',
      content: /\S/
    }),
    `${path}: missing Open Graph title`
  );

  assert.ok(
    findTag(html, 'meta', {
      property: 'og:image',
      content: /^https:\/\/holf\.services\//
    }),
    `${path}: missing Open Graph image`
  );

  const metaCspTag = findTag(html, 'meta', {
    'http-equiv': /^content-security-policy$/i
  });

  assert.ok(
    metaCspTag,
    `${path}: missing meta CSP`
  );

  const metaCsp = getAttribute(metaCspTag, 'content') ?? '';

  assert.match(
    metaCsp,
    /script-src 'self' 'sha256-/,
    `${path}: missing hashed script policy`
  );

  assert.doesNotMatch(
    metaCsp,
    /unsafe-inline|unsafe-eval/,
    `${path}: unsafe inline execution remains`
  );
}

assert.ok(
  homeResponse,
  'Internal verifier error: /en/ response was not captured'
);

const home = homeResponse;

const requiredHeaders = {
  'x-content-type-options': /^nosniff$/,
  'referrer-policy': /^strict-origin-when-cross-origin$/,
  'permissions-policy':
    /camera=\(\).*microphone=\(\).*geolocation=\(\)/,
  'strict-transport-security': /max-age=31536000/i,
  'content-security-policy': /frame-ancestors 'none'/
};

for (const [name, pattern] of Object.entries(requiredHeaders)) {
  const value = home.headers.get(name) ?? '';

  assert.match(
    value,
    pattern,
    `Production header ${name} is missing or incorrect`
  );
}

assert.doesNotMatch(
  home.headers.get('content-security-policy') ?? '',
  /unsafe-inline|unsafe-eval|\*/,
  'Production CSP header is broader than required'
);

const redirects = [
  ['/en/projects/vibratoflow/', '/en/projects/drawn-by-sound/'],
  ['/no/prosjekter/vibratoflow/', '/no/prosjekter/drawn-by-sound/'],
  ['/en/work/', '/en/projects/'],
  ['/no/arbeid/', '/no/prosjekter/']
];

for (const [source, destination] of redirects) {
  const response = await request(source);

  assert.ok(
    [301, 308].includes(response.status),
    `${source}: expected permanent redirect, received ${response.status}`
  );

  const location = response.headers.get('location');

  assert.ok(
    location,
    `${source}: redirect has no Location header`
  );

  const target = new URL(location, base);

  assert.equal(
    target.origin,
    EXPECTED_ORIGIN,
    `${source}: redirect points to noncanonical origin ${target.origin}`
  );

  assert.equal(
    target.pathname,
    destination,
    `${source}: wrong redirect destination`
  );
}

const wwwResponse = await requestUrl(
  'https://www.holf.services/en/',
  'manual'
);

assert.ok(
  [301, 308].includes(wwwResponse.status),
  `www host: expected permanent redirect, received ${wwwResponse.status}`
);

const wwwLocation = wwwResponse.headers.get('location');

assert.ok(
  wwwLocation,
  'www host: redirect has no Location header'
);

const wwwTarget = new URL(
  wwwLocation,
  'https://www.holf.services/'
);

assert.equal(
  wwwTarget.origin,
  EXPECTED_ORIGIN,
  `www host redirects to incorrect origin ${wwwTarget.origin}`
);

assert.equal(
  wwwTarget.pathname,
  '/en/',
  'www host did not preserve the requested pathname'
);

const missing = await request(
  '/module-7-verification-route-that-does-not-exist',
  'follow'
);

assert.equal(
  missing.status,
  404,
  `Missing route returned ${missing.status}, expected 404`
);

assertCanonicalResponse(missing, 'Missing route');

const robots = await request('/robots.txt', 'follow');

assert.equal(
  robots.status,
  200,
  'robots.txt is unavailable'
);

assertCanonicalResponse(robots, 'robots.txt');

assert.match(
  await robots.text(),
  /Sitemap:\s*https:\/\/holf\.services\/sitemap-index\.xml/i
);

const sitemap = await request('/sitemap-index.xml', 'follow');

assert.equal(
  sitemap.status,
  200,
  'sitemap-index.xml is unavailable'
);

assertCanonicalResponse(sitemap, 'sitemap-index.xml');

assert.match(
  await sitemap.text(),
  /https:\/\/holf\.services\/sitemap-0\.xml/
);

console.log(
  `Production verification passed for ${base.origin}: ` +
    'canonical host, pages, headers, CSP, metadata, redirects, ' +
    'sitemap, robots and 404 status.'
);
