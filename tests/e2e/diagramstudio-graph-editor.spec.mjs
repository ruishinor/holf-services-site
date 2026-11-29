import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const route = '/utilities/diagramstudio/';

// Older Playwright/WebKit builds can misplace SVG <text> locator click coordinates.
// Click using the browser's actual DOMRect to preserve real pointer hit-testing.
async function clickSvgLabel(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  // A collapsed editor can move the SVG underneath the site's fixed header.
  // Bring the actual label to the viewport center, then verify real hit-testing.
  const target = await locator.evaluate(element => {
    element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const { left, top, width, height } = element.getBoundingClientRect();
    for (const [fx, fy] of [[.5, .5], [.25, .5], [.75, .5], [.5, .3], [.5, .7]]) {
      const x = left + width * fx, y = top + height * fy;
      const hit = document.elementFromPoint(x, y);
      if (hit === element || element.contains(hit)) return { x, y, width, height };
    }
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return { x: -1, y: -1, width, height, blocker: hit?.tagName || 'none' };
  });
  expect(target.width, 'SVG label must have nonzero width').toBeGreaterThan(0);
  expect(target.height, 'SVG label must have nonzero height').toBeGreaterThan(0);
  expect(target.x, `SVG label is obscured by ${target.blocker || 'another element'}`).toBeGreaterThanOrEqual(0);
  await page.mouse.click(target.x, target.y);
}


async function clickDiagramArrow(page, index) {
  const selector = '#rendered [data-graph-edge-index="' + index + '"]';
  const arrow = page.locator(selector);
  // The site's html { scroll-behavior: smooth } can move the SVG *after*
  // a viewport coordinate is sampled. Disable that animation for this test.
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await arrow.scrollIntoViewIfNeeded();
  const point = await arrow.evaluate(async path => {
    path.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    let previous = null, stableFrames = 0;
    for (let frame = 0; frame < 30; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const box = path.getBoundingClientRect();
      const geometry = [box.x, box.y, scrollX, scrollY];
      if (previous && geometry.every((v, i) => Math.abs(v - previous[i]) < 0.2)) stableFrames++;
      else stableFrames = 0;
      previous = geometry;
      if (stableFrames >= 3) break;
    }
    if (stableFrames < 3) return null;
    for (const fraction of [.18, .28, .38, .52, .62, .72, .82]) {
      const local = path.getPointAtLength(path.getTotalLength() * fraction);
      const screen = local.matrixTransform(path.getScreenCTM());
      const hit = document.elementFromPoint(screen.x, screen.y);
      if (hit === path || path.contains(hit)) return { x: screen.x, y: screen.y };
    }
    return null;
  });
  expect(point, 'stable, visible clickable arrow segment').not.toBeNull();
  const actualTarget = await page.evaluate(({ x, y }) =>
    document.elementFromPoint(x, y)?.closest('[data-graph-edge-index]')?.dataset.graphEdgeIndex ?? null, point);
  expect(actualTarget, 'the intended arrow must still own the pointer hit target').toBe(String(index));
  await page.mouse.click(point.x, point.y);
}
test('visible preview actions are direct, English and Norwegian labels are readable', async ({ page }) => {
  for(const [path, add, connect, delArrow, delBox, hint] of [
    [route, 'Legg til boks', 'Koble bokser', 'Slett pil', 'Slett boks', 'Valgt boks: Frontend'],
    ['/utilities/diagramstudio/en/', 'Add box', 'Connect boxes', 'Delete arrow', 'Delete box', 'Selected box: Frontend']
  ]){
    await page.goto(path);
    await expect(page.locator('#canvas-add')).toHaveText(add);
    await expect(page.locator('#canvas-connect')).toHaveText(connect);
    await expect(page.locator('#canvas-edge-delete')).toHaveText(delArrow);
    await expect(page.locator('#canvas-delete-node')).toHaveText(delBox);
    await expect(page.locator('#canvas-selection')).toHaveText(hint);
    await expect(page.locator('#canvas-graph-more')).not.toHaveAttribute('open');
    if(path===route)await expect(page.locator('.ds-page .lead')).toContainText('forhåndsvisningen. Åpne');
    const text=await page.locator('.ds-page').innerText();
    expect(text).not.toMatch(/\u00c3|\u00c2|\ufffd|\u00e2(?:\u2020|\u20ac|\u02c6)/u);
  }
});

