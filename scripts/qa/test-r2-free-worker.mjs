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
const applicationOnly = config.vars.STAGING_INGRESS === 'application';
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
const overlay=process.env.ADP_DESKTOP_MODULES;
const moduleRoot=overlay?resolve(overlay):root;
const main = overlay?'adp-desktop-entry.mjs':config.main.replace(/^\.\//, '');
const modules = [main, ...(await readdir(moduleRoot, { recursive: true }))
  .filter(file => (/\.m?js$/.test(file)||(overlay&&/^adp-pc-\d+\.(txt|bin)$/.test(file)))&&file!==main)]
  .map(file => ({ type: file.endsWith('.txt')?'Text':file.endsWith('.bin')?'Data':'ESModule', path:resolve(moduleRoot,file) }));
let unexpectedCalls = 0;
const providerTrace=[];
const worker = new Miniflare({
  host: '127.0.0.1', port: 0, cf: false, modules, modulesRoot: moduleRoot,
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
    providerTrace.push({method:request.method,path:url.pathname});
    if (url.href === issuer + '/cdn-cgi/access/certs') {
      return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'local' }] });
    }
    if (url.origin === config.vars.SUPABASE_URL && url.pathname === '/auth/v1/token' &&
        url.searchParams.get('grant_type') === 'password' && request.method === 'POST') {
      const body=await request.json();
      if (body.email === 'rate-limit@example.test') return Response.json({}, { status: 429 });
      const id=body.email==='fixture-b@example.test'?'fixture-b':'fixture-a';
      return Response.json({ access_token:id, refresh_token:'refresh-'+id, expires_in:3600 });
    }
    const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
    if (url.origin === config.vars.SUPABASE_URL && url.pathname === '/auth/v1/user' &&
        ['expired-fixture', 'invalid-fixture'].includes(token)) {
      return Response.json({}, { status: 401 });
    }
    if (url.origin === config.vars.SUPABASE_URL && url.pathname === '/auth/v1/recover') {
      assert.equal(url.searchParams.get('redirect_to'), config.vars.APP_ORIGIN + '/auth/password');
      const body = await request.json();
      return Response.json({}, { status: body.email === 'rate-limit@example.test' ? 429 : 200 });
    }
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

  if (!applicationOnly) {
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
  }
  if(overlay){
    const desktop=await call('/?desktop=1');
    const revision=process.env.ADP_DESKTOP_REVISION;
    assert.match(revision,/^[a-f0-9]{40}$/);
    assert.equal(desktop.headers.get("x-adp-desktop"),revision);
    assert.equal(desktop.headers.get("x-adp-staging-ingress"),"accepted");
    assert.match(await desktop.text(), /data-adp-staging-lock="true"/);
    for(const entry of JSON.parse(await readFile(resolve(process.env.ADP_DESKTOP_EXTRAS,'files.json'),'utf8'))){
      const path=entry.path==='desktop'?'/?desktop=1':entry.path;
      const r=await call(path);
      assert.equal(r.status,200,path);
      assert.equal(r.headers.get("Content-Type"),entry.mime);
      assert.equal(createHash('sha256').update(new Uint8Array(await r.arrayBuffer())).digest('hex'),entry.sha256);
    }
    for(const path of ['/','/?desktop=0','/staging-revision.txt','/sw.js','/api/auth?desktop=1','/api/fitness?desktop=1','/auth/password']){
      const r=await call(path);
      assert.equal(r.headers.get('x-adp-desktop'),null);
      if(path==='/')assert.ok((await r.text()).includes(process.env.ADP_ORIGINAL_CHUNK));
      if(path.startsWith('/api/fitness'))assert.equal(r.status,401);
    }
    console.log("PASS independent desktop files, access gate, original root, private APIs");
    if(process.env.ADP_DESKTOP_BROWSER==='1')await (await import('./desktop-entry-browser.mjs')).check(worker,origin);
  }
  const marker = await call('/staging-revision.txt', applicationOnly ? { access: null } : {});
  assert.equal(marker.status, 200);
  assert.equal(marker.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(await marker.text(), await readFile('dist/client/staging-revision.txt', 'utf8'));
  const stagedRoot=await call('/', applicationOnly ? { access: null } : {});
  assert.equal(stagedRoot.headers.get('WWW-Authenticate'), null);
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
  // Method-specific mismatch tests use otherwise valid actions, actual-cookie
  // owner assertions (where required), a real ready file and both directions.
  const tableNames=(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all()).results
    .map(row=>row.name).filter(name=>/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)&&!name.startsWith('sqlite_')&&!name.startsWith('d1_'));
  for(const name of ['course_uploads','finance_documents','course_documents','project_documents','hydration_entries','reminder_preferences','recovery_settings','push_subscriptions'])assert.ok(tableNames.includes(name),name);
  const snapshot=async()=>Object.fromEntries((await db.batch(tableNames.map(name=>db.prepare('SELECT * FROM "'+name+'"')))).map((result,i)=>[tableNames[i],result.results.map(row=>JSON.stringify(row)).sort()]));
  // Seed otherwise-deletable rows for both owners, then remove only these
  // disposable fixtures before the existing browser journey.
  for(const owner of ['fixture-a','fixture-b']){
    await db.prepare('INSERT INTO todos(owner_id,id,text,completed,created_at) VALUES(?,?,?,?,?)').bind(owner,'mismatch-todo','Synthetic retained todo',0,1).run();
    await db.prepare('INSERT INTO push_subscriptions(id,owner_id,subscription,created_at) VALUES(?,?,?,?)').bind('mismatch-sub-'+owner,owner,'{}',1).run();
  }
  await db.prepare('INSERT INTO course_uploads (owner_id,id,subject,object_key,original_name,content_type,size_bytes,sha256,state,created_at,revision) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind('fixture-b',id,'fixture','synthetic-only-b','fixture-b.pdf','application/pdf',8,'0'.repeat(64),'ready',1,1).run();
  if (applicationOnly) {
    await db.prepare('UPDATE todos SET text=? WHERE owner_id=? AND id=?')
      .bind('Synthetic record unique to A', 'fixture-a', 'mismatch-todo').run();
    for (const owner of ['fixture-a', 'fixture-b']) {
      const response = await call('/api/fitness', { access: null, owner });
      assert.equal(response.status, 200);
      const text = await response.text();
      assert.equal(text.includes('Synthetic record unique to A'), owner === 'fixture-a');
    }
    await db.prepare('UPDATE todos SET text=? WHERE owner_id=? AND id=?')
      .bind('Synthetic retained todo', 'fixture-a', 'mismatch-todo').run();
  }
  const stableDb=await snapshot();
  const postCases=[
    ['auth login','/api/auth',()=>({action:'login',email:'fixture-a@example.test',password:'fixture-password'})],
    ['auth logout','/api/auth',()=>({action:'logout'})],
    ['auth signup','/api/auth',()=>({action:'signup',email:'unused@example.test',password:'fixture-password'})],
    ['fitness save','/api/fitness',()=>({action:'save',collection:'todos',value:{id:'mismatch-todo',text:'Synthetic mismatch',completed:false,createdAt:1}})],
    ['fitness delete','/api/fitness',()=>({action:'delete',collection:'todos',id:'mismatch-todo'})],
    ['finance document','/api/finance',()=>({revision:0,currency:'EUR',budget:999,accounts:[],transactions:[],recurring:[],goals:[]})],
    ['course document','/api/courses',()=>({subject:'Mismatch fixture',revision:0,notes:'synthetic only',topics:[],resources:[]})],
    ['projects save','/api/projects',owner=>({action:'save',expectedOwner:owner,value:{id:'10000000-0000-4000-8000-000000000002',revision:0,title:'Mismatch fixture',description:'synthetic',status:'planned',dueDate:null,milestones:[],cards:[],links:[]}})],
    ['hydration save','/api/hydration',owner=>({action:'save',expectedOwner:owner,value:{id:'mismatch-water',date:'2026-10-07',amountMl:250}})],
    ['hydration delete','/api/hydration',owner=>({action:'delete',expectedOwner:owner,value:{id:'mismatch-water',date:'2026-10-07'}})],
    ['notifications unsubscribe','/api/notifications',()=>({action:'unsubscribe'})],
    ['recovery schedule','/api/recovery',()=>({action:'schedule',enabled:true})],
    ['recovery create','/api/recovery',()=>({action:'create'})],
    ['file delete',files,()=>({action:'delete',id,revision:1})],
  ];
  if (applicationOnly) {
    const start = providerTrace.length;
    const privateReads = ['/api/fitness', '/api/finance', '/api/courses', '/api/projects', '/api/hydration',
      '/api/notifications', '/api/recovery', files, download];
    for (const path of privateReads) {
      const response = await call(path, { access: null });
      assert.equal(response.status, 401, path);
      assert.equal(response.headers.get('WWW-Authenticate'), null, path);
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store', path);
    }
    for (const [label, path, body] of postCases.slice(3)) {
      const response = await call(path, { access: null, body: body('fixture-a') });
      assert.equal(response.status, 401, label);
    }
    assert.equal((await call('/api/reminders', { access: null, body: {} })).status, 401);
    for (const method of ['GET', 'POST']) {
      assert.equal((await call('/api/staging', { access: null, method })).status, 404);
    }
    const crossOrigin = await call('/api/auth', {
      access: null, body: { action: 'login' }, extraHeaders: { Origin: 'https://other.example.test' }
    });
    assert.equal(crossOrigin.status, 403);
    assert.deepEqual(providerTrace.slice(start), []);
    for (const owner of ['invalid-fixture', 'expired-fixture']) {
      const response = await call('/api/fitness', { access: null, owner });
      assert.equal(response.status, 401);
      assert.equal((await response.json()).user, null);
      assert.ok(response.headers.getSetCookie().every(cookie => cookie.includes('Max-Age=0')));
    }
    const limited = await call('/api/auth', {
      access: null, body: { action: 'login', email: 'rate-limit@example.test', password: 'fixture-password' },
    });
    assert.equal(limited.status, 429);
    for (const [email, status] of [['fixture-a@example.test', 200], ['rate-limit@example.test', 429]]) {
      const response = await call('/api/auth/password', { access: null, body: { action: 'forgot', email } });
      assert.equal(response.status, status);
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    }
    const unauthorizedPasswordChange = await call('/api/auth/password', {
      access: null, body: { action: 'update', nonce: crypto.randomUUID(),
        password: 'fixture-password', confirmation: 'fixture-password' },
    });
    assert.equal(unauthorizedPasswordChange.status, 400);
    assert.deepEqual(await snapshot(), stableDb);
  }
  const transitions=[['fixture-b','account:fixture-a'],['fixture-a','account:fixture-b'],['fixture-a','signed-out'],[undefined,'account:fixture-a']];
  const assertMismatch=async(label,owner,expected,send)=>{
    const traceStart=providerTrace.length;
    const reply=await send();
    assert.equal(reply.status,409,label);
    assert.equal(reply.headers.get('X-ADP-Staging-Ingress'),'accepted',label);
    assert.equal(reply.headers.get('X-ADP-Staging-Account'),'mismatch',label);
    assert.deepEqual(await reply.json(),{error:'Your account changed. Verify staging access again.'},label);
    assert.equal(reply.headers.get('Set-Cookie'),null,label);
    const authCalls=providerTrace.slice(traceStart).filter(v=>v.path!=='/cdn-cgi/access/certs');
    assert.deepEqual(authCalls,owner?[{method:'GET',path:'/auth/v1/user'}]:[],label+' no provider mutation or private REST work');
    assert.deepEqual(await snapshot(),stableDb,label+' no application D1 row mutation');
    console.log('PASS account mismatch '+label+' '+expected+' -> '+(owner??'signed-out'));
  };
  for(const [owner,expected] of transitions){
    const headers={...proof(expected),'X-ADP-Document-Version':'2',...(owner?{'X-ADP-Expected-Account':owner}:{})};
    for(const [label,path,body] of postCases)await assertMismatch('POST '+label,owner,expected,()=>call(path,{owner,body:body(owner??'fixture-a'),extraHeaders:headers}));
    const readPaths=['/api/auth','/api/fitness','/api/finance','/api/courses?subject=fixture','/api/projects','/api/hydration?date=2026-10-07&expectedOwner='+(owner??'fixture-a'),'/api/notifications','/api/recovery',files];
    for(const path of readPaths)await assertMismatch('GET '+path,owner,expected,()=>call(path,{owner,extraHeaders:headers}));
    await assertMismatch('GET direct PDF download',owner,expected,()=>call(download,{owner,extraHeaders:headers}));
    const form=new FormData();
    form.set('id','10000000-0000-4000-8000-000000000003');form.set('subject','fixture');
    form.set('file',new Blob(['%PDF-1.4\nsynthetic only'],{type:'application/pdf'}),'fixture.pdf');
    // Encode the multipart body through the native Request, as in the
    // existing ordinary private-file fixture, before Miniflare dispatch.
    const multipart=new Request(origin+files,{method:'POST',body:form});
    const bytes=await multipart.arrayBuffer();
    await assertMismatch('POST multipart PDF upload',owner,expected,()=>worker.dispatchFetch(origin+files,{
      method:'POST',headers:{...(config.vars.STAGING_INGRESS==='basic'?{Authorization:basicHeader}:{'Cf-Access-Jwt-Assertion':jwt}),...(owner?{Cookie:'adp_access='+owner}:{}),Origin:origin,...headers,'Content-Type':multipart.headers.get('content-type')},body:bytes
    }));
  }
  console.log('PASS method-specific account mismatch matrix: '+(transitions.length*(postCases.length+11))+' requests; D1 unchanged, no provider mutation or private REST');
  for(const owner of ['fixture-a','fixture-b']){
    await db.prepare('DELETE FROM todos WHERE owner_id=? AND id=?').bind(owner,'mismatch-todo').run();
    await db.prepare('DELETE FROM push_subscriptions WHERE owner_id=? AND id=?').bind(owner,'mismatch-sub-'+owner).run();
    await db.prepare('DELETE FROM course_uploads WHERE owner_id=? AND id=?').bind(owner,id).run();
  }
  if(process.env.ADP_STAGED_BROWSER==='1'){
    const {verifyStagedBrowsers}=await import('./staged-browser.mjs');
    await verifyStagedBrowsers({worker,config,db,basicHeader});
  }
  assert.equal(unexpectedCalls, 0);
  console.log('PASS built Worker: protected shell/assets/API, signup denied, R2-free files fail closed and remain empty.');
} finally {
  await worker.dispose();
}
