# Delivery record

Delivery date: 2026-07-14

## Product state

This package contains the complete source for the Alexander Holf / holf.services Direction A website. It is prepared for a new GitHub repository and Vercel deployment, with Cloudflare retained as the DNS provider.

## Verified locally

- `npm run test`: passed
- `npm run build`: passed
- Astro diagnostics: 0 errors, 0 warnings, 0 hints
- Static output: 28 pages
- Dependency audit at installation: 0 reported vulnerabilities
- Automated axe WCAG A/AA scan on representative English/Norwegian, desktop/mobile, index/case pages: 0 violations
- Responsive render check: no horizontal overflow at 1440 px or 390 px

## Not performed

The following require the owner's external accounts and DNS authority and therefore are not represented as completed:

- creation or modification of a GitHub repository
- Vercel production deployment
- Cloudflare DNS changes for holf.services
- Kit form activation
- publication permission confirmation for photographs showing other people

The required owner-side steps and stop conditions are in `README.md`.

## 1.0.1 portability correction — 2026-07-14

- Fixed Windows path resolution in `tests/site-content.test.mjs` by converting the module URL with `fileURLToPath`.
- Replaced build-environment-only package tarball URLs in `package-lock.json` with the public npm registry.
- Added a credential-free `.npmrc` that pins the public npm registry.
- Updated install instructions to use `npm ci` and documented clean recovery after an interrupted install.
