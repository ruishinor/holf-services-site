import { utilityTools } from '../content/utility-tools.ts';
import tools from '../content/powershell-tools.json' with { type: 'json' };
import { bundles } from './powershell-kit.mjs';

// Stable artifact paths shared by both languages. Only explicit download links count.
export const downloadPaths = [
  ...utilityTools.filter(tool => tool.standalone).map(tool => '/utilities/simpleutility/' + tool.slug + '/download.zip'),
  '/utilities/simpleutility/github-profile-card-generator/index.html',
  ...tools.map(tool => '/downloads/powershell/' + tool.id + '.ps1'),
  ...bundles.map(bundle => '/downloads/powershell/' + bundle.id + '.zip'),
  '/downloads/powershell/QUICK-COMMANDS.txt'
];
const allowed = new Set(downloadPaths);
const key = path => 'simpleutility:downloads:{' + path + '}:total';
const rateKey = path => 'simpleutility:downloads:{' + path + '}:rate';
const increment = "local n=redis.call('INCR',KEYS[2]); if n==1 then redis.call('EXPIRE',KEYS[2],60) end; if n>60 then return -1 end; return redis.call('INCR',KEYS[1])";
const visible = value => {
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 5 ? count : undefined;
};
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export function createDownloadHandler(env = process.env, fetcher = fetch) {
  const redisUrl = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const redisToken = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  async function redis(command) {
    const url = new URL(redisUrl);
    if (url.protocol !== 'https:') throw new Error('HTTPS required');
    const response = await fetcher(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + redisToken, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(2500)
    });
    if (!response.ok) throw new Error('Counter store unavailable');
    const data = await response.json();
    if (data.error || !Object.hasOwn(data, 'result')) throw new Error('Counter command failed');
    return data.result;
  }
  return async function handle(request) {
    if (request.method !== 'GET' && request.method !== 'POST') return json({}, 405);
    // Never read or write production counters from previews or local builds.
    if (env.VERCEL_ENV !== 'production') return json({});
    if (!redisUrl || !redisToken) return json({}, 503);
    try {
      if (request.method === 'GET') {
        const values = await redis(['MGET', ...downloadPaths.map(key)]);
        if (!Array.isArray(values) || values.length !== downloadPaths.length) throw new Error('Invalid counter response');
        return json(Object.fromEntries(downloadPaths.flatMap((path, i) => {
          const count = visible(values[i]);
          return count === undefined ? [] : [[path, count]];
        })));
      }
      if (request.headers.get('origin') !== 'https://holf.services' ||
          request.headers.get('sec-fetch-site') === 'cross-site') return json({}, 403);
      if (!request.headers.get('content-type')?.startsWith('application/json')) return json({}, 415);
      const body = await request.text();
      if (body.length > 512) return json({}, 400);
      let path;
      try { path = JSON.parse(body)?.path; } catch { return json({}, 400); }
      if (!allowed.has(path)) return json({}, 400);
      const result = await redis(['EVAL', increment, 2, key(path), rateKey(path)]);
      if (Number(result) === -1) return json({}, 429);
      const count = visible(result);
      return json(count === undefined ? {} : { count });
    } catch {
      // Metrics are optional. Never expose credentials or storage errors.
      return json({}, 503);
    }
  };
}
