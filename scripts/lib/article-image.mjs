const decodeEntities = (value) => value
  .replaceAll('&amp;', '&')
  .replaceAll('&#038;', '&')
  .replaceAll('&quot;', '"')
  .replaceAll('&#039;', "'")
  .trim();

function attributes(tag) {
  const result = new Map();
  for (const match of tag.matchAll(/([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    result.set(match[1].toLowerCase(), decodeEntities(match[2] ?? match[3] ?? ''));
  }
  return result;
}

export function extractFeaturedImageUrl(html, pageUrl) {
  const pageImages = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => attributes(match[0]));
  const topFeatured = pageImages.find((attrs) => /(?:^|\s)post-top-featured(?:\s|$)/i.test(attrs.get('class') ?? ''));
  const topFeaturedSrc = topFeatured?.get('src') ?? topFeatured?.get('data-src');
  if (topFeaturedSrc) return new URL(topFeaturedSrc, pageUrl).toString();

  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => attributes(match[0]));
  for (const key of ['og:image', 'og:image:secure_url', 'twitter:image']) {
    const match = metas.find((attrs) => (attrs.get('property') ?? attrs.get('name'))?.toLowerCase() === key);
    const content = match?.get('content');
    if (content) return new URL(content, pageUrl).toString();
  }

  const articleStart = html.search(/<article\b/i);
  const scoped = articleStart >= 0 ? html.slice(articleStart) : html;
  const images = [...scoped.matchAll(/<img\b[^>]*>/gi)].map((match) => attributes(match[0]));
  const preferred = images.find((attrs) => /wp-post-image|featured/i.test(attrs.get('class') ?? '')) ?? images[0];
  const src = preferred?.get('src') ?? preferred?.get('data-src');
  return src ? new URL(src, pageUrl).toString() : null;
}

export function assertHttpsUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} is not a valid URL: ${value}`);
  }
  if (url.protocol !== 'https:') throw new Error(`${label} must use HTTPS: ${value}`);
  return url;
}

export function sameUrl(left, right) {
  const normalize = (value) => {
    const url = new URL(value);
    url.hash = '';
    return url.toString().replace(/\/$/, '');
  };
  return normalize(left) === normalize(right);
}
