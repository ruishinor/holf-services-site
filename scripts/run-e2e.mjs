import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const astroCli = fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url));
const playwrightCli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const previewUrl = 'http://127.0.0.1:4327/en/';
const runBrowserMatrix = process.argv.includes('--matrix');
const playwrightArgs = process.argv.slice(2).filter((argument) => argument !== '--matrix');

const preview = spawn(process.execPath, [astroCli, 'preview', '--host', '127.0.0.1', '--port', '4327'], {
  cwd: root,
  env: process.env,
  shell: false,
  stdio: ['ignore', 'pipe', 'pipe']
});

let previewOutput = '';
for (const stream of [preview.stdout, preview.stderr]) {
  stream.on('data', (chunk) => {
    previewOutput = `${previewOutput}${chunk}`.slice(-12_000);
  });
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForPreview() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (preview.exitCode !== null) throw new Error(`Preview exited before it became ready.\n${previewOutput}`);
    try {
      const response = await fetch(previewUrl);
      if (response.ok) return;
    } catch {
      // The preview is still starting.
    }
    await wait(250);
  }
  throw new Error(`Preview did not become ready within 30 seconds.\n${previewOutput}`);
}

async function stopPreview() {
  if (preview.exitCode !== null) return;
  preview.kill('SIGTERM');
  const closed = once(preview, 'close');
  const forced = wait(5_000).then(() => {
    if (preview.exitCode === null) preview.kill('SIGKILL');
  });
  await Promise.race([closed, forced]);
}

let exitCode = 1;
try {
  await waitForPreview();
  const runner = spawn(process.execPath, [playwrightCli, 'test', ...playwrightArgs], {
    cwd: root,
    env: {
      ...process.env,
      PLAYWRIGHT_EXTERNAL_SERVER: '1',
      ...(runBrowserMatrix ? { PLAYWRIGHT_BROWSER_MATRIX: '1' } : {})
    },
    shell: false,
    stdio: 'inherit'
  });
  const [code, signal] = await once(runner, 'exit');
  if (signal) throw new Error(`Playwright terminated with signal ${signal}`);
  exitCode = code ?? 1;
} finally {
  await stopPreview();
}

process.exitCode = exitCode;
