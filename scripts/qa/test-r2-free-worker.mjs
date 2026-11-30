import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { Miniflare } = createRequire(require.resolve('wrangler/package.json'))('miniflare');
const root = resolve('dist/server');
const config = JSON.parse(await readFile(resolve(root, 'wrangler.staging.json'), 'utf8'));
assert.equal(config.assets.run_worker_first, true);
assert.equal(config.workers_dev, false);
assert.equal(config.preview_urls, false);
assert.deepEqual(config.routes, []);
assert.ok(!config.r2_buckets);
const issuer = 'https://staging-test.cloudflareaccess.com';
const audience = 'b'.repeat(64);
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const issued = Math.floor(Date.now() / 1000);
const encoded = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const message = encoded({ alg: 'RS256', kid: 'local' }) + '.' + encoded({
  iss: issuer, aud: [audience], type: 'app', iat: issued, exp: issued + 300, email: 'tester@example.test',
});
const basic = 'tester1:' + 'A'.repeat(43);
const basicDigest = value => createHash('sha256').update(value).digest('hex');
const basicHashes = [basic, 'tester2:' + 'B'.repeat(43)].map(basicDigest).join(',');
const basicHeader = 'Basic ' + Buffer.from(basic).toString('base64');
const secondHeader = 'Basic ' + Buffer.from('tester2:' + 'B'.repeat(43)).toString('base64');
const jwt = message + '.' + sign('sha256', Buffer.from(message), privateKey).toString('base64url');
const main = config.main.replace(/^\.\//, '');
const modules = [main, ...(await readdir(root, { recursive: true }))
  .filter(file => /\.m?js$/.test(file) && file !== main)]
  .map(file => ({ type: 'ESModule', path: resolve(root, file) }));
let unexpectedCalls = 0;
const worker = new Miniflare({
  host: '127.0.0.1', port: 0, cf: false, modules, modulesRoot: root,
  compatibilityDate: config.compatibility_date, compatibilityFlags: config.compatibility_flags,
  d1Databases: ['DB'],
  assets: {
    directory: resolve(root, config.assets.directory), binding: config.assets.binding,
    routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: config.assets.run_worker_first },
    assetConfig: { not_found_handling: 'none' },
  },
  bindings: {
    ...config.vars, CF_ACCESS_ISSUER: issuer, CF_ACCESS_AUD: audience,
    STAGING_BASIC_SHA256: basicHashes,
    CF_ACCESS_EMAILS: 'tester@example.test', SUPABASE_PUBLISHABLE_KEY: 'test-fixture',
  },
  outboundService: async request => {
    const url = new URL(request.url);
    if (url.href === issuer + '/cdn-cgi/access/certs') {
      return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'local' }] });
    }
    if (url.origin === config.vars.SUPABASE_URL && url.pathname === '/auth/v1/token' &&
        url.searchParams.get('grant_type') === 'password' && request.method === 'POST') {
      const body=await request.json();
      const id=body.email==='fixture-b@example.test'?'fixture-b':'fixture-a';
      return Response.json({ access_token:id, refresh_token:'refresh-'+id, expires_in:3600 });
    }
    const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
    if (url.origin === config.vars.SUPABASE_URL && url.pathname === '/auth/v1/user' && ['fixture-a', 'fixture-b'].includes(token)) {
      return Response.json({ id: token, email: 'fixture-a@example.test' });
    }
    if(url.origin===config.vars.SUPABASE_URL && ['fixture-a','fixture-b'].includes(token)){
      if(url.pathname==='/auth/v1/logout')return new Response(null,{status:204});
      if(['/rest/v1/nutrition_logs','/rest/v1/training_plan_imports'].includes(url.pathname)&&request.method==='GET')return Response.json([]);
    }
    unexpectedCalls++;
    return new Response(null, { status: 403 });
  },
});
try {
  const db = await worker.getD1Database('DB');
  for (const migration of (await readdir('drizzle')).filter(name => name.endsWith('.sql')).sort()) {
    const sql = await readFile('drizzle/' + migration, 'utf8');
    const statements = sql.replace(/^--.*$/gm, '').split(';').map(part => part.trim()).filter(Boolean);
    if (statements.length) await db.batch(statements.map(statement => db.prepare(statement)));
  }
  const origin = config.vars.APP_ORIGIN;
  const call = (path, { access = jwt, basicAuth = basicHeader, owner, body, method = body === undefined ? 'GET' : 'POST', extraHeaders = {} } = {}) =>
    worker.dispatchFetch(origin + path, {
      method,
      headers: {
        ...(access ? config.vars.STAGING_INGRESS === 'basic'
          ? { Authorization: basicAuth } : { 'Cf-Access-Jwt-Assertion': access } : {}),
        ...(owner ? { Cookie: 'adp_access=' + owner } : {}),
        ...(body !== undefined ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
        ...extraHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  for (const path of ['/', '/staging-revision.txt', '/sw.js', '/api/auth']) {
    const blocked = await call(path, { access: null });
    assert.equal(blocked.status, config.vars.STAGING_INGRESS === 'basic' ? 401 : 403, path);
    if (config.vars.STAGING_INGRESS === 'basic') assert.match(blocked.headers.get('WWW-Authenticate'), /^Basic /);
  }
  if(config.vars.STAGING_INGRESS==='basic'){
    assert.equal((await call('/staging-revision.txt',{basicAuth:secondHeader})).status,200);
    for(const bad of ['Basic A','Bearer wrong','Basic '+Buffer.from('tester1:'+'C'.repeat(43)).toString('base64')]){
      const denied=await call('/api/auth',{basicAuth:bad});assert.equal(denied.status,401);assert.equal(denied.headers.get('X-ADP-Staging-Ingress'),'denied');
    }
  }
  for(const path of ['/manifest.webmanifest','/icon-192.png','/favicon.svg','/api/course-uploads'])for(const method of ['GET','HEAD','OPTIONS']){
    const denied=await call(path,{access:null,method,extraHeaders:{'If-None-Match':'*',Range:'bytes=0-5'}});
    assert.equal(denied.status,config.vars.STAGING_INGRESS==='basic'?401:403);assert.equal(denied.headers.get('X-ADP-Staging-Ingress'),'denied');
  }
  assert.equal((await call('/api/auth',{access:null,body:{action:'logout'}})).status,config.vars.STAGING_INGRESS==='basic'?401:403);
  const marker = await call('/staging-revision.txt');
  assert.equal(marker.status, 200);
  assert.equal(marker.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(await marker.text(), await readFile('dist/client/staging-revision.txt', 'utf8'));
  const stagedRoot=await call('/');
  assert.equal(stagedRoot.status,200);
  assert.equal(stagedRoot.headers.get('X-ADP-Staging-Ingress'),'accepted');
  assert.equal(stagedRoot.headers.get('Cache-Control'),'private, no-store');
  const html=await stagedRoot.text();
  assert.match(html,/<main\b[^>]*data-adp-staging-lock="true"/);
  assert.doesNotMatch(html,/<(?:div|main)\b[^>]*data-screen=/);
  assert.equal(config.vars.ADP_STAGING_INVITE_ONLY,'1');
  const sw=await call('/sw.js');
  assert.equal(await sw.text(),await readFile('infra/cloudflare/staging-sw.js','utf8'));
  const auth = await call('/api/auth');
  assert.deepEqual(await auth.json(), { configured: true, user: null });
  assert.equal(auth.headers.get('X-ADP-Staging-Account'),'signed-out');
  const signup = await call('/api/auth', { body: { action: 'signup', email: 'unused@example.test', password: 'fixture-password' } });
  assert.equal(signup.status, 403);
  assert.equal(signup.headers.get('X-ADP-Staging-Ingress'),'accepted');
  assert.match((await signup.json()).error, /invitation only/i);

  const login = await call('/api/auth', { body: { action: 'login', email: 'fixture-a@example.test', password: 'fixture-password' } });
  assert.equal(login.status, 200);
  assert.match(login.headers.get('Set-Cookie'), /adp_access=fixture-a.*HttpOnly.*Secure.*SameSite=Lax/);
  const signedIn = await call('/api/auth', { owner: 'fixture-a' });
  assert.deepEqual(await signedIn.json(), { configured: true, user: { email: 'fixture-a@example.test',id:'fixture-a' } });
  assert.equal(signedIn.headers.get('X-ADP-Staging-Account'),'account:fixture-a');
  const proof=expected=>({'X-ADP-Staging-Account':expected});
  for(const path of ['/api/fitness','/api/finance','/api/courses','/api/projects','/api/hydration','/api/notifications','/api/recovery','/api/course-uploads']){
    for(const [owner,expected] of [['fixture-b','account:fixture-a'],['fixture-a','signed-out'],[undefined,'account:fixture-a']]){
      const reply=await call(path,{owner,extraHeaders:proof(expected)});
      assert.equal(reply.status,409,path);
      assert.equal(reply.headers.get('X-ADP-Staging-Ingress'),'accepted',path);
      assert.equal(reply.headers.get('X-ADP-Staging-Account'),'mismatch',path);
      assert.deepEqual(Object.keys(await reply.json()),['error']);
    }
  }
  const signedOut=await call('/api/fitness',{extraHeaders:proof('signed-out')});
  assert.equal(signedOut.status,401);assert.equal(signedOut.headers.get('X-ADP-Staging-Account'),'signed-out');

  const files = '/api/course-uploads?subject=fixture';
  assert.equal((await call(files)).status, 401);
  const list = await call(files, { owner: 'fixture-a' });
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), { enabled: false, files: [] });
  assert.equal((await call(files, { owner: 'fixture-a', body: { action: 'delete' } })).status, 503);
  assert.equal((await call(files, { owner: 'fixture-a', body: {} })).status, 503);
  const id = '10000000-0000-4000-8000-000000000001';
  const download = '/api/course-uploads/' + id + '/download';
  assert.equal((await call(download, { owner: 'fixture-b' })).status, 404);
  assert.equal((await db.prepare('SELECT count(*) AS total FROM course_uploads').first()).total, 0);
  await db.prepare('INSERT INTO course_uploads (owner_id,id,subject,object_key,original_name,content_type,size_bytes,sha256,state,created_at,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind('fixture-a',id,'fixture','synthetic-only','fixture.pdf','application/pdf',8,'0'.repeat(64),'ready',1,1).run();
  const before=await db.prepare('SELECT * FROM course_uploads').all();
  assert.deepEqual(await (await call(files,{owner:'fixture-a'})).json(),{enabled:false,files:[]});
  for(const owner of ['fixture-a','fixture-b'])assert.equal((await call(download,{owner})).status,404);
  assert.equal((await call(files,{owner:'fixture-a',body:{action:'delete',id,revision:1},extraHeaders:{'X-ADP-Expected-Account':'fixture-a'}})).status,503);
  assert.equal((await call(files,{owner:'fixture-a',body:{},extraHeaders:{'X-ADP-Expected-Account':'fixture-a'}})).status,503);
  assert.deepEqual((await db.prepare('SELECT * FROM course_uploads').all()).results,before.results);
  await db.prepare('DELETE FROM course_uploads WHERE owner_id=? AND id=?').bind('fixture-a',id).run();
  if(process.env.ADP_STAGED_BROWSER==='1'){
    const {verifyStagedBrowsers}=await import('./staged-browser.mjs');
    await verifyStagedBrowsers({worker,config,db,basicHeader});
  }
  assert.equal(unexpectedCalls, 0);
  console.log('PASS built Worker: protected shell/assets/API, signup denied, R2-free files fail closed and remain empty.');
} finally {
  await worker.dispose();
}
