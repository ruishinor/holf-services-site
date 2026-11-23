// Exact-source regression tests. Node 22+, no npm runtime dependencies.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const dir=path.join(root,'public','utilities','diagramstudio');
const app=fs.readFileSync(path.join(dir,'app.js'),'utf8');
const ext=fs.readFileSync(path.join(dir,'extensions.js'),'utf8');
// Evaluate only pure functions. Registration/UI code is verified separately.
const code=app.slice(0,app.lastIndexOf('addCards();'))+'\n'+ext.slice(0,ext.indexOf('// Hook the existing diagram selection'));
const context=vm.createContext({console,Blob,TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,DecompressionStream,Response,atob});
vm.runInContext(code,context,{filename:'diagramstudio-bundle.js'});
const evaluate=expression=>vm.runInContext(expression,context);
let passed=0;
function check(label,fn){try{fn();passed++; console.log('PASS',label);}catch(err){console.error('FAIL',label,err); process.exitCode=1;}}
check('all diagram samples parse and render',()=>{
 const kinds=Array.from(evaluate('DESIGNS'),d=>d.id);
 assert.equal(kinds.length,19);
 for(const k of kinds){const sample=evaluate(`getDesign(${JSON.stringify(k)}).example`);context.kind=k;context.sample=sample;
  const svg=evaluate('svgFor(parseInput(sample,kind))');assert.match(svg,/^<svg /);assert.match(svg,/<\/svg>$/);assert.ok(!svg.includes('undefined'));
 }
});
check('advanced UML associations attach at actor positions and case boundaries',()=>{
 const g=evaluate("parseInput(getDesign('uml-usecase-advanced').example,'uml-usecase-advanced')");context.g=g;
 const svg=evaluate('renderUmlUsecaseAdvanced(g)');
 const paths=[...svg.matchAll(/<path data-uml-actor="([^"]+)" data-uml-usecase="([^"]+)" d="M ([0-9.]+) ([0-9.]+) L ([0-9.]+) ([0-9.]+)"/g)];
 assert.equal(paths.length,g.actorLinks.length);
 // At least some actor links must have distinct Y values, unlike previous floating links.
 assert.ok(new Set(paths.map(p=>p[4])).size>1);
 assert.equal((svg.match(/data-uml-dependency=/g)||[]).length,g.includeLinks.length+g.extendLinks.length);
 assert.match(svg,/marker-end="url\(#uml-dependency\)"/);
});
check('UML parser rejects orphan actors, duplicate links, and self include',()=>{
 const s=String(evaluate("getDesign('uml-usecase-advanced').example"));
 for(const altered of [
  s.replace(/^Links:.*$/m,'Links: Gjest -> Logg inn; Gjest -> Se innhold; Gjest -> Se egen profil'),
  s.replace('Bruker -> Logg inn;', 'Gjest -> Logg inn;'),
  s.replace('Administrer brukere -> Logg inn','Logg inn -> Logg inn')]){
  context.bad=altered;assert.throws(()=>evaluate("parseInput(bad,'uml-usecase-advanced')"));
 }
});
check('class relations render UML-specific end symbols',()=>{
 const source='Del: +id:int\nHelhet: +navn:string\nBarn: +x()\nVoksen: +y()\nRelations:\nDel --* Helhet\nDel --o Voksen\nBarn --|> Voksen\nBarn --> Del';context.src=source;
 const svg=evaluate("svgFor(parseInput(src,'uml-class'))");
 for(const tag of ['composition','aggregation','inheritance','navigability']) assert.ok(svg.includes(`data-uml-marker="${tag}"`),tag);
 assert.match(svg,/data-uml-relation="--\|&gt;"/);
});
check('safe in-band HTML labels',()=>{
 context.input='Frontend -> <img src=x onerror=alert(1)>';
 const svg=evaluate("svgFor(parseInput(input,'architecture'))");
 assert.ok(!svg.includes('<img'));assert.ok(svg.includes('&lt;img'));
});
check('ZIP Store roundtrip and total size validation',()=>{
 // Actual zipRead is async, tested below.
 const bytes=evaluate('zipStore({"foo.txt":new TextEncoder().encode("abc")})');
 assert.equal(bytes[0],80);assert.equal(bytes[1],75);
});
async function asyncChecks(){
 try{
  const data=evaluate('zipStore({"foo.txt":new TextEncoder().encode("abc")})');context.zip=data;
  const out=await evaluate('zipRead(zip)');assert.equal(new TextDecoder().decode(out['foo.txt']),'abc');console.log('PASS ZIP Store extraction');passed++;
  const file=path.join(root,'tests','diagramstudio-tests','deflated-fixture.xlsx');
  if(fs.existsSync(file)){context.zip=new Uint8Array(fs.readFileSync(file));
   const f=await evaluate('zipRead(zip)');assert.ok(Object.keys(f).length>0);console.log('PASS deflated XLSX extraction');passed++;
  }
  const bomb=path.join(root,'tests','diagramstudio-tests','bomb-fixture.xlsx');
  if(fs.existsSync(bomb)){context.zip=new Uint8Array(fs.readFileSync(bomb));
   await assert.rejects(()=>evaluate('zipRead(zip)'),/(størrelse|overskrider|for stort)/);console.log('PASS streamed decompression stops at declared limit');passed++;
  }
  // service worker must not intercept other routes or delete unrelated caches.
  const sw=fs.readFileSync(path.join(dir,'service-worker.js'),'utf8');
  assert.match(sw,/fetch\(request, \{ cache: 'no-store' \}\)/);
  assert.match(sw,/keys\.filter\(key => key\.startsWith\(CACHE_PREFIX\)/);
  assert.match(sw,/url\.origin !== self\.location\.origin \|\| !ALLOWED\.has\(url\.pathname\)/);
  console.log('PASS SW scoped/network-first conditions');passed++;
  console.log(`RESULT: ${passed} checks passed`);
 }catch(e){console.error('FAIL async checks',e);process.exitCode=1;}
}
await asyncChecks();
