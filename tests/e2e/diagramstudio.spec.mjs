import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const route = '/utilities/diagramstudio/';

test('Diagramstudio uses Holf.Services layout and creates functional diagrams', async ({ page }) => {
  const errors = [];
  await page.addInitScript(() => {
    window.__diagramstudioCspIssues = [];
    document.addEventListener('securitypolicyviolation', event => {
      window.__diagramstudioCspIssues.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`);
    });
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const response = await page.goto(route);
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toContainText('Diagramstudio');
  await expect(page.locator('.design-card')).toHaveCount(19);
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  await page.locator('.design-card[data-kind="uml-usecase-advanced"]').click();
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  await expect(page.locator('#status')).toContainText('UML use case');
  await page.locator('.design-card[data-kind="architecture"]').click();
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  const violations = await page.evaluate(() => window.__diagramstudioCspIssues ?? []);
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('localized project pages link to Diagramstudio without disturbing portfolio cards', async ({ page }) => {
  for (const route of ['/en/projects/', '/no/prosjekter/']) {
    await page.goto(route);
    const english = route.startsWith('/en/');
    const hub = english ? '/en/simpleutility/' : '/no/simpleutility/';
    const target = english ? '/utilities/diagramstudio/en/' : '/utilities/diagramstudio/';
    const card = page.locator(`.holf-utility-entry a[href="${hub}"]`);
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('SimpleUtility');
    await expect(page.locator(`.holf-utility-entry a[href="${target}"]`)).toHaveCount(0);
    await card.click();
    await expect(page).toHaveURL(new RegExp(hub + '$'));
    await expect(page.locator('h1')).toHaveText('SimpleUtility');
    const tool = page.locator(`main a[href="${target}"]`);
    await expect(tool).toBeVisible();
    await tool.click();
    await expect(page).toHaveURL(new RegExp(target + '$'));
    await page.locator('#editor > summary').click();
    await expect(page.locator('#editor')).toHaveAttribute('open', '');
    await expect(page.locator('#generate')).toBeVisible();
  }
});

test('Diagramstudio preview leads into editing before the gallery on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  const topOf = async selector => page.locator(selector).evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  const previewY = await topOf('.preview'), editorY = await topOf('#editor'), galleryY = await topOf('#featured-grid');
  expect(previewY).toBeLessThan(editorY);
  expect(editorY).toBeLessThan(galleryY);
});


// One actual user journey, independent from the pure parser and ZIP unit tests.
// Download bytes are checked (not just extensions), and downloaded templates
// are re-imported after deliberately replacing the current editor contents.
test('Diagramstudio template import and PNG/PDF/PPTX export round trip', async ({ page }) => {
  await page.goto(route);
  await page.locator('.design-card[data-kind="uml-usecase-advanced"]').click();
  const expectedInput = await page.locator('#prompt').inputValue();
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  await expect(page.locator('#transfer')).not.toHaveAttribute('open');
  await page.locator('#transfer > summary').click();
  await page.locator('#editor > summary').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  await page.locator('#source-editor > summary').click();
  await expect(page.locator('#source-editor')).toHaveAttribute('open', '');

  const downloadFrom = async (button) => {
    const pending = page.waitForEvent('download', { timeout: 15000 });
    await page.locator(button).click();
    const download = await pending.catch(async (error) => {
      const status = await page.locator('#transfer-status').innerText();
      throw new Error(`${button}: no download. Status: ${status}`, { cause: error });
    });
    expect(download.failure && await download.failure()).toBeNull();
    return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
  };

  for (const [button, extension, contentType] of [
    ['#template-md', '.md', 'markdown'],
    ['#template-xlsx', '.xlsx', 'xlsx']
  ]) {
    const file = await downloadFrom(button);
    expect(file.name.endsWith(extension)).toBe(true);
    expect(file.bytes.length).toBeGreaterThan(100);
    if (contentType === 'markdown') {
      expect(file.bytes.toString('utf8')).toContain('diagramtype: uml-usecase-advanced');
    } else {
      expect(file.bytes.subarray(0, 2).toString('ascii')).toBe('PK');
      expect(file.bytes.includes(Buffer.from('xl/worksheets/sheet1.xml'))).toBe(true);
    }
    // Advanced text editing must not collapse between template round trips.
    await expect(page.locator('#source-editor')).toHaveAttribute('open', '');
    await page.locator('#prompt').fill('Ugyldig testinnhold');
    await page.locator('#generate').click();
    await expect(page.locator('#source-editor')).toHaveAttribute('open', '');
    await expect(page.locator('#status')).toHaveClass(/error/);
    await page.locator('#file-import').setInputFiles({
      name: file.name,
      mimeType: contentType === 'markdown'
        ? 'text/markdown'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: file.bytes
    });
    await expect(page.locator('#transfer-status')).toContainText('Importert');
    await expect(page.locator('#prompt')).toHaveValue(expectedInput);
    await expect(page.locator('#source-editor')).toHaveAttribute('open', '');
    await expect(page.locator('#rendered svg')).toHaveCount(1);
  }

  const png = await downloadFrom('#export-png');
  expect(png.name.endsWith('.png')).toBe(true);
  expect(png.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.bytes.readUInt32BE(16)).toBeGreaterThan(200);
  expect(png.bytes.readUInt32BE(20)).toBeGreaterThan(200);

  const pdf = await downloadFrom('#export-pdf');
  expect(pdf.name.endsWith('.pdf')).toBe(true);
  expect(pdf.bytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.bytes.toString('latin1')).toMatch(/%%EOF\s*$/);

  const pptx = await downloadFrom('#export-pptx');
  expect(pptx.name.endsWith('.pptx')).toBe(true);
  expect(pptx.bytes.subarray(0, 2).toString('ascii')).toBe('PK');
  expect(pptx.bytes.includes(Buffer.from('ppt/slides/slide1.xml'))).toBe(true);
  expect(pptx.bytes.includes(Buffer.from('ppt/media/'))).toBe(true);
});

// CSP must allow the utility's own worker while keeping the registration scoped.
test('Diagramstudio service worker becomes active within its own scope', async ({ page }) => {
  await page.goto(route);
  const expected = new URL('/utilities/diagramstudio/', page.url()).href;
  await expect.poll(async () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('/utilities/diagramstudio/');
    return registration?.active?.state === 'activated' ? registration.scope : null;
  }), { timeout: 10_000 }).toBe(expected);
});

// The reused site shell, language menu and content ordering are user-facing contracts.
test('Diagramstudio has site navigation, language/theme controls and input-ordering', async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('.site-header')).toBeVisible();
  await expect(page.locator('.site-footer')).toBeVisible();
  const mobile = await page.locator('[data-menu-toggle]').isVisible();
  if (mobile) {
    await page.locator('[data-menu-toggle]').click();
    await expect(page.locator('[data-mobile-drawer]')).toBeVisible();
    await page.locator('[data-menu-close]').click();
    await expect(page.locator('[data-mobile-drawer]')).toBeHidden();
  } else {
    await expect(page.locator('[data-language-menu]')).toBeVisible();
  }
  await page.locator('#editor > summary').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  await page.locator('#source-editor > summary').click();
  await page.locator('#prompt').fill('Frontend, Backend, Database, Cache');
  await page.locator('#generate').click();
  const first = await page.locator('#rendered svg').innerHTML();
  await page.locator('#prompt').fill('Database, Frontend, Backend, Cache');
  await page.locator('#generate').click();
  const second = await page.locator('#rendered svg').innerHTML();
  expect(second).not.toEqual(first);
  if (mobile) {
    await page.locator('[data-menu-toggle]').click();
    await page.locator('[data-mobile-drawer] a[href="/utilities/diagramstudio/en/"]').click();
  } else {
    await page.locator('[data-language-menu] summary').click();
    await page.locator('[data-language-menu] a[href="/utilities/diagramstudio/en/"]').click();
  }
  await expect(page).toHaveURL(/\/utilities\/diagramstudio\/en\/$/);
  await expect(page.locator('h1')).toHaveText('Diagramstudio');
  await expect(page.locator('#generate')).toHaveText('Update diagram');
  await expect(page.locator('.design-card')).toHaveCount(19);
  if (mobile) {
    await page.locator('[data-menu-toggle]').click();
    await page.locator('[data-mobile-drawer] [data-theme-select="light"]').click();
  } else {
    await page.locator('.site-header [data-theme-select="light"]').click();
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
