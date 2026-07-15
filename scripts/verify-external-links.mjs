import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'));
const [site, projects, community, writing] = await Promise.all([
  readJson('src/content/site.json'),
  readJson('src/content/projects.json'),
  readJson('src/content/community.json'),
  readJson('src/content/writing.json')
]);

const urls = new Set([
  ...Object.values(site.links),
  ...projects.flatMap((project) => [
    project.url,
    ...(project.links ?? []).map((link) => link.url)
  ]),
  ...community.map((item) => item.link),
  ...writing.map((item) => item.url)
].filter(Boolean));

const syntaxOnlyUrls = new Map([
  ['https://www.linkedin.com/in/alexander-holf/', /^https:\/\/(?:www\.)?linkedin\.com\/in\/alexander-holf\/?$/]
]);

async function request(url, method = 'HEAD') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    return await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent': 'holf-services-link-verifier/1.3 (+https://holf.services)',
        ...(method === 'GET' ? { range: 'bytes=0-0' } : {})
      }
    });
  } finally {
    clearTimeout(timeout);
  }
}

const results = [];
for (const url of [...urls].sort()) {
  const syntaxRule = syntaxOnlyUrls.get(url);
  if (syntaxRule) {
    results.push({
      url,
      result: 'syntax-only',
      detail: syntaxRule.test(url) ? 'bounded profile URL validated; provider blocks automated availability checks' : 'invalid bounded profile URL'
    });
    continue;
  }
  try {
    let response = await request(url);
    if (response.status === 405) response = await request(url, 'GET');
    const result = response.status >= 200 && response.status < 400
      ? 'verified'
      : response.status === 404 || response.status === 410
        ? 'broken'
        : 'unavailable';
    results.push({ url, result, detail: `HTTP ${response.status}; final URL ${response.url}` });
  } catch (error) {
    results.push({
      url,
      result: 'unavailable',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
}

for (const item of results) console.log(`${item.result.toUpperCase()} ${item.url}: ${item.detail}`);
const broken = results.filter((item) => item.result === 'broken');
const unavailable = results.filter((item) => item.result === 'unavailable');
const invalidSyntaxOnly = results.filter((item) => item.result === 'syntax-only' && item.detail.startsWith('invalid'));
if (broken.length) throw new Error(`${broken.length} public external link(s) returned 404 or 410.`);
if (unavailable.length) throw new Error(`${unavailable.length} public external link(s) could not be verified.`);
if (invalidSyntaxOnly.length) throw new Error(`${invalidSyntaxOnly.length} syntax-only link(s) failed their bounded URL rule.`);
const live = results.filter((item) => item.result === 'verified').length;
const syntaxOnly = results.filter((item) => item.result === 'syntax-only').length;
console.log(`External-link validation passed: ${live} live links, ${syntaxOnly} bounded syntax-only anti-automation link, 0 unavailable or broken. No files were changed.`);
