import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const browserSignals = new WeakMap();

test.beforeEach(async ({ page }) => {
  const signals = [];
  browserSignals.set(page, signals);
  await page.addInitScript(() => {
    window.__holfCspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__holfCspViolations.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`);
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

test.afterEach(async ({ page }) => {
  expect(browserSignals.get(page) ?? [], 'browser console, page and local-resource signals').toEqual([]);
  const cspViolations = await page.evaluate(() => window.__holfCspViolations ?? []);
  expect(cspViolations, 'Content Security Policy violations').toEqual([]);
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
    await expect(page.locator('[data-mobile-drawer] .mobile-nav-links a').last()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-mobile-drawer] .brand')).toBeFocused();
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

  test('mobile hero shows a centered portrait, profile and proposition in the approved order', async ({ page }) => {
    await page.goto('/no/');

    const shell = await page.locator('.hero-shell').boundingBox();
    const visual = await page.locator('.hero-visual').boundingBox();
    const profile = await page.locator('.hero-profile').boundingBox();
    const copy = await page.locator('.hero-copy').boundingBox();

    expect(shell && visual && profile && copy).toBeTruthy();

    const portraitRatio =
      visual.width / shell.width;

    const shellCenter =
      shell.x + (shell.width / 2);

    const visualCenter =
      visual.x + (visual.width / 2);

    expect(portraitRatio).toBeGreaterThan(0.72);
    expect(portraitRatio).toBeLessThan(0.77);
    expect(Math.abs(shellCenter - visualCenter)).toBeLessThanOrEqual(1);

    expect(visual.y).toBeLessThan(profile.y);
    expect(profile.y).toBeLessThan(copy.y);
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
  await page.locator('.project-card a').first().click();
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

  const beredskapCrop = page.locator(
    'img[src="/media/projects/beredskap101-workflow.webp"][data-media-presentation="crop"][data-media-focal-point="50% 50%"]'
  );
  await expect(beredskapCrop).toHaveCount(1);
  expect(await beredskapCrop.getAttribute('style')).toBeNull();
  await expect(beredskapCrop).toHaveCSS('object-fit', 'cover');
  await expect(beredskapCrop).toHaveCSS('object-position', '50% 50%');

  const mosaicImages = page.locator('.preview-project-mosaic [data-media-presentation="crop"]');
  await expect(mosaicImages).toHaveCount(4);
  for (let index = 0; index < await mosaicImages.count(); index += 1) {
    await expect(mosaicImages.nth(index)).toHaveCSS('object-fit', 'cover');
  }
  await expect(
    page.locator('img[src="/media/community/hjerterom.webp"][data-media-focal-point="50% 35%"]')
  ).toHaveCount(1);

  const cropLayout = await beredskapCrop.evaluate((node) => {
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
  await page.goto('/en/community/');
  const sections = page.locator('[data-community-section]');
  await expect(sections).toHaveCount(2);
  await expect(sections.nth(0).locator('[data-community-item]')).toHaveCount(4);
  await expect(sections.nth(1).locator('[data-community-item]')).toHaveCount(1);
  await expect(page.locator('[data-community-item]')).toHaveCount(5);
  await expect(page.locator('[data-community-item="enduring-valor"]')).toHaveCount(1);
  await expect(page.locator('[data-community-item="cact"] img')).toHaveAttribute('src', '/media/community/cact.webp');
  const identityCard = page.locator('[data-community-item="identity-and-merch"]');
  await expect(identityCard.locator('h3')).toHaveText('Branding, products and participant items');
  await expect(identityCard.locator('a.text-link')).toHaveAttribute('href', '/en/projects/polaris-branding-products/');
  expect((await page.locator('.item-meta').allTextContents()).join(' ')).not.toMatch(/2024|2025|2026/);
  await expect(page.locator('.page-hero')).toContainText('Polaris Rucking Crew is a free weekly community in Oslo.');

  await page.goto('/no/fellesskap/');
  await expect(page.locator('[data-community-section="events-and-shared-experiences"] h2')).toHaveText('Arrangementer og felles opplevelser');
  await expect(page.locator('[data-community-item="identity-and-merch"] h3')).toHaveText('Profilering, produkter og deltakermateriell');
  await expect(page.locator('[data-community-item="identity-and-merch"] a.text-link')).toHaveAttribute('href', '/no/prosjekter/polaris-branding-products/');
  await expect(page.locator('.page-hero')).toContainText('Polaris Rucking Crew er et gratis ukentlig fellesskap i Oslo.');
});

test('Polaris branding case study renders supporting evidence responsively', async ({ page }) => {
  for (const [route, heading] of [
    ['/en/projects/polaris-branding-products/', 'From design to use'],
    ['/no/prosjekter/polaris-branding-products/', 'Fra design til bruk']
  ]) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(route);
    await expect(page.locator('.project-showcase h2')).toHaveText(heading);
    await expect(page.locator('.project-showcase-item')).toHaveCount(5);
    await expect(page.locator('.project-showcase-item img')).toHaveCount(5);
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
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/en/projects/polaris-events-and-scenarios/');

  await expect(page.locator('.project-detail-title .status-pill')).toHaveCount(0);
  await expect(page.locator('.project-detail-actions-label')).toHaveText('Event pages');
  const links = page.locator('.project-detail-action-links .button');
  await expect(links).toHaveCount(2);
  const boxes = await links.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().width));
  expect(Math.abs(boxes[0] - boxes[1])).toBeLessThan(1);
  await expect(links.nth(0)).toHaveText(/Visit The Polaris Way event page/);
  await expect(links.nth(1)).toHaveText(/Visit the CACT event page/);
});

test('Gratitude Journal keeps both localized routes and external actions', async ({ page }) => {
  for (const [route, labels] of [
    ['/en/projects/gratitude-journal/', ['Open the free web journal', 'View the downloadable versions']],
    ['/no/prosjekter/gratitude-journal/', ['Åpne den gratis nettjournalen', 'Se de nedlastbare versjonene']]
  ]) {
    await page.goto(route);
    await expect(page.locator('h1')).toHaveText('Gratitude Journal');
    const links = page.locator('.project-detail-action-links .button');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute('href', 'https://gratitude-journal-web.vercel.app/');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://ruishinor.gumroad.com/');
    await expect(links.nth(0)).toContainText(labels[0]);
    await expect(links.nth(1)).toContainText(labels[1]);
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
    await expect(emailLinks.first()).toHaveText(
      'info@holf.services'
    );

    await emailLinks.first().focus();
    await expect(emailLinks.first()).toBeFocused();

    await expect(
      page.locator('.site-contact-cta')
    ).toHaveCount(0);

    await expect(
      page.locator('.contact-band')
    ).toHaveCount(0);

    const layout = await page.evaluate(() => ({
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      footerHeight:
        document
          .querySelector('.site-footer')
          ?.getBoundingClientRect()
          .height ?? Infinity
    }));

    expect(layout.overflow, route).toBeLessThanOrEqual(1);
    expect(layout.footerHeight, route).toBeLessThanOrEqual(240);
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

  const activePanel = page.locator('[data-project-panel="active"]');
  expect(await activePanel.evaluate((node) => node.open)).toBe(true);
  await expect(activePanel.locator('.project-card')).toHaveCount(7);
  await expect(activePanel.locator(':scope > summary h2')).toContainText('Portfolio projects');
  await expect(activePanel.locator('details')).toHaveCount(0);

  const portfolioExpectations = [
    [
      'digital-tools-and-software',
      'Digital tools and software',
      ['Beredskap101', 'Drawn by Sound', 'Gratitude Journal'],
      3
    ],
    [
      'community-events-and-physical-activity',
      'Community, events and physical activity',
      ['Operation Enduring Valor', 'Polaris Performance Kit', 'Polaris Rucking Crew', 'Rucking Revolution'],
      3
    ]
  ];

  for (const [groupId, groupTitle, expectedTitles, expectedColumns] of portfolioExpectations) {
    const group = activePanel.locator('[data-portfolio-group="' + groupId + '"]');
    await expect(group.locator(':scope > header > h3')).toHaveText(groupTitle);
    const cards = group.locator('.project-card');
    await expect(cards).toHaveCount(expectedTitles.length);
    const titles = await cards.locator('h3').allTextContents();
    const sortedTitles = [...titles].sort(new Intl.Collator('en-GB', { sensitivity: 'base', numeric: true }).compare);
    expect(titles, groupId).toEqual(sortedTitles);
    expect(titles, groupId).toEqual(expectedTitles);

    const grid = group.locator('.project-index-grid--portfolio');
    expect(await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(expectedColumns);
    for (let rowStart = 0; rowStart < expectedTitles.length; rowStart += expectedColumns) {
      const rowBoxes = [];
      for (let index = rowStart; index < Math.min(rowStart + expectedColumns, expectedTitles.length); index += 1) {
        rowBoxes.push(await cards.nth(index).boundingBox());
      }
      expect(rowBoxes.every(Boolean)).toBeTruthy();
      const heights = rowBoxes.map((box) => box.height);
      expect(
        Math.max(...heights) - Math.min(...heights),
        groupId + ' row ' + (rowStart / expectedColumns + 1)
      ).toBeLessThanOrEqual(1);
    }
  }

  const conceptSection = page.locator('.project-group--concepts');
  await expect(conceptSection.locator('.project-card')).toHaveCount(23);

  const domainExpectations = [
    ['analysis-and-decision-support', 12, [3, 3]],
    ['community-activity-and-field-tools', 5, [3, 2]],
    ['personal-productivity-and-utilities', 3, [3]],
    ['reflection-and-journaling', 1, [1]],
    ['creative-production', 2, [2]]
  ];

  for (const [domainId] of domainExpectations) {
    const domain = conceptSection.locator(`[data-concept-domain="${domainId}"]`);
    expect(await domain.evaluate((node) => node.open)).toBe(false);
  }

  let previousDomain = null;

  for (const [domainId, count, expectedColumns] of domainExpectations) {
    const domain = conceptSection.locator(`[data-concept-domain="${domainId}"]`);
    await domain.locator('summary').click();
    expect(await domain.evaluate((node) => node.open)).toBe(true);
    expect(await activePanel.evaluate((node) => node.open)).toBe(false);

    if (previousDomain) {
      expect(await previousDomain.evaluate((node) => node.open)).toBe(false);
    }

    await expect(page.locator('[data-project-panel][open]')).toHaveCount(1);

    const cards = domain.locator('.project-card');
    await expect(cards).toHaveCount(count);

    for (let index = 0; index < count; index += 1) {
      await expect(cards.nth(index).locator('h3')).toBeVisible();
    }

    const grids = domain.locator('.project-index-grid--concept-domain');
    await expect(grids).toHaveCount(expectedColumns.length);
    for (let gridIndex = 0; gridIndex < expectedColumns.length; gridIndex += 1) {
      const grid = grids.nth(gridIndex);
      const columns = expectedColumns[gridIndex];
      const gridCards = grid.locator('.project-card');
      const titles = await gridCards.locator('h3').allTextContents();
      const sortedTitles = [...titles].sort(new Intl.Collator('en-GB', { sensitivity: 'base', numeric: true }).compare);
      expect(titles, `${domainId} grid ${gridIndex}`).toEqual(sortedTitles);
      const desktopTracks = await grid.evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length);
      expect(desktopTracks, `${domainId} grid ${gridIndex}`).toBe(columns);

      for (let rowStart = 0; rowStart < titles.length; rowStart += columns) {
        const rowBoxes = [];
        for (let index = rowStart; index < Math.min(rowStart + columns, titles.length); index += 1) {
          rowBoxes.push(await gridCards.nth(index).boundingBox());
        }
        expect(rowBoxes.every(Boolean)).toBeTruthy();
        const heights = rowBoxes.map((box) => box.height);
        expect(Math.max(...heights) - Math.min(...heights), `${domainId} grid ${gridIndex} row ${rowStart / columns + 1}`).toBeLessThanOrEqual(1);
      }
    }

    previousDomain = domain;
  }

  const lastDomain = conceptSection.locator('[data-concept-domain="creative-production"]');
  await lastDomain.locator('summary').click();
  expect(await lastDomain.evaluate((node) => node.open)).toBe(false);
  await expect(page.locator('[data-project-panel][open]')).toHaveCount(0);

  await conceptSection.locator('[data-concept-domain="analysis-and-decision-support"] summary').click();
  await activePanel.locator('summary').click();
  expect(await activePanel.evaluate((node) => node.open)).toBe(true);
  await expect(conceptSection.locator('[data-concept-domain][open]')).toHaveCount(0);
});

test('project grids respect intermediate and mobile column limits', async ({ page }) => {
  await page.goto('/en/projects/');
  const active = page.locator('[data-project-panel="active"]');
  const analysis = page.locator('[data-concept-domain="analysis-and-decision-support"]');

  for (const [width, expectedColumns] of [[900, 2], [680, 1]]) {
    await page.setViewportSize({ width, height: 900 });
    if (!(await active.evaluate((node) => node.open))) await active.locator('summary').click();
    const portfolioGrids = active.locator('.project-index-grid--portfolio');
    await expect(portfolioGrids).toHaveCount(2);
    for (let index = 0; index < await portfolioGrids.count(); index += 1) {
      expect(await portfolioGrids.nth(index).evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(expectedColumns);
    }
    await analysis.locator('summary').click();
    const analysisGrids = analysis.locator('.project-index-grid');
    for (let index = 0; index < await analysisGrids.count(); index += 1) {
      expect(await analysisGrids.nth(index).evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(expectedColumns);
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
    const portfolioGroups = page.locator('.portfolio-project-group');
    await expect(portfolioGroups).toHaveCount(2);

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
    expect(portfolioMetrics[0].tracks, `${viewport.width}px digital columns`).toBe(viewport.width > 1200 ? 3 : viewport.width > 680 ? 2 : 1);
    expect(portfolioMetrics[1].tracks, `${viewport.width}px community portfolio columns`).toBe(viewport.width > 1200 ? 3 : viewport.width > 680 ? 2 : 1);

    let overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${viewport.width}px projects overflow`).toBeLessThanOrEqual(1);

    await page.goto('/en/community/');
    const communitySections = page.locator('.community-section');
    await expect(communitySections).toHaveCount(2);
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
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/projects/');
  const search = page.locator('[data-project-search-input]');
  const panels = page.locator('[data-project-panels]');
  const output = page.locator('[data-project-search-results]');
  const visibleResults = page.locator('[data-project-search-result]:visible');

  await expect(search).toBeVisible();
  await expect(panels).toBeVisible();

  for (const [query, count] of [
    ['swipeclean', 1],
    ['offline-capable civilian', 1],
    ['event print design', 1],
    ['completed project', 1],
    ['historical research print', 1],
    ['location target', 6]
  ]) {
    await search.fill(query);
    await expect(visibleResults, query).toHaveCount(count);
    await expect(panels).toHaveAttribute('hidden', '');
    await expect(output).not.toHaveAttribute('hidden', '');
  }

  for (const [query, slugs] of [
    ['software', ['beredskap101', 'drawn-by-sound', 'gratitude-journal']],
    ['digital', ['beredskap101', 'drawn-by-sound', 'gratitude-journal']],
    ['community', ['operation-enduring-valor', 'polaris-branding-products', 'polaris-performance-kit', 'polaris-rucking-crew', 'rucking-revolution']]
  ]) {
    await search.fill(query);
    for (const slug of slugs) {
      await expect(output.locator('a[href="/en/projects/' + slug + '/"]'), query + ': ' + slug).toBeVisible();
    }
  }

  for (const query of ['Gratitude Journal', 'Web application', 'Journaling', 'Active project', 'Digital tools and software']) {
    await search.fill(query);
    await expect(output.locator('a[href="/en/projects/gratitude-journal/"]'), query).toBeVisible();
  }

  await search.fill('Polaris events scenarios');
  await expect(visibleResults).toHaveCount(0);
  await expect(page.locator('[data-project-search-status]')).toHaveText('No projects match this search.');
  await expect(output.locator('a[href="/en/projects/polaris-events-and-scenarios/"]')).toHaveCount(0);

  await search.fill('swipeclean');
  await expect(page.locator('[data-project-search-status]')).toHaveText('1 matching project');
  const resultLink = visibleResults.locator('a').first();
  await resultLink.focus();
  await expect(resultLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/projects\/swipeclean\/$/);

  await page.goBack();
  await search.fill('location target');
  await expect(page.locator('[data-project-search-status]')).toHaveText('6 matching projects');
  await page.locator('[data-project-search-clear]').click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(panels).not.toHaveAttribute('hidden', '');
  await expect(output).toHaveAttribute('hidden', '');

  await page.goto('/no/prosjekter/');
  const norwegianSearch = page.locator('[data-project-search-input]');
  await expect(norwegianSearch).toHaveAttribute('placeholder', 'Søk etter navn, tema eller prosjektfase');
  await norwegianSearch.fill('malanalyse');
  await expect(page.locator('[data-project-search-result]:visible')).toHaveCount(6);
  await expect(page.locator('[data-project-search-status]')).toHaveText('6 prosjekter samsvarer');
  await norwegianSearch.fill('historisk research trykk');
  await expect(page.locator('[data-project-search-result]:visible')).toHaveCount(1);
  await expect(page.locator('[data-project-search-result]:visible h2')).toHaveText('Operation Enduring Valor');
  for (const query of ['arrangementer', 'fysisk aktivitet']) {
    await norwegianSearch.fill(query);
    for (const slug of ['operation-enduring-valor', 'polaris-branding-products', 'polaris-performance-kit', 'polaris-rucking-crew', 'rucking-revolution']) {
      await expect(
        page.locator('[data-project-search-results] a[href="/no/prosjekter/' + slug + '/"]'),
        query + ': ' + slug
      ).toBeVisible();
    }
  }
  for (const query of ['Gratitude Journal', 'Nettapplikasjon', 'Journalføring', 'Aktivt prosjekt', 'Digitale verktøy og programvare']) {
    await norwegianSearch.fill(query);
    await expect(
      page.locator('[data-project-search-results] a[href="/no/prosjekter/gratitude-journal/"]'),
      query
    ).toBeVisible();
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('project panel switching preserves the activated summary position', async ({ page }) => {
  const settleLayout = () => page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 }
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/en/projects/');
    const analysis = page.locator('[data-concept-domain="analysis-and-decision-support"]');
    const personal = page.locator('[data-concept-domain="personal-productivity-and-utilities"]');
    const personalSummary = personal.locator(':scope > summary');

    await analysis.locator(':scope > summary').click();
    await personalSummary.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));

    for (let iteration = 0; iteration < 2; iteration += 1) {
      const before = await personalSummary.evaluate((node) => node.getBoundingClientRect().top);
      await personalSummary.click();
      await settleLayout();
      const after = await personalSummary.evaluate((node) => node.getBoundingClientRect().top);
      expect(Math.abs(after - before), `${viewport.width}px switch ${iteration + 1}`).toBeLessThanOrEqual(3);
      expect(await personal.evaluate((node) => node.open)).toBe(true);
      expect(await analysis.evaluate((node) => node.open)).toBe(false);
      await expect(page.locator('[data-project-panel][open]')).toHaveCount(1);
      const bottomGap = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight - window.scrollY);
      expect(bottomGap, `${viewport.width}px switch ${iteration + 1}`).toBeGreaterThan(80);

      if (iteration === 0) {
        await analysis.locator(':scope > summary').click();
        await personalSummary.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      }
    }

    const closeBefore = await personalSummary.evaluate((node) => node.getBoundingClientRect().top);
    await personalSummary.click();
    await settleLayout();
    const closeAfter = await personalSummary.evaluate((node) => node.getBoundingClientRect().top);
    expect(Math.abs(closeAfter - closeBefore), `${viewport.width}px close`).toBeLessThanOrEqual(3);
    expect(await personal.evaluate((node) => node.open)).toBe(false);

    await analysis.locator(':scope > summary').click();
    await personalSummary.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await personalSummary.evaluate((node) => node.focus({ preventScroll: true }));
    await expect(personalSummary).toBeFocused();
    const keyboardBefore = await personalSummary.evaluate((node) => node.getBoundingClientRect().top);
    await page.keyboard.press('Enter');
    await settleLayout();
    const keyboardAfter = await personalSummary.evaluate((node) => node.getBoundingClientRect().top);
    expect(Math.abs(keyboardAfter - keyboardBefore), `${viewport.width}px keyboard`).toBeLessThanOrEqual(3);
    expect(await personal.evaluate((node) => node.open)).toBe(true);
  }
});

