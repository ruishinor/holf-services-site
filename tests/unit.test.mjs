import assert from 'node:assert/strict';
import { assertHttpsUrl, extractFeaturedImageUrl, sameUrl } from '../scripts/lib/article-image.mjs';
import { parseInlineStrong, stripInlineStrong } from '../src/lib/inline-strong.mjs';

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

assert.deepEqual(parseInlineStrong('Plain text'), [
  { text: 'Plain text', strong: false }
]);
assert.deepEqual(parseInlineStrong('Before **important** after'), [
  { text: 'Before ', strong: false },
  { text: 'important', strong: true },
  { text: ' after', strong: false }
]);
assert.deepEqual(parseInlineStrong('**One** and **two**'), [
  { text: 'One', strong: true },
  { text: ' and ', strong: false },
  { text: 'two', strong: true }
]);
assert.deepEqual(parseInlineStrong('Unmatched **marker'), [
  { text: 'Unmatched **marker', strong: false }
]);
assert.deepEqual(parseInlineStrong('Empty **** marker'), [
  { text: 'Empty ', strong: false },
  { text: '****', strong: false },
  { text: ' marker', strong: false }
]);
assert.equal(stripInlineStrong('Before **important** after'), 'Before important after');
assert.equal(stripInlineStrong('Unmatched **marker'), 'Unmatched **marker');

console.log('Unit validation passed: article image parser, URL guards and inline strong parser.');
