import assert from 'node:assert/strict';
import { assertHttpsUrl, extractFeaturedImageUrl, sameUrl } from '../scripts/lib/article-image.mjs';

const page = 'https://example.org/article/';
assert.equal(
  extractFeaturedImageUrl('<meta property="og:image" content="/media/featured.png">', page),
  'https://example.org/media/featured.png'
);
assert.equal(
  extractFeaturedImageUrl('<meta content="https://cdn.example.org/a.jpg" name="twitter:image">', page),
  'https://cdn.example.org/a.jpg'
);
assert.equal(
  extractFeaturedImageUrl('<article><img class="wp-post-image" src="hero.webp"></article>', page),
  'https://example.org/article/hero.webp'
);
assert.equal(
  extractFeaturedImageUrl('<meta property="og:image" content="/generic.png"><img class="post-top-featured wp-post-image" src="/article.png">', page),
  'https://example.org/article.png'
);
assert.equal(extractFeaturedImageUrl('<article><p>No image</p></article>', page), null);
assert.equal(assertHttpsUrl('https://example.org/a', 'test').hostname, 'example.org');
assert.throws(() => assertHttpsUrl('http://example.org/a', 'test'), /HTTPS/);
assert.ok(sameUrl('https://example.org/a/', 'https://example.org/a'));
assert.ok(!sameUrl('https://example.org/a', 'https://example.org/b'));

console.log('Unit validation passed: article image parser and URL guards.');
