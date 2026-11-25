import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import tools from '../content/powershell-tools.json' with { type: 'json' };

export const bundles = [
  { id: '01-everyday-essentials', number: '01', en: 'Everyday Essentials', no: 'Hverdagsverktøy', category: 'everyday', color: '#64748b' },
  { id: '02-windows-diagnostics', number: '02', en: 'Windows Diagnostics', no: 'Windows-diagnostikk', category: 'windows', color: '#397e9b' },
  { id: '03-developer-essentials', number: '03', en: 'Developer Essentials', no: 'Utviklerverktøy', category: 'developer', color: '#54816b' },
  { id: '04-complete-collection', number: '04', en: 'Complete Collection', no: 'Hele samlingen', category: 'all', color: '#9a8054' }
];
export const bundleTools = bundle => tools.filter(tool => bundle.category === 'all' || tool.category === bundle.category);
const read = name => readFileSync(join(process.cwd(), 'public/downloads/powershell', name));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const checksums = files => Buffer.from(files.map(file => sha(file.bytes) + '  ' + file.name).join('\n') + '\n');
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
// Standard ZIP32 stored entries: no third-party dependency, deterministic dates,
// UTF-8 filenames, explicit allowlist, no directory traversal or absolute paths.
export function makeZip(files) {
  const records = [], central = [];
  let offset = 0, directorySize = 0;
  const seen = new Set();
  for (const {name, bytes} of files) {
    if (!/^[A-Za-z0-9_.-]+$/.test(name) || name === '.' || name === '..' || seen.has(name)) throw new Error('Unsafe or duplicate ZIP entry');
    seen.add(name);
    const filename = Buffer.from(name), crc = crc32(bytes);
    const local = Buffer.alloc(30), entry = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50,0); local.writeUInt16LE(20,4); local.writeUInt16LE(0x800,6); local.writeUInt16LE(33,12);
    local.writeUInt32LE(crc,14); local.writeUInt32LE(bytes.length,18); local.writeUInt32LE(bytes.length,22); local.writeUInt16LE(filename.length,26);
    entry.writeUInt32LE(0x02014b50,0); entry.writeUInt16LE(20,4); entry.writeUInt16LE(20,6); entry.writeUInt16LE(0x800,8); entry.writeUInt16LE(33,14);
    entry.writeUInt32LE(crc,16); entry.writeUInt32LE(bytes.length,20); entry.writeUInt32LE(bytes.length,24); entry.writeUInt16LE(filename.length,28); entry.writeUInt32LE(offset,42);
    records.push(local, filename, bytes); central.push(entry, filename);
    offset += local.length + filename.length + bytes.length; directorySize += entry.length + filename.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0); end.writeUInt16LE(files.length,8); end.writeUInt16LE(files.length,10); end.writeUInt32LE(directorySize,12); end.writeUInt32LE(offset,16);
  return Buffer.concat([...records,...central,end]);
}
export function bundleArchive(bundle) {
  const files = [...bundleTools(bundle).map(t => t.id + '.ps1'), 'README.txt', 'LICENSE.txt', 'Start-Here.txt', 'CHANGELOG.md', 'QUICK-COMMANDS.txt'].map(name => ({name,bytes:read(name)}));
  return makeZip([...files,{name:'SHA256SUMS.txt',bytes:checksums(files)}]);
}
export function toolkitArtifact(name) {
  const bundle = bundles.find(b => b.id + '.zip' === name);
  if (bundle) return {bytes:bundleArchive(bundle), type:'application/zip'};
  const tool = tools.find(t => t.id + '.source.txt' === name);
  if (tool) return {bytes:read(tool.id + '.ps1'),type:'text/plain; charset=utf-8'};
  if (name === 'SHA256SUMS.txt') {
    const files = [...tools.map(t => t.id + '.ps1'),'README.txt','LICENSE.txt','Start-Here.txt','CHANGELOG.md','QUICK-COMMANDS.txt'].map(name => ({name,bytes:read(name)}));
    for (const item of bundles) files.push({name:item.id+'.zip',bytes:bundleArchive(item)});
    return {bytes:checksums(files),type:'text/plain; charset=utf-8'};
  }
  throw new Error('Unknown toolkit artifact');
}
