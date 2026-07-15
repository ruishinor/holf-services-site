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
  ...projects.map((project) => project.url),
  ...community.map((item) => item.link),
  ...writing.map((item) => item.url)
].filter(Boolean));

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
if (broken.length) throw new Error(`${broken.length} public external link(s) returned 404 or 410.`);
console.log(`External-link verification completed: ${results.length - unavailable.length}/${results.length} verified, ${unavailable.length} unavailable to automated checks, 0 confirmed broken. No files were changed.`);
