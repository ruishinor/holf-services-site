import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const root=resolve('public/utilities/simpleutility/github-profile-card-generator');
const tmp=await mkdtemp(join(tmpdir(),'profile-card-'));
const browser=await chromium.launch({headless:true});
try {
  execFileSync('python3',['-m','zipfile','-e',join(root,'download.zip'),tmp]);
  const app=join(tmp,'github-profile-card-generator','index.html');
  assert.deepEqual(await readFile(app),await readFile(join(root,'index.html')),'website and ZIP parity');
  const context=await browser.newContext({acceptDownloads:true,offline:true});
  const page=await context.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(app).href);
  await page.locator('#stage svg').waitFor();
  // Visual contract: reference-like portrait composition with two projects,
  // no empty lower third, visible GitHub marks and a compact sparse state.
  assert.equal(await page.inputValue('#previewBg'),'dark');
  assert.equal(await page.inputValue('#opacity'),'98');
  await page.fill('#name','Example Developer');
  await page.fill('#username','octocat');
  await page.fill('#bio','Software development student.\nOpen to internships and junior developer opportunities.');
  await page.fill('#website','example.com');
  await page.fill('#location','Oslo, Norway');
  for(const name of ['NordicCiv','ProgressPal']){
    await page.fill('#repo','https://github.com/octocat/'+name); await page.click('#add');
  }
  // V4: actual preview controls, keyboard interaction and export parity.
  assert.equal(await page.locator('input[id^="design-"]').count(),18);
  assert.match(await page.locator('.hs-credit').textContent(), /Developed by Holf Services/);
  const font=async name=>Number(await page.locator('#stage svg text').filter({hasText:new RegExp('^'+name+'
    const svg=document.querySelector('#stage svg');
    const background=svg.querySelector(':scope > g > rect').getBoundingClientRect();
    const canvas=svg.getBoundingClientRect();
    const foreground=svg.querySelector(':scope > g:last-child').getBoundingClientRect();
    const name=[...svg.querySelectorAll('text')].find(t=>t.textContent==='Example Developer');
    return {bottomGap:(background.bottom-foreground.bottom)/background.height, height:background.height, widthRatio:background.width/canvas.width, font:Number(name.getAttribute('font-size')),marks:svg.querySelectorAll('path[d^="M6.766"]').length};
  });
  assert.ok(geometry.bottomGap>=0 && geometry.bottomGap<.13, JSON.stringify(geometry));
  assert.ok(geometry.font>=38 && geometry.marks===3, JSON.stringify(geometry));
  assert.ok(geometry.widthRatio>.83 && geometry.widthRatio<.85, JSON.stringify(geometry));
  assert.equal(await page.locator('#stage svg text').getByText('Software development student.',{exact:true}).count(),1);
  for(const id of ['showPhoto','showBio','showWebsite','showProjects','showLocation'])await page.uncheck('#'+id);
  const sparse=await page.locator('#stage svg > g > rect').first().boundingBox();
  assert.ok(sparse.height < geometry.height*.65,'sparse content should collapse the card');
  for(const id of ['showPhoto','showBio','showWebsite','showProjects','showLocation'])await page.check('#'+id);
  await page.getByRole('button',{name:'Remove project 1'}).click();
  await page.getByRole('button',{name:'Remove project 1'}).click();

  await page.fill('#name','Åse Ødegård <script>alert(1)</script>');
  await page.fill('#username','octocat'); await page.fill('#bio','A practical developer. '.repeat(10));
  await page.fill('#website','javascript:alert(1)');
  await page.fill('#location','Lillestrøm, Norway');
  await page.fill('#repo','https://github.com.evil.example/a/b'); await page.click('#add');
  assert.equal(await page.locator('#selected .project').count(),0);
  for(const name of ['one','two','three','four','five','six']){await page.fill('#repo','https://github.com/octocat/'+name);await page.click('#add')}
  assert.equal(await page.locator('#selected .project').count(),6);
  await page.getByRole('button',{name:'Move down project 1'}).click();
  assert.equal(await page.locator('#selected input').first().inputValue(),'two');
  await page.getByRole('button',{name:'Remove project 1'}).click();
  assert.equal(await page.locator('#selected .project').count(),5);
  await page.locator('#selected input').first().fill('Nordic < & Ø');
  const photo=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.fillStyle='#ff3200';g.fillRect(0,0,32,32);return c.toDataURL().split(',')[1]});
  await page.locator('#photo').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
  await page.waitForFunction(()=>document.querySelector('#photoState').textContent.includes('embedded'));
  async function download(id){const [d]=await Promise.all([page.waitForEvent('download'),page.click('#'+id)]);return readFile(await d.path())}
  const svg=(await download('svg')).toString();
  assert.match(svg,/data:image\/png;base64,/); assert.doesNotMatch(svg,/<script>|href="javascript:/); assert.match(svg,/href="https:\/\/github.com\/octocat\/one"/);
  const html=(await download('html')).toString();assert.match(html,/https:\/\/github.com\/octocat/);assert.doesNotMatch(html,/<script>/);
  await page.uncheck('#showProjects'); assert.equal(await page.locator('#stage svg').getByText('Highlighted projects').count(),0);await page.check('#showProjects');
  await page.selectOption('#theme','light');await page.selectOption('#theme','glass');
  for(const [v,w,h] of [['2',1080,1920],['2.6666666666666665',1440,2560],['4',2160,3840]]){
    await page.selectOption('#resolution',v);const bytes=await download('png');assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h);
    const px=await page.evaluate(async(base64)=>{const im=new Image();im.src='data:image/png;base64,'+base64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);return [g.getImageData(0,0,1,1).data[3],g.getImageData(Math.floor(c.width*.13),Math.floor(c.height*.4),1,1).data[3]]},bytes.toString('base64'));
    assert.equal(px[0],0);assert.equal(px[1],250,`98% interior alpha: ${px}`);
  }
  await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);await context.close();console.log('PASS: extracted ZIP offline, manual editing, selections, escaping, uploads, exports, PNG alpha, mobile width');
  const online=await browser.newContext();const fixture=await online.newPage();
  await fixture.route('https://api.github.com/users/**',route=>{const u=route.request().url();const headers={'access-control-allow-origin':'*'};if(u.includes('/repos?'))return route.fulfill({json:[{name:'NordicCiv',private:false,html_url:'https://github.com/octocat/NordicCiv'}],headers});if(u.endsWith('/missing'))return route.fulfill({status:404,headers});if(u.endsWith('/limited'))return route.fulfill({status:429,headers});return route.fulfill({json:{login:'octocat',name:'Fixture profile',bio:'Test biography',blog:'https://example.com',location:'Oslo',avatar_url:'https://avatars.githubusercontent.com/u/1'},headers})});
  await fixture.route('https://avatars.githubusercontent.com/**',r=>r.fulfill({body:Buffer.from(photo,'base64'),contentType:'image/png',headers:{'access-control-allow-origin':'*'}}));
  await fixture.goto(pathToFileURL(app).href);await fixture.fill('#query','https://github.com/octocat');await fixture.click('#import');await fixture.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Profile imported'));
  assert.equal(await fixture.inputValue('#name'),'Fixture profile');assert.match(await fixture.locator('#photoState').textContent(),/embedded/);await fixture.getByRole('button',{name:'NordicCiv',exact:true}).click();assert.equal(await fixture.locator('#selected input').count(),1);
  for(const [user,msg] of [['missing','not found'],['limited','rate limit']]){await fixture.fill('#query',user);await fixture.click('#import');await fixture.waitForFunction(m=>document.querySelector('#status').textContent.includes(m),msg);assert.equal(await fixture.inputValue('#name'),'Fixture profile')}
  await online.close();console.log('PASS: public API fixtures, avatar embedding, repositories, 404 and 429 preservation');
} finally {await browser.close();await rm(tmp,{recursive:true,force:true})}
)}).getAttribute('font-size'));
  assert.equal(await font('Highlighted projects'),20);
  assert.equal(await font('NordicCiv'),17);
  await page.locator('#design-projectHeading').focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await font('Highlighted projects'),19);
  await page.locator('#design-projectSize').fill('15');
  assert.equal(await font('NordicCiv'),15);
  const [designDownload]=await Promise.all([page.waitForEvent('download'),page.click('#svg')]);
  const designSVG=await readFile(await designDownload.path(),'utf8');
  assert.match(designSVG,/font-size="19"[^>]*>Highlighted projects</);
  assert.doesNotMatch(designSVG,/hs-credit|design-projectHeading/);
  await page.click('#resetDesign');
  assert.equal(await font('Highlighted projects'),20);
  assert.equal(await font('NordicCiv'),17);
  assert.equal(await page.inputValue('#name'),'Example Developer');
  assert.equal(await page.locator('#selected .project').count(),2);
  const extractedLicense=await readFile(join(tmp,'github-profile-card-generator','LICENSE.txt'));
  assert.deepEqual(extractedLicense,await readFile(resolve('public/utilities/simpleutility/interactive-checklist/LICENSE.txt')));
  assert.ok((await readFile(app,'utf8')).includes(extractedLicense.toString()),'embedded license');
  const geometry=await page.evaluate(()=>{
    const svg=document.querySelector('#stage svg');
    const background=svg.querySelector(':scope > g > rect').getBoundingClientRect();
    const canvas=svg.getBoundingClientRect();
    const foreground=svg.querySelector(':scope > g:last-child').getBoundingClientRect();
    const name=[...svg.querySelectorAll('text')].find(t=>t.textContent==='Example Developer');
    return {bottomGap:(background.bottom-foreground.bottom)/background.height, height:background.height, widthRatio:background.width/canvas.width, font:Number(name.getAttribute('font-size')),marks:svg.querySelectorAll('path[d^="M6.766"]').length};
  });
  assert.ok(geometry.bottomGap>=0 && geometry.bottomGap<.13, JSON.stringify(geometry));
  assert.ok(geometry.font>=38 && geometry.marks===3, JSON.stringify(geometry));
  assert.ok(geometry.widthRatio>.83 && geometry.widthRatio<.85, JSON.stringify(geometry));
  assert.equal(await page.locator('#stage svg text').getByText('Software development student.',{exact:true}).count(),1);
  for(const id of ['showPhoto','showBio','showWebsite','showProjects','showLocation'])await page.uncheck('#'+id);
  const sparse=await page.locator('#stage svg > g > rect').first().boundingBox();
  assert.ok(sparse.height < geometry.height*.65,'sparse content should collapse the card');
  for(const id of ['showPhoto','showBio','showWebsite','showProjects','showLocation'])await page.check('#'+id);
  await page.getByRole('button',{name:'Remove project 1'}).click();
  await page.getByRole('button',{name:'Remove project 1'}).click();

  await page.fill('#name','Åse Ødegård <script>alert(1)</script>');
  await page.fill('#username','octocat'); await page.fill('#bio','A practical developer. '.repeat(10));
  await page.fill('#website','javascript:alert(1)');
  await page.fill('#location','Lillestrøm, Norway');
  await page.fill('#repo','https://github.com.evil.example/a/b'); await page.click('#add');
  assert.equal(await page.locator('#selected .project').count(),0);
  for(const name of ['one','two','three','four','five','six']){await page.fill('#repo','https://github.com/octocat/'+name);await page.click('#add')}
  assert.equal(await page.locator('#selected .project').count(),6);
  await page.getByRole('button',{name:'Move down project 1'}).click();
  assert.equal(await page.locator('#selected input').first().inputValue(),'two');
  await page.getByRole('button',{name:'Remove project 1'}).click();
  assert.equal(await page.locator('#selected .project').count(),5);
  await page.locator('#selected input').first().fill('Nordic < & Ø');
  const photo=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.fillStyle='#ff3200';g.fillRect(0,0,32,32);return c.toDataURL().split(',')[1]});
  await page.locator('#photo').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});
  await page.waitForFunction(()=>document.querySelector('#photoState').textContent.includes('embedded'));
  async function download(id){const [d]=await Promise.all([page.waitForEvent('download'),page.click('#'+id)]);return readFile(await d.path())}
  const svg=(await download('svg')).toString();
  assert.match(svg,/data:image\/png;base64,/); assert.doesNotMatch(svg,/<script>|href="javascript:/); assert.match(svg,/href="https:\/\/github.com\/octocat\/one"/);
  const html=(await download('html')).toString();assert.match(html,/https:\/\/github.com\/octocat/);assert.doesNotMatch(html,/<script>/);
  await page.uncheck('#showProjects'); assert.equal(await page.locator('#stage svg').getByText('Highlighted projects').count(),0);await page.check('#showProjects');
  await page.selectOption('#theme','light');await page.selectOption('#theme','glass');
  for(const [v,w,h] of [['2',1080,1920],['2.6666666666666665',1440,2560],['4',2160,3840]]){
    await page.selectOption('#resolution',v);const bytes=await download('png');assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h);
    const px=await page.evaluate(async(base64)=>{const im=new Image();im.src='data:image/png;base64,'+base64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);return [g.getImageData(0,0,1,1).data[3],g.getImageData(Math.floor(c.width*.13),Math.floor(c.height*.4),1,1).data[3]]},bytes.toString('base64'));
    assert.equal(px[0],0);assert.equal(px[1],250,`98% interior alpha: ${px}`);
  }
  await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);await context.close();console.log('PASS: extracted ZIP offline, manual editing, selections, escaping, uploads, exports, PNG alpha, mobile width');
  const online=await browser.newContext();const fixture=await online.newPage();
  await fixture.route('https://api.github.com/users/**',route=>{const u=route.request().url();const headers={'access-control-allow-origin':'*'};if(u.includes('/repos?'))return route.fulfill({json:[{name:'NordicCiv',private:false,html_url:'https://github.com/octocat/NordicCiv'}],headers});if(u.endsWith('/missing'))return route.fulfill({status:404,headers});if(u.endsWith('/limited'))return route.fulfill({status:429,headers});return route.fulfill({json:{login:'octocat',name:'Fixture profile',bio:'Test biography',blog:'https://example.com',location:'Oslo',avatar_url:'https://avatars.githubusercontent.com/u/1'},headers})});
  await fixture.route('https://avatars.githubusercontent.com/**',r=>r.fulfill({body:Buffer.from(photo,'base64'),contentType:'image/png',headers:{'access-control-allow-origin':'*'}}));
  await fixture.goto(pathToFileURL(app).href);await fixture.fill('#query','https://github.com/octocat');await fixture.click('#import');await fixture.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Profile imported'));
  assert.equal(await fixture.inputValue('#name'),'Fixture profile');assert.match(await fixture.locator('#photoState').textContent(),/embedded/);await fixture.getByRole('button',{name:'NordicCiv',exact:true}).click();assert.equal(await fixture.locator('#selected input').count(),1);
  for(const [user,msg] of [['missing','not found'],['limited','rate limit']]){await fixture.fill('#query',user);await fixture.click('#import');await fixture.waitForFunction(m=>document.querySelector('#status').textContent.includes(m),msg);assert.equal(await fixture.inputValue('#name'),'Fixture profile')}
  await online.close();console.log('PASS: public API fixtures, avatar embedding, repositories, 404 and 429 preservation');
} finally {await browser.close();await rm(tmp,{recursive:true,force:true})}
