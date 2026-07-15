import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertHttpsUrl, extractFeaturedImageUrl, sameUrl } from './lib/article-image.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const writing = JSON.parse(await readFile(join(root, 'src/content/writing.json'), 'utf8'));

async function fetchPage(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'holf-services-article-verifier/1.3 (+https://holf.services)' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().startsWith('text/html')) {
      throw new Error(`expected text/html, received ${contentType || 'unknown content type'}`);
    }
    return response.text();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('request timed out after 20 seconds', { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

const results = [];
for (const article of writing) {
  const image = article.featuredImage;
  if (!image) continue;
  const pageUrl = assertHttpsUrl(image.sourcePage, `${article.title} sourcePage`).toString();
  const configuredImage = assertHttpsUrl(image.sourceImage, `${article.title} sourceImage`).toString();
  try {
    const html = await fetchPage(pageUrl);
    const discovered = extractFeaturedImageUrl(html, pageUrl);
    if (!discovered) {
      results.push({ title: article.title, result: 'mismatch', detail: 'source page exposes no featured-image metadata' });
    } else if (!sameUrl(discovered, configuredImage)) {
      results.push({ title: article.title, result: 'mismatch', detail: `configured ${configuredImage}; discovered ${discovered}` });
    } else {
      results.push({ title: article.title, result: 'verified', detail: configuredImage });
    }
  } catch (error) {
    results.push({
      title: article.title,
      result: 'unavailable',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
}

for (const item of results) {
  const label = item.result.toUpperCase();
  console.log(`${label} ${item.title}: ${item.detail}`);
}

const failures = results.filter((item) => item.result !== 'verified');
if (failures.length) {
  throw new Error(`Article source verification did not complete cleanly: ${failures.length} of ${results.length} records require review. No files were downloaded or changed.`);
}

console.log(`Article source verification passed: ${results.length} records matched. No files were downloaded or changed.`);