test('clicking a box selects it; connect and delete arrows without advanced controls', async ({ page }) => {
  await page.goto(route);
  await page.locator('#rendered [data-graph-node="n0"] rect').click({position:{x:8,y:8}});
  await expect(page.locator('#canvas-selection')).toContainText('Frontend');
  await expect(page.locator('#canvas-inline-editor')).toBeHidden();
  await page.locator('#canvas-connect').click();
  await expect(page.locator('#canvas-connect')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#canvas-cancel-action')).toBeVisible();
  await page.locator('#rendered [data-graph-node="n2"] rect').click({position:{x:8,y:8}});
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Database/);
  await expect(page.locator('#canvas-connect')).toHaveAttribute('aria-pressed','false');
  await clickDiagramArrow(page,3);
  await expect(page.locator('#canvas-selection')).toContainText('Frontend');
  await expect(page.locator('#canvas-selection')).toContainText('Database');
  await expect(page.locator('#rendered [data-graph-edge-index="3"]')).toHaveClass(/canvas-selected-arrow/);
  await page.locator('#canvas-edge-delete').click();
  await expect(page.locator('#prompt')).not.toHaveValue(/Frontend -> Database/);
  await page.locator('#canvas-undo').click();
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Database/);
  await expect(page.locator('#canvas-graph-more')).not.toHaveAttribute('open');
});

test('Delete arrow mode removes the clicked arrow, not the first arrow', async ({ page }) => {
  await page.goto(route);
  await page.locator('#canvas-edge-delete').click();
  await expect(page.locator('#canvas-edge-delete')).toHaveAttribute('aria-pressed','true');
  await clickDiagramArrow(page,2);
  await expect(page.locator('#prompt')).not.toHaveValue(/Backend -> Redis cache/);
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Backend/);
  await expect(page.locator('#prompt')).toHaveValue(/Backend -> Database/);
  await expect(page.locator('#canvas-edge-delete')).toHaveAttribute('aria-pressed','false');
  await page.locator('#canvas-undo').click();
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
});

test('architecture graph editor preserves typed nodes, explicit edges and editable positions', async ({ page }) => {
  await page.goto(route);
  await page.locator('#editor > summary').click();
  await expect(page.locator('#graph-editor')).toBeVisible();
  await expect(page.locator('#rendered [data-graph-node]')).toHaveCount(4);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
  await expect(page.locator('#rendered svg')).not.toContainText('COMPONENT');

  // A node list alone is not a dependency chain.
  await page.locator('#source-editor > summary').click();
  await page.locator('#prompt').fill('Frontend, Backend, Database');
  await page.locator('#generate').click();
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(0);
  await expect(page.locator('#status')).toContainText(/Ingen forbindelser|No connections inferred/);

  await page.locator('#graph-node').selectOption('n1');
  await page.locator('#graph-type').fill('Service');
  await page.locator('#graph-type').dispatchEvent('change');
  await expect(page.locator('#rendered svg')).toContainText('SERVICE');
  await expect(page.locator('#prompt')).toHaveValue(/Backend \{Service\}/);

  // Connect two existing identities rather than inferring by their visual positions.
  await page.locator('#graph-from').selectOption('n0');
  await page.locator('#graph-to').selectOption('n1');
  await page.locator('#graph-add').click();
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(1);
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Backend/);

  // Accessible alternative to dragging, also covered by the standalone pointer test.
  const node = page.locator('#rendered [data-graph-node="n1"]');
  await node.focus();
  const originalX = Number(await node.locator('rect').getAttribute('x'));
  await node.press('ArrowRight');
  const movedX = Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'));
  expect(movedX).toBe(originalX + 5);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(1);

  // Standalone output uses the edited graph, not a newly inferred layout.
  await page.locator('#transfer > summary').click();
  await expect(page.locator('#transfer')).toHaveAttribute('open', '');
  await expect(page.locator('#download')).toBeVisible();
  await expect(page.locator('#download')).toBeEnabled();
  const [exported] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.locator('#download').click()
  ]);
  const html = await readFile(await exported.path(), 'utf8');
  expect(html).toContain(`x="${movedX}"`);
  expect(html).toContain('SERVICE');

  // Project JSON round-trip is the durable, editable layout format.
  const projectDownload = page.waitForEvent('download');
  await page.locator('#graph-project-save').click();
  const projectFile = await projectDownload;
  const bytes = await readFile(await projectFile.path());
  const project = JSON.parse(bytes.toString('utf8'));
  expect(project.format).toBe('diagramstudio-project');
  expect(project.positions.n1.x).toBe(movedX);
  expect(project.edges).toHaveLength(1);

  await page.locator('#graph-layout-reset').click();
  await page.locator('#graph-project-load').setInputFiles({
    name: 'diagramstudio-project.json', mimeType: 'application/json', buffer: bytes
  });
  await expect.poll(async () =>
    Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'))
  ).toBe(movedX);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(1);
});

