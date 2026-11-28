// Prepare a revision-stamped artifact; this script NEVER publishes or migrates.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

function run(command, args, capture = false) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit', shell: false });
  if (result.error || result.status !== 0) throw new Error(command + ' failed; do not upload this artifact.');
  return capture ? result.stdout.trim() : '';
}

function assertCleanRevision(expected) {
  const actual = run('git', ['rev-parse', 'HEAD'], true);
  if (actual !== expected) throw new Error('HEAD does not match the supervisor-approved SHA.');
  if (run('git', ['status', '--porcelain', '--untracked-files=normal'], true)) {
    throw new Error('Use a clean dedicated checkout; do not reset or delete existing work.');
  }
}

try {
  const expected = process.argv[2];
  if (process.argv.length !== 3 || !/^[a-f0-9]{40}$/.test(expected ?? '')) {
    throw new Error('Usage: node scripts/prepare-private-staging.mjs <approved full Git SHA>');
  }
  assertCleanRevision(expected);
  if (existsSync('dist')) throw new Error('Use a fresh checkout with no pre-existing dist directory.');
  run(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', ['run', 'build']);
  assertCleanRevision(expected);
  for (const file of ['dist/server/wrangler.json', 'dist/.openai/hosting.json', 'dist/client/manifest.webmanifest', 'dist/client/sw.js']) {
    if (!existsSync(file)) throw new Error('Missing expected build output: ' + file);
  }
  // Overwrite the historical public marker in the BUILT assets, not the source.
  const marker = 'dist/client/staging-revision.txt';
  writeFileSync(marker, expected + '\n', 'utf8');
  if (readFileSync(marker, 'utf8').trim() !== expected) throw new Error('Revision marker mismatch.');
  console.log('Prepared local dist artifact for ' + expected + '. NOT DEPLOYED.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
