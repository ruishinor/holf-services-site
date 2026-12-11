# holf.services

Static bilingual portfolio site for Alexander Holf, built with Astro and deployed as generated HTML.

The repository contains no server-side application, database, CMS or client-side router. Navigation uses ordinary links so browser Back/Forward and mobile back gestures retain native behaviour.

## Current version

`1.3.0`

Version 1.3.0 completes the bilingual redesign. It aligns project names and media, makes the owner and contact routes clearer, groups projects by maturity, improves navigation and theme handling, updates the public copy, strengthens the default security and privacy settings, and adds repeatable release checks.

## Requirements

- Node.js 22.14.0 or newer
- npm 10.9.2 or newer
- Git
- A Chromium-family browser for local end-to-end tests

On Windows, the Playwright configuration uses installed Google Chrome when a dedicated Chromium path is not supplied.

## Install

```powershell
npm ci
```

## Development

```powershell
npm run dev
```

Default local URL:

```text
http://localhost:4321/
```

The root route redirects to the configured language route.

## Production build and preview

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4321
```

Preview:

```text
http://127.0.0.1:4321/en/
http://127.0.0.1:4321/no/
```

## Validation

`npm run validate` runs every local release check in order. It scans tracked files for secrets, checks media and content schemas, runs Astro diagnostics and tests, builds the site, checks the generated files, tests browser behaviour and accessibility with Playwright, verifies external links, and checks asset-size limits.

```powershell
npm run validate
```

Individual commands:

```powershell
npm run test:unit
npm run test:content
npm run security:scan
npm run content:schema
npm run media:check
npm run check
npm run build
npm run test:e2e
npm run test:e2e:matrix
npm run links:verify
npm run budget:check
npm run preview:verify -- DEPLOYMENT_ID
npm run production:verify -- https://holf.services
npm audit --audit-level=high
```

The browser suite covers:

- Mobile menu opening, closing and focus return
- Theme selection on mobile and desktop
- Theme persistence across Privacy, reload and Back navigation
- Active-language labels and equivalent-route switching
- Native Back and deterministic Previous fallback
- Mobile hero order
- Image presentation rules
- Horizontal overflow at 17 viewport widths from 320 to 1440 pixels, including breakpoint edges
- Stored theme handling on the 404 page

## Route map

English:

```text
/en/
/en/projects/
/en/projects/[slug]/
/en/community/
/en/background/
/en/articles/
/en/contact/
/en/privacy/
```

Norwegian:

```text
/no/
/no/prosjekter/
/no/prosjekter/[slug]/
/no/fellesskap/
/no/bakgrunn/
/no/artikler/
/no/kontakt/
/no/personvern/
```

Legacy `/en/work/` and `/no/arbeid/` paths are redirected in `vercel.json`.

## Project structure

```text
src/
  components/       Reusable Astro components
  content/          Bilingual copy and structured project/media data
  layouts/          Shared document shell and metadata
  pages/            Route files
  scripts/site.ts   Theme, mobile drawer and history enhancement
  styles/global.css Design tokens, layout and responsive behaviour
scripts/
  check-media.mjs              Media registry and dimension validation
  sync-article-images.mjs      Manual article image synchronisation
  advise-media.mjs             Aspect-ratio and presentation guidance
  scan-sensitive-files.mjs     Blocks secrets and sensitive files from the repo
  check-asset-budgets.mjs      Enforces the dist size budget
  run-e2e.mjs                  Browser-suite runner with preview lifecycle
  verify-article-sources.mjs   Re-checks article source pages and images
  verify-external-links.mjs    Validates outbound links over the network
  verify-vercel-preview.mjs    Verifies the deployed preview build
  verify-production.mjs        Verifies the production deployment
  measure-performance.mjs      Captures performance timings
  capture-release-evidence.mjs Stores release verification evidence
  lib/article-image.mjs        Source-page featured-image parser
