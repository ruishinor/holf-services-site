import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from 'image-size';
import { assertHttpsUrl, extractFeaturedImageUrl, sameUrl } from './lib/article-image.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const writingPath = join(root, 'src/content/writing.json');
const writing = JSON.parse(await readFile(writingPath, 'utf8'));
const staged = [];
const applied = [];

async function fetchChecked(url, expectedPrefix) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'holf-services-article-sync/1.3 (+https://holf.services)' }
    });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().startsWith(expectedPrefix)) {
      throw new Error(`${url}: expected ${expectedPrefix}, received ${contentType || 'unknown content type'}`);
    }
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`${url}: request timed out after 20 seconds`, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function assertExtensionMatches(destination, contentType, title) {
  const extension = extname(destination).toLowerCase();
  const normalized = contentType.toLowerCase();
  const valid =
    (extension === '.png' && normalized.includes('png')) ||
    (['.jpg', '.jpeg'].includes(extension) && normalized.includes('jpeg')) ||
    (extension === '.webp' && normalized.includes('webp'));
  if (!valid) throw new Error(`${title}: destination extension ${extension} does not match ${contentType}`);
}

try {
  // Download and validate every source before replacing any current file.
  for (const article of writing) {
    const image = article.featuredImage;
    if (!image) continue;
    const pageUrl = assertHttpsUrl(image.sourcePage, `${article.title} sourcePage`).toString();
    const configuredImage = assertHttpsUrl(image.sourceImage, `${article.title} sourceImage`).toString();
    const pageResponse = await fetchChecked(pageUrl, 'text/html');
    const html = await pageResponse.text();
    const discovered = extractFeaturedImageUrl(html, pageUrl);
    if (!discovered) throw new Error(`${article.title}: no featured image was found on the source page`);
    if (!sameUrl(discovered, configuredImage)) {
      throw new Error(`${article.title}: source featured image changed.\nConfigured: ${configuredImage}\nDiscovered: ${discovered}\nReview the article and update writing.json deliberately.`);
    }

    const imageResponse = await fetchChecked(configuredImage, 'image/');
    const bytes = Buffer.from(await imageResponse.arrayBuffer());
    const dimensions = imageSize(bytes);
    if (!dimensions.width || !dimensions.height) {
      throw new Error(`${article.title}: downloaded image dimensions could not be read`);
    }

    const destination = join(root, 'public', image.src.replace(/^\//, ''));
    const contentType = imageResponse.headers.get('content-type')?.toLowerCase() ?? '';
    assertExtensionMatches(destination, contentType, article.title);
    await mkdir(dirname(destination), { recursive: true });
    const temporary = `${destination}.sync-${process.pid}.tmp`;
    const backup = `${destination}.sync-${process.pid}.bak`;
    await writeFile(temporary, bytes, { flag: 'wx' });
    staged.push({ temporary, backup, destination, title: article.title, dimensions });
  }

  // Replace files only after all downloads and validations pass. Backups make
  // the replacement recoverable on Windows as well as POSIX systems.
  for (const item of staged) {
    const hadExisting = await exists(item.destination);
    if (hadExisting) await rename(item.destination, item.backup);
    try {
      await rename(item.temporary, item.destination);
      applied.push({ ...item, hadExisting });
    } catch (error) {
      if (hadExisting && await exists(item.backup)) await rename(item.backup, item.destination);
      throw error;
    }
  }

  for (const item of applied) {
    await rm(item.backup, { force: true });
    console.log(`Synced ${item.title}: ${item.dimensions.width}x${item.dimensions.height}`);
  }
  console.log(`Article image sync passed: ${applied.length} source images verified and stored locally.`);
} catch (error) {
  // Roll back every file replaced during this run, then remove temporary data.
  for (const item of [...applied].reverse()) {
    await rm(item.destination, { force: true });
    if (item.hadExisting && await exists(item.backup)) await rename(item.backup, item.destination);
  }
  for (const item of staged) {
    await rm(item.temporary, { force: true });
    if (await exists(item.backup)) {
      await rm(item.destination, { force: true });
      await rename(item.backup, item.destination);
    }
  }
  throw error;
}
