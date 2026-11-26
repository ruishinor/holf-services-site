import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const route = '/utilities/simpleutility/release-report-v1-5/';
test('release report separates status, text and optional stable IDs', async ({ page }) => {
  await page.goto(route);
  const row = () => page.locator('[data-kind="checks"][data-index="0"]');
  const json = async () => JSON.parse(await page.locator('#json').inputValue());
  const before = (await json()).checks[0].status;
  await row().locator('[data-action="main"]').click({position:{x:30,y:12}});
  await expect(page.getByRole('heading',{name:'Edit check text'})).toBeVisible();
  await page.locator('.preview-edit input[name="name"]').fill('Renamed check');
  await page.locator('.preview-edit button[type="submit"]').click();
  expect((await json()).checks[0]).toMatchObject({name:'Renamed check',status:before});
  await row().locator('[data-action="status"]').click();
  expect((await json()).checks[0].status).not.toBe(before);
  await expect(page.locator('.preview-edit')).toHaveCount(0);
  await page.locator('#toggleIds').click();
  await row().locator('[data-action="id"]').click();
  await page.locator('.preview-edit input[name="id"]').fill('T01');
  await page.locator('.preview-edit button[type="submit"]').click();
  await expect(page.locator('#stage svg')).toContainText('T01');
  await row().locator('[data-action="main"]').focus();
  await row().locator('[data-action="down"]').click();
  expect((await json()).checks[1]).toMatchObject({id:'T01',name:'Renamed check'});
  await page.locator('#toggleIds').click();
  await expect(page.locator('#stage svg')).not.toContainText('T01');
  expect((await json()).checks[1].id).toBe('T01');
  await page.locator('#toggleIds').click();
  await page.locator('#cleanMode').click();
  await expect(page.locator('#stage svg')).toContainText('T01');
  await expect(page.locator('.preview-layer')).toHaveCount(0);
  for (const [button, content] of [['#md','T01'],['#svg','T01'],['#html','T01'],['#exportJson','T01']]) {
    const [download] = await Promise.all([page.waitForEvent('download'),page.locator(button).click()]);
    expect(readFileSync(await download.path(),'utf8')).toContain(content);
  }
});
test('release report downloadable app matches website source', async () => {
  const dir = 'public/utilities/simpleutility/release-report-v1-5/';
  const zip = readFileSync(dir+'download.zip');
  let end=zip.length-22; while(end>=0&&zip.readUInt32LE(end)!==0x06054b50)end--;
  expect(end).toBeGreaterThanOrEqual(0);
  let p=zip.readUInt32LE(end+16), found=false;
  for(let i=0;i<zip.readUInt16LE(end+10);i++){
    const n=zip.readUInt16LE(p+28),x=zip.readUInt16LE(p+30),c=zip.readUInt16LE(p+32);
    if(zip.subarray(p+46,p+46+n).toString()==='index.html'){
      const off=zip.readUInt32LE(p+42), start=off+30+zip.readUInt16LE(off+26)+zip.readUInt16LE(off+28);
      const bytes=zip.subarray(start,start+zip.readUInt32LE(p+20));
      const html=zip.readUInt16LE(p+10)===8?inflateRawSync(bytes):bytes;
      expect(html.equals(readFileSync(dir+'index.html'))).toBe(true); found=true;
    }
    p+=46+n+x+c;
  }
  expect(found).toBe(true);
});