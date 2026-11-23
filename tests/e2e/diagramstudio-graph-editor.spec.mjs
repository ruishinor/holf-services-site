import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const route = '/utilities/diagramstudio/';

test('architecture graph editor preserves typed nodes, explicit edges and editable positions', async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('#graph-editor')).toBeVisible();
  await expect(page.locator('#rendered [data-graph-node]')).toHaveCount(4);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
  await expect(page.locator('#rendered svg')).not.toContainText('COMPONENT');

  // A node list alone is not a dependency chain.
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
  const htmlDownload = page.waitForEvent('download');
  await page.locator('#download').click();
  const exported = await htmlDownload;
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
  await node.scrollIntoViewIfNeeded();
  const xBefore = Number(await node.locator('rect').getAttribute('x'));
  const bounds = await node.boundingBox();
  expect(bounds).toBeTruthy();
  await page.mouse.move(bounds.x + 28, bounds.y + 24);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 85, bounds.y + 57, { steps: 4 });
  await page.mouse.up();
  const xAfter = Number(await page.locator('#rendered [data-graph-node="n1"] rect').getAttribute('x'));
  expect(xAfter).toBeGreaterThan(xBefore + 20);
  await expect(page.locator('#rendered svg path[marker-end="url(#arr)"]')).toHaveCount(3);
});
