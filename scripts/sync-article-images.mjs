import { access, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from 'image-size';

const root = fileURLToPath(new URL('../', import.meta.url));
const writingPath = join(root, 'src/content/writing.json');
const mediaPath = join(root, 'src/content/media.json');
const articlesDirectory = join(root, 'public/media/articles');
const [existingWriting, existingMedia, site] = await Promise.all([
  readJson(writingPath),
  readJson(mediaPath),
  readJson(join(root, 'src/content/site.json'))
]);
const blogUrl = new URL(site.links.polarisBlog);
const existingByUrl = new Map(existingWriting.map((item) => [normalizeUrl(item.url), item]));
const today = new Date().toISOString().slice(0, 10);
const preparedImageBySource = new Map();

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function fetchChecked(url, expectedPrefix) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'holf-services-article-sync/1.4 (+https://holf.services)' }
    });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().startsWith(expectedPrefix)) {
      throw new Error(`${url}: expected ${expectedPrefix}, received ${contentType || 'unknown content type'}`);
    }
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeUrl(value) {
  const url = new URL(value);
  url.hash = '';
  return url.toString().replace(/\/$/, '');
}

function textFromHtml(value = '') {
  const named = {
    amp: '&', quot: '"', apos: "'", '#039': "'", lt: '<', gt: '>', nbsp: ' ', hellip: '…',
    ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”'
  };
  return value
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
      const key = entity.toLowerCase();
      if (key in named) return named[key];
      if (key.startsWith('#x')) return String.fromCodePoint(Number.parseInt(key.slice(2), 16));
      if (key.startsWith('#')) return String.fromCodePoint(Number.parseInt(key.slice(1), 10));
      return match;
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function excerptFor(post) {
  const excerpt = textFromHtml(post.excerpt?.rendered ?? '');
  if (excerpt) return excerpt;
  const content = textFromHtml(post.content?.rendered ?? '');
  if (content.length <= 280) return content;
  return `${content.slice(0, 277).replace(/\s+\S*$/, '').trim()}…`;
}

function featuredMediaFor(post) {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  if (!media?.source_url) return null;
  const sizes = media.media_details?.sizes ?? {};
  return {
    sourceUrl: new URL(media.source_url, blogUrl).toString(),
    cacheUrl: new URL(
      sizes.medium_large?.source_url ?? sizes.large?.source_url ?? sizes.medium?.source_url ?? media.source_url,
      blogUrl
    ).toString(),
    alt: textFromHtml(media.alt_text ?? '')
  };
}

function imageExtension(contentType, url) {
  const type = contentType.toLowerCase();
  if (type.includes('png')) return '.png';
  if (type.includes('jpeg')) return '.jpg';
  if (type.includes('webp')) return '.webp';
  const fallback = extname(new URL(url).pathname).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(fallback)) return fallback === '.jpeg' ? '.jpg' : fallback;
  throw new Error(`Unsupported image type: ${contentType || 'unknown'}`);
}

async function fetchAllPosts() {
  const posts = [];
  let page = 1;
  let totalPages = 1;
  do {
    const endpoint = new URL('/wp-json/wp/v2/posts', blogUrl);
    endpoint.searchParams.set('status', 'publish');
    endpoint.searchParams.set('per_page', '100');
    endpoint.searchParams.set('page', String(page));
    endpoint.searchParams.set('orderby', 'date');
    endpoint.searchParams.set('order', 'desc');
    endpoint.searchParams.set('_embed', '1');
    const response = await fetchChecked(endpoint, 'application/json');
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('WordPress posts endpoint did not return an array');
    posts.push(...batch);
    totalPages = Number(response.headers.get('x-wp-totalpages') ?? 1);
    page += 1;
  } while (page <= totalPages);
  if (!posts.length) throw new Error('WordPress returned zero published posts');
  return posts;
}

