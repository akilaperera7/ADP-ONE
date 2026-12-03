import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { protectStaging } from '../infra/cloudflare/staging-access.mjs';

const origin = 'https://adp-one-staging.fixture.workers.dev';

test('installed app push shows a notification and tap opens a same-origin app route', async () => {
  const handlers = new Map(), shown = [], clicks = [];
  const self = {
    location: { origin }, addEventListener: (name, handler) => handlers.set(name, handler),
    registration: { showNotification: async (title, options) => shown.push({title, options}) },
    clients: {
      matchAll: async () => [{url: origin + '/', navigate: async url => {
        clicks.push(url);
        return {focus: () => clicks.push('focus')};
      }}],
      openWindow: async url => clicks.push(url),
    },
  };
  runInNewContext(readFileSync(new URL('../infra/cloudflare/staging-sw.js', import.meta.url), 'utf8'), { self, URL });
  const fire = async (type, options) => {
    let settled;
    handlers.get(type)({...options, waitUntil: promise => { settled = promise; }});
    assert.ok(settled);
    await settled;
  };
  await fire('push', { data: { json: () => ({
    title: 'ADP One test', body: 'Test alert', tag: 'test-1', silent: true, url: '/#career?event=fixture',
  }) } });
  assert.equal(shown[0].title, 'ADP One test');
  assert.equal(shown[0].options.body, 'Test alert');
  assert.equal(shown[0].options.silent, true);
  assert.equal(shown[0].options.data.url, origin + '/#career?event=fixture');
  await fire('notificationclick', { notification: {
    close: () => clicks.push('close'), data: shown[0].options.data,
  } });
  assert.deepEqual(clicks, ['close', origin + '/#career?event=fixture', 'focus']);

  await fire('push', { data: { json: () => { throw Error('Malformed payload'); } } });
  assert.equal(shown[1].title, 'ADP One');
  assert.equal(shown[1].options.data.url, origin + '/#notifications');

  for (const url of ['//example.com/path', '/api/reminders', '/?danger=true', 'http://[x']) {
    await fire('push', { data: { json: () => ({url}) } });
    assert.equal(shown.at(-1).options.data.url, origin + '/#notifications');
  }
  self.clients.matchAll = async () => [{url: origin + '/', navigate: async () => null}];
  await fire('notificationclick', { notification: { close() {}, data: {url: 'https://example.com/'} } });
  assert.equal(clicks.at(-1), origin + '/#notifications');
});

test('scheduler is off by default, then calls only the internal authenticated reminders route', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected public HTTP dispatch'); });
  const requests = [];
  const worker = protectStaging({ fetch: async request => {
    requests.push(request);
    return new Response('ok');
  }});
  const env = {
    APP_ORIGIN: origin, STAGING_INGRESS: 'application', ADP_STAGING_INVITE_ONLY: '1',
    SUPABASE_URL: 'https://zixwcuzqwgekdhsgrqpx.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'test-only',
    DB: {}, ASSETS: {},
  };
  await worker.scheduled({}, env, {});
  assert.equal(requests.length, 0);
  await assert.rejects(worker.scheduled({}, { ...env, STAGING_REMINDERS_ENABLED: '1' }, {}), /not configured/);
  const optedIn = {
    ...env, STAGING_REMINDERS_ENABLED: '1', REMINDER_SECRET: 'test-secret',
    VAPID_PRIVATE_KEY: 'test-private', VAPID_PUBLIC_KEY: 'test-public',
  };
  await worker.scheduled({}, optedIn, {});
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].url, origin + '/api/reminders');
  assert.equal(requests[0].headers.get('authorization'), 'Bearer test-secret');

  const broken = protectStaging({ fetch: async () => new Response('details', {status: 503}) });
  await assert.rejects(broken.scheduled({}, optedIn, {}), /Scheduled reminders failed: 503/);
});
