// Derive a route-disabled standalone config from the verified Vinext artifact.
import { readFileSync, writeFileSync, copyFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const [revision, mode = "basic", focusOption, ...extra] = process.argv.slice(2);
const focusAlerts = focusOption === '--focus-alerts';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
if (!/^[0-9a-f]{40}$/.test(revision ?? '') || extra.length || (focusOption !== undefined && (!focusAlerts || mode !== 'application')) || !['basic', 'access', 'application'].includes(mode) ||
    git('rev-parse', 'HEAD') !== revision || git('status', '--porcelain') ||
    readFileSync('dist/client/staging-revision.txt', 'utf8') !== revision + '\n') {
  throw new Error('Use a clean, revision-stamped checkout of the requested full Git SHA.');
}

const source = 'dist/server/wrangler.json';
const dir = dirname(source);
const generated = JSON.parse(readFileSync(source, 'utf8'));
const entry = resolve(dir, generated.main);
const assets = resolve(dir, generated.assets.directory);
if (dirname(entry) !== resolve(dir) || !/^[\w.-]+\.(?:m?js)$/.test(basename(entry)) ||
    !statSync(entry).isFile() || assets !== resolve('dist/client') ||
    !/^\d{4}-\d{2}-\d{2}$/.test(generated.compatibility_date) ||
    JSON.stringify(generated.compatibility_flags) !== '["nodejs_compat"]' ||
    generated.no_bundle !== true ||
    JSON.stringify(generated.rules) !== '[{"type":"ESModule","globs":["**/*.js","**/*.mjs"]}]') {
  throw new Error('Unexpected Vinext artifact layout or compatibility settings.');
}

const assetPath = relative(dir, assets);
if (isAbsolute(assetPath)) throw new Error('Expected relative assets path.');
const staging = {
  name: 'adp-one-staging',
  account_id: '29156b55c0c94b6f5389873455943c85',
  main: './adp-staging-worker.mjs',
  compatibility_date: generated.compatibility_date,
  compatibility_flags: generated.compatibility_flags,
  no_bundle: true,
  rules: generated.rules,
  workers_dev: false,
  preview_urls: false,
  routes: [],
  assets: {
    directory: assetPath,
    binding: 'ASSETS',
    run_worker_first: true,
    not_found_handling: 'none',
  },
  d1_databases: [{
    binding: 'DB',
    database_name: 'adp-one-staging-db',
    database_id: '324e134b-db45-4429-90d7-53d541f7839e',
    migrations_dir: '../../drizzle',
  }],
  vars: {
    APP_ORIGIN: 'https://adp-one-staging.chatackhiieng.workers.dev',
    SUPABASE_URL: 'https://zixwcuzqwgekdhsgrqpx.supabase.co',
    ADP_STAGING_INVITE_ONLY: '1',
    STAGING_INGRESS: mode,
  },
};
if (focusAlerts) {
  staging.durable_objects = { bindings: [{ name: 'FOCUS_TIMER_ALARM', class_name: 'FocusTimerAlarm' }] };
  staging.migrations = [{ tag: 'focus-alerts-v1', new_sqlite_classes: ['FocusTimerAlarm'] }];
  staging.vars.FOCUS_ALERTS_ENABLED = '1';
  copyFileSync('infra/cloudflare/focus-timer-alarm.mjs', dir + '/adp-focus-timer-alarm.mjs');
}
copyFileSync('infra/cloudflare/staging-access.mjs', dir + '/adp-staging-access.mjs');
// Replace only the staged build artifact; production SW and its recovery remain unchanged.
copyFileSync('infra/cloudflare/staging-sw.js', resolve(assets,'sw.js'));
writeFileSync(dir + '/adp-staging-worker.mjs',
  'import application from ' + JSON.stringify('./' + basename(entry)) + ';\n' +
  'import { protectStaging } from "./adp-staging-access.mjs";\n' +
  (focusAlerts ?
    'import { DurableObject } from "cloudflare:workers";\n' +
    'import { createFocusTimerAlarm } from "./adp-focus-timer-alarm.mjs";\n' +
    'export const FocusTimerAlarm = createFocusTimerAlarm(DurableObject, application);\n' : '') +
  'const worker = protectStaging(application);\n' +
  'export default { ...worker, fetch(request, env, ctx) {\n' +
  '  if (/^\\/api\\/focus-alert-delivery\\/?$/.test(new URL(request.url).pathname)) return new Response(null, {status:404});\n' +
  '  return worker.fetch(request, env, ctx);\n' +
  '} };\n');
writeFileSync(dir + '/wrangler.staging.json', JSON.stringify(staging, null, 2) + '\n');
console.log('Prepared route-disabled dist/server/wrangler.staging.json.');
