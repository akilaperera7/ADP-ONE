import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { protectStaging } from '../infra/cloudflare/staging-access.mjs';

test('every route requires a verified allowlisted assertion before assets or application access', async t => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const issuer = 'https://fixture.cloudflareaccess.com';
  const origin = 'https://adp-one-staging.fixture.workers.dev';
  const audience = 'a'.repeat(64);
  const exp = Math.floor(Date.now() / 1000) + 120;
  let fetches = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    fetches++;
    assert.equal(url, issuer + '/cdn-cgi/access/certs');
    return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'fixture' }] });
  });
  const claims = { iss: issuer, aud: [audience], type: 'app', iat: exp - 120, exp, email: 'allowed@example.test' };
  const jwt = (extra = {}, header = {}) => {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const content = encode({ alg: 'RS256', kid: 'fixture', ...header }) + '.' + encode({ ...claims, ...extra });
    return content + '.' + sign('sha256', Buffer.from(content), privateKey).toString('base64url');
  };
  let assetCalls = 0;
  let appCalls = 0;
  const env = {
    APP_ORIGIN: origin, CF_ACCESS_ISSUER: issuer, CF_ACCESS_AUD: audience,
    CF_ACCESS_EMAILS: claims.email, ADP_STAGING_INVITE_ONLY: '1', STAGING_INGRESS: 'access',
    SUPABASE_URL: 'https://zixwcuzqwgekdhsgrqpx.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fixture-only',
    DB: {}, ASSETS: { fetch: request => {
      assetCalls++;
      return new URL(request.url).pathname === '/staging-revision.txt'
        ? new Response('fixture revision') : new Response(null, { status: 404 });
    } },
  };
  const worker = protectStaging({ fetch: () => {
    appCalls++;
    const headers = new Headers();
    headers.append('Set-Cookie', 'a=1; HttpOnly; Secure');
    headers.append('Set-Cookie', 'b=1; HttpOnly; Secure');
    return new Response('application', { headers });
  } });
  const call = (path, token, bindings = env, host = origin, method = 'GET') =>
    worker.fetch(new Request(host + path, { method, headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} }), bindings);

  for (const path of ['/', '/staging-revision.txt', '/sw.js', '/assets/chunk.js', '/api/auth']) {
    assert.equal((await call(path)).status, 403);
  }
  for (const token of ['fake', jwt({ exp: exp - 121 }), jwt({ aud: ['wrong'] }), jwt({ iss: 'wrong' }),
    jwt({ email: 'outside@example.test' }), jwt({ type: 'service' }), jwt({}, { alg: 'none' }),
    jwt({}, { kid: 'unknown' }), jwt().replace(/\.[^.]+$/, '.Zm9yZ2Vk')]) {
    assert.equal((await call('/', token)).status, 403);
  }
  for (const bindings of [{ ...env, CF_ACCESS_AUD: undefined }, { ...env, SUPABASE_URL: 'https://other.supabase.co' },
    { ...env, ADP_LOCAL_QA: '1' }, { ...env, BUCKET: {} }, { ...env, ADP_STAGING_INVITE_ONLY: undefined }]) {
    assert.equal((await call('/', jwt(), bindings)).status, 403);
  }
  assert.equal((await call('/', jwt(), env, 'https://preview.fixture.workers.dev')).status, 403);
  assert.deepEqual([assetCalls, appCalls], [0, 0]);
  const results = await Promise.all([call('/staging-revision.txt', jwt()), call('/', jwt()), call('/api/auth', jwt(), env, origin, 'POST')]);
  assert.deepEqual(await Promise.all(results.map(res => res.text())), ['fixture revision', 'application', 'application']);
  assert.ok(results.every(res => res.headers.get('Cache-Control') === 'private, no-store'));
  assert.equal(results[2].headers.getSetCookie().length, 2);
  assert.deepEqual([assetCalls, appCalls, fetches], [2, 2, 1]);
});

