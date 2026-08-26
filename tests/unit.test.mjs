import assert from 'node:assert/strict';
import { assertHttpsUrl, extractFeaturedImageUrl, sameUrl } from '../scripts/lib/article-image.mjs';
import { parseInlineStrong, stripInlineStrong } from '../src/lib/inline-strong.mjs';
import { balancedColumns } from '../src/lib/balanced-columns.mjs';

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

assert.deepEqual(parseInlineStrong('More resilient, *together*.'), [
  { text: 'More resilient, ', strong: false },
  { text: 'together', strong: false, emphasis: true },
  { text: '.', strong: false }
]);
assert.equal(
  stripInlineStrong('More resilient, *together*.'),
  'More resilient, together.'
);

assert.deepEqual(
  Array.from({ length: 10 }, (_, count) => balancedColumns(count)),
  [1, 1, 2, 3, 2, 1, 3, 1, 2, 3]
);
assert.equal(balancedColumns(2), 2, 'Two portfolio projects must resolve to two desktop columns');
assert.equal(balancedColumns(3), 3, 'Three portfolio projects must resolve to three desktop columns');
assert.equal(balancedColumns(4), 2, 'Four portfolio projects must resolve to two desktop columns');

console.log('Unit validation passed: article image parser, URL guards, inline strong parser and balanced columns.');
