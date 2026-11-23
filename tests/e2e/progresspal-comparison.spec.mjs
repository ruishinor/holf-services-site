import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const classicSrc = '/media/projects/progresspal/v1-classic.png';
const currentSrc = '/media/projects/progresspal/v2-current.png';
const filenames = [
  ['v1-classic.png', '8eeffc460108afaae7a16995f2e7dd4c1d2749bee8543bad671bff09a1d0d21b'],
  ['v2-current.png', '494bf47bb03c95b7304bfe90f0ddbe9ee736e41cb7c423efd2fd9f447f8f633f']
];

// The requested screenshots must be used as-is, not recreated, cropped, or re-encoded.
test('ProgressPal comparison uses the exact user-provided image files', async () => {
  for (const [name, expectedHash] of filenames) {
    const file = fileURLToPath(new URL(`../../public/media/projects/progresspal/${name}`, import.meta.url));
    const actualHash = createHash('sha256').update(await readFile(file)).digest('hex');
    expect(actualHash).toBe(expectedHash);
  }
});

test('ProgressPal slider reveals original and current versions by pointer and keyboard', async ({ page, isMobile }) => {
  await page.goto('/en/projects/progresspal/');
  const section = page.locator('[data-progresspal-comparison]');
  await expect(section).toHaveCount(1);
  const images = section.locator('img');
  await expect(images).toHaveCount(2);
  await expect(images.nth(0)).toHaveAttribute('src', classicSrc);
  await expect(images.nth(1)).toHaveAttribute('src', currentSrc);
  await section.scrollIntoViewIfNeeded();
  await expect.poll(async () => images.evaluateAll(imgs => imgs.map(img => ({
    complete: img.complete, width: img.naturalWidth, height: img.naturalHeight
  })))).toEqual([{complete:true,width:895,height:843}, {complete:true,width:1198,height:909}]);
  for (const image of await images.all()) await expect(image).toHaveCSS('object-fit', 'contain');

  const slider = section.locator('[data-comparison-range]');
  const stage = section.locator('[data-comparison-stage]');
  await expect(slider).toHaveValue('50');
  await slider.focus();
  await slider.press('Home');
  await expect(slider).toHaveValue('0');
  await expect(stage).toHaveCSS('--progresspal-comparison-position', '0%');
  await slider.press('End');
  await expect(slider).toHaveValue('100');
  await expect(stage).toHaveCSS('--progresspal-comparison-position', '100%');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('99');
  await expect(slider).toHaveAttribute('aria-valuetext', '99 percent version 1');

  const box = await slider.boundingBox();
  expect(box).toBeTruthy();
  if (isMobile) await page.touchscreen.tap(box.x + box.width * 0.3, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width * 0.3, box.y + box.height / 2);
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThanOrEqual(25);
  await expect.poll(async () => Number(await slider.inputValue())).toBeLessThanOrEqual(35);
  const reveal = await stage.evaluate(node => getComputedStyle(node).getPropertyValue('--progresspal-comparison-position').trim());
  expect(Number.parseFloat(reveal)).toBeGreaterThanOrEqual(25);
  expect(Number.parseFloat(reveal)).toBeLessThanOrEqual(35);
});

test('Comparison is bilingual, responsive, and limited to ProgressPal', async ({ page }) => {
  for (const route of ['/en/projects/progresspal/', '/no/prosjekter/progresspal/']) {
    await page.setViewportSize({width:390,height:844});
    await page.goto(route);
    const section = page.locator('[data-progresspal-comparison]');
    await expect(section).toBeVisible();
    await expect(section.locator('a[href="' + classicSrc + '"]')).toHaveCount(1);
    await expect(section.locator('a[href="' + currentSrc + '"]')).toHaveCount(1);
    await expect.poll(async () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  await page.goto('/en/projects/beredskap101/');
  await expect(page.locator('[data-progresspal-comparison]')).toHaveCount(0);
});
