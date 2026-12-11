import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const readContentJson = (name) => JSON.parse(
  readFileSync(new URL(`../../src/content/${name}`, import.meta.url), 'utf8')
);
const projectsData = readContentJson('projects.json');
const portfolioGroupsData = readContentJson('portfolio-groups.json');
const projectDomainsData = readContentJson('project-domains.json');
const communityData = readContentJson('community.json');
const communitySectionsData = readContentJson('community-sections.json');
const projectBySlugData = new Map(projectsData.map((project) => [project.slug, project]));
const visibleActiveProjectsData = projectsData.filter(
  (project) => project.group === 'active' && project.slug !== 'polaris-events-and-scenarios'
);
const conceptProjectsData = projectsData.filter((project) => project.group === 'concepts');
const englishDisplayTitle = (project) => project.displayTitle?.en ?? project.title;
const englishCollator = new Intl.Collator('en-GB', { sensitivity: 'base', numeric: true });
const sortedEnglishSlugs = (slugs) => [...slugs].sort((left, right) =>
  englishCollator.compare(englishDisplayTitle(projectBySlugData.get(left)), englishDisplayTitle(projectBySlugData.get(right)))
);
const cardSlugs = async (cards) => cards.evaluateAll((nodes) =>
  nodes.map((node) => node.getAttribute('data-project-slug')).filter(Boolean)
);

const browserSignals = new WeakMap();

test.beforeEach(async ({ page }) => {
  const signals = [];
  browserSignals.set(page, signals);
  await page.addInitScript(() => {
    window.__holfCspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__holfCspViolations.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'} [source=${event.sourceFile || 'unknown'}:${event.lineNumber ?? '?'}:${event.columnNumber ?? '?'}; disposition=${event.disposition || 'unknown'}; sample=${event.sample || 'unavailable'}; document=${event.documentURI}]`);
    });
  });
  page.on('console', (message) => {
    const automationLayoutWarning = message.type() === 'warning'
      && message.text().includes('Layout was forced before the page was fully loaded')
      && message.text().includes('debugger eval code');
    if (automationLayoutWarning) return;
    if (message.type() === 'error' || message.type() === 'warning') {
      signals.push(`console ${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => signals.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    const url = new URL(request.url());
    const failure = request.failure()?.errorText ?? 'unknown error';
    // Navigating away legitimately cancels in-flight resources. Keep every
    // other same-origin failure visible, including DNS, connection and HTTP
    // transport failures.
    const navigationCancellation =
      /(?:ABORTED|Load request cancelled)/i.test(failure);

    if (
      url.origin === 'http://127.0.0.1:4327' &&
      !navigationCancellation
    ) {
      signals.push(`requestfailed: ${url.pathname} (${failure})`);
    }
  });
});

test.afterEach(async ({ page, browserName }) => {
  const cspViolations = await page.evaluate(() => window.__holfCspViolations ?? []);
  expect(cspViolations, 'Content Security Policy violations').toEqual([]);

  const signals = browserSignals.get(page) ?? [];
  const webKitCspConsoleNoise =
    /Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive of the Content Security Policy\./;

  const actionableSignals =
    browserName === 'webkit' && cspViolations.length === 0
      ? signals.filter((signal) => !webKitCspConsoleNoise.test(signal))
      : signals;

  expect(actionableSignals, 'browser console, page and local-resource signals').toEqual([]);
});

async function openDrawer(page) {
  await page.locator('[data-menu-toggle]').click();
  await expect(page.locator('[data-mobile-drawer]')).toBeVisible();
}

test.describe('mobile controls', () => {
  test.use({ viewport: { width: 360, height: 580 } });

  test('drawer controls, themes and route links are interactive', async ({ page }) => {
    await page.goto('/no/');
    await openDrawer(page);
    await page.locator('[data-mobile-drawer] [data-theme-select="light"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('[data-mobile-drawer] a[href="/no/prosjekter/"]').click();
    await expect(page).toHaveURL(/\/no\/prosjekter\/$/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await openDrawer(page);
    await expect(page.locator('.mobile-language-options a[aria-current="page"] strong')).toHaveText('NO');
    await page.locator('.mobile-language-options a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/en\/projects\/$/);
    await openDrawer(page);
    await expect(page.locator('.mobile-language-options a[aria-current="page"] strong')).toHaveText('EN');
    await page.locator('[data-mobile-drawer] a[href="/en/community/"]').click();
    await expect(page).toHaveURL(/\/en\/community\/$/);
  });

  test('escape closes the drawer and restores focus', async ({ page }) => {
    await page.goto('/en/');
    const toggle = page.locator('[data-menu-toggle]');
    await toggle.click();
    await expect(page.locator('[data-mobile-drawer]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-mobile-drawer]')).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('close button, backdrop and focus trap behave consistently', async ({ page }) => {
    await page.goto('/en/');
    const toggle = page.locator('[data-menu-toggle]');
    await openDrawer(page);
    await expect(page.locator('[data-mobile-drawer] .brand')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('[data-mobile-drawer] [data-theme-select="classic"]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-mobile-drawer] .brand')).toBeFocused();
    expect(await page.locator('[data-mobile-drawer]').evaluate(node => Boolean(node.querySelector('.mobile-nav-links').compareDocumentPosition(node.querySelector('.mobile-drawer-controls')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-menu-close]')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-mobile-drawer] .mobile-nav-links a').first()).toBeFocused();
    await page.locator('[data-menu-close]').click();
    await expect(toggle).toBeFocused();
    await page.setViewportSize({ width: 768, height: 800 });
    await openDrawer(page);
    await page.locator('[data-menu-backdrop]').click({ position: { x: 4, y: 4 } });
    await expect(page.locator('[data-mobile-drawer]')).toBeHidden();
  });

  test('every localized mobile navigation link closes the drawer', async ({ page }) => {
    for (const [home, routes] of [
      ['/en/', ['/en/', '/en/projects/', '/en/community/', '/en/background/', '/en/articles/', '/en/contact/']],
      ['/no/', ['/no/', '/no/prosjekter/', '/no/fellesskap/', '/no/bakgrunn/', '/no/artikler/', '/no/kontakt/']]
    ]) {
      for (const route of routes) {
        await page.goto(home);
        await openDrawer(page);
        await page.locator(`[data-mobile-drawer] .mobile-nav-links a[href="${route}"]`).click();
        await expect(page).toHaveURL(new RegExp(`${route.replaceAll('/', '\\/')}$`));
        await expect(page.locator('[data-mobile-drawer]')).toBeHidden();
      }
    }
  });

  test('mobile hero shows headline, centered portrait, profile and sales copy in the approved order', async ({ page }) => {
    await page.goto('/no/');

    const shell = await page.locator('.hero-shell').boundingBox();
    const lead = await page.locator('.hero-lead').boundingBox();
    const visual = await page.locator('.hero-visual').boundingBox();
    const profile = await page.locator('.hero-profile').boundingBox();
    const body = await page.locator('.hero-body').boundingBox();

    expect(shell && lead && visual && profile && body).toBeTruthy();

    const portraitRatio =
      visual.width / shell.width;

    const shellCenter =
      shell.x + (shell.width / 2);

    const visualCenter =
      visual.x + (visual.width / 2);

    expect(portraitRatio).toBeGreaterThan(0.72);
    expect(portraitRatio).toBeLessThan(0.77);
    expect(Math.abs(shellCenter - visualCenter)).toBeLessThanOrEqual(1);

    expect(lead.y + lead.height).toBeLessThanOrEqual(visual.y + 1);
    expect(visual.y + visual.height).toBeLessThanOrEqual(profile.y + 1);
    expect(profile.y + profile.height).toBeLessThanOrEqual(body.y + 1);
  });
});

test('theme persists on privacy, reload and browser history', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');
  await page.locator('.desktop-control [data-theme-select="classic"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'classic');
  await page.goto('/en/privacy/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'classic');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'classic');
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'classic');
});

test('all themes persist through localized navigation sequences', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const config of [
    { home: '/en/', projects: '/en/projects/', privacy: '/en/privacy/', detail: '/en/projects/beredskap101/' },
    { home: '/no/', projects: '/no/prosjekter/', privacy: '/no/personvern/', detail: '/no/prosjekter/beredskap101/' }
  ]) {
    for (const theme of ['light', 'dark', 'classic']) {
      await page.goto(config.home);
      await page.locator(`.desktop-control [data-theme-select="${theme}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.goto(config.projects);
      await page.reload();
      await page.goto(config.privacy);
      await page.goBack();
      await page.goForward();
      await page.goto(config.detail);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.locator('[data-history-back]').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }
  }
});

test('native back and deterministic previous fallback both work', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');
  await page.locator('a[href="/en/projects/"]').first().click();
  await page.locator('[data-project-category]').selectOption('active');
  await page.locator('.project-card a:visible').first().click();
  await expect(page).toHaveURL(/\/en\/projects\/beredskap101\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/projects\/$/);

  await page.goto('/en/projects/beredskap101/');
  await page.locator('[data-history-back]').click();
  await expect(page).toHaveURL(/\/en\/projects\/$/);
});