tests/
  unit.test.mjs
  site-content.test.mjs
  content-schema.test.mjs
  static-output.test.mjs
  e2e/site.spec.mjs
public/media/       Version-controlled local media
```

## Changing text

English public copy:

```text
src/content/copy.en.json
```

Norwegian public copy:

```text
src/content/copy.no.json
```

Keep both files structurally aligned. `npm run test:content` checks navigation IDs and required labels.

Project descriptions:

```text
src/content/projects.json
```

Project tags are translated in `tagsByLanguage`. The English list must match the main `tags` list,
including any extra tags used by that project. The Norwegian list must contain the matching
translations in the same order. Language-neutral proper nouns (technologies, product names) stay identical
across languages; generic concepts are translated. `npm run content:schema` and
`npm run test:content` enforce the policy.

Community entries:

```text
src/content/community.json
```

Background timeline:

```text
src/content/background.json
```

Article entries:

```text
src/content/writing.json
```

## Adding or changing navigation pages

Primary routes are defined in two places:

1. `src/components/SiteHeader.astro` — localized route mapping.
2. `src/content/copy.en.json` and `src/content/copy.no.json` — label and ID.

Add the corresponding route files under both `src/pages/en/` and `src/pages/no/`.

Each page should:

- Use `BaseLayout.astro`
- Supply an explicit canonical path
- Supply the equivalent alternate-language path
- Render `SiteHeader` with the correct `currentPage`
- Render `PageTools` for Previous and Home controls
- Render `SiteFooter`

Do not replace normal links with a client-side router. Native browser navigation is intentional.

## Previous, Home and browser Back behaviour

`PageTools.astro` always renders real fallback links.

The Previous link uses `history.back()` only when `document.referrer` proves that a same-origin previous page exists. Otherwise its normal `href` is followed. This means:

- A visitor arriving from the projects index returns to the index.
- A direct deep link falls back to the configured parent or homepage.
- Browser Back/Forward remains native.
- Mobile back gestures are not intercepted.

Project detail pages also include a deterministic All Projects link and Home link.

## Mobile navigation

The mobile drawer and backdrop are siblings of the fixed header. Their stacking levels are deliberately separated:

```text
Header:   z-index 200
Backdrop: z-index 300
Drawer:   z-index 310
```

This prevents the backdrop from covering links and theme buttons.

Behaviour is implemented in `src/scripts/site.ts`:

- Open from the menu button
- Close from the close button, backdrop or Escape
- Trap Tab focus inside the open drawer
- Return focus to the menu button
- Lock background scrolling
- Close stale drawer state on `pageshow`

## Theme system

The supported values are:

```text
light
dark
classic
```

The default is defined once:

```text
src/content/site.json → theme.default
```

`BaseLayout.astro` resolves the stored theme before the body renders. `src/scripts/site.ts` then synchronises all desktop and mobile controls.

Storage key:

```text
holf-theme
```

Theme state is reapplied on:

- Initial load
- Reload
- Back/Forward cache restoration (`pageshow`)
- Cross-tab storage changes

No individual page may set its own theme.

To change colours, edit the token blocks at the top of:

```text
src/styles/global.css
```

Keep `#8B1C1C` as the primary accent unless the design decision changes. Do not use it for small body text on dark surfaces; use white or muted text there.

## Language system

The visible language code represents the active language:

```text
EN on English pages
NO on Norwegian pages
```

Both desktop and mobile menus display English and Norsk options and mark the current option with `aria-current="page"`.

Every page passes an explicit `alternateHref` to `SiteHeader`. A language switch therefore preserves the corresponding route, including project slugs.

When adding a route, update both localized pages and verify the alternate paths.

## Media policy

All website images must be registered in:

```text
src/content/media.json
```

Each entry records the actual width, height and default presentation.

Supported presentations:

### `natural`

Shows the full image at its intrinsic aspect ratio. This is the default for hero, detail and standalone images.