test('back and forward navigation preserve project panel and scroll restoration', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/projects/');
  const reflection = page.locator('[data-concept-domain="reflection-and-journaling"]');
  await reflection.locator(':scope > summary').click();
  await reflection.locator(':scope > summary').evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await page.evaluate(() => window.scrollY);
  await reflection.locator('.project-card a').first().click();
  await expect(page).toHaveURL(/\/en\/projects\/memento-mori-journal\/$/);
  await page.goBack();
  expect(await reflection.evaluate((node) => node.open)).toBe(true);
  expect(await page.locator('[data-project-panel="active"]').evaluate((node) => node.open)).toBe(false);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(before - 5);
});

test('project index reload returns to the top with the primary panel open', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/projects/');
  const lowerDomain = page.locator('[data-concept-domain="reflection-and-journaling"]');
  await lowerDomain.locator('summary').click();
  expect(await lowerDomain.evaluate((node) => node.open)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);

  await page.reload();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
  await expect(page.locator('[data-project-panel][open]')).toHaveCount(1);
  expect(await page.locator('[data-project-panel="active"]').evaluate((node) => node.open)).toBe(true);
  await expect(page.locator('[data-concept-domain][open]')).toHaveCount(0);
});

for (const viewport of [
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
]) {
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

    expect(metrics.buttons).toHaveLength(3);

    for (const button of metrics.buttons) {
      expect(button.height, route)
        .toBeCloseTo(43.2, 1);
    }

    expect(
      Math.abs(
        metrics.buttons[0].y -
        metrics.buttons[1].y
      ),
      route
    ).toBeLessThanOrEqual(1);

    for (const button of metrics.buttons) {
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

test('desktop hero retains its explicit three-part composition', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/');
  const [copy, visual, profile] = await Promise.all([
    page.locator('.hero-copy').boundingBox(),
    page.locator('.hero-visual').boundingBox(),
    page.locator('.hero-profile').boundingBox()
  ]);
  expect(copy && visual && profile).toBeTruthy();
  expect(copy.x).toBeLessThan(visual.x);
  expect(visual.x).toBeLessThan(profile.x);
  // Top edges vary with platform font metrics. The layout contract is that
  // the three desktop columns remain vertically centred against each other.
  const copyCenterY = copy.y + copy.height / 2;
  const visualCenterY = visual.y + visual.height / 2;
  const profileCenterY = profile.y + profile.height / 2;

  expect(
    Math.abs(copyCenterY - visualCenterY)
  ).toBeLessThanOrEqual(1);

  expect(
    Math.abs(visualCenterY - profileCenterY)
  ).toBeLessThanOrEqual(1);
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
