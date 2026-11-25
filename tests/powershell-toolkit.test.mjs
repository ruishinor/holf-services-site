import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { bundles, bundleTools, bundleArchive, toolkitArtifact } from '../src/lib/powershell-kit.mjs';
import tools from '../src/content/powershell-tools.json' with { type:'json' };
import commands from '../src/content/powershell-commands.json' with { type:'json' };
const root='public/downloads/powershell/';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
test('catalog, source inspection and downloads agree',()=>{
  assert.ok(tools.length>=15);assert.ok(commands.length>=20);
  assert.equal(new Set(tools.map(t=>t.id)).size,tools.length);
  const sums=toolkitArtifact('SHA256SUMS.txt').bytes.toString('utf8');
  for(const tool of tools){
    const file=readFileSync(root+tool.id+'.ps1');
    assert.deepEqual(toolkitArtifact(tool.id+'.source.txt').bytes,file);
    assert.ok(sums.includes(hash(file)+'  '+tool.id+'.ps1'));
    const src=file.toString('utf8');
    assert.match(src,/Developed by Holf Services/);assert.match(src,/https:\/\/holf\.services\/en\/contact\//);
    assert.match(src,/github\.com\/ruishinor/);assert.match(src,/linkedin\.com\/in\/alexander-holf/);
    assert.match(src,/\[switch\]\$NonInteractive/);
    assert.doesNotMatch(src,/ExecutionPolicy\s+Bypass|Invoke-Expression|DownloadString|Start-Process.*-Verb\s+RunAs/i);
  }
});
test('all four archives contain exact allowlisted scripts and checksums',()=>{
  const sums=toolkitArtifact('SHA256SUMS.txt').bytes.toString('utf8');
  for(const bundle of bundles){
    const zip=bundleArchive(bundle);assert.deepEqual(zip,bundleArchive(bundle));
    const entries=new Map();let i=0;
    while(zip.readUInt32LE(i)===0x04034b50){
      assert.equal(zip.readUInt16LE(i+8),0);
      const size=zip.readUInt32LE(i+18),nl=zip.readUInt16LE(i+26),el=zip.readUInt16LE(i+28);
      const name=zip.subarray(i+30,i+30+nl).toString('utf8'),start=i+30+nl+el;
      assert.ok(!entries.has(name));entries.set(name,zip.subarray(start,start+size));i=start+size;
    }
    assert.equal(zip.readUInt32LE(i),0x02014b50);
    assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
    assert.equal(zip.readUInt16LE(zip.length-12),entries.size);
    const names=[...bundleTools(bundle).map(t=>t.id+'.ps1'),'README.txt','LICENSE.txt','Start-Here.txt','CHANGELOG.md','QUICK-COMMANDS.txt'];
    assert.deepEqual([...entries.keys()],[...names,'SHA256SUMS.txt']);
    for(const name of names){
      const bytes=readFileSync(root+name);assert.deepEqual(entries.get(name),bytes);
      assert.ok(entries.get('SHA256SUMS.txt').toString().includes(hash(bytes)+'  '+name));
    }
    assert.ok(sums.includes(hash(zip)+'  '+bundle.id+'.zip'));
  }
});

test('every script has complete educational metadata',()=>{
  for(const t of tools){
    for(const field of ['group','audience','why','whyNo','how','howNo','example']) assert.ok(t[field],t.id+': missing '+field);
    assert.ok(t.topics.length>0); assert.equal(typeof t.args,'string');
  }
});

test('everyday inspection additions are present and read-only',()=>{
  for(const id of ['Storage-ByFileType','Inspect-FolderPermissions','Find-FolderExecutables','Find-EmptyFolders','Find-LinkedEntries','Search-TextFiles','Preview-UserTemp']){
    const tool=tools.find(t=>t.id===id);assert.ok(tool,id);assert.equal(tool.risk,'read');
    assert.doesNotMatch(readFileSync(root+id+'.ps1','utf8'),/\b(?:Remove-Item|Set-Acl|Stop-Process|Clear-Content|Move-Item|Rename-Item)\b/i);
  }
});