test('images preserve content unless an explicit focal crop is configured', async ({ page }) => {
  await page.goto('/en/');

  const cropped = page.locator('[data-media-presentation="crop"]');
  await expect(cropped).toHaveCount(6);

  const featured = projectsData.filter(project => project.featured);
  for (const project of featured) {
    const image = page.locator(`.preview-project-mosaic img[src="${project.image}"][data-media-presentation="crop"][data-media-focal-point="${project.imageDisplay.card.focalPoint}"]`);
    await expect(image).toHaveCount(1);
    expect(await image.getAttribute('style')).toBeNull();
    await expect(image).toHaveCSS('object-fit', 'cover');
    await expect(image).toHaveCSS('object-position', project.imageDisplay.card.focalPoint);
  }
  const firstFeaturedCrop = page.locator('.preview-project-mosaic img[data-media-presentation="crop"]').first();

  const mosaicImages = page.locator('.preview-project-mosaic [data-media-presentation="crop"]');
  await expect(mosaicImages).toHaveCount(4);
  for (let index = 0; index < await mosaicImages.count(); index += 1) {
    await expect(mosaicImages.nth(index)).toHaveCSS('object-fit', 'cover');
  }
  await expect(
    page.locator('img[src="/media/community/hjerterom.webp"][data-media-focal-point="50% 35%"]')
  ).toHaveCount(1);

  const cropLayout = await firstFeaturedCrop.evaluate((node) => {
    const frame = node.parentElement;
    if (!(frame instanceof HTMLElement)) {
      throw new Error('Configured crop is missing its media frame');
    }

    const imageRect = node.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    const style = getComputedStyle(node);

    return {
      imageWidth: imageRect.width,
      imageHeight: imageRect.height,
      frameWidth: frameRect.width,
      frameHeight: frameRect.height,
      imageTop: imageRect.top,
      imageLeft: imageRect.left,
      frameTop: frameRect.top,
      frameLeft: frameRect.left,
      insetTop: Number.parseFloat(style.top),
      insetLeft: Number.parseFloat(style.left)
    };
  });

  expect(Math.abs(cropLayout.imageWidth - (cropLayout.frameWidth - (2 * cropLayout.insetLeft)))).toBeLessThan(1);
  expect(Math.abs(cropLayout.imageHeight - (cropLayout.frameHeight - (2 * cropLayout.insetTop)))).toBeLessThan(1);
  expect(Math.abs(cropLayout.imageTop - (cropLayout.frameTop + cropLayout.insetTop))).toBeLessThan(1);
  expect(Math.abs(cropLayout.imageLeft - (cropLayout.frameLeft + cropLayout.insetLeft))).toBeLessThan(1);

  const naturalImages = page.locator('[data-media-presentation="natural"]:visible');
  const count = await naturalImages.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const image = naturalImages.nth(index);
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((node) => {
      if (node.complete && node.naturalWidth > 0) return;
      return new Promise((resolve, reject) => {
        node.addEventListener('load', resolve, { once: true });
        node.addEventListener('error', () => reject(new Error(`Image failed to load: ${node.currentSrc || node.src}`)), { once: true });
      });
    });
    const ratios = await image.evaluate((node) => ({
      natural: node.naturalWidth / node.naturalHeight,
      rendered: node.getBoundingClientRect().width / node.getBoundingClientRect().height
    }));
    expect(Math.abs(ratios.natural - ratios.rendered)).toBeLessThan(0.03);
  }

});


test('contained community-page media stays inside its fixed frame on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 580 });

  const checks = [
    {
      route: '/en/community/',
      frame: '.community-card-media',
      image: '.community-card-media .media-image--contain'
    }
  ];

  for (const check of checks) {
    await page.goto(check.route);

    const frame = page.locator(check.frame).first();
    const image = page.locator(check.image).first();

    await expect(frame).toBeVisible();
    await expect(image).toBeVisible();
    await expect(image).toHaveCSS('object-fit', 'contain');

    const layout = await image.evaluate((node) => {
      const frameNode = node.parentElement;
      if (!(frameNode instanceof HTMLElement)) {
        throw new Error('Contained image is missing its media frame');
      }

      const imageRect = node.getBoundingClientRect();
      const frameRect = frameNode.getBoundingClientRect();
      const style = getComputedStyle(node);

      return {
        imageWidth: imageRect.width,
        imageHeight: imageRect.height,
        frameWidth: frameRect.width,
        frameHeight: frameRect.height,
        imageTop: imageRect.top,
        imageLeft: imageRect.left,
        frameTop: frameRect.top,
        frameLeft: frameRect.left,
        insetTop: Number.parseFloat(style.top),
        insetLeft: Number.parseFloat(style.left),
        frameScrollHeight: frameNode.scrollHeight,
        frameClientHeight: frameNode.clientHeight,
        frameScrollWidth: frameNode.scrollWidth,
        frameClientWidth: frameNode.clientWidth
      };
    });

    expect(Math.abs(layout.imageWidth - (layout.frameWidth - (2 * layout.insetLeft))), check.route).toBeLessThan(1);
    expect(Math.abs(layout.imageHeight - (layout.frameHeight - (2 * layout.insetTop))), check.route).toBeLessThan(1);
    expect(Math.abs(layout.imageTop - (layout.frameTop + layout.insetTop)), check.route).toBeLessThan(1);
    expect(Math.abs(layout.imageLeft - (layout.frameLeft + layout.insetLeft)), check.route).toBeLessThan(1);
    expect(layout.frameScrollHeight - layout.frameClientHeight, check.route).toBeLessThanOrEqual(1);
    expect(layout.frameScrollWidth - layout.frameClientWidth, check.route).toBeLessThanOrEqual(1);
  }
});

test('homepage previews share one balanced card structure across breakpoints', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');

  const cards = page.locator('.preview-grid .preview-card');
  const media = page.locator('.preview-grid .preview-card-media');
  await expect(cards).toHaveCount(3);
  await expect(page.locator('.background-preview, .preview-card-media-wide')).toHaveCount(0);
  await expect(media.locator('[data-media-presentation="crop"]')).toHaveCount(6);
  await expect(cards.nth(1)).toHaveClass(/preview-card--projects/);
  await expect(cards.nth(1).locator('[data-featured-project]')).toHaveCount(4);

  const desktop = await cards.evaluateAll((nodes) => nodes.map((node) => {
    const card = node.getBoundingClientRect();
    const image = node.querySelector('.preview-card-media').getBoundingClientRect();
    const copy = node.querySelector('.preview-card-copy').getBoundingClientRect();
    const cta = node.querySelector('.text-link').getBoundingClientRect();
    return { card, image, copy, cta };
  }));

  expect(Math.max(...desktop.map(({ card }) => card.width)) - Math.min(...desktop.map(({ card }) => card.width))).toBeLessThanOrEqual(1);
  expect(Math.max(...desktop.map(({ card }) => card.height)) - Math.min(...desktop.map(({ card }) => card.height))).toBeLessThanOrEqual(1);
  expect(Math.max(...desktop.map(({ image }) => image.width)) - Math.min(...desktop.map(({ image }) => image.width))).toBeLessThanOrEqual(1);
  expect(Math.max(...desktop.map(({ image }) => image.height)) - Math.min(...desktop.map(({ image }) => image.height))).toBeLessThanOrEqual(1);
  expect(Math.max(...desktop.map(({ cta }) => cta.bottom)) - Math.min(...desktop.map(({ cta }) => cta.bottom))).toBeLessThanOrEqual(1);
  expect(desktop.every(({ image, copy }) => image.bottom <= copy.top + 1)).toBe(true);

  await page.setViewportSize({ width: 980, height: 900 });
  const intermediate = await cards.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()));
  for (let index = 0; index < intermediate.length - 1; index += 1) {
    expect(intermediate[index].bottom).toBeLessThanOrEqual(intermediate[index + 1].top + 1);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await cards.evaluateAll((nodes) => nodes.map((node) => {
    const card = node.getBoundingClientRect();
    const image = node.querySelector('.preview-card-media').getBoundingClientRect();
    const copy = node.querySelector('.preview-card-copy').getBoundingClientRect();
    return { card, image, copy };
  }));
  for (let index = 0; index < mobile.length - 1; index += 1) {
    expect(mobile[index].card.bottom).toBeLessThanOrEqual(mobile[index + 1].card.top + 1);
  }
  expect(mobile.every(({ card, image, copy }) =>
    Math.abs(card.width - image.width) <= 2 && image.bottom <= copy.top + 1
  )).toBe(true);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('community records render once in configured sections without visible years', async ({ page }) => {
  for (const [route, projectPrefix] of [
    ['/en/community/', '/en/projects/'],
    ['/no/fellesskap/', '/no/prosjekter/']
  ]) {
    await page.goto(route);
    const sections = page.locator('[data-community-section]');
    await expect(sections).toHaveCount(communitySectionsData.length);
    await expect(page.locator('[data-community-item]')).toHaveCount(communityData.length);

    for (let index = 0; index < communitySectionsData.length; index += 1) {
      const configured = communitySectionsData[index];
      const section = sections.nth(index);
      await expect(section).toHaveAttribute('data-community-section', configured.id);
      await expect(section.locator('h2')).not.toHaveText('');
      const renderedIds = await section.locator('[data-community-item]').evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('data-community-item'))
      );
      expect(renderedIds).toEqual(configured.items);
    }

    for (const item of communityData) {
      const card = page.locator(`[data-community-item="${item.id}"]`);
      await expect(card).toHaveCount(1);
      if (item.projectSlug) {
        await expect(card.locator('a.text-link')).toHaveAttribute('href', `${projectPrefix}${item.projectSlug}/`);
      }
    }

    await expect(page.locator('[data-community-item="cact"] img')).toHaveAttribute('src', '/media/community/cact.webp');
    expect((await page.locator('.item-meta').allTextContents()).join(' ')).not.toMatch(/2024|2025|2026/);
    await expect(page.locator('.page-hero')).toBeVisible();
  }
});

