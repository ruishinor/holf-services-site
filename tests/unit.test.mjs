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

import { createDownloadHandler, downloadPaths } from '../src/lib/simpleutility-downloads.mjs';

assert.equal(new Set(downloadPaths).size, downloadPaths.length);
assert.ok(downloadPaths.includes('/downloads/powershell/QUICK-COMMANDS.txt'));
assert.ok(downloadPaths.includes('/downloads/powershell/04-complete-collection.zip'));
assert.ok(downloadPaths.includes('/utilities/simpleutility/github-profile-card-generator/index.html'));
const counterEnv = { VERCEL_ENV: 'production', UPSTASH_REDIS_REST_URL: 'https://redis.example.test', UPSTASH_REDIS_REST_TOKEN: 'test' };
const counterCommands = [];
let nextCount = 4;
const fakeRedis = async (_url, options) => {
  const command = JSON.parse(options.body);
  counterCommands.push(command);
  return Response.json({result: command[0] === 'MGET' ? downloadPaths.map((_, i) => i === 0 ? '4' : i === 1 ? '5' : i === 2 ? '128' : null) : nextCount});
};
const counter = createDownloadHandler(counterEnv, fakeRedis);
const counterUrl = 'https://holf.services/api/simpleutility-downloads/';
const artifact = downloadPaths[0];
const activation = (path = artifact, origin = 'https://holf.services') => new Request(counterUrl, {
  method: 'POST', headers: {origin, 'content-type': 'application/json'}, body: JSON.stringify({path})
});
const readCounts = await counter(new Request(counterUrl));
assert.equal(readCounts.headers.get('cache-control'), 'no-store');
assert.deepEqual(await readCounts.json(), {[downloadPaths[1]]: 5, [downloadPaths[2]]: 128});
assert.deepEqual(await (await counter(activation())).json(), {});
nextCount = 5;
assert.deepEqual(await (await counter(activation())).json(), {count: 5});
assert.equal(counterCommands.at(-1)[0], 'EVAL');
assert.equal(counterCommands.at(-1)[2], 2);
const calls = counterCommands.length;
assert.equal((await counter(activation('/not-allowed'))).status, 400);
assert.equal((await counter(activation(artifact, 'https://other.example'))).status, 403);
assert.equal(counterCommands.length, calls);
nextCount = -1;
assert.equal((await counter(activation())).status, 429);
assert.deepEqual(await (await createDownloadHandler({...counterEnv, VERCEL_ENV:'preview'}, () => { throw Error('must not call store'); })(activation())).json(), {});
assert.equal((await createDownloadHandler(counterEnv, async () => { throw Error('unavailable'); })(activation())).status, 503);
console.log('Download counter validation passed: visibility threshold, allowlist, origin, preview isolation and failure behavior.');

const marketplaceCounter = createDownloadHandler({VERCEL_ENV:'production', KV_REST_API_URL:'https://redis.example.test', KV_REST_API_TOKEN:'test'}, fakeRedis);
assert.deepEqual(await (await marketplaceCounter(new Request(counterUrl))).json(), {[downloadPaths[1]]: 5, [downloadPaths[2]]: 128});
