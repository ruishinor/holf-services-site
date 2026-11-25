import { test, expect } from '@playwright/test';

const route = '/utilities/diagramstudio/en/';
async function choose(page, kind) {
  await page.locator('#editor > summary').click();
  await page.locator('#kind').selectOption(kind);
  await page.locator('#editor > summary').click();
}

async function circleDragPoint(page, selector) {
  const circle = page.locator(selector);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await circle.scrollIntoViewIfNeeded();
  const probe = await circle.evaluate(async el => {
    const svg = el.ownerSVGElement;
    const cx = Number(el.getAttribute('cx'));
    const cy = Number(el.getAttribute('cy'));
    const radius = Number(el.getAttribute('r'));
    const screenPoint = (x, y) => {
      const p = svg.createSVGPoint();
      p.x = x; p.y = y;
      return p.matrixTransform(el.getScreenCTM());
    };
    const headerBottom = Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
    const safeTop = headerBottom + 24;
    const safeBottom = innerHeight - 40;
    const center = screenPoint(cx, cy);
    if (center.y < safeTop || center.y > safeBottom) {
      window.scrollBy(0, center.y - (safeTop + safeBottom) / 2);
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // Sample painted interior points, not the exact circumference or an
    // overlapping circle/region label. Require a real browser pointer hit.
    const samples = [];
    for (const [dx, dy] of [[-.65,0],[-.5,-.4],[-.5,.4],[-.35,-.65],[0,-.7],[-.7,-.2],[-.35,0]]) {
      const p = screenPoint(cx + radius * dx, cy + radius * dy);
      const x = Math.round(p.x), y = Math.round(p.y);
      const hit = document.elementFromPoint(x, y);
      samples.push({x, y, hit: hit?.tagName ?? null, set: hit?.closest?.('[data-ds-set]')?.getAttribute('data-ds-set') ?? null});
      if (x >= 0 && x + 32 < innerWidth && y >= safeTop && y + 13 < safeBottom &&
          hit?.closest?.('[data-ds-set]') === el) return {point: {x, y}, samples};
    }
    return {point: null, samples};
  });
  expect(probe.point, `Circle has no accessible drag target: ${JSON.stringify(probe.samples)}`).not.toBeNull();
  return probe.point;
}

test('Architecture remains unchanged; Process supports direct selection, add, delete and undo', async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('#canvas-graph-tools')).toBeVisible();
  await expect(page.locator('#ds-enhance-tools')).toBeHidden();
  await choose(page, 'process');
  await expect(page.locator('#ds-enhance-tools')).toBeVisible();
  await expect(page.locator('#canvas-graph-tools')).toBeHidden();
  await expect(page.locator('#ds-element-select')).toHaveCount(0);
  await expect(page.locator('#ds-remove')).toBeDisabled();
  await page.locator('#ds-add').click();
  await page.locator('#canvas-value').fill('Review');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered svg')).toContainText('Review');
  await page.locator('#rendered [data-ds-item="items:4"]').click();
  await expect(page.locator('#ds-remove')).toBeEnabled();
  await page.locator('#ds-remove').click();
  await expect(page.locator('#rendered svg')).not.toContainText('Review');
  await page.locator('#ds-undo').click();
  await expect(page.locator('#rendered svg')).toContainText('Review');
  await page.locator('#ds-redo').click();
  await expect(page.locator('#rendered svg')).not.toContainText('Review');
});

test('Venn has editable three-set intersections and directly draggable circles', async ({ page }) => {
  await page.goto(route);
  await choose(page, 'venn');
  await expect(page.locator('#rendered svg [data-ds-set]')).toHaveCount(2);
  await page.locator('#ds-add').click();
  await expect(page.locator('#rendered svg [data-ds-set]')).toHaveCount(3);
  await expect(page.locator('#rendered svg [data-ds-region]')).toHaveCount(7);
  await page.locator('[data-ds-region="3"]').click();
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('A and B');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered svg')).toContainText('A and B');
  const original = await page.locator('[data-ds-set="0"]').getAttribute('cx');
  const start = await circleDragPoint(page, '[data-ds-set="0"]');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 32, start.y + 13, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('[data-ds-set="0"]')).not.toHaveAttribute('cx', original);
  await page.locator('#ds-undo').click();
  await expect(page.locator('[data-ds-set="0"]')).toHaveAttribute('cx', original);
  await page.locator('#ds-undo').click();
  await expect(page.locator('#rendered svg')).not.toContainText('A and B');
});