test('Basic ingress challenges before bindings run and removes the credential before routing', async () => {
  const credentialA = 'tester1:' + 'A'.repeat(43);
  const credentialB = 'tester2:' + 'B'.repeat(43);
  const hashes = [credentialA, credentialB].map(value => createHash('sha256').update(value).digest('hex')).join(',');
  const origin = 'https://adp-one-staging.fixture.workers.dev';
  const env = {
    APP_ORIGIN: origin, STAGING_INGRESS: 'basic', STAGING_BASIC_SHA256: hashes,
    ADP_STAGING_INVITE_ONLY: '1', SUPABASE_URL: 'https://zixwcuzqwgekdhsgrqpx.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'fixture-only', DB: {}, ASSETS: {},
  };
  let downstream = 0;
  const worker = protectStaging({ fetch(request) {
    downstream++;
    assert.equal(request.headers.get('Authorization'), null);
    return new Response('application');
  } });
  const call = (credential, bindings = env, host = origin) => worker.fetch(new Request(host + '/api/auth', {
    headers: credential ? { Authorization: 'Basic ' + Buffer.from(credential).toString('base64') } : {},
  }), bindings);
  for (const bad of [null, 'tester1:' + 'C'.repeat(43), 'tester2:' + 'A'.repeat(43)]) {
    const response = await call(bad);
    assert.equal(response.status, 401);
    assert.match(response.headers.get('WWW-Authenticate'), /^Basic /);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
  assert.equal((await call(credentialA, { ...env, STAGING_BASIC_SHA256: '' })).status, 403);
  assert.equal((await call(credentialA, env, 'https://preview.fixture.workers.dev')).status, 403);
  assert.equal(downstream, 0);
  for (const credential of [credentialA, credentialB]) {
    assert.equal(await (await call(credential)).text(), 'application');
  }
  assert.equal(downstream, 2);
});

test('Basic malformed credentials, rotation, invalid configuration and conditional requests fail closed',async()=>{
  const header=value=>'Basic '+Buffer.from(value).toString('base64');
  const hash=value=>createHash('sha256').update(value).digest('hex');
  const a='tester1:'+'A'.repeat(43), b='tester2:'+'B'.repeat(43), next='tester1:'+'C'.repeat(43);
  const origin='https://adp-one-staging.fixture.workers.dev';
  let downstream=0;
  const env={APP_ORIGIN:origin,STAGING_INGRESS:'basic',STAGING_BASIC_SHA256:[a,b].map(hash).join(','),ADP_STAGING_INVITE_ONLY:'1',SUPABASE_URL:'https://zixwcuzqwgekdhsgrqpx.supabase.co',SUPABASE_PUBLISHABLE_KEY:'fixture-only',DB:{},ASSETS:{fetch:()=>{downstream++;return new Response('asset');}}};
  const worker=protectStaging({fetch:()=>{downstream++;return new Response('app',{status:403});}});
  const call=(path,authorization,bindings=env,method='GET',host=origin)=>worker.fetch(new Request(host+path,{method,headers:{...(authorization?{Authorization:authorization}:{}),'If-None-Match':'*',Range:'bytes=0-1'}}),bindings);
  for(const path of ['/','/manifest.webmanifest','/icon-192.png','/sw.js','/assets/chunk.js','/api','/api/auth'])for(const method of ['GET','HEAD','POST','OPTIONS']){
    const denied=await call(path,null,env,method);assert.equal(denied.status,401);assert.equal(denied.headers.get('Cache-Control'),'private, no-store');assert.equal(denied.headers.get('X-ADP-Staging-Ingress'),'denied');
  }
  for(const authorization of ['Basic A','Basic ====','Bearer fixture','Basic '+ 'A'.repeat(161),header('tester2:'+'A'.repeat(43))]){
    const denied=await call('/',authorization);assert.equal(denied.status,401);assert.match(denied.headers.get('WWW-Authenticate'),/^Basic /);
  }
  for(const stored of ['',hash(a),hash(a)+','+hash(a),hash(a)+',invalid']){
    assert.equal((await call('/',header(a),{...env,STAGING_BASIC_SHA256:stored})).status,403);
  }
  assert.equal((await call('/',header(a),env,'GET','http://adp-one-staging.fixture.workers.dev')).status,403);
  assert.equal((await call('/',header(a),env,'GET','https://preview.fixture.workers.dev')).status,403);
  assert.equal(downstream,0);
  assert.equal((await call('/',header(a))).status,200);
  assert.equal((await call('/',header(b))).status,200);
  const rotated={...env,STAGING_BASIC_SHA256:[next,b].map(hash).join(',')};
  assert.equal((await call('/',header(a),rotated)).status,401);
  assert.equal((await call('/',header(next),rotated)).status,200);
  assert.equal((await call('/',header(b),rotated)).status,200);
  const ordinary=await call('/api/auth',header(b),rotated);
  assert.equal(ordinary.status,403);assert.equal(ordinary.headers.get('X-ADP-Staging-Ingress'),'accepted');
});

test('application ingress is explicit, validates the environment, and defers API authorization', async () => {
  const origin = 'https://adp-one-staging.fixture.workers.dev';
  const env = {
    APP_ORIGIN: origin, STAGING_INGRESS: 'application', ADP_STAGING_INVITE_ONLY: '1',
    SUPABASE_URL: 'https://zixwcuzqwgekdhsgrqpx.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fixture-only',
    DB: {}, ASSETS: { fetch: () => new Response('asset') },
  };
  const worker = protectStaging({ fetch: () => new Response('Sign in required', {
    status: 401, headers: { 'X-ADP-Staging-Account': 'signed-out' },
  }) });
  const call = (path, bindings = env, host = origin) => worker.fetch(new Request(host + path), bindings);

  for (const bindings of [
    { ...env, STAGING_INGRESS: undefined },
    { ...env, STAGING_INGRESS: 'unknown' },
    { ...env, ADP_STAGING_INVITE_ONLY: '0' },
    { ...env, SUPABASE_PUBLISHABLE_KEY: '' },
  ]) assert.equal((await call('/', bindings)).status, 403);
  assert.equal((await call('/', env, 'https://preview.fixture.workers.dev')).status, 403);

  const asset = await call('/sw.js');
  assert.equal(await asset.text(), 'asset');
  const api = await call('/api/fitness');
  assert.equal(api.status, 401);
  assert.equal(api.headers.get('X-ADP-Staging-Account'), 'signed-out');
  for (const response of [asset, api]) {
    assert.equal(response.headers.get('WWW-Authenticate'), null);
    assert.equal(response.headers.get('X-ADP-Staging-Ingress'), 'accepted');
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
});
