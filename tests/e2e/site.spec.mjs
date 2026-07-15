import { test, expect } from '@playwright/test';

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

  test('mobile hero shows portrait and profile before the proposition', async ({ page }) => {
    await page.goto('/no/');
    const visual = await page.locator('.hero-visual').boundingBox();
    const profile = await page.locator('.hero-profile').boundingBox();
    const copy = await page.locator('.hero-copy').boundingBox();
    expect(visual && profile && copy).toBeTruthy();
    expect(visual.y).toBeLessThan(profile.y);
    expect(profile.y).toBeLessThan(copy.y);
  });
});

test('theme persists on privacy, reload and browser history', async ({ page }) => {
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

test('images preserve their content without implicit crop', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('[data-media-presentation="crop"]')).toHaveCount(0);
  const naturalImages = page.locator('[data-media-presentation="natural"]');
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
  const contained = page.locator('[data-media-presentation="contain"]');
  for (let index = 0; index < await contained.count(); index += 1) {
    await expect(contained.nth(index)).toHaveCSS('object-fit', 'contain');
  }
});

test('contact and footer expose one deterministic professional path', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of ['/en/contact/', '/no/kontakt/']) {
    await page.goto(route);
    const emailLinks = page.locator('a[href="mailto:info@holf.services"]');
    await expect(emailLinks).toHaveCount(2);
    await expect(emailLinks.first()).toHaveText('info@holf.services');
    await emailLinks.first().focus();
    await expect(emailLinks.first()).toBeFocused();
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      footerHeight: document.querySelector('.site-footer')?.getBoundingClientRect().height ?? Infinity,
      contactBandHeight: document.querySelector('.contact-band')?.getBoundingClientRect().height ?? Infinity
    }));
    expect(layout.overflow, route).toBeLessThanOrEqual(1);
    expect(layout.footerHeight, route).toBeLessThan(220);
    expect(layout.contactBandHeight, route).toBeLessThan(130);
  }
});

test('project groups have visible titles and intentional row composition', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/projects/');
  for (const [group, count] of [['active', 4], ['tools', 4], ['concepts', 2]]) {
    const section = page.locator('.project-group').filter({ has: page.locator(`#project-group-${group}`) });
    const cards = section.locator('.project-card');
    await expect(cards).toHaveCount(count);
    for (let index = 0; index < count; index += 1) {
      await expect(cards.nth(index).locator('h3')).toBeVisible();
    }
    for (let index = 0; index < count; index += 2) {
      const first = await cards.nth(index).boundingBox();
      const second = await cards.nth(index + 1).boundingBox();
      expect(first && second).toBeTruthy();
      expect(Math.abs(first.height - second.height), `${group} row ${index / 2 + 1}`).toBeLessThanOrEqual(1);
    }
  }
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 360, height: 580 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 }
]) {
  test(`no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/en/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}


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
});