async function preparePost(post) {
  const title = textFromHtml(post.title?.rendered ?? '');
  const url = new URL(post.link, blogUrl).toString();
  const slug = String(post.slug ?? '').trim();
  const date = String(post.date ?? '').slice(0, 10);
  if (!title || !slug || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Invalid post metadata: ${url}`);

  const previous = existingByUrl.get(normalizeUrl(url));
  const excerptEn = excerptFor(post);
  const record = {
    title,
    date,
    excerpt: { en: excerptEn, no: previous?.excerpt?.no || excerptEn },
    url
  };
  const media = featuredMediaFor(post);
  if (!media) return { record };

  const previousImage = previous?.featuredImage;
  const previousRegistry = previousImage?.src ? existingMedia[previousImage.src] : null;
  const previousFile = previousImage?.src ? join(root, 'public', previousImage.src.replace(/^\//, '')) : null;
  const sourceUnchanged = previousImage?.sourceImage && normalizeUrl(previousImage.sourceImage) === normalizeUrl(media.sourceUrl);
  const imageKey = normalizeUrl(media.sourceUrl);
  const sharedImage = preparedImageBySource.get(imageKey);
  if (sharedImage) {
    record.featuredImage = {
      src: sharedImage.mediaPath,
      sourcePage: url,
      sourceImage: media.sourceUrl,
      lastVerified: sourceUnchanged ? (previousImage?.lastVerified ?? today) : today,
      presentation: 'contain',
      alt: {
        en: previousImage?.alt?.en || media.alt || `Featured image for “${title}”`,
        no: previousImage?.alt?.no || `Fremhevet bilde for «${title}»`
      }
    };
    return { record, mediaPath: sharedImage.mediaPath, mediaEntry: sharedImage.mediaEntry };
  }

  if (sourceUnchanged && previousRegistry && previousFile && await exists(previousFile) && previousRegistry.width <= 900) {
    record.featuredImage = {
      ...previousImage,
      sourcePage: url,
      sourceImage: media.sourceUrl,
      presentation: 'contain'
    };
    preparedImageBySource.set(imageKey, { mediaPath: previousImage.src, mediaEntry: previousRegistry });
    return { record, mediaPath: previousImage.src, mediaEntry: previousRegistry };
  }

  try {
    const response = await fetchChecked(media.cacheUrl, 'image/');
    const bytes = Buffer.from(await response.arrayBuffer());
    const dimensions = imageSize(bytes);
    if (!dimensions.width || !dimensions.height) throw new Error('Downloaded image dimensions could not be read');
    const extension = imageExtension(response.headers.get('content-type') ?? '', media.cacheUrl);
    const localSrc = `/media/articles/${slug}${extension}`;
    record.featuredImage = {
      src: localSrc,
      sourcePage: url,
      sourceImage: media.sourceUrl,
      lastVerified: sourceUnchanged ? (previousImage?.lastVerified ?? today) : today,
      presentation: 'contain',
      alt: {
        en: previousImage?.alt?.en || media.alt || `Featured image for “${title}”`,
        no: previousImage?.alt?.no || `Fremhevet bilde for «${title}»`
      }
    };
    const mediaEntry = { width: dimensions.width, height: dimensions.height, presentation: 'natural' };
    preparedImageBySource.set(imageKey, { mediaPath: localSrc, mediaEntry });
    return { record, mediaPath: localSrc, mediaEntry, imageBytes: bytes };
  } catch (error) {
    if (previousImage && previousRegistry && previousFile && await exists(previousFile)) {
      console.warn(`${title}: image refresh failed; using cached image. ${error instanceof Error ? error.message : String(error)}`);
      record.featuredImage = { ...previousImage, sourcePage: url, sourceImage: media.sourceUrl, presentation: 'contain' };
      preparedImageBySource.set(imageKey, { mediaPath: previousImage.src, mediaEntry: previousRegistry });
      return { record, mediaPath: previousImage.src, mediaEntry: previousRegistry };
    }
    console.warn(`${title}: image unavailable; rendering text-only card. ${error instanceof Error ? error.message : String(error)}`);
    return { record };
  }
}

let prepared;
try {
  const posts = await fetchAllPosts();
  prepared = [];
  for (const post of posts) prepared.push(await preparePost(post));
} catch (error) {
  console.warn(`Article sync unavailable: ${error instanceof Error ? error.message : String(error)}`);
  console.warn(`Using the existing cached article data (${existingWriting.length} records). This does not block the build.`);
  process.exit(0);
}

const records = prepared.map(({ record }) => record).sort((a, b) => b.date.localeCompare(a.date));
const articleMedia = new Map(prepared.filter(({ mediaPath }) => mediaPath).map(({ mediaPath, mediaEntry }) => [mediaPath, mediaEntry]));
const nextMedia = Object.fromEntries([
  ...[...articleMedia.entries()].sort(([a], [b]) => a.localeCompare(b)),
  ...Object.entries(existingMedia).filter(([path]) => !path.startsWith('/media/articles/'))
]);

await mkdir(articlesDirectory, { recursive: true });
for (const item of prepared) {
  if (!item.imageBytes) continue;
  await writeFile(join(root, 'public', item.mediaPath.replace(/^\//, '')), item.imageBytes);
}
const desiredFiles = new Set([...articleMedia.keys()].map((path) => path.replace('/media/articles/', '')));
for (const entry of await readdir(articlesDirectory, { withFileTypes: true })) {
  if (entry.isFile() && !desiredFiles.has(entry.name)) await rm(join(articlesDirectory, entry.name), { force: true });
}

const writingTemp = `${writingPath}.sync-${process.pid}.tmp`;
const mediaTemp = `${mediaPath}.sync-${process.pid}.tmp`;
await writeFile(writingTemp, `${JSON.stringify(records, null, 2)}\n`);
await writeFile(mediaTemp, `${JSON.stringify(nextMedia, null, 2)}\n`);
await rename(writingTemp, writingPath);
await rename(mediaTemp, mediaPath);
console.log(`Article sync passed: ${records.length} published posts synchronized; ${articleMedia.size} article images cached locally.`);