test('Polaris branding case study renders supporting evidence responsively', async ({ page }) => {
  const project = projectBySlugData.get('polaris-branding-products');
  expect(project?.showcase?.images?.length).toBeGreaterThan(0);
  for (const route of ['/en/projects/polaris-branding-products/', '/no/prosjekter/polaris-branding-products/']) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(route);
    await expect(page.locator('.project-showcase h2')).not.toHaveText('');
    await expect(page.locator('.project-showcase-item')).toHaveCount(project.showcase.images.length);
    const renderedSources = await page.locator('.project-showcase-item img').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('src'))
    );
    expect(renderedSources).toEqual(project.showcase.images.map(({ src }) => src));
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 390, height: 844 });
    const columns = await page.locator('.project-showcase-grid').evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(1);
    overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
});

test('public event-page links are equal on mobile and status is not duplicated in the hero', async ({ page }) => {
  const project = projectBySlugData.get('polaris-events-and-scenarios');
  const expectedHrefs = (project?.links ?? []).map(({ url }) => url);
  expect(expectedHrefs.length).toBeGreaterThan(1);

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/en/projects/polaris-events-and-scenarios/');

  await expect(page.locator('.project-detail-title .status-pill')).toHaveCount(0);
  await expect(page.locator('.project-detail-actions-label')).not.toHaveText('');
  const links = page.locator('.project-detail-action-links .button');
  await expect(links).toHaveCount(expectedHrefs.length);
  const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
  expect(hrefs).toEqual(expectedHrefs);
  const boxes = await links.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().width));
  expect(Math.max(...boxes) - Math.min(...boxes)).toBeLessThan(1);
  for (let index = 0; index < await links.count(); index += 1) {
    await expect(links.nth(index)).not.toHaveText('');
  }
});

test('Gratitude Journal keeps both localized routes and external actions', async ({ page }) => {
  const project = projectBySlugData.get('gratitude-journal');
  const expectedHrefs = (project?.links ?? []).map(({ url }) => url);
  expect(expectedHrefs.length).toBeGreaterThan(0);
  for (const route of ['/en/projects/gratitude-journal/', '/no/prosjekter/gratitude-journal/']) {
    await page.goto(route);
    await expect(page.locator('h1')).not.toHaveText('');
    const links = page.locator('.project-detail-action-links .button');
    await expect(links).toHaveCount(expectedHrefs.length);
    const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
    expect(hrefs).toEqual(expectedHrefs);
  }
});

test('contact pages expose one direct professional email path', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });

  for (const route of ['/en/contact/', '/no/kontakt/']) {
    await page.goto(route);

    const emailLinks = page.locator(
      'a[href="mailto:info@holf.services"]'
    );

    await expect(emailLinks).toHaveCount(1);

    await emailLinks.first().focus();
    await expect(emailLinks.first()).toBeFocused();

    await expect(
      page.locator('.site-contact-cta')
    ).toHaveCount(0);

    await expect(
      page.locator('.contact-band')
    ).toHaveCount(0);

    // The contact contract is one keyboard-accessible email action and
    // usable navigation, not an undocumented fixed footer pixel height.
    await expect(page.locator('.site-footer')).toBeVisible();
    const utilityHref = route.startsWith('/en/')
      ? '/en/simpleutility/'
      : '/no/simpleutility/';
    await expect(page.locator(`.site-footer nav a[href="${utilityHref}"]`)).toBeVisible();

    const layout = await page.evaluate(() => {
      const footer = document.querySelector('.site-footer');
      return {
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        footerOverflow: footer
          ? footer.scrollWidth - footer.clientWidth
          : Infinity
      };
    });

    expect(layout.overflow, route).toBeLessThanOrEqual(1);
    expect(layout.footerOverflow, route).toBeLessThanOrEqual(1);
  }
});

test('key pages load no third-party subresources', async ({ page }) => {
  const externalSubresources = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest()) return;
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4327') {
      externalSubresources.push(`${request.resourceType()}: ${url.origin}${url.pathname}`);
    }
  });
  for (const route of ['/en/', '/en/projects/', '/en/projects/beredskap101/', '/en/contact/', '/en/privacy/', '/no/']) {
    await page.goto(route);
  }
  expect(externalSubresources).toEqual([]);
});

test('project groups and concept domains have intentional row composition', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/projects/');

  const category = page.locator('[data-project-category]');
  await expect(category).toHaveValue('');
  await expect(category.locator('option')).toHaveCount(projectDomainsData.length + 2);
  await expect(page.locator('[data-project-panel]:visible')).toHaveCount(0);
  await category.selectOption('active');
  const activePanel = page.locator('[data-project-panel="active"]');
  expect(await activePanel.evaluate((node) => node.open)).toBe(true);
  await expect(activePanel.locator(':scope > summary h2')).not.toHaveText('');
  await expect(activePanel.locator('details')).toHaveCount(0);
  await expect(activePanel.locator('.project-card')).toHaveCount(visibleActiveProjectsData.length);

  const portfolioGroups = activePanel.locator('[data-portfolio-group]');
  await expect(portfolioGroups).toHaveCount(portfolioGroupsData.length);
  for (let groupIndex = 0; groupIndex < portfolioGroupsData.length; groupIndex += 1) {
    const configured = portfolioGroupsData[groupIndex];
    const group = portfolioGroups.nth(groupIndex);
    await expect(group).toHaveAttribute('data-portfolio-group', configured.id);
    await expect(group.locator(':scope > header > h3')).not.toHaveText('');
    const cards = group.locator('.project-card');
    await expect(cards).toHaveCount(configured.projects.length);
    expect(await cardSlugs(cards)).toEqual(sortedEnglishSlugs(configured.projects));

    const grid = group.locator('.project-index-grid--portfolio');
    expect(await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(3);
    expect(await grid.evaluate((node) => getComputedStyle(node).alignItems)).toBe('start');
  }

  const conceptSection = page.locator('.project-group--concepts');
  const domains = conceptSection.locator('[data-concept-domain]');
  await expect(domains).toHaveCount(projectDomainsData.length);
  await expect(conceptSection.locator('.project-card')).toHaveCount(conceptProjectsData.length);

  for (let domainIndex = 0; domainIndex < projectDomainsData.length; domainIndex += 1) {
    const domain = domains.nth(domainIndex);
    await expect(domain).toHaveAttribute('data-concept-domain', projectDomainsData[domainIndex].id);
    expect(await domain.evaluate((node) => node.open)).toBe(false);
  }

  let previousDomain = null;
  for (let domainIndex = 0; domainIndex < projectDomainsData.length; domainIndex += 1) {
    const configured = projectDomainsData[domainIndex];
    const domain = domains.nth(domainIndex);
    await category.selectOption(configured.id);
    await expect(page.locator('[data-project-panel]:visible')).toHaveCount(1);
    expect(await domain.evaluate((node) => node.open)).toBe(true);
    expect(await activePanel.evaluate((node) => node.open)).toBe(false);
    if (previousDomain) expect(await previousDomain.evaluate((node) => node.open)).toBe(false);
    await expect(page.locator('[data-project-panel][open]')).toHaveCount(1);

    const configuredDomainSlugs = configured.subgroups
      ? configured.subgroups.flatMap((subgroup) => subgroup.projects)
      : (configured.projects ?? []);
    const cards = domain.locator('.project-card');
    await expect(cards).toHaveCount(configuredDomainSlugs.length);

    if (configured.subgroups) {
      const subgroups = domain.locator('[data-concept-subgroup]');
      await expect(subgroups).toHaveCount(configured.subgroups.length);
      for (let subgroupIndex = 0; subgroupIndex < configured.subgroups.length; subgroupIndex += 1) {
        const configuredSubgroup = configured.subgroups[subgroupIndex];
        const subgroup = subgroups.nth(subgroupIndex);
        await expect(subgroup).toHaveAttribute('data-concept-subgroup', configuredSubgroup.id);
        await expect(subgroup.locator(':scope > header > h3')).not.toHaveText('');
        const grid = subgroup.locator('.project-index-grid--concept-domain');
        const gridCards = grid.locator('.project-card');
        await expect(gridCards).toHaveCount(configuredSubgroup.projects.length);
        expect(await cardSlugs(gridCards)).toEqual(sortedEnglishSlugs(configuredSubgroup.projects));
        const columns = await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length);
        expect(columns).toBe(3);
        for (let rowStart = 0; rowStart < configuredSubgroup.projects.length; rowStart += columns) {
          const rowBoxes = [];
          for (let index = rowStart; index < Math.min(rowStart + columns, configuredSubgroup.projects.length); index += 1) {
            rowBoxes.push(await gridCards.nth(index).boundingBox());
          }
          expect(rowBoxes.every(Boolean)).toBeTruthy();
          const heights = rowBoxes.map((box) => box.height);
          expect(Math.max(...heights) - Math.min(...heights), `${configured.id}/${configuredSubgroup.id} row ${rowStart / columns + 1}`).toBeLessThanOrEqual(1);
        }
      }
    } else {
      const grid = domain.locator('.project-index-grid--concept-domain');
      const gridCards = grid.locator('.project-card');
      await expect(gridCards).toHaveCount(configuredDomainSlugs.length);
      expect(await cardSlugs(gridCards)).toEqual(sortedEnglishSlugs(configuredDomainSlugs));
      const columns = await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(3);
      for (let rowStart = 0; rowStart < configuredDomainSlugs.length; rowStart += columns) {
        const rowBoxes = [];
        for (let index = rowStart; index < Math.min(rowStart + columns, configuredDomainSlugs.length); index += 1) {
          rowBoxes.push(await gridCards.nth(index).boundingBox());
        }
        expect(rowBoxes.every(Boolean)).toBeTruthy();
        const heights = rowBoxes.map((box) => box.height);
        expect(Math.max(...heights) - Math.min(...heights), `${configured.id} row ${rowStart / columns + 1}`).toBeLessThanOrEqual(1);
      }
    }

    previousDomain = domain;
  }

  const lastDomain = domains.last();
  await lastDomain.locator('summary').click();
  await expect(category).toHaveValue('');
  await expect(category).toBeFocused();
  expect(await lastDomain.evaluate((node) => node.open)).toBe(false);
  await expect(page.locator('[data-project-panel][open]')).toHaveCount(0);

  await category.selectOption(projectDomainsData[0].id);
  await category.selectOption('active');
  expect(await activePanel.evaluate((node) => node.open)).toBe(true);
  await expect(conceptSection.locator('[data-concept-domain][open]')).toHaveCount(0);
});

