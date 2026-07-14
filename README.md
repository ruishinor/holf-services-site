# Alexander Holf — holf.services

A bilingual, cinematic Astro website built around Direction A: **The Route**. It uses real documentary imagery, a route-style navigation system, restrained motion, evidence-led project cases and separate English and Norwegian Bokmål versions.

## What is included

- English at `/en/` and Norwegian Bokmål at `/no/`
- Root-language detection with a visible language switch
- Responsive desktop and mobile layouts
- Persistent desktop route rail and mobile horizontal tab navigation
- Dark and light themes with saved preference
- Six featured cases and a full work index
- Ten bilingual project pages
- Community, event, background, writing and contact sections
- Reduced-motion support and keyboard-visible controls
- Static privacy pages
- Optional Kit newsletter integration
- Sitemap, social preview image, manifest, security headers and Vercel configuration
- No analytics, advertising trackers or non-essential cookies

## Quick start

Requirements: Node.js 22.14 or later and npm.

```powershell
npm ci
npm run test
npm run build
npm run dev
```

Open the local address printed by Astro. The production build is written to `dist/`.

### Clean-install recovery on Windows

If dependency installation was interrupted, remove the partial install before retrying:

```powershell
Remove-Item .\node_modules -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item .\.astro -Recurse -Force -ErrorAction SilentlyContinue
npm cache verify
npm ci
```

The committed `.npmrc` and lockfile use the public npm registry and contain no credentials.

## Edit content

No page copy is hard-coded into the layout unless it is structural UI text.

| Change | File |
|---|---|
| Identity, social links, domain and main image paths | `src/content/site.json` |
| English copy | `src/content/copy.en.json` |
| Norwegian copy | `src/content/copy.no.json` |
| Project list and case details | `src/content/projects.json` |
| Polaris events and materials | `src/content/community.json` |
| Background timeline | `src/content/background.json` |
| Article links | `src/content/writing.json` |
| Colours, spacing, type and layout | `src/styles/global.css` |

JSON files require double quotes and no trailing comma after the last item.

## Replace images or add video

Images are in `public/media/`. The layouts use stable file names so a file can be replaced without editing the page.

Important examples:

```text
public/media/hero/alexander-holf-portrait.webp
public/media/hero/alexander-holf-bridge.webp
public/media/community/polaris-scenario.webp
public/media/community/polaris-sunset.webp
public/media/community/hjerterom.webp
public/media/community/cabin-reflection.webp
public/media/community/loaner-rucks.webp
public/media/background/volunteer-field.webp
public/media/background/red-cross-night.webp
public/media/background/athens-ruck.webp
public/media/background/mountain-ruck.webp
public/media/background/team-log-carry.webp
```

Use WebP or AVIF when practical. Keep a hero image near 4:5 and project images near 16:10. The current hero animation is CSS-based, so no video is required. A later real video can be added to `HomePage.astro` with the existing portrait as its poster and fallback.

## Contact email

No private or inferred email address is included. LinkedIn is the default contact route.

To show an email button:

1. Copy `.env.example` to `.env` locally.
2. Add a public address:

```text
PUBLIC_CONTACT_EMAIL=your-public-address@example.com
```

3. Add the same variable in Vercel: **Project → Settings → Environment Variables**.

## Kit newsletter

The site shows a clean “not open yet” state until a Kit form action is configured. This avoids a broken public form.

1. Create an inline form in Kit.
2. Inspect or copy its form action URL. It normally resembles:

```text
https://app.kit.com/forms/123456/subscriptions
```

3. Set it locally in `.env`:

```text
PUBLIC_KIT_FORM_ACTION=https://app.kit.com/forms/123456/subscriptions
```

4. Add the same variable in Vercel.
5. Rebuild or redeploy.
6. Submit a real test address, confirm the success state in Kit and test unsubscribe handling.

Review Kit’s current consent, branding and plan terms before launch. Update both privacy JSON files when processing changes.

## GitHub and Vercel deployment

### 1. Create the repository

Create a new empty GitHub repository. Do not generate a README or `.gitignore` there because both are included here.

From this project folder:

```powershell
git init
git add .
git status
git commit -m "feat: launch Alexander Holf personal website"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

### 2. Import in Vercel

1. In Vercel, choose **Add New → Project**.
2. Import the GitHub repository.
3. Vercel should detect Astro.
4. Confirm:
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm ci`
5. Add the optional environment variables described above.
6. Deploy.

### 3. Attach `holf.services`

In Vercel:

1. Open the project.
2. Go to **Settings → Domains**.
3. Add `holf.services`.
4. Add `www.holf.services` and redirect it to the root domain, or make `www` primary if that is your deliberate preference.
5. Vercel will show the exact DNS records required. Use those values rather than copying old examples.

In Cloudflare DNS:

1. Remove only conflicting web records after recording the current DNS state.
2. Add the exact apex and `www` records Vercel requested.
3. Start with the Cloudflare proxy set to **DNS only** while Vercel verifies the domain and certificate.
4. After the site and HTTPS are verified, the proxy may be enabled if required, but retest redirects, certificates, caching and security headers.
5. Do not change MX, SPF, DKIM or DMARC records used for email.

## Required pre-launch checks

Run these before changing DNS:

```powershell
npm ci
npm run test
npm run build
npm run preview
```

Manually check:

- `/en/`, `/no/`, both work indexes and several project pages
- keyboard navigation and visible focus
- language switch and remembered theme
- mobile width around 360–430 px
- desktop widths around 1280 and 1920 px
- reduced-motion mode
- every external link
- contact route
- Kit success, error, duplicate and unsubscribe paths if enabled
- social preview image
- privacy text and public claims
- permission basis for all group photographs

## Known launch dependencies

The source product is complete and builds without the following external access, but these items require the owner’s accounts or decisions:

- GitHub repository creation and push
- Vercel import and production deployment
- Cloudflare DNS changes for `holf.services`
- Kit form endpoint
- Any public contact email
- Final confirmation that the supplied group images may be published

## Licence and ownership

Site code and content are prepared for Holf Services. Review third-party service terms and photograph permissions before public release.