test('architecture node can be dragged without losing its connections', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The mobile editor uses keyboard and selection controls; pointer drag is verified on desktop.');
  await page.goto(route);
  const node = page.locator('#rendered [data-graph-node="n1"]');
  const rect = node.locator('rect').first();
  // Use a stable real pointer target rather than a browser-specific SVG group
  // bounding box. The site has smooth scrolling and a fixed header.
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await rect.scrollIntoViewIfNeeded();
  const point = await rect.evaluate(async element => {
    element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    let previous = null, stable = 0;
    for (let frame = 0; frame < 30; frame++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const box = element.getBoundingClientRect();
      const geometry = [box.left, box.top, box.width, box.height, scrollX, scrollY];
      stable = previous && geometry.every((v, i) => Math.abs(v - previous[i]) < .2) ? stable + 1 : 0;
      previous = geometry;
      if (stable >= 3) break;
    }
    if (stable < 3) return null;
    const box = element.getBoundingClientRect();
    const owner = element.closest('[data-graph-node]');
    for (const [fx, fy] of [[.2,.3],[.25,.2],[.35,.75],[.5,.75]]) {
      const x = box.left + box.width * fx, y = box.top + box.height * fy;
      const hit = document.elementFromPoint(x, y);
      if (hit?.closest('[data-graph-node]') === owner &&
          !hit.closest('[data-canvas-slot]') &&
          x + 57 < innerWidth && y + 33 < innerHeight) return { x, y };
    }
    return null;
  });
  expect(point, 'stable visible box surface for a real pointer drag').not.toBeNull();
  const xBefore = Number(await rect.getAttribute('x'));
  // Record native events for diagnosis if the pointer is retargeted mid-drag.
  const events = [];
  await page.exposeFunction('recordArchitectureDrag', event => events.push(event));
  await page.evaluate(() => {
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
      document.querySelector('#rendered').addEventListener(type, e => {
        if (type !== 'pointermove' || e.buttons) void window.recordArchitectureDrag({
          type, x: e.clientX, y: e.clientY, buttons: e.buttons,
          node: e.target.closest?.('[data-graph-node]')?.dataset.graphNode ?? null
        });
      }, true);
    }
  });
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  try {
    for (let step = 1; step <= 4; step++)
      await page.mouse.move(point.x + 57 * step / 4, point.y + 33 * step / 4);
  } finally {
    await page.mouse.up();
  }
  await expect.poll(() => events.some(e => e.type === 'pointerdown' && e.node === 'n1'),
    { message: 'pointerdown must hit the intended node' }).toBe(true);
  const xAfter = Number(await node.locator('rect').getAttribute('x'));
  expect(xAfter, JSON.stringify({ point, xBefore, xAfter, events })).toBeGreaterThan(xBefore + 20);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
});

test('diagram-first workflow keeps Files collapsed and places editing below preview', async ({ page }) => {
  await page.goto(route);
  const previewY = await page.locator('.preview').evaluate(el => el.getBoundingClientRect().top + scrollY);
  const editorY = await page.locator('#editor').evaluate(el => el.getBoundingClientRect().top + scrollY);
  expect(previewY).toBeLessThan(editorY);
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
  await expect(page.locator('#kind')).toBeHidden();
  await expect(page.locator('#transfer')).not.toHaveAttribute('open');
  await expect(page.locator('#source-editor')).not.toHaveAttribute('open');
  await page.locator('#graph-editor-link').click();
  await expect(page.locator('#editor')).toHaveAttribute('open', '');
  await expect(page.locator('#graph-editor')).toBeVisible();
  await expect(page.locator('#graph-connect')).toContainText(/Koble valgt node til|Connect selected node to/);
  await page.locator('#transfer > summary').click();
  await expect(page.locator('#transfer')).toHaveAttribute('open', '');
  await expect(page.locator('#export-png')).toBeVisible();
});

