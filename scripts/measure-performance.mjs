import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:4327/en/';
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'chrome' } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  window.__holfPerformance = { lcp: 0, cls: 0 };
  new PerformanceObserver((list) => {
    const entries = list.getEntries();
    const latest = entries.at(-1);
    if (latest) window.__holfPerformance.lcp = latest.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) window.__holfPerformance.cls += entry.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
});

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(750);
const result = await page.evaluate(() => {
  const navigation = performance.getEntriesByType('navigation')[0];
  const resources = performance.getEntriesByType('resource');
  const firstContentfulPaint = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
  const totals = resources.reduce((summary, entry) => {
    summary.transferBytes += entry.transferSize || 0;
    summary.decodedBytes += entry.decodedBodySize || 0;
    summary.requests += 1;
    return summary;
  }, { transferBytes: 0, decodedBytes: 0, requests: 0 });
  return {
    url: location.href,
    measuredAt: new Date().toISOString(),
    timingsMs: {
      timeToFirstByte: Math.round(navigation.responseStart),
      firstContentfulPaint: firstContentfulPaint === null ? null : Math.round(firstContentfulPaint),
      largestContentfulPaint: Math.round(window.__holfPerformance.lcp),
      domContentLoaded: Math.round(navigation.domContentLoadedEventEnd),
      load: Math.round(navigation.loadEventEnd)
    },
    cumulativeLayoutShift: Number(window.__holfPerformance.cls.toFixed(4)),
    requests: totals.requests + 1,
    transferBytes: totals.transferBytes + (navigation.transferSize || 0),
    decodedBytes: totals.decodedBytes + (navigation.decodedBodySize || 0)
  };
});
await browser.close();
console.log(JSON.stringify(result, null, 2));
console.log('Performance measurements are diagnostic evidence from one run, not contractual guarantees.');
