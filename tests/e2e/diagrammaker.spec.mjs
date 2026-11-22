import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const route = '/utilities/diagrammaker/';

test('Diagrammaker is served as a self-contained utility with functional diagrams', async ({ page }) => {
  const errors = [];
  await page.addInitScript(() => {
    window.__diagrammakerCspIssues = [];
    document.addEventListener('securitypolicyviolation', event => {
      window.__diagrammakerCspIssues.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`);
    });
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const response = await page.goto(route);
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toContainText('Diagrammaker');
  await expect(page.locator('.design-card')).toHaveCount(19);
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  await page.locator('.design-card[data-kind="uml-usecase-advanced"]').click();
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  await expect(page.locator('#status')).toContainText('UML use case');
  await page.locator('.design-card[data-kind="architecture"]').click();
  await expect(page.locator('#rendered svg')).toHaveCount(1);
  const violations = await page.evaluate(() => window.__diagrammakerCspIssues ?? []);
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('localized project pages link to Diagrammaker without disturbing portfolio cards', async ({ page }) => {
  for (const route of ['/en/projects/', '/no/prosjekter/']) {
    await page.goto(route);
    const card = page.locator('.holf-utility-entry a[href="/utilities/diagrammaker/"]');
    await expect(card).toHaveCount(1);
    await expect(card).toBeVisible();
  }
});

test('Diagrammaker editor remains ahead of the gallery on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  const editorY = await page.locator('#editor').evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  expect(editorY).toBeLessThan(680);
});


// One actual user journey, independent from the pure parser and ZIP unit tests.
// Download bytes are checked (not just extensions), and downloaded templates
// are re-imported after deliberately replacing the current editor contents.
test('Diagrammaker template import and PNG/PDF/PPTX export round trip', async ({ page }) => {
  await page.goto(route);
  await page.locator('.design-card[data-kind="uml-usecase-advanced"]').click();
  const expectedInput = await page.locator('#prompt').inputValue();
  await expect(page.locator('#rendered svg')).toHaveCount(1);

  const downloadFrom = async (button) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator(button).click()
    ]);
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
    await page.locator('#prompt').fill('Ugyldig testinnhold');
    await page.locator('#generate').click();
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