test('guided UML fields update the diagram and preserve unsaved fields across kind switches', async ({ page }) => {
  await page.goto(route);
  await page.locator('#editor > summary').click();
  await page.locator('#kind').selectOption('uml-usecase-advanced');
  await expect(page.locator('#guided-editor')).toBeVisible();
  await expect(page.locator('#source-editor')).not.toHaveAttribute('open');
  await expect(page.locator('#guided-fields [data-guided-key]')).toHaveCount(6);
  await page.locator('#guided-system').fill('Operations portal');
  await page.locator('#kind').selectOption('architecture');
  await page.locator('#kind').selectOption('uml-usecase-advanced');
  await expect(page.locator('#guided-system')).toHaveValue('Operations portal');
  await page.locator('#generate').click();
  await expect(page.locator('#rendered svg')).toContainText('Operations portal');
  await expect(page.locator('#prompt')).toHaveValue(/System: Operations portal/);
});

test('invalid text retains the last valid graph and disables export until corrected', async ({ page }) => {
  await page.goto(route);
  await page.locator('#editor > summary').click();
  const node = page.locator('#rendered [data-graph-node="n1"]');
  await node.focus();
  await node.press('ArrowRight');
  const movedX = Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'));
  await page.locator('#source-editor > summary').click();
  await page.locator('#prompt').fill('Noder: Frontend, Backend\nKoblinger: Backend ->');
  await page.locator('#generate').click();
  await expect(page.locator('#status')).toHaveClass(/error/);
  await expect(page.locator('#rendered [data-graph-node]')).toHaveCount(4);
  expect(Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'))).toBe(movedX);
  await expect(page.locator('#download')).toBeDisabled();
  await expect(page.locator('#export-png')).toBeDisabled();
  await page.locator('#prompt').fill('Noder: Frontend, Backend\nKoblinger: Frontend -> Backend');
  await page.locator('#generate').click();
  await expect(page.locator('#status')).not.toHaveClass(/error/);
  await expect(page.locator('#download')).toBeEnabled();
  await expect(page.locator('#export-png')).toBeEnabled();
});

test('architecture positions survive a switch to another diagram type and back', async ({ page }) => {
  await page.goto(route);
  await page.locator('#editor > summary').click();
  const node = page.locator('#rendered [data-graph-node="n1"]');
  await node.focus();
  await node.press('ArrowRight');
  const movedX = Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'));
  await page.locator('#kind').selectOption('uml-usecase-advanced');
  await expect(page.locator('#guided-editor')).toBeVisible();
  await page.locator('#kind').selectOption('architecture');
  expect(Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'))).toBe(movedX);
});

test('architecture preview is compact by default and actual-size mode still works', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto(route);
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
  const svg=page.locator('#rendered svg');
  const compact=await svg.boundingBox();
  expect(compact).toBeTruthy();
  expect(compact.width).toBeLessThanOrEqual(761);
  expect(compact.height).toBeLessThanOrEqual(341);
  await page.locator('#preview-fit').click();
  await expect(page.locator('.preview')).not.toHaveClass(/is-fit/);
  const actual=await svg.boundingBox();
  expect(actual).toBeTruthy();
  expect(actual.height).toBeGreaterThan(compact.height+30);
  await page.locator('#preview-fit').click();
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
  const restored=await svg.boundingBox();
  expect(restored).toBeTruthy();
  expect(restored.height).toBeLessThanOrEqual(341);
});

test('compact preview fits larger swimlane diagrams without page overflow', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto(route);
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
  await page.locator('#editor > summary').click();
  await page.locator('#kind').selectOption('swimlane');
  await page.locator('#editor > summary').click();
  const bounds=await page.locator('#rendered svg').boundingBox();
  expect(bounds).toBeTruthy();
  expect(bounds.width).toBeLessThanOrEqual(761);
  expect(bounds.height).toBeLessThanOrEqual(341);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
});

test('fullscreen preview preserves editability and supports exit', async ({ page, browserName }) => {
  test.skip(browserName!=='chromium', 'Fullscreen integration is covered with Chromium; WebKit runs the compact layout and canvas suites.');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(route);
  await page.locator('#editor > summary').click();
  await page.locator('#kind').selectOption('swimlane');
  await page.locator('#editor > summary').click();
  await page.locator('#preview-fullscreen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.classList.contains('preview')===true)).toBe(true);
  await expect(page.locator('#preview-fullscreen')).toHaveAttribute('aria-pressed','true');
  await clickSvgLabel(page,page.locator('#rendered text[data-canvas-slot="task:0"]'));
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('Registrer ordre');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered svg')).toContainText('Registrer ordre');
  await page.locator('#preview-fullscreen').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement===null)).toBe(true);
  await expect(page.locator('#preview-fullscreen')).toHaveAttribute('aria-pressed','false');
  await page.locator('#preview-fit').click();
  await expect(page.locator('.preview')).not.toHaveClass(/is-fit/);
  await page.locator('#preview-fit').click();
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
});

