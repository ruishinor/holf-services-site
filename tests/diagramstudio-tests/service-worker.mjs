// Isolated service-worker lifecycle simulation: scoped fetches, online update,
// offline fallback, rollback and cache isolation. No network or browser required.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const text=fs.readFileSync(path.join(root,'public/utilities/diagramstudio/service-worker.js'),'utf8');
const handler={};
const cacheData=new Map();
cacheData.set('holf-services-main',new Map([['/','untouched']]));
cacheData.set('holf-diagramstudio-v5-20261122',new Map([['/utilities/diagramstudio/app.js','old build']]));
const normalize=x=>new URL(typeof x==='string'?x:x.url,'https://holf.services/utilities/diagramstudio/').pathname;
const caches={
 keys:async()=>[...cacheData.keys()],
 delete:async name=>cacheData.delete(name),
 open:async name=>{
  if(!cacheData.has(name))cacheData.set(name,new Map());
  const map=cacheData.get(name);
  return {addAll:async files=>files.forEach(f=>map.set(normalize(f),{body:'preloaded',ok:true,type:'basic',clone(){return this}})),
   put:async(key,val)=>map.set(normalize(key),val),match:async key=>map.get(normalize(key))};
 }
};
let online=true,version='v2';
const fetch=async(req,options)=>{
 if(!online)throw Error('network down');
 assert.equal(options?.cache,'no-store');
 return {body:version,ok:true,type:'basic',clone(){return this}};
};
const self={registration:{scope:'https://holf.services/utilities/diagramstudio/'},location:{origin:'https://holf.services'},clients:{claim:async()=>{}},skipWaiting(){},addEventListener(name,fn){handler[name]=fn;}};
vm.runInNewContext(text,{self,caches,fetch,URL,Response},{filename:'service-worker.js'});
async function trigger(name,request){let promise=null;const event={request,waitUntil(p){promise=p},respondWith(p){promise=p}};handler[name](event);return promise?await promise:undefined;}
await trigger('install');await trigger('activate');
assert.ok(cacheData.has('holf-services-main'),'preserved unrelated site cache');
assert.ok(!cacheData.has('holf-diagramstudio-v5-20261122'),'old diagram cache cleaned');
let response=await trigger('fetch',{url:'https://holf.services/utilities/diagramstudio/app.js',method:'GET',mode:'cors'});
assert.equal(response.body,'v2');
online=false;
response=await trigger('fetch',{url:'https://holf.services/utilities/diagramstudio/app.js',method:'GET',mode:'cors'});
assert.equal(response.body,'v2','last online asset available offline');
online=true;version='v1-rollback';
response=await trigger('fetch',{url:'https://holf.services/utilities/diagramstudio/app.js',method:'GET',mode:'cors'});
assert.equal(response.body,'v1-rollback','network-first refreshes after rollback');
online=false;
response=await trigger('fetch',{url:'https://holf.services/utilities/diagramstudio/app.js',method:'GET',mode:'cors'});
assert.equal(response.body,'v1-rollback','rollback survives offline restart');
assert.equal(await trigger('fetch',{url:'https://holf.services/',method:'GET',mode:'cors'}),undefined,'site root not intercepted');
assert.equal(await trigger('fetch',{url:'https://other.example/utilities/diagramstudio/app.js',method:'GET',mode:'cors'}),undefined,'other origin not intercepted');
assert.ok(cacheData.has('holf-services-main'));
console.log('PASS SW install, isolation, new asset, offline, rollback, unrelated routes');