test('project grids respect intermediate and mobile column limits', async ({ page }) => {
  await page.goto('/en/projects/');
  const active = page.locator('[data-project-panel="active"]');
  const firstConceptDomain = page.locator('[data-concept-domain]').first();
  await expect(firstConceptDomain).toBeAttached();

  for (const [width, expectedColumns] of [[900, 2], [680, 1]]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('[data-project-category]').selectOption('active');
    const portfolioGrids = active.locator('.project-index-grid--portfolio');
    await expect(portfolioGrids).toHaveCount(portfolioGroupsData.length);
    for (let index = 0; index < await portfolioGrids.count(); index += 1) {
      expect(await portfolioGrids.nth(index).evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(expectedColumns);
    }

    await page.locator('[data-project-category]').selectOption(projectDomainsData[0].id);
    const conceptGrids = firstConceptDomain.locator('.project-index-grid--concept-domain');
    const firstDomainConfig = projectDomainsData[0];
    await expect(conceptGrids).toHaveCount(firstDomainConfig.subgroups?.length ?? 1);
    for (let index = 0; index < await conceptGrids.count(); index += 1) {
      expect(await conceptGrids.nth(index).evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(expectedColumns);
    }
  }
});

test('portfolio and community sections use scoped wide-desktop density without narrowing smaller viewports', async ({ page }) => {
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1600, height: 900 },
    { width: 1440, height: 900 },
    { width: 1101, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 320, height: 568 }
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/en/projects/');
    await page.locator('[data-project-category]').selectOption('active');
    const portfolioGroups = page.locator('.portfolio-project-group');
    await expect(portfolioGroups).toHaveCount(portfolioGroupsData.length);

    const portfolioMetrics = await portfolioGroups.evaluateAll((nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      const parentRect = node.parentElement.getBoundingClientRect();
      const tracks = getComputedStyle(node.querySelector('.project-index-grid')).gridTemplateColumns.split(' ').length;
      return {
        width: rect.width,
        parentWidth: parentRect.width,
        leftGap: rect.left - parentRect.left,
        rightGap: parentRect.right - rect.right,
        tracks
      };
    }));

    if (viewport.width >= 1201) {
      for (const metric of portfolioMetrics) {
        expect(metric.width, `${viewport.width}px portfolio width`).toBeLessThanOrEqual(1080.5);
        expect(Math.abs(metric.leftGap - metric.rightGap), `${viewport.width}px portfolio centering`).toBeLessThanOrEqual(1);
      }
    } else {
      for (const metric of portfolioMetrics) {
        expect(Math.abs(metric.width - metric.parentWidth), `${viewport.width}px portfolio available width`).toBeLessThanOrEqual(1);
      }
    }
    const expectedPortfolioTracks = viewport.width > 1200 ? 3 : viewport.width > 680 ? 2 : 1;
    for (const metric of portfolioMetrics) {
      expect(metric.tracks, `${viewport.width}px portfolio columns`).toBe(expectedPortfolioTracks);
    }

    let overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${viewport.width}px projects overflow`).toBeLessThanOrEqual(1);

    await page.goto('/en/community/');
    const communitySections = page.locator('.community-section');
    await expect(communitySections).toHaveCount(communitySectionsData.length);
    const communityMetrics = await communitySections.evaluateAll((nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        width: rect.width,
        leftGap: rect.left,
        rightGap: document.documentElement.clientWidth - rect.right,
        tracks: getComputedStyle(node.querySelector('.community-grid')).gridTemplateColumns.split(' ').length
      };
    }));
    if (viewport.width >= 1201) {
      for (const metric of communityMetrics) {
        expect(metric.width, `${viewport.width}px community width`).toBeLessThanOrEqual(1080.5);
        expect(Math.abs(metric.leftGap - metric.rightGap), `${viewport.width}px community centering`).toBeLessThanOrEqual(1);
      }
    }
    for (const metric of communityMetrics) {
      expect(metric.tracks, `${viewport.width}px community columns`).toBe(viewport.width > 980 ? 2 : 1);
    }
    overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${viewport.width}px community overflow`).toBeLessThanOrEqual(1);
  }
});

test('project search matches localized fields and restores panel browsing', async ({ page }) => {
  const normalizeSearch = (value, locale) => value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase(locale);

  const exerciseSearch = async ({ route, locale }) => {
    await page.goto(route);
    const searchRoot = page.locator('[data-project-search]');
    const search = page.locator('[data-project-search-input]');
    const panels = page.locator('[data-project-panels]');
    const output = page.locator('[data-project-search-results]');
    const allResults = page.locator('[data-project-search-result]');
    const visibleResults = page.locator('[data-project-search-result]:visible');
    const status = page.locator('[data-project-search-status]');

    await expect(search).toBeVisible();
    await expect(search).toHaveAttribute('placeholder', /.+/);
    await expect(panels).toBeVisible();
    const category = page.locator('[data-project-category]');
    await expect(category).toHaveValue('');
    await category.selectOption('active');

    const records = await allResults.evaluateAll((nodes) => nodes.map((node) => ({
      title: node.querySelector('h2')?.textContent?.trim() ?? '',
      href: node.querySelector('a')?.getAttribute('href') ?? '',
      searchText: node.dataset.searchText ?? ''
    })));
    expect(records.length).toBeGreaterThan(1);

    const uniqueRecord = records.find((record) => {
      const query = normalizeSearch(record.title, locale);
      return query && records.filter((candidate) => normalizeSearch(candidate.searchText, locale).includes(query)).length === 1;
    });
    expect(uniqueRecord).toBeTruthy();
    if (!uniqueRecord) throw new Error('Search fixture did not contain a uniquely searchable current project title');

    await search.fill(uniqueRecord.title);
    await expect(visibleResults).toHaveCount(1);
    await expect(output.locator(`a[href="${uniqueRecord.href}"]`)).toBeVisible();
    await expect(panels).toHaveAttribute('hidden', '');
    await expect(output).not.toHaveAttribute('hidden', '');
    await expect(status).toHaveText((await searchRoot.getAttribute('data-result-singular')) ?? '');

    const words = [...new Set(records.flatMap((record) =>
      normalizeSearch(record.searchText, locale).split(/[^\p{Letter}\p{Number}-]+/u).filter((word) => word.length >= 5)
    ))];
    const pluralCase = words
      .map((query) => ({
        query,
        count: records.filter((record) => normalizeSearch(record.searchText, locale).includes(query)).length
      }))
      .find(({ count }) => count > 1 && count < records.length);
    expect(pluralCase).toBeTruthy();
    if (!pluralCase) throw new Error('Search fixture did not contain a current term shared by multiple projects');

    await search.fill(pluralCase.query);
    await expect(visibleResults).toHaveCount(pluralCase.count);
    const pluralTemplate = (await searchRoot.getAttribute('data-result-plural')) ?? '';
    await expect(status).toHaveText(pluralTemplate.replace('{count}', String(pluralCase.count)));

    await page.locator('[data-project-search-clear]').click();
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await expect(panels).not.toHaveAttribute('hidden', '');
    await expect(category).toHaveValue('active');
    await expect(page.locator('[data-project-panel="active"]')).toBeVisible();
    await expect(output).toHaveAttribute('hidden', '');

    const portfolioGroup = page.locator('[data-portfolio-group]').first();
    await expect(portfolioGroup).toBeAttached();
    const taxonomyQuery = (await portfolioGroup.locator(':scope > header > h3').textContent())?.trim() ?? '';
    const taxonomyHrefs = await portfolioGroup.locator('.project-card a').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href')).filter(Boolean)
    );
    expect(taxonomyQuery).not.toBe('');
    expect(taxonomyHrefs.length).toBeGreaterThan(0);
    await search.fill(taxonomyQuery);
    for (const href of taxonomyHrefs) {
      await expect(output.locator(`a[href="${href}"]`), `${taxonomyQuery}: ${href}`).toBeVisible();
    }

    const impossibleQuery = 'zzzz-no-project-should-match-7f4c2a';
    await search.fill(impossibleQuery);
    await expect(visibleResults).toHaveCount(0);
    await expect(status).toHaveText((await searchRoot.getAttribute('data-no-results')) ?? '');
    await expect(output.locator('a[href*="polaris-events-and-scenarios"]')).toHaveCount(0);

    await search.fill(uniqueRecord.title);
    const resultLink = visibleResults.locator('a').first();
    await resultLink.focus();
    await expect(resultLink).toBeFocused();
    const targetHref = await resultLink.getAttribute('href');
    if (!targetHref) throw new Error('Search result is missing its project href');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${targetHref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));

    return { pluralQuery: pluralCase.query };
  };

  await page.setViewportSize({ width: 1280, height: 900 });
  const english = await exerciseSearch({ route: '/en/projects/', locale: 'en-GB' });

  await page.goBack();
  const search = page.locator('[data-project-search-input]');
  await search.fill(english.pluralQuery);
  await page.locator('[data-project-search-clear]').click();
  await expect(search).toHaveValue('');
  await expect(page.locator('[data-project-panels]')).not.toHaveAttribute('hidden', '');
  await expect(page.locator('[data-project-search-results]')).toHaveAttribute('hidden', '');

  await exerciseSearch({ route: '/no/prosjekter/', locale: 'nb-NO' });
  await page.goBack();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('project category dropdown stays accessible and shows only the selected category', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    for (const route of ['/en/projects/', '/no/prosjekter/']) {
      await page.goto(route);
      const category = page.locator('[data-project-category]');
      await expect(category).toBeVisible();
      await expect(category).toHaveValue('');
      await expect(page.locator('[data-project-panel]:visible')).toHaveCount(0);
      await category.selectOption('analysis-and-decision-support');
      await expect(page.locator('[data-concept-domain="analysis-and-decision-support"]')).toBeVisible();
      await expect(page.locator('[data-project-panel]:visible')).toHaveCount(1);
      await category.selectOption('personal-productivity-and-utilities');
      await expect(page.locator('[data-concept-domain="analysis-and-decision-support"]')).toBeHidden();
      await expect(page.locator('[data-concept-domain="personal-productivity-and-utilities"]')).toBeVisible();
      await expect(page.locator('[data-project-panel][open]')).toHaveCount(1);
      await expect(page.locator('[data-project-panel]:visible')).toHaveCount(1);
      await category.selectOption('active');
      await expect(page.locator('.project-group--concepts')).toBeHidden();
      await expect(page.locator('[data-project-panel="active"]')).toBeVisible();
      await category.selectOption('');
      await expect(page.locator('[data-project-panel]:visible')).toHaveCount(0);
      await expect(category).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
});

