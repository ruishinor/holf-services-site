import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const listed = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
  cwd: root,
  encoding: 'utf8',
  windowsHide: true
});

assert.equal(listed.status, 0, `Unable to list tracked files: ${listed.stderr}`);
const candidateFiles = listed.stdout.split('\0').filter(Boolean);
const findings = [];

const sensitivePathPatterns = [
  { label: 'environment file', pattern: /(?:^|\/)\.env(?:\.|$)/i },
  { label: 'development variables file', pattern: /(?:^|\/)\.dev\.vars(?:\.|$)/i },
  { label: 'netrc credential file', pattern: /(?:^|\/)\.netrc$/i },
  { label: 'private key or certificate bundle', pattern: /(?:^|\/)(?:id_(?:rsa|dsa|ecdsa|ed25519)|[^/]+\.(?:pem|p12|pfx|jks|kdbx))$/i },
  { label: 'credential export', pattern: /(?:^|\/)(?:credentials|service-account|service_account)(?:\.[^/]+)?\.json$/i },
  { label: 'Vercel project state', pattern: /(?:^|\/)\.vercel\//i }
];

const secretPatterns = [
  { label: 'private key material', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { label: 'GitHub access token', pattern: /(?:github_pat_[A-Za-z0-9_]{20,}|gh[opsu]_[A-Za-z0-9]{20,})/ },
  { label: 'AWS access key', pattern: /AKIA[0-9A-Z]{16}/ },
  { label: 'Google API key', pattern: /AIza[0-9A-Za-z_-]{35}/ },
  { label: 'Slack token', pattern: /xox[baprs]-[0-9A-Za-z-]{20,}/ },
  { label: 'live payment key', pattern: /(?:sk|rk)_live_[0-9A-Za-z]{16,}/ },
  { label: 'npm authentication token', pattern: /_authToken\s*=\s*[^\s$<{][^\s]{15,}/i },
  { label: 'credential-bearing database URL', pattern: /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s:@/]+:[^\s@/]+@/i },
  {
    label: 'assigned high-entropy secret',
    pattern: /(?:api[_-]?key|client[_-]?secret|access[_-]?token|auth[_-]?token|password)\s*[:=]\s*["']?[A-Za-z0-9_./+=-]{24,}["']?/i
  }
];

for (const file of candidateFiles) {
  const normalized = file.replaceAll('\\', '/');
  for (const rule of sensitivePathPatterns) {
    if (rule.pattern.test(normalized)) findings.push(`${normalized}: ${rule.label}`);
  }

  let bytes;
  try {
    bytes = await readFile(join(root, file));
  } catch (error) {
    if (error?.code === 'ENOENT') continue;
    throw error;
  }
  if (bytes.includes(0)) continue;
  const source = bytes.toString('utf8');
  for (const rule of secretPatterns) {
    if (rule.pattern.test(source)) findings.push(`${normalized}: ${rule.label}`);
  }
}

assert.deepEqual(findings, [], `Sensitive tracked content detected:\n${findings.join('\n')}`);
console.log(`Sensitive-file scan passed: ${candidateFiles.length} tracked or candidate files, 0 sensitive paths or secret signatures.`);
