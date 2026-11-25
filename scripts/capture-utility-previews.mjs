import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { imageSize } from 'image-size';

const root = fileURLToPath(new URL('../', import.meta.url));
const dest = join(root, 'public/media/utilities');
const registryPath = join(root, 'src/content/media.json');
const base = 'http://127.0.0.1:4331';
const width = 1200, height = 750;
const captures = [
  ['diagramstudio-v1-en', '/utilities/diagramstudio/en/', '#rendered svg', 'en-GB'],
  ['diagramstudio-v1-no', '/utilities/diagramstudio/', '#rendered svg', 'nb-NO'],
  ['interactive-checklist', '/utilities/simpleutility/interactive-checklist/', '#items input[type=checkbox]', 'en-GB'],
  ['release-report-v1-5', '/utilities/simpleutility/release-report-v1-5/', '#stage svg', 'en-GB'],
  ['diagram-studio-v1-5', '/utilities/simpleutility/diagram-studio-v1-5/', '#preview svg', 'en-GB'],
  ['visual-report-kit-v1-1', '/utilities/simpleutility/visual-report-kit/', '#preview svg', 'en-GB']
];
const preview = spawn(process.execPath, [join(root, 'node_modules/astro/bin/astro.mjs'), 'preview', '--host', '127.0.0.1', '--port', '4331'], { cwd: root, stdio: ['ignore','pipe','pipe'] });
let output = '';
for (const stream of [preview.stdout, preview.stderr]) stream.on('data', chunk => { output = (output + chunk).slice(-8000); });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;
try {
  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    if (preview.exitCode !== null) throw new Error(output);
    try { if ((await fetch(base + '/en/')).ok) { ready = true; break; } } catch {}
    await wait(250);
  }
  assert.ok(ready, 'Local preview did not start: ' + output);
  await mkdir(dest, { recursive: true });
  const registry = JSON.parse(await readFile(registryPath, 'utf8'));
  browser = await chromium.launch();
  for (const [slug, route, selector, locale] of captures) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale, colorScheme: 'dark', serviceWorkers: 'block' });
    try {
      await context.route('**/*', req => {
        const url = req.request().url();
        return url.startsWith(base + '/') || url.startsWith('data:') || url.startsWith('blob:') ? req.continue() : req.abort();
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const response = await page.goto(base + route, { waitUntil: 'load' });
      assert.equal(response?.status(), 200, route);
      await page.locator(selector).first().waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
      if (slug === 'visual-report-kit-v1-1') {
        assert.ok(await page.locator('#example option').count() >= 6, 'Expected v1.1 example selector');
      }
      const filename = slug + '.jpg';
      const bytes = await page.screenshot({ type: 'jpeg', quality: 75, animations: 'disabled', caret: 'hide' });
      assert.deepEqual(errors, [], route);
      const dimensions = imageSize(bytes);
      assert.equal(dimensions.width, width);
      assert.equal(dimensions.height, height);
      assert.ok(bytes.length <= 150000, 'Preview exceeds 150 kB: ' + slug);
      await writeFile(join(dest, filename), bytes);
      registry['/media/utilities/' + filename] = { width, height, presentation: 'natural' };
      console.log('Captured ' + route + ' (' + bytes.length + ' bytes)');
    } finally { await context.close(); }
  }
  await writeFile(registryPath, JSON.stringify(registry, null, 2) + '\n');
} finally {
  await browser?.close();
  if (preview.exitCode === null) {
    preview.kill('SIGTERM');
    await Promise.race([once(preview, 'close'), wait(5000)]);
    if (preview.exitCode === null) preview.kill('SIGKILL');
  }
}