test('back and forward navigation preserve project panel and scroll restoration', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/projects/');
  const reflection = page.locator('[data-concept-domain="reflection-and-journaling"]');
  await page.locator('[data-project-category]').selectOption('reflection-and-journaling');
  await reflection.locator(':scope > summary').evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await page.evaluate(() => window.scrollY);
  await reflection.locator('.project-card a').first().click();
  await expect(page).toHaveURL(/\/en\/projects\/memento-mori-journal\/$/);
  await page.goBack();
  await expect(page.locator('[data-project-category]')).toHaveValue('reflection-and-journaling');
  await expect(reflection).toBeVisible();
  expect(await reflection.evaluate((node) => node.open)).toBe(true);
  expect(await page.locator('[data-project-panel="active"]').evaluate((node) => node.open)).toBe(false);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(before - 5);
});

test('project index reload returns to the top with no category selected', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/projects/');
  const lowerDomain = page.locator('[data-concept-domain="reflection-and-journaling"]');
  await page.locator('[data-project-category]').selectOption('reflection-and-journaling');
  expect(await lowerDomain.evaluate((node) => node.open)).toBe(true);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.reload();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
  await expect(page.locator('[data-project-category]')).toHaveValue('');
  await expect(page.locator('[data-project-panel][open]')).toHaveCount(0);
  await expect(page.locator('[data-project-panel]:visible')).toHaveCount(0);
});

