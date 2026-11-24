import { test, expect } from '@playwright/test';

// Visual regressions for this supporting section only. Browser rendering is
// authoritative for alignment; the static build alone cannot verify geometry.
for (const locale of ['en', 'no']) {
  const route = locale === 'en' ? '/en/projects/' : '/no/prosjekter/';
  for (const theme of ['dark', 'light', 'classic']) {
    test(`support cards align and fit at desktop: ${locale}/${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(route);
      await page.locator(`[data-theme-select="${theme}"]`).first().click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const region = page.locator('[data-projects-support]');
      const left = region.locator('.diagramstudio-card');
      const right = region.locator('.github-activity--compact .activity-panel');
      const leftBox = await left.boundingBox();
      const rightBox = await right.boundingBox();
      expect(leftBox).not.toBeNull();
      expect(rightBox).not.toBeNull();
      expect(Math.abs(leftBox.y - rightBox.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(leftBox.height - rightBox.height)).toBeLessThanOrEqual(2);
      const leftTitleSize = await region.locator('.diagramstudio-card-copy strong').evaluate((el) => getComputedStyle(el).fontSize);
      const rightTitleSize = await region.locator('.activity-compact-heading h2').evaluate((el) => getComputedStyle(el).fontSize);
      expect(leftTitleSize).toBe(rightTitleSize);
      const scroll = await region.locator('.activity-scroll').evaluate((el) => ({ client: el.clientWidth, full: el.scrollWidth }));
      expect(scroll.full).toBeLessThanOrEqual(scroll.client + 1);
      await expect(region.locator('.activity-compact-link')).toHaveAttribute('href', 'https://github.com/ruishinor');
      await expect(region.locator('.activity-compact-heading h2')).toBeVisible();
    });
    test(`support cards stack without page overflow: ${locale}/${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route);
      // The selected theme comes from the same persisted theme system used by the rest of the site.
      await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
      const region = page.locator('[data-projects-support]');
      const leftBox = await region.locator('.diagramstudio-card').boundingBox();
      const rightBox = await region.locator('.github-activity--compact .activity-panel').boundingBox();
      expect(leftBox).not.toBeNull();
      expect(rightBox).not.toBeNull();
      expect(rightBox.y).toBeGreaterThan(leftBox.y + leftBox.height);
      const dims = await region.evaluate((el) => ({ full: el.scrollWidth, client: el.clientWidth }));
      expect(dims.full).toBeLessThanOrEqual(dims.client + 1);
      const scroller = await region.locator('.activity-scroll').evaluate((el) => ({ client: el.clientWidth, full: el.scrollWidth }));
      expect(scroller.full).toBeGreaterThan(scroller.client);
    });
  }
}

// COUNT_SCALE_2026_V1: verify the rendered compact chart uses count-based classes.
test('compact contribution cells reflect actual daily count buckets', async ({ page }) => {
  await page.goto('/en/projects/');
  const calendar = page.locator('[data-projects-support] .github-activity--compact');
  const cells = await calendar.locator('rect.activity-square').evaluateAll((nodes) => nodes.map((node) => ({
    tooltip: node.querySelector('title')?.textContent ?? '',
    level: [...node.classList].find((name) => name.startsWith('activity-square--')) ?? ''
  })));
  expect(cells.length).toBeGreaterThan(350);
  const thresholds = (count) => count >= 100 ? 5 : count >= 40 ? 4 : count >= 15 ? 3 : count >= 5 ? 2 : count > 0 ? 1 : 0;
  const counts = cells.map(({ tooltip }) => {
    const match = tooltip.match(/: ([\d, ]+) contributions?$/);
    expect(match, `Unexpected contribution tooltip: ${tooltip}`).not.toBeNull();
    return Number(match[1].replace(/[^0-9]/g, ''));
  });
  cells.forEach(({ level }, i) => expect(level).toBe(`activity-square--${thresholds(counts[i])}`));
  const total = counts.reduce((sum, count) => sum + count, 0);
  const activeDays = counts.filter((count) => count > 0).length;
  await expect(calendar.locator('.activity-summary strong')).toContainText(total.toLocaleString('en-GB'));
  await expect(calendar.locator('.activity-active-days')).toContainText(String(activeDays));
  await expect(calendar.locator('.activity-legend .activity-key')).toHaveCount(6);
});