### `contain`

Shows the full image inside a controlled card frame. Empty space is allowed. This is used where equal-height cards are needed without cutting off the image.

### `crop`

Fills a frame and removes part of the image. It is allowed only with an explicit, reviewed `focalPoint` set on the usage context (for example `imageDisplay.card` in `src/content/projects.json`) — never silently. Every project card uses `crop` this way.

All components must use:

```text
src/components/MediaImage.astro
```

Do not add raw `<img>` elements to other components. `npm run media:check` scans `src/components` for violations and verifies registered dimensions against the actual files.

## Adding an image

1. Preserve the original file.
2. Copy the intended web file into a suitable directory under `public/media/`.
3. Check its actual dimensions.
4. Add it to `src/content/media.json`.
5. Use `natural` unless a card needs `contain`.
6. Add specific English and Norwegian alt text to the content record.
7. Run validation.

Use the advisor before deciding how a source fits a slot:

```powershell
npm run media:advise -- ".\path\to\image.png" project-card
```

Supported slot names:

```text
project-card
article-card
community-card
hero
detail
natural
```

If the source and slot ratios differ, the tool instructs you to use `contain`, `natural`, or prepare a separate reviewed derivative. It never silently crops or overwrites the original.

This repository does not include a WordPress-style browser CMS. Adding a full media administration interface would introduce a server, authentication, storage and deployment requirements beyond this static site's scope. The existing image checks tell contributors how an image should be presented before it is published, without requiring a CMS or its supporting services.

## Project images

Project cards use a 16:10 frame with `crop` and a reviewed focal point, so the frame is always filled from the intended part of the image. Project detail pages use `natural` and show the full source composition.

To change a project image:

1. Add and register the image.
2. Change the `image` and bilingual `imageAlt` fields in `src/content/projects.json`.
3. Run `npm run media:check`.
4. Inspect the card and detail page at mobile and desktop widths.

## Article images and provenance

Article cards use the actual featured image from each linked article. The source page, source image URL and retrieval date are stored in `src/content/writing.json`.

Example:

```json
{
  "featuredImage": {
    "src": "/media/articles/example.png",
    "sourcePage": "https://example.org/article/",
    "sourceImage": "https://example.org/uploads/featured.png",
    "lastVerified": "2026-07-14",
    "presentation": "contain",
    "alt": {
      "en": "Specific English description",
      "no": "Spesifikk norsk beskrivelse"
    }
  }
}
```

To verify and refresh article images manually:

```powershell
npm run articles:sync
```

The command:

- Fetches each source article
- Reads its featured image metadata
- Verifies that it still matches the reviewed `sourceImage`
- Downloads to temporary files
- Validates that the response is an image
- Replaces local files only after every article succeeds

If a source image has changed, the command stops before replacing any local images. Check the article, confirm the new image and then update `writing.json`.

The production build never fetches external article pages.

## Adding a project

Add one object to `src/content/projects.json` containing:

- Unique `slug`
- `featured`
- `year`
- Bilingual `stage`
- Bilingual `category`
- Title or bilingual `displayTitle`
- Bilingual summary
- Registered image and bilingual alt text
- Optional public HTTPS URL
- Tags
- Bilingual detail fields: `problem`, `built`, `role`, `evidence`, `limits`, `next`

The dynamic route files generate both language versions automatically.

Run:

```powershell
npm run test:content
npm run media:check
npm run build
```

## Adding an article

1. Add the article record to `src/content/writing.json`.
2. Use the original article URL for both `url` and `featuredImage.sourcePage`.
3. Record the real featured image URL.
4. Download the image locally or run `npm run articles:sync` after registering the destination.
5. Register the local file in `src/content/media.json`.
6. Add bilingual alt text.
7. Use `contain` unless a reviewed reason requires another presentation.
8. Run the full validation gate.