// PR: representative minima and actual breakpoint boundaries; release/default:
// retain all 20 original viewports in all four browser profiles.
const isPrTier = process.env.HOLF_E2E_TIER === 'pr';
const allOverflowViewports = [
  { width: 320, height: 568 },
  { width: 360, height: 580 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 679, height: 900 },
  { width: 681, height: 900 },
  { width: 768, height: 1024 },
  { width: 979, height: 900 },
  { width: 981, height: 900 },
  { width: 1024, height: 768 },
  { width: 1099, height: 900 },
  { width: 1101, height: 900 },
  { width: 1199, height: 900 },
  { width: 1200, height: 900 },
  { width: 1201, height: 900 },
  { width: 1280, height: 800 },
  { width: 1359, height: 900 },
  { width: 1361, height: 900 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 }
];
const prOverflowWidths = new Set([320, 390, 679, 681, 979, 981, 1199, 1201, 1440]);
for (const viewport of (isPrTier
  ? allOverflowViewports.filter(({ width }) => prOverflowWidths.has(width))
  : allOverflowViewports)) {
  test(`no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/en/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('native desktop reproduces the approved production density', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 722 });

  for (const route of ['/en/', '/no/']) {
    await page.goto(route);

    const metrics = await page.evaluate(() => {
      const box = (selector) => {
        const rect =
          document.querySelector(selector)
            .getBoundingClientRect();

        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height
        };
      };

      const buttons = [
        ...document.querySelectorAll(
          '.hero-copy .button'
        )
      ].map((button) => {
        const rect = button.getBoundingClientRect();

        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height
        };
      });

      return {
        bodyFontSize:
          parseFloat(getComputedStyle(document.body).fontSize),

        headingFontSize:
          parseFloat(
            getComputedStyle(
              document.querySelector('.hero-copy h1')
            ).fontSize
          ),

        header: box('.site-header'),
        hero: box('.hero'),
        shell: box('.hero-shell'),
        copy: box('.hero-copy'),
        portrait: box('.hero-visual'),
        profile: box('.hero-profile'),
        principles: box('.principles'),
        buttons
      };
    });

    // Pixel-exact reference geometry is useful for deliberate visual audits,
    // not as a release veto on unrelated content or standalone tool changes.
    if (!isPrTier) {
      expect(metrics.bodyFontSize, route)
        .toBeCloseTo(14.4, 1);

      expect(metrics.headingFontSize, route)
        .toBeCloseTo(54.4, 1);

      expect(metrics.header.height, route)
        .toBeCloseTo(72, 1);

      expect(metrics.shell.x, route)
        .toBeCloseTo(43.2, 1);

      expect(metrics.shell.width, route)
        .toBeCloseTo(1193.6, 1);

      expect(metrics.copy.width, route)
        .toBeCloseTo(491.8, 0);

      expect(metrics.portrait.width, route)
        .toBeCloseTo(374.8, 0);

      expect(metrics.profile.width, route)
        .toBeCloseTo(224.8, 0);
    }

    expect(metrics.buttons).toHaveLength(3);

    if (!isPrTier) {
      for (const button of metrics.buttons) {
        expect(button.height, route).toBeCloseTo(43.2, 1);
      }
    }

    expect(
      Math.abs(
        metrics.buttons[0].y -
        metrics.buttons[1].y
      ),
      route
    ).toBeLessThanOrEqual(1);

    for (const button of metrics.buttons) {
      expect(button.height, `${route}: CTA must retain a usable hit area`).toBeGreaterThanOrEqual(24);
      expect(button.width, `${route}: CTA must retain a usable hit area`).toBeGreaterThanOrEqual(24);
      expect(button.x, `${route}: CTA must stay inside the hero copy`).toBeGreaterThanOrEqual(metrics.copy.x - 1);
      expect(button.x + button.width, `${route}: CTA must stay inside the hero copy`).toBeLessThanOrEqual(metrics.copy.x + metrics.copy.width + 1);
      expect(button.y, `${route}: CTA must stay inside the hero copy`).toBeGreaterThanOrEqual(metrics.copy.y - 1);
      expect(button.y + button.height, `${route}: CTA must stay inside the hero copy`).toBeLessThanOrEqual(metrics.copy.y + metrics.copy.height + 1);
    }

    for (let left = 0; left < metrics.buttons.length; left += 1) {
      for (let right = left + 1; right < metrics.buttons.length; right += 1) {
        const a = metrics.buttons[left];
        const b = metrics.buttons[right];
        const overlapsHorizontally = a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1;
        const overlapsVertically = a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
        expect(overlapsHorizontally && overlapsVertically, `${route}: CTA buttons must not overlap`).toBe(false);
      }
    }

    expect(
      Math.abs(
        metrics.hero.y +
        metrics.hero.height -
        metrics.principles.y
      ),
      `${route}: principles must directly follow the hero`
    ).toBeLessThanOrEqual(1);


  }
});

test('desktop hero keeps stable three-part positioning across localized copy', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  const layouts = [];

  for (const route of ['/en/', '/no/']) {
    await page.goto(route);

    const metrics = await page.evaluate(() => {
      const box = (selector) => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height
        };
      };

      const shell = box('.hero-shell');
      const copy = box('.hero-copy');
      const visual = box('.hero-visual');
      const profile = box('.hero-profile');

      return {
        shell,
        copy,
        visual,
        profile,
        offsets: {
          copy: copy.y - shell.y,
          visual: visual.y - shell.y,
          profile: profile.y - shell.y
        }
      };
    });

    expect(
      metrics.copy.x + metrics.copy.width,
      `${route}: hero copy must remain left of the portrait`
    ).toBeLessThanOrEqual(metrics.visual.x + 1);

    expect(
      metrics.visual.x + metrics.visual.width,
      `${route}: portrait must remain left of the profile`
    ).toBeLessThanOrEqual(metrics.profile.x + 1);

    expect(
      Math.abs(metrics.offsets.copy - metrics.offsets.profile),
      `${route}: copy and profile must share the same desktop top anchor`
    ).toBeLessThanOrEqual(1);

    expect(
      metrics.offsets.visual,
      `${route}: portrait must retain its intentional lower desktop offset`
    ).toBeGreaterThan(metrics.offsets.copy);

    layouts.push({ route, ...metrics });
  }

  const [english, norwegian] = layouts;

  for (const part of ['copy', 'visual', 'profile']) {
    expect(
      Math.abs(english.offsets[part] - norwegian.offsets[part]),
      `${part}: localized copy length must not change desktop vertical positioning`
    ).toBeLessThanOrEqual(1);
  }
});

test('intermediate hero profile gives its list the full profile width', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto('/no/');
  const metrics = await page.evaluate(() => {
    const profile = document.querySelector('.hero-profile').getBoundingClientRect();
    const list = document.querySelector('.profile-list').getBoundingClientRect();
    const overflowingItems = [...document.querySelectorAll('.profile-list li')]
      .filter((item) => item.scrollWidth - item.clientWidth > 1)
      .map((item) => item.textContent.trim());
    return {
      profile: { x: profile.x, width: profile.width },
      list: { x: list.x, width: list.width },
      overflowingItems
    };
  });
  expect(Math.abs(metrics.profile.x - metrics.list.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(metrics.profile.width - metrics.list.width)).toBeLessThanOrEqual(1);
  expect(metrics.overflowingItems).toEqual([]);
});

test('long Norwegian headings stay inside their containers', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const route of ['/no/personvern/', '/no/prosjekter/drawn-by-sound/', '/no/fellesskap/']) {
    await page.goto(route);
    const violations = await page.locator('h1, h2, h3').evaluateAll((headings) => headings
      .filter((heading) => {
        const box = heading.getBoundingClientRect();
        const parentBox = heading.parentElement?.getBoundingClientRect();
        return parentBox && (box.left < parentBox.left - 1 || box.right > parentBox.right + 1);
      })
      .map((heading) => heading.textContent?.trim()));
    expect(violations, route).toEqual([]);
  }
});

test('keyboard users can skip navigation, open controls and follow the primary path', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');
  // WebKit's headless port does not expose Safari's system-level "highlight
  // each item" preference, so link traversal cannot be enabled in this test.
  if (browserName === 'webkit') await page.locator('.skip-link').focus();
  else await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();

  await page.locator('.language-menu summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.language-menu')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('.language-menu')).not.toHaveAttribute('open', '');

  const primary = page.locator('.hero-copy .button-primary');

  await expect(primary).toHaveAttribute(
    'href',
    'mailto:info@holf.services'
  );

  await primary.evaluate((node) => {
    node.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        node.setAttribute('data-test-activated', 'true');
      },
      { once: true }
    );
  });

  await primary.focus();
  await expect(primary).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(primary).toHaveAttribute(
    'data-test-activated',
    'true'
  );
  });

for (const route of ['/en/', '/en/projects/', '/en/projects/beredskap101/', '/en/contact/', '/en/privacy/', '/no/']) {
  test(`automated accessibility scan passes on ${route}`, async ({ page }) => {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations, route).toEqual([]);
  });
}

test('automated accessibility scan passes with the mobile drawer open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/');
  await openDrawer(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});


test('key mobile routes have no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    '/no/',
    '/no/prosjekter/',
    '/no/prosjekter/beredskap101/',
    '/no/fellesskap/',
    '/no/bakgrunn/',
    '/no/artikler/',
    '/no/personvern/'
  ]) {
    await page.goto(route);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, route).toBeLessThanOrEqual(1);
  }
});

test('404 resolves the stored theme', async ({ page }) => {
  await page.goto('/en/');
  await page.evaluate(() => localStorage.setItem('holf-theme', 'light'));
  await page.goto('/404.html');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
})

test('projects support cards and utility gallery stay aligned and share the tool inventory', async ({ page }) => {
  for (const [route, hub] of [['/en/projects/', '/en/simpleutility/'], ['/no/prosjekter/', '/no/simpleutility/']]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    const utility = page.locator('.utility-card--featured');
    const activity = page.locator('.github-activity--compact .activity-panel');
    const category = page.locator('[data-project-category]');
    const search = page.locator('[data-project-search-input]');
    const [u, a, c, s] = await Promise.all([utility.boundingBox(), activity.boundingBox(), category.boundingBox(), search.boundingBox()]);
    expect(u && a && c && s).toBeTruthy();
    expect(Math.abs(u.height - a.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(u.width - a.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(c.y - s.y)).toBeLessThanOrEqual(2);
    expect(c.x).toBeLessThan(s.x);
    await expect(utility.locator('.utility-feature-preview:visible')).toHaveCount(4);
    await expect(utility.locator('.utility-feature-preview svg')).toHaveCount(4);
    await expect(utility.locator('.utility-feature-preview img')).toHaveCount(0);
    await expect(utility.locator('.utility-feature-preview small')).toHaveText(route.startsWith('/en/') ? ['Checklists', 'Release reports', 'Diagrams', 'Visual reports'] : ['Sjekklister', 'Versjonsrapporter', 'Diagrammer', 'Visuelle rapporter']);
    const countText = await utility.locator('[data-utility-count]').textContent();
    const [count, scriptCount, commandCount] = (countText.match(/\d+/g) ?? []).map(Number);
    expect(scriptCount).toBeGreaterThan(0);
    expect(commandCount).toBeGreaterThan(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(utility.locator('.utility-feature-preview:visible')).toHaveCount(2);
    expect((await category.boundingBox()).y).toBeLessThan((await search.boundingBox()).y);
    await utility.click();
    await expect(page).toHaveURL(new RegExp(hub + '$'));
    await expect(page.locator('[data-utility-tool]')).toHaveCount(count);
    await expect(page.locator('.ps-entry')).toContainText(route.startsWith('/en/') ? `${scriptCount} scripts · ${commandCount} quick commands` : `${scriptCount} skript · ${commandCount} hurtigkommandoer`);
    expect(await page.locator('[data-utility-gallery]').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(1);
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(await page.locator('[data-utility-gallery]').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(2);
    const featured = page.locator('[data-utility-tool]').first();
    await expect(featured).toHaveAttribute('data-utility-slug', 'diagramstudio');
    const featureBox = await featured.boundingBox();
    const gridBox = await page.locator('[data-utility-gallery]').boundingBox();
    expect(Math.abs(featureBox.width - gridBox.width)).toBeLessThanOrEqual(2);
    await expect(featured.locator('img')).toHaveAttribute('src', '/media/utilities/diagramstudio.webp');
    await expect(page.locator('[data-utility-slug="diagram-studio-v1-5"] img')).toHaveAttribute('src', '/media/utilities/diagram-studio-v1-5.webp');
    await expect(page.locator('[data-utility-slug="interactive-checklist"] img')).toHaveAttribute('src', '/media/utilities/interactive-checklist.webp');
    await expect(page.locator('[data-utility-slug="release-report-v1-5"] img')).toHaveAttribute('src', '/media/utilities/release-report-v1-5.webp');
    await expect(page.locator('[data-utility-slug="visual-report-kit"] img')).toHaveAttribute('src', '/media/utilities/visual-report-kit.webp');
    await page.setViewportSize({ width: 900, height: 900 });
    expect(await page.locator('[data-utility-gallery]').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(2);
  }
});


for (const route of ['/en/background/', '/no/bakgrunn/']) {
  test(`Background editorial layout, section links and responsive reflow on ${route}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route);
    const nav = page.locator('.background-navigation');
    await expect(nav.locator('a')).toHaveCount(5);
    for (const link of await nav.locator('a').all()) {
      const href = await link.getAttribute('href');
      await expect(page.locator(href)).toHaveCount(1);
    }
    const story = page.locator('.background-bridge-text');
    const parts = story.locator('li.background-story-column');
    await expect(story).toHaveRole('list');
    await expect(parts).toHaveCount(2);
    await expect(parts.locator('.background-story-number')).toHaveText(['01', '02']);
    const locale = route.startsWith('/no/') ? 'no' : 'en';
    const originalParagraphs = readContentJson(`copy.${locale}.json`).bridge.intro.split(/\n{2,}/).map(p => p.replace(/\*/g, '').trim());
    expect((await parts.locator('p').allTextContents()).map(p => p.trim())).toEqual(originalParagraphs);
    const sections = readContentJson('background.json').sections;
    await expect(page.locator('.background-entry')).toHaveCount(sections.reduce((total, section) => total + section.items.length, 0));
    for (const section of sections) {
      const group = page.locator(`.background-entries--${section.id}`);
      await expect(group.locator('.background-column-label')).toHaveText(['01', '02']);
      await expect(group.locator('.background-entry-number')).toHaveCount(0);
      await expect(group.locator('.background-period')).toHaveText(section.items.map(item => item.period));
      await expect(group.locator('.background-entry h3')).toHaveText(section.items.map(item => item.title[locale]));
    }
    const education = sections.find(section => section.id === 'education');
    await expect(page.locator('.background-entries--education .background-qualification')).toHaveText(education.items.filter(item => item.qualification).map(item => item.qualification[locale]));
    await expect(page.locator('.background-entries--education .background-context')).toHaveText(education.items.filter(item => item.context).map(item => item.context[locale]));
    const achievements = page.locator('details.background-achievement');
    await expect(achievements).toHaveCount(2);
    for (const disclosure of await achievements.all()) {
      await expect(disclosure).not.toHaveAttribute('open', '');
      await expect(disclosure.locator('p')).toBeHidden();
    }
    const master = achievements.first();
    const bachelor = achievements.last();
    await master.locator('summary').click();
    await expect(master).toHaveAttribute('open', '');
    await expect(master.locator('p')).toBeVisible();
    await expect(master.locator('a')).toHaveAttribute('href', 'https://hdl.handle.net/11250/3197057');
    await expect(bachelor.locator('p')).toBeHidden();
    await master.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(master.locator('p')).toBeHidden();
    await bachelor.locator('summary').focus();
    await page.keyboard.press('Space');
    await expect(bachelor.locator('p')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(bachelor.locator('p')).toBeHidden();
    // Read both columns from one layout snapshot: independent protocol calls can
    // sample different scroll positions during WebKit viewport reflow.
    const columnBoxes = (columns) => columns.evaluateAll(nodes => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }));
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const width of [320, 390, 768, 979, 980, 1024, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      const tracks = (selector) => page.locator(selector).evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);
      expect(await tracks('.background-entries--work')).toBe(width >= 980 ? 2 : 1);
      expect(await tracks('.background-bridge-text')).toBe(width >= 980 ? 2 : 1);
      const [first, second] = await columnBoxes(parts);
      if (width >= 980) {
        expect(first.x).toBeLessThan(second.x);
        expect(Math.abs(first.y - second.y)).toBeLessThanOrEqual(1);
      } else {
        expect(first.y + first.height).toBeLessThanOrEqual(second.y + 1);
      }
      expect(await tracks('.background-entries--education')).toBe(width >= 980 ? 2 : 1);
      expect(await tracks('.background-entries--community-other')).toBe(width >= 980 ? 2 : 1);
      for (const section of sections) {
        const columns = page.locator(`.background-entries--${section.id} .background-entry-column`);
        const [a, b] = await columnBoxes(columns);
        if (width >= 980) {
          expect(a.x).toBeLessThan(b.x);
          expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
        } else {
          expect(a.y + a.height).toBeLessThanOrEqual(b.y + 1);
        }
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(1);
    }
    const layout = await page.evaluate(() => {
      const main = document.querySelector('.background-page .background-group');
      const contact = document.querySelector('.site-contact-cta');
      const story = document.querySelector('.background-bridge');
      const education = document.querySelector('#background-education').closest('section');
      const header = document.querySelector('.background-group-header');
      const heading = document.querySelector('.background-entries--education .background-entry h3');
      const date = document.querySelector('.background-entries--education .background-period');
      return { main: main.getBoundingClientRect().width, contact: contact.getBoundingClientRect().width,
        storyHeight: story.getBoundingClientRect().height, educationHeight: education.getBoundingClientRect().height,
        headerBackground: getComputedStyle(header).backgroundImage, titleSize: parseFloat(getComputedStyle(heading).fontSize),
        metaSize: parseFloat(getComputedStyle(date).fontSize), sticky: getComputedStyle(document.querySelector('.background-navigation')).position };
    });
    expect(Math.abs(layout.main - 1440)).toBeLessThanOrEqual(1);
    expect(layout.storyHeight).toBeLessThan(600);
    expect(layout.educationHeight).toBeLessThan(760);
    expect(layout.headerBackground).toContain('linear-gradient');
    expect(Math.abs(layout.main - layout.contact)).toBeLessThanOrEqual(1);
    expect(layout.titleSize).toBeGreaterThan(layout.metaSize);
    expect(layout.sticky).toBe('sticky');
    // Measure real usable viewport, not just document width, at representative desktop sizes.
    for (const [width, height] of [[1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      const dimensions = await page.evaluate(() => {
        const header = document.querySelector('.site-header').getBoundingClientRect().height;
        const nav = document.querySelector('.background-navigation').getBoundingClientRect().height;
        const available = window.innerHeight - header - nav - 24;
        return {
          available,
          story: document.querySelector('.background-bridge').getBoundingClientRect().height,
          sections: [...document.querySelectorAll('.background-group')].map(node => ({ id: node.getAttribute('aria-labelledby'), height: node.getBoundingClientRect().height }))
        };
      });
      expect(dimensions.story, `${route} narrative at ${width}x${height}`).toBeLessThanOrEqual(dimensions.available);
      for (const section of dimensions.sections) {
        expect(section.height, `${route} ${section.id} at ${width}x${height}`).toBeLessThanOrEqual(dimensions.available);
      }
    }
    const educationLink = nav.locator('a[href="#background-education"]');
    await educationLink.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#background-education$/);
    await expect.poll(async () => page.locator('#background-education').evaluate(node => {
      const top = node.getBoundingClientRect().top;
      const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
      const navigation = document.querySelector('.background-navigation').getBoundingClientRect().bottom;
      const clear = top >= Math.max(header, navigation) - 1;
      return clear ? 'clear' : JSON.stringify({ top, header, navigation,
        scrollY: window.scrollY, viewport: [innerWidth, innerHeight],
        scrollMargin: getComputedStyle(node).scrollMarginTop,
        scrollPadding: getComputedStyle(document.documentElement).scrollPaddingTop,
        focus: document.activeElement?.outerHTML.slice(0, 200),
        hash: location.hash });
    })).toBe('clear');
    await page.goto(route + '#background-education');
    await expect.poll(() => page.locator('#background-education').evaluate(node => node.getBoundingClientRect().top >= document.querySelector('.background-navigation').getBoundingClientRect().bottom - 1)).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test(`Background accessibility in all three themes on ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    for (const theme of ['light', 'dark', 'classic']) {
      await page.evaluate(value => localStorage.setItem('holf-theme', value), theme);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.locator('.background-achievement summary').first().click();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(results.violations, `${route} / ${theme}`).toEqual([]);
    }
  });
}


test('public site heading typography follows the Background editorial hierarchy', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const route of ['/en/', '/en/projects/', '/en/community/', '/en/background/', '/en/articles/', '/en/contact/', '/no/', '/no/prosjekter/', '/no/fellesskap/', '/no/bakgrunn/', '/no/artikler/', '/no/kontakt/']) {
    await page.goto(route);
    const h1 = page.locator('main h1').first();
    await expect(h1).toBeVisible();
    const metrics = await h1.evaluate(node => {
      const style = getComputedStyle(node);
      return { family: style.fontFamily, weight: style.fontWeight, leading: parseFloat(style.lineHeight) / parseFloat(style.fontSize) };
    });
    if (!isPrTier) {
      expect(metrics.family, route).toContain('Inter');
      expect(metrics.weight, route).toBe('750');
      expect(metrics.leading, route).toBeCloseTo(1.13, 2);
    } else {
      expect(metrics.leading, route).toBeGreaterThan(1);
    }
  }
});


for (const lang of ['en','no']) {
  test(`PowerShell toolkit exposes compact collections, individual downloads, filters and educational guides (${lang})`, async ({ page }) => {
    const tools = readContentJson('powershell-tools.json');
    const commands = readContentJson('powershell-commands.json');
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/'+lang+'/simpleutility/');
    expect(await page.evaluate(()=>document.querySelector('.holf-utility-entry').compareDocumentPosition(document.querySelector('.ps-entry')) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(page.locator('.ps-entry a')).toHaveAttribute('href','/'+lang+'/simpleutility/powershell/');
    await page.locator('.ps-entry a').click();
    const root=page.locator('[data-ps-kit]');
    await expect(root.getByRole('heading',{level:1})).toHaveText('PowerShell Toolkit');
    await expect(root.locator('[data-ps-pack]')).toHaveCount(4);
    const expectedSections = ['#ps-tools', '#ps-commands', '#ps-packs', '#ps-run', '#ps-safety'];
    expect(await root.locator('.ps-nav a').evaluateAll(links=>links.map(link=>link.getAttribute('href')))).toEqual(expectedSections);
    expect(await root.locator('.ps-section > .ps-heading > h2').evaluateAll(headings=>headings.map(h=>'#'+h.id))).toEqual(expectedSections);
    await expect(root.locator('.ps-before-run a')).toHaveAttribute('href','#ps-safety');
    await expect(root.locator('.ps-feedback a')).toHaveAttribute('href',lang==='en'?'/en/contact/':'/no/kontakt/');
    await expect(root.locator('footer')).toHaveCount(0);
    await expect(page.locator('footer.site-footer')).toHaveCount(1);
    await expect(root.locator('a[href="https://github.com/ruishinor"], a[href="https://www.linkedin.com/in/alexander-holf/"], a[href="https://holf.services"]')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await page.locator('main.ps-page').focus();
    expect(await page.locator('main.ps-page').evaluate(node=>getComputedStyle(node).outlineStyle)).toBe('none');
    expect(await root.locator('h1').evaluate(node=>getComputedStyle(node).outlineStyle)).toBe('solid');
    expect(await root.locator('.ps-disk').first().evaluate(node=>node.getBoundingClientRect().width)).toBeLessThanOrEqual(36);
    await expect(root.locator('h1')).toHaveCount(1);
    const heights=await root.locator('[data-ps-pack]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height));
    expect(Math.max(...heights)).toBeLessThan(300);
    const top=await root.locator('[data-ps-pack]').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
    expect(Math.max(...top)-Math.min(...top)).toBeLessThan(2);
    await expect(root.locator('[data-ps-download]')).toHaveCount(tools.length);
    await expect(root.locator('[data-ps-doc]')).toHaveCount(tools.length);
    await expect(root.locator('.ps-command')).toHaveCount(commands.length);
    await expect(root.locator('[data-ps-source-icon]')).toHaveCount(tools.length);
    await expect(root.locator('#tool-Verify-FileHash [data-ps-source-icon]')).toHaveAttribute('href','/downloads/powershell/Verify-FileHash.source.txt');
    const commandColumns=root.locator('.ps-command-column');
    await expect(commandColumns).toHaveCount(2);
    const secondTop=await commandColumns.nth(1).locator('.ps-command').nth(1).evaluate(n=>n.getBoundingClientRect().top+window.scrollY);
    await commandColumns.first().locator('summary').first().click();
    await expect(commandColumns.nth(1).locator('.ps-command[open]')).toHaveCount(0);
    expect(await commandColumns.nth(1).locator('.ps-command').nth(1).evaluate(n=>n.getBoundingClientRect().top+window.scrollY)).toBeCloseTo(secondTop,0);
    await commandColumns.first().locator('summary').first().click();
    await root.locator('[data-ps-search]').fill('SHA-256');
    await expect(root.locator('[data-ps-tool]:visible')).not.toHaveCount(0);
    await root.locator('[data-ps-search]').fill('not-a-tool-12345');
    await expect(root.locator('[data-ps-empty]')).toBeVisible();
    await root.locator('[data-ps-reset]').click();
    await expect(root.locator('[data-ps-tool]:visible')).toHaveCount(tools.length);
    await root.locator('[data-ps-category]').selectOption('developer');
    await expect(root.locator('[data-ps-tool]:visible')).toHaveCount(tools.filter(t=>t.group==='developer').length);
    await root.locator('[data-ps-reset]').click();
    await root.locator('[data-ps-audience]').selectOption('both');
    await expect(root.locator('[data-ps-tool]:visible')).toHaveCount(tools.filter(t=>t.audience==='both').length);
    await root.locator('[data-ps-reset]').click();
    const hash=root.locator('#tool-Verify-FileHash');
    await hash.locator('summary').click();
    await expect(hash.locator('.ps-doc-body')).toBeVisible();
    await expect(hash.locator('.ps-doc-body code').first()).toContainText('Get-FileHash');
    for(const tool of tools){
      const link=root.locator('#tool-'+tool.id+' [data-ps-download]');
      await expect(link).toHaveAttribute('download',tool.id+'.ps1');
      const script=await page.request.get('/downloads/powershell/'+tool.id+'.ps1');
      const source=await page.request.get('/downloads/powershell/'+tool.id+'.source.txt');
      expect(script.ok()).toBeTruthy();expect(source.ok()).toBeTruthy();
      expect(await script.body()).toEqual(await source.body());
    }
    const downloadPromise=page.waitForEvent('download');
    await hash.locator('[data-ps-download]').click();
    const download=await downloadPromise;
    expect(download.suggestedFilename()).toBe('Verify-FileHash.ps1');
    for(const link of await root.locator('.ps-pack a[download]').all()){
      const href=await link.getAttribute('href');
      const response=await page.request.get(href);
      expect(response.ok()).toBeTruthy();
      expect((await response.body()).subarray(0,4).toString('hex')).toBe('504b0304');
    }
    await page.setViewportSize({width:375,height:812});
    await expect(root.locator('[data-ps-tool]:visible')).toHaveCount(tools.length);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(376);
    await expect(hash.locator('.ps-doc-body')).toBeVisible();
    await hash.locator('summary').click();
    await expect(hash.locator('.ps-doc-body')).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(376);
    await hash.locator('summary').click();
    await expect(hash.locator('.ps-doc-body')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(376);
  });
}


test('Projects and SimpleUtility introductions keep related content close', async ({ page }) => {
  for (const route of ['/en/projects/', '/no/prosjekter/', '/en/simpleutility/', '/no/simpleutility/']) {
    await page.goto(route);
    for (const width of [390, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const spaces = await page.evaluate(() => {
        const hero = document.querySelector('.page-hero--compact');
        const intro = hero.querySelector('p:last-child');
        const next = document.querySelector('.utility-note') || document.querySelector('.projects-support-grid');
        const note = document.querySelector('.utility-note');
        const gallery = document.querySelector('.utility-gallery');
        const pack = document.querySelector('.ps-entry');
        return {
          introToContent: next.getBoundingClientRect().top - intro.getBoundingClientRect().bottom,
          noteToGallery: note ? gallery.getBoundingClientRect().top - note.getBoundingClientRect().bottom : null,
          galleryToToolkit: pack ? pack.getBoundingClientRect().top - gallery.getBoundingClientRect().bottom : null,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      expect(spaces.introToContent, route + ' at ' + width).toBeGreaterThanOrEqual(0);
      expect(spaces.introToContent, route + ' at ' + width).toBeLessThanOrEqual(32);
      if (spaces.noteToGallery !== null) {
        expect(spaces.noteToGallery).toBeGreaterThanOrEqual(0);
        expect(spaces.noteToGallery).toBeLessThanOrEqual(24);
        expect(spaces.galleryToToolkit).toBeGreaterThanOrEqual(0);
        expect(spaces.galleryToToolkit).toBeLessThanOrEqual(36);
      }
      expect(spaces.overflow).toBeLessThanOrEqual(1);
    }
  }
});


test('SimpleUtility mobile and tablet cards preserve usable reading width and direct toolkit access', async ({ page }) => {
  for (const lang of ['en', 'no']) {
    await page.goto('/'+lang+'/simpleutility/');
    await expect(page.locator('.utility-toolkit-shortcut')).toHaveAttribute('href','/'+lang+'/simpleutility/powershell/');
    for (const width of [320, 390, 680, 681, 768, 900, 901, 1024]) {
      await page.setViewportSize({ width, height: 844 });
      const metrics = await page.evaluate(() => {
        const primary = document.querySelector('.utility-card--primary');
        const heading = primary.querySelector('.utility-card-heading');
        const copy = heading.querySelector('.utility-card-copy');
        const shortcut = document.querySelector('.utility-toolkit-shortcut');
        return {
          tracks: getComputedStyle(primary).gridTemplateColumns.split(' ').length,
          ratio: copy.getBoundingClientRect().width / heading.getBoundingClientRect().width,
          shortcutHeight: shortcut.getBoundingClientRect().height,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
        };
      });
      expect(metrics.tracks, lang + ' at ' + width).toBe(width <= 900 ? 1 : 2);
      if (width <= 900) expect(metrics.ratio).toBeGreaterThan(.8);
      expect(metrics.shortcutHeight).toBeGreaterThanOrEqual(44);
      expect(metrics.overflow).toBeLessThanOrEqual(1);
    }
  }
});


test('SimpleUtility gallery screenshots use compact preview dimensions', async ({ page }) => {
  for (const lang of ['en', 'no']) {
    await page.goto('/'+lang+'/simpleutility/');
    for (const width of [320, 390, 680, 900, 901, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const sizes = await page.locator('.utility-card--gallery').evaluateAll(cards => cards.map(card => {
        const style = getComputedStyle(card);
        const innerWidth = card.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const preview = card.querySelector('.utility-gallery-preview');
        const img = preview.querySelector('img');
        const primary = card.classList.contains('utility-card--primary');
        const previousWidth = primary && window.innerWidth > 900
          ? (innerWidth - parseFloat(style.columnGap)) * 1.35 / 2.35 : innerWidth;
        return { ratio: preview.getBoundingClientRect().width / previousWidth,
          imageWidth: img.getBoundingClientRect().width,
          previewWidth: preview.getBoundingClientRect().width,
          height: img.getBoundingClientRect().height, primary };
      }));
      for (const size of sizes) {
        expect(size.ratio, lang + ' at ' + width).toBeLessThanOrEqual(.70);
        expect(size.imageWidth).toBeLessThanOrEqual(size.previewWidth + 1);
        if (size.primary) expect(size.height).toBeLessThanOrEqual(261);
      }
    }
  }
});
