import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

const executableCandidates = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable'
].filter(Boolean);
const executablePath = executableCandidates.find((candidate) => existsSync(candidate));
const browserUse = executablePath
  ? { launchOptions: { executablePath, args: ['--no-sandbox'] } }
  : process.platform === 'win32'
    ? { channel: 'chrome' }
    : {};
const runBrowserMatrix = process.env.PLAYWRIGHT_BROWSER_MATRIX === '1';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4327',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(runBrowserMatrix ? {} : browserUse)
  },
  projects: runBrowserMatrix ? [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } }
  ] : undefined,
  webServer: process.env.PLAYWRIGHT_EXTERNAL_SERVER ? undefined : {
    command: 'node ./node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4327',
    url: 'http://127.0.0.1:4327/en/',
    reuseExistingServer: false,
    timeout: 30_000
  }
});
