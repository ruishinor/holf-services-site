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
// Routine tier (including main): functional Chromium/mobile coverage and
// targeted Firefox/WebKit smoke tests. Unset retains the deliberate full audit.
const prTier = process.env.HOLF_E2E_TIER === 'pr';
const runBrowserMatrix = process.env.PLAYWRIGHT_BROWSER_MATRIX === '1' || prTier;
const crossBrowserSmoke = /(?:key pages load no third-party subresources|keyboard users can skip navigation, open controls and follow the primary path|projects support cards and utility gallery stay aligned and share the tool inventory|contact pages expose one direct professional email path|Diagramstudio uses Holf.Services layout|localized project pages link to Diagramstudio|Diagramstudio editor remains ahead|architecture node can be dragged without losing its connections|Venn has editable three-set intersections and directly draggable circles|mind-map labels edit from their boxes|Background editorial layout, section links and responsive reflow)/;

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
    { name: 'firefox', ...(prTier ? { grep: crossBrowserSmoke } : {}), use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', ...(prTier ? { grep: crossBrowserSmoke } : {}), use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } }
  ] : undefined,
  webServer: process.env.PLAYWRIGHT_EXTERNAL_SERVER ? undefined : {
    command: 'node ./node_modules/astro/bin/astro.mjs preview --host 127.0.0.1 --port 4327',
    url: 'http://127.0.0.1:4327/en/',
    reuseExistingServer: false,
    timeout: 30_000
  }
});
