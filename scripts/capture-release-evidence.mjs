import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const astroCli = fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url));
const evidence = join(root, 'docs/release-evidence');
const baseUrl = 'http://127.0.0.1:4329';
const preview = spawn(process.execPath, [astroCli, 'preview', '--host', '127.0.0.1', '--port', '4329'], {
  cwd: root,
  shell: false,
  stdio: ['ignore', 'pipe', 'pipe']
});

let output = '';
for (const stream of [preview.stdout, preview.stderr]) {
  stream.on('data', (chunk) => { output = `${output}${chunk}`.slice(-8_000); });
}
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForPreview() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (preview.exitCode !== null) throw new Error(`Preview exited before capture.\n${output}`);
    try {
      const response = await fetch(`${baseUrl}/en/`);
      if (response.ok) return;
    } catch {
      // Preview is still starting.
    }
    await wait(250);
  }
  throw new Error(`Preview did not become ready.\n${output}`);
}

async function stopPreview() {
  if (preview.exitCode !== null) return;
  preview.kill('SIGTERM');
  await Promise.race([once(preview, 'close'), wait(5_000)]);
  if (preview.exitCode === null) preview.kill('SIGKILL');
}

let browser;
try {
  await waitForPreview();
  await mkdir(evidence, { recursive: true });
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'chrome' : undefined });
  for (const capture of [
    { name: 'after-home-desktop.jpg', viewport: { width: 1440, height: 1000 }, mobile: false },
    { name: 'after-home-mobile.jpg', viewport: { width: 390, height: 844 }, mobile: true }
  ]) {
    const context = await browser.newContext({
      viewport: capture.viewport,
      deviceScaleFactor: 1,
      isMobile: capture.mobile,
      hasTouch: capture.mobile,
      colorScheme: 'dark'
    });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/en/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(evidence, capture.name), type: 'jpeg', quality: 82 });
    await context.close();
  }
  console.log('Release evidence captured: desktop 1440x1000 and mobile 390x844.');
} finally {
  await browser?.close();
  await stopPreview();
}