When no reliable featured image exists, omit `featuredImage`. The card will render as a deliberate text-only article instead of substituting an unrelated image.

## Mobile homepage order

The hero uses one semantic content structure. CSS grid areas change the visual order:

Desktop:

```text
Copy | Portrait | Profile
```

Mobile:

```text
Portrait
Profile
Copy and actions
```

The breakpoint logic is in `src/styles/global.css`. Do not duplicate hero content for mobile.

## Environment variables

The public site requires no runtime environment variables. It has no analytics, newsletter form, database, CMS or server-side application.

Local deployment tools may create ignored `.env.local` and `.vercel/` state. Never commit those files or any other credentials. `npm run security:scan` rejects tracked environment files, provider state, private-key material and common token signatures.

The public contact address, `info@holf.services`, is committed in `src/content/site.json` so it cannot disappear when deployment variables are absent.

## Accessibility requirements

Keep these behaviours when modifying the site:

- Visible focus rings
- Minimum 44-pixel interactive targets
- Proper active-page `aria-current`
- Drawer focus trap and Escape handling
- Bilingual image alt text
- Reduced-motion support
- Ordinary anchor navigation
- No essential information revealed only on hover
- No low-contrast red body text on dark surfaces

## Manual acceptance checklist

After `npm run validate`, verify on current real browsers where available:

- 320, 360 and 390 pixel mobile widths
- 768 and 1024 pixel tablet widths
- 1440 pixel desktop width
- All mobile drawer links work
- Light, Dark and Classic work in the drawer
- Theme persists on Privacy and after reload
- EN is shown on English pages and NO on Norwegian pages
- Equivalent language routes are preserved
- Native Back and Forward work
- Android back gesture/button works
- iOS edge-swipe Back works
- Portrait and profile appear before the mobile headline
- Every image matches the uploaded composition
- No article uses an unrelated substitute image
- No horizontal overflow
- No console errors

CI provides Chromium, Firefox, WebKit desktop coverage and Pixel 7 Chromium emulation. WebKit tests the Safari engine, but the site still needs checking on a real iPhone or iPad. Android emulation also does not replace testing on a real Android device. If those devices are unavailable, note that the checks were not completed.

## Deployment

The site is designed for Vercel.

Required release gate:

```powershell
npm ci
npm run validate
npm audit --audit-level=high
```

Development pushes run GitHub CI without automatically deploying to Vercel. Create a protected preview only at a consolidated review milestone. Risk-based release certification and an explicit production deployment are required; use the full browser matrix for substantial cross-browser changes or deliberate audits and follow [the controlled release procedure](docs/RELEASE.md).

## Recovery and rollback

The release-specific rollback record is in `docs/releases/v1.3.0.md`. It identifies the previous Vercel deployment, pre-redesign Git commit, domain owner, rollback triggers and verification commands.

For application failures, restore the recorded previous Vercel deployment first, then investigate. For DNS failures, restore the recorded Cloudflare DNS values and verify resolution before changing application code. Do not rebuild the previous deployment during an incident when the immutable deployment is still available.

## Troubleshooting

### Mobile menu appears but controls do not respond

Inspect the computed stacking order. The drawer must be above the backdrop. Do not place the drawer inside a lower header stacking context.

### Theme resets on a page

Check that the page uses `BaseLayout.astro`, that `site.theme.default` is valid, and that no page writes its own `data-theme`.

### Wrong language code is shown

Check `languageCode` in the active copy file and the `lang` passed to `SiteHeader`.

### Image is cut off

Check the `MediaImage` presentation. Use `natural` or `contain`. Do not add `object-fit: cover` to local component CSS.

### Media validation fails

The file is missing, unregistered, has changed dimensions, or is being rendered through a raw `<img>`. Correct the source or registry rather than weakening the test.

### Article sync fails

The source site may be unavailable or its featured image may have changed. No local image is replaced until the complete sync succeeds. Review the source page and provenance fields.