test('mobile preview offers fit toggle and does not cause document-wide horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
  await page.locator('#graph-editor-link').click();
  await expect(page.locator('#graph-editor')).toBeVisible();
  await page.locator('#preview-fit').click();
  await expect(page.locator('.preview')).not.toHaveClass(/is-fit/);
  await page.locator('#preview-fit').click();
  await expect(page.locator('.preview')).toHaveClass(/is-fit/);
});


test('canvas architecture add stays open until committed; invalid rename keeps form visible', async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
  // Select Backend using keyboard interaction, then create a connected child.
  const sourceNode = page.locator('#rendered [data-graph-node="n1"]');
  await sourceNode.focus();
  await sourceNode.press('ArrowRight');
  await page.locator('#canvas-add').click();
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('Worker');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered [data-graph-node]')).toHaveCount(5);
  await expect(page.locator('#rendered svg')).toContainText('Worker');
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
  await expect(page.locator('#prompt')).not.toHaveValue(/Backend -> Worker/);
  await clickSvgLabel(page, page.locator('#rendered text[data-canvas-slot="nodes:4"]'));
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('Frontend');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await expect(page.locator('#canvas-error')).not.toBeEmpty();
  await page.locator('#canvas-value').fill('Processing worker');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#canvas-inline-editor')).toBeHidden();
  await expect(page.locator('#prompt')).not.toHaveValue(/Backend -> Processing worker/);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
});

test('mind-map labels edit from their boxes, including under overlapping SVG text', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  await page.locator('#editor > summary').click();
  await page.locator('#kind').selectOption('mindmap');
  await expect(page.locator('#canvas-add')).toBeVisible();
  const branch=page.locator('#rendered svg rect[data-canvas-slot="items:0"]');
  // The fixed header intercepted the locator's automatic WebKit scroll/click.
  // Center the real SVG rectangle and verify the pointer hit target before clicking.
  await clickSvgLabel(page, branch);
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('Discovery');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered svg')).toContainText('Discovery');
  await page.locator('#canvas-add').click();
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('Delivery');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered svg')).toContainText('Delivery');
});

test('direct editing is available outside architecture and mind maps', async ({ page }) => {
  await page.goto(route);
  await page.locator('#editor > summary').click();
  await page.locator('#kind').selectOption('process');
  await page.locator('#editor > summary').click();
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
  await clickSvgLabel(page, page.locator('#rendered text[data-canvas-slot="items:0"]'));
  await page.locator('#canvas-value').fill('Scope');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#rendered svg')).toContainText('Scope');
  await expect(page.locator('#prompt')).toHaveValue(/Scope/);
});

// Canvas-first architecture editing: the external editor stays closed throughout.
test('preview can connect multiple boxes, edit arrows, delete a box and undo', async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
  await expect(page.locator('#canvas-graph-tools')).toBeVisible();
  await page.locator('#rendered [data-graph-node="n0"] rect').click({position:{x:8,y:8}});
  await page.locator('#canvas-connect').click();
  await expect(page.locator('#canvas-connect')).toHaveAttribute('aria-pressed','true');
  await page.locator('#rendered [data-graph-node="n2"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(4);
  await expect(page.locator('#canvas-inline-editor')).toBeHidden();

  await page.locator('#rendered [data-graph-node="n0"] rect').click({position:{x:8,y:8}});
  await page.locator('#canvas-connect').click();
  await page.locator('#rendered [data-graph-node="n3"] rect').click();
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(5);
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Redis cache/);

  await page.locator('#canvas-graph-more > summary').click();
  await page.locator('#canvas-node-select').selectOption('n2');
  await page.locator('#canvas-edge-select').selectOption('3');
  await page.locator('#canvas-edge-label').fill('Reads');
  await page.locator('#canvas-edge-update').click();
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Database \[Reads\]/);
  await page.locator('#canvas-edge-delete').click();
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(4);

  await page.locator('#canvas-node-select').selectOption('n2');
  await page.locator('#canvas-delete-node').click();
  await expect(page.locator('#rendered [data-graph-node]')).toHaveCount(3);
  await expect(page.locator('#rendered svg')).not.toContainText('Database');
  await page.locator('#canvas-undo').click();
  await expect(page.locator('#rendered [data-graph-node]')).toHaveCount(4);
  await expect(page.locator('#rendered svg')).toContainText('Database');
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
});

