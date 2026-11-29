// Live acceptance example: deliberately non-blocking because it depends on GitHub's public API.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const output=resolve('test-results/profile-card-live');
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1280,height:960}});
  await page.goto(pathToFileURL(resolve('public/utilities/simpleutility/github-profile-card-generator/index.html')).href);
  await page.fill('#query','https://github.com/ruishinor');
  await page.click('#import');
  await page.waitForFunction(()=>!document.querySelector('#import').disabled,{},{timeout:25000});
  const status=await page.locator('#status').textContent();
  assert.match(status,/^Profile imported/,status);
  assert.equal((await page.inputValue('#username')).toLowerCase(),'ruishinor');
  assert.match(await page.locator('#photoState').textContent(),/GitHub avatar embedded/);
  for (const [slug,name] of [['nordicciv','NordicCiv'],['ProgressPal','ProgressPal'],['ruckrev-revisited','RuckRev Revisited']]){
    await page.fill('#repo','https://github.com/ruishinor/'+slug);await page.click('#add');
    await page.locator('#selected input').last().fill(name);
  }
  assert.equal(await page.locator('#selected input').count(),3);
  await mkdir(output,{recursive:true});
  for (const ext of ['png','svg','html']) {
    const [d]=await Promise.all([page.waitForEvent('download'),page.click('#'+ext)]);
    await d.saveAs(join(output,'ruishinor-card.'+ext));
  }
  const svg=await readFile(join(output,'ruishinor-card.svg'),'utf8');assert.match(svg,/data:image\/png;base64,/);
  for(const bg of ['light','dark']){await page.selectOption('#previewBg',bg);await page.locator('#stage').screenshot({path:join(output,'preview-'+bg+'.png')})}
  console.log('PASS: live public GitHub import, embedded actual avatar and browser exports.');
} finally {await browser.close()}