test('Flowchart arrows have explicit selection; deleting one keeps the others', async ({ page }) => {
  await page.goto(route);
  await choose(page, 'flowchart');
  const original = await page.locator('#rendered [data-ds-edge]').count();
  expect(original).toBeGreaterThanOrEqual(2);
  const connections = await page.evaluate(() => current.edges.map(({from,to,label}) => ({from,to,label})));
  const arrow = page.locator('#rendered [data-ds-edge="1"]');
  // The preview can be below the fold or horizontally scrolled. Never derive
  // viewport coordinates for a target before bringing it into view.
  // Match the site's fixed 80px header: Playwright considers SVG targets
  // visible even when the header covers their entire painted hit area.
  // Disable smooth scrolling before calculating viewport pointer coordinates.
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await arrow.scrollIntoViewIfNeeded();
  await arrow.evaluate(async path => {
    const middle = path.getPointAtLength(path.getTotalLength() / 2);
    const screen = middle.matrixTransform(path.getScreenCTM());
    const headerBottom = Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
    const safeTop = headerBottom + 32;
    const safeBottom = innerHeight - 32;
    if (screen.y < safeTop || screen.y > safeBottom) {
      window.scrollBy(0, screen.y - (safeTop + safeBottom) / 2);
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const probe = await arrow.evaluate((path) => {
    const svg = path.ownerSVGElement;
    const length = path.getTotalLength();
    const samples = [];
    for (const fraction of [0.5, 0.25, 0.75, 0.125, 0.875, 0.35, 0.65]) {
      const svgPoint = svg.createSVGPoint();
      const local = path.getPointAtLength(length * fraction);
      svgPoint.x = local.x;
      svgPoint.y = local.y;
      const screen = svgPoint.matrixTransform(svg.getScreenCTM());
      const hit = document.elementFromPoint(screen.x, screen.y);
      const edge = hit?.closest?.('[data-ds-edge]');
      samples.push({fraction, x: Math.round(screen.x), y: Math.round(screen.y),
        hit: hit?.tagName ?? null, edge: edge?.getAttribute('data-ds-edge') ?? null});
      if (edge === path) return {point: {x: screen.x, y: screen.y}, samples};
    }
    return {point: null, samples};
  });
  // If no real pointer position hits this path, it is a genuine UI regression;
  // do not bypass it with dispatchEvent, force or programmatic selection.
  expect(probe.point, `Arrow 1 has no accessible pointer target: ${JSON.stringify(probe.samples)}`).not.toBeNull();
  await page.mouse.click(probe.point.x, probe.point.y);
  await expect(page.locator('#ds-remove')).toBeEnabled();
  await expect(page.locator('#rendered [data-ds-edge="1"]')).toHaveClass(/ds-selected/);
  await page.locator('#ds-remove').click();
  await expect(page.locator('#rendered [data-ds-edge]')).toHaveCount(original - 1);
  expect(await page.evaluate(() => current.edges.map(({from,to,label}) => ({from,to,label}))))
    .toEqual(connections.filter((_, i) => i !== 1));
  await page.locator('#ds-undo').click();
  await expect(page.locator('#rendered [data-ds-edge]')).toHaveCount(original);
  expect(await page.evaluate(() => current.edges.map(({from,to,label}) => ({from,to,label}))))
    .toEqual(connections);
  // Text on an arrow must remain editable after raising hit paths above boxes.
  const edgeLabel = page.locator('#rendered text[data-canvas-slot^="edges:"]').first();
  await expect(edgeLabel).toBeVisible();
  // WebKit can misreport locator bounding boxes for SVG <text>. Use the actual
  // DOM rectangle and a real pointer click, as in the existing regression suite.
  await edgeLabel.scrollIntoViewIfNeeded();
  const textPoint = await edgeLabel.evaluate(async el => {
    let r = el.getBoundingClientRect();
    const headerBottom = Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
    const safeTop = headerBottom + 32;
    const safeBottom = innerHeight - 32;
    const centerY = r.top + r.height / 2;
    if (centerY < safeTop || centerY > safeBottom) {
      window.scrollBy(0, centerY - (safeTop + safeBottom) / 2);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      r = el.getBoundingClientRect();
    }
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(textPoint.x, textPoint.y);
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-cancel').click();
});

test('Zoom in/out/reset preserve compact fit and the exported diagram uses the site font', async ({ page }) => {
  await page.goto(route);
  const svg = page.locator('#rendered svg');
  await expect(svg).toHaveAttribute('font-family', /Inter/);
  const initial = await svg.boundingBox();
  await page.locator('#ds-zoom-in').click();
  await expect(page.locator('.preview')).not.toHaveClass(/is-fit/);
  const zoomed = await svg.boundingBox();
  expect(zoomed.width).toBeGreaterThan(initial.width);
  await page.locator('#ds-zoom-out').click();
  await page.locator('#ds-zoom-reset').click();
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
  const reset = await svg.boundingBox();
  expect(reset.width).toBeLessThanOrEqual(initial.width + 2);
});