test('preview box properties and rename work without expanding the external editor', async ({ page }) => {
  await page.goto(route);
  await page.locator('#rendered [data-graph-node="n1"] rect').click({position:{x:8,y:8}});
  await page.locator('#canvas-rename').click();
  await expect(page.locator('#canvas-inline-editor')).toBeVisible();
  await page.locator('#canvas-value').fill('Service gateway');
  await page.locator('#canvas-save').click();
  await expect(page.locator('#prompt')).toHaveValue(/Service gateway -> Database/);
  await page.locator('#canvas-graph-more > summary').click();
  await page.locator('#canvas-node-type').fill('API');
  await page.locator('#canvas-save-type').click();
  await expect(page.locator('#rendered svg')).toContainText('API');
  await expect(page.locator('#editor')).not.toHaveAttribute('open');
  const selectedColor=await page.locator('.ds-page .preview').evaluate(el=>getComputedStyle(el,'::selection').backgroundColor);
  expect(selectedColor).not.toBe('rgb(139, 28, 28)');
});

test('deleting arrows never targets a different box', async ({ page }) => {
  await page.goto(route);
  await page.locator('#canvas-graph-more > summary').click();
  // Database has exactly one incident arrow. Deleting it must not remove unrelated edges.
  await page.locator('#canvas-node-select').selectOption('n2');
  await expect(page.locator('#canvas-edge-select option')).toHaveCount(2);
  await expect(page.locator('#canvas-edge-select option').nth(1)).toContainText('Backend → Database');
  await expect(page.locator('#canvas-edge-select')).toHaveValue('');
  await page.locator('#canvas-edge-select').selectOption('1');
  await page.locator('#canvas-edge-delete').click();
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(2);
  await expect(page.locator('#canvas-edge-select option')).toHaveCount(1);
  await expect(page.locator('#canvas-edge-select')).toHaveValue('');
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Backend/);
  await expect(page.locator('#prompt')).toHaveValue(/Backend -> Redis cache/);
  await expect(page.locator('#prompt')).not.toHaveValue(/Backend -> Database/);
  // Changing to Redis must expose only Redis's incoming edge, not the first global edge.
  await page.locator('#canvas-node-select').selectOption('n3');
  await expect(page.locator('#canvas-edge-select option')).toHaveCount(2);
  await expect(page.locator('#canvas-edge-select option').nth(1)).toContainText('Backend → Redis cache');
  await expect(page.locator('#canvas-edge-select')).toHaveValue('');
  await page.locator('#canvas-edge-select').selectOption('1');
  await page.locator('#canvas-edge-delete').click();
  await expect(page.locator('#canvas-edge-select')).toHaveValue('');
  await expect(page.locator('#canvas-edge-select option')).toHaveCount(1);
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Backend/);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(1);
  // A box with no incident edges must not be able to delete the remaining global connection.
  await page.locator('#canvas-node-select').selectOption('n2');
  await expect(page.locator('#canvas-edge-select')).toHaveValue('');
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Backend/);
});

test('selecting an SVG arrow targets that arrow even when another box was selected', async ({ page }) => {
  await page.goto(route);
  await page.locator('#canvas-graph-more > summary').click();
  await page.locator('#canvas-node-select').selectOption('n0');
  const redisArrow=page.locator('#rendered [data-graph-edge-index="2"]');
  await redisArrow.focus();
  await redisArrow.press('Enter');
  await expect(page.locator('#canvas-node-select')).toHaveValue('n1');
  await expect(page.locator('#canvas-edge-select')).toHaveValue('2');
  await page.locator('#canvas-edge-delete').click();
  await expect(page.locator('#prompt')).not.toHaveValue(/Backend -> Redis cache/);
  await expect(page.locator('#prompt')).toHaveValue(/Backend -> Database/);
  await expect(page.locator('#prompt')).toHaveValue(/Frontend -> Backend/);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(2);
});
