# SimpleUtility download counters

The existing static links remain authoritative; a same-origin POST records an explicit, trusted browser download activation. It is not a measurement of completed saves, unique people, direct URL requests, or downloads made without JavaScript. Opening an editor, reading source or licenses, copying commands and extracting archives do not count. Every explicitly downloadable file has its own stable path, shared across languages and ordinary version updates.

The root Vercel function at /api/simpleutility-downloads/ uses Redis atomic increments and one batched read. It adds no npm dependencies, cookies, IP storage or user identifiers. Public responses omit totals below five. A simple per-artifact cap of 60 activations per minute limits bursts but does not prove human traffic; legitimate bursts can be undercounted. The frontend preserves the original links even if the service is absent or unavailable.

## Activation and release

Use an existing compatible durable Redis REST store if available. Otherwise establish a suitable store and its cost before provisioning. The Vercel Marketplace integration supplies KV_REST_API_URL and KV_REST_API_TOKEN. The endpoint also accepts UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Keep the credentials server-only; production access is required, and preview execution is disabled in code. Do not put credentials in the repository or public environment variables. The browser only requests counters on the canonical HTTPS origin https://holf.services. No preview or local deployment reads or writes the production counters. A production-target function returns 503 if credentials are missing, allowing a read-only hosted connectivity check to distinguish an empty store from an unavailable one. Counters start at zero; no historical counts are invented. The store must retain the total keys (no TTL or eviction), while rate keys expire.

Follow docs/RELEASE.md. Before promotion verify the staged production function is routed correctly and fails closed for invalid origins and unknown paths, and that unchanged files still download. Test enabled counting with an isolated store on a production-target staging deployment; do not seed or inflate real production totals. Verify 0–4 hidden, 5 visible, both languages, failure fallback, and persistence across deployments. Use real traffic only for the live totals. A static Astro preview alone cannot establish Vercel function routing.

Store documentation: https://upstash.com/docs/redis/features/restapi
Vercel functions: https://vercel.com/docs/functions/functions-api-reference
