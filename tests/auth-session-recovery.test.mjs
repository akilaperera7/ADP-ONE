import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {readFileSync,writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const dir=mkdtempSync(join(tmpdir(),'adp-auth-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
writeFileSync(join(dir,'runtime.mjs'),`
export const env={SUPABASE_URL:'http://127.0.0.1:9009',SUPABASE_PUBLISHABLE_KEY:'fixture',ADP_LOCAL_QA:'1'};
export const stagingHost='fixture.invalid';
export const stagingUser=()=>null;
export class AppError extends Error { constructor(message,status=400){super(message);this.status=status;} }
`);
function compile(name,replacements){
 let source=readFileSync('lib/fitness/'+name+'.ts','utf8');
 for(const [from,to] of replacements){assert.ok(source.includes(from),from);source=source.replace(from,to);}
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 writeFileSync(join(dir,name+'.mjs'),out);
}
compile('server-auth',[["'cloudflare:workers'","'./runtime.mjs'"],["'./repository'","'./runtime.mjs'"]]);
compile('private-files',[["'./server-auth'","'./server-auth.mjs'"],["'cloudflare:workers'","'./runtime.mjs'"],["'./repository'","'./runtime.mjs'"]]);
const {authenticate,authConfig,changedAccount,jsonResponse}=await import(pathToFileURL(join(dir,'server-auth.mjs')));
const {files}=await import(pathToFileURL(join(dir,'private-files.mjs')));
const {env}=await import(pathToFileURL(join(dir,'runtime.mjs')));
const request=(cookie='adp_access=old; adp_refresh=refresh',headers={})=>new Request('http://127.0.0.1:8374/api/course-uploads',{headers:{cookie,...headers}});
const fixtureUser={id:'fixture-a',email:'fixture-a@example.test'};
const refreshed={access_token:'fresh',refresh_token:'rotated',expires_in:3600,user:fixtureUser};
function provider(t,handler){const seen=[];t.mock.method(globalThis,'fetch',async(url,init)=>{const u=new URL(url);assert.equal(u.origin,'http://127.0.0.1:9009');seen.push(u.pathname);return handler(u,init);});return seen;}
test('temporary user lookup failures preserve cookies and never authorize or refresh',async t=>{
 for(const status of [408,409,425,429,500,503]){
  await t.test(String(status),async s=>{
   const seen=provider(s,()=>Response.json({}, {status}));
   await assert.rejects(authenticate(request()),e=>e.status===503);
   assert.deepEqual(seen,['/auth/v1/user']);
  });
 }
});
test('temporary refresh failures do not become anonymous sessions or clear cookies',async t=>{
 for(const status of [408,409,425,429,500,503]){
  await t.test(String(status),async s=>{
   const seen=provider(s,u=>Response.json({}, {status:u.pathname.endsWith('/user')?401:status}));
   await assert.rejects(authenticate(request()),e=>e.status===503);
   assert.deepEqual(seen,['/auth/v1/user','/auth/v1/token']);
  });
 }
});
test('malformed successful provider response fails closed',async t=>{
 provider(t,()=>Response.json({}));
 await assert.rejects(authenticate(request()),e=>e.status===503);
});
test('expired access token rotates cookies and validates the account',async t=>{
 provider(t,u=>u.pathname.endsWith('/user')?Response.json({}, {status:401}):Response.json(refreshed));
 const a=await authenticate(request());
 assert.equal(a.user.id,fixtureUser.id);assert.equal(a.accessToken,'fresh');
 assert.equal(a.cookies.length,2);
 for(const c of a.cookies){assert.match(c,/HttpOnly; Secure; SameSite=Lax/);assert.doesNotMatch(c,/Max-Age=0/);}
 assert.equal(changedAccount(request(undefined,{'X-ADP-Expected-Account':'fixture-b'}),a).status,409);
 const r=jsonResponse({},200,a.cookies);assert.match(r.headers.get('cache-control'),/no-store/);
});
test('definitively invalid refresh token clears both cookies',async t=>{
 provider(t,u=>Response.json({}, {status:u.pathname.endsWith('/user')?401:400}));
 const a=await authenticate(request());assert.equal(a.user,null);
 assert.equal(a.cookies.length,2);assert.ok(a.cookies.every(c=>c.includes('Max-Age=0')));
});
test('transport failure never authorizes a session',async t=>{
 provider(t,()=>{throw new TypeError('fixture network failure');});
 await assert.rejects(authenticate(request()),/fixture network failure/);
});
test('private file failure after refresh still returns both rotated cookies',async t=>{
 provider(t,u=>u.pathname.endsWith('/user')?Response.json({}, {status:401}):Response.json(refreshed));
 env.DB={prepare(){throw new Error('fixture D1 outage');}};
 try{
  const r=await files(request());assert.equal(r.status,503);
  const cookies=r.headers.get('set-cookie');
  assert.match(cookies,/adp_access=fresh/);assert.match(cookies,/adp_refresh=rotated/);
  assert.match(r.headers.get('cache-control'),/no-store/);
 }finally{delete env.DB;}
});

test('hosted fixture headers and cookies cannot authenticate, even with local QA binding',async t=>{
 const seen=provider(t,()=>{assert.fail('hosted request must not contact local provider');});
 const hosted=new Request('https://adp-one-iphone-staging.chatackhiieng.chatgpt.site/api/fitness',{headers:{cookie:'adp_stage_profile=akila-test; adp_access=fixture-a','oai-authenticated-user-id':'forged','X-ADP-Staging-Test':'fixture'}});
 assert.equal(authConfig(hosted),null);
 assert.deepEqual(await authenticate(hosted),{user:null,cookies:[]});
 assert.deepEqual(seen,[]);
});
test('historical hosted hostname uses real provider identity and ignores fixture cookies',async t=>{
 const old=env.SUPABASE_URL;env.SUPABASE_URL='https://fixture-project.supabase.co';
 try{
  const host='https://adp-one-iphone-staging.chatackhiieng.chatgpt.site/api/fitness';
  const headers={cookie:'adp_stage_profile=akila-test','oai-authenticated-user-id':'forged','X-ADP-Staging-Test':'fixture'};
  const seen=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{
   seen.push(url);assert.equal(url,'https://fixture-project.supabase.co/auth/v1/user');
   assert.equal(init.headers.Authorization,'Bearer provider-token');
   return Response.json(fixtureUser);
  });
  assert.deepEqual(await authenticate(new Request(host,{headers})),{user:null,cookies:[]});
  assert.equal(seen.length,0);
  const a=await authenticate(new Request(host,{headers:{...headers,cookie:headers.cookie+'; adp_access=provider-token'}}));
  assert.equal(a.user.id,fixtureUser.id);assert.equal(a.accessToken,'provider-token');assert.equal(seen.length,1);
 }finally{env.SUPABASE_URL=old;}
});
test('local provider requires explicit QA opt-in and loopback request, never Host header alone',async()=>{
 const old=env.ADP_LOCAL_QA;
 try{
  delete env.ADP_LOCAL_QA;assert.equal(authConfig(request()),null);
  env.ADP_LOCAL_QA='1';assert.ok(authConfig(request()));
  assert.ok(authConfig(new Request('http://localhost/api/fitness')));
  assert.equal(authConfig(new Request('https://hosted.example.test/api/fitness',{headers:{host:'localhost'}})),null);
 }finally{env.ADP_LOCAL_QA=old;}
});
test('retired fixture helper and chooser are inert for hosted and local requests',async()=>{
 function load(path,name){
  const out=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  const target=join(dir,name+'.mjs');writeFileSync(target,out);return import(pathToFileURL(target));
 }
 const old=await load('lib/fitness/iphone-staging.ts','retired');
 const route=await load('app/api/staging/route.ts','retired-route');
 for(const url of ['https://'+old.stagingHost+'/api/staging','http://127.0.0.1:8374/api/staging']){
  const r=new Request(url,{headers:{cookie:'adp_stage_profile=akila-test','oai-authenticated-user-id':'forged','X-ADP-Staging-Test':'fixture'}});
  assert.equal(old.stageAccess(r),false);assert.equal(old.stagingTestClient(r),false);assert.equal(old.stagingUser(r),null);
  for(const response of [route.GET(r),route.POST(r)]){assert.equal(response.status,404);assert.equal(response.headers.get('set-cookie'),null);}
 }
});
test('page, auth action and nutrition routes no longer contain fixture overrides',()=>{
 for(const path of ['app/page.tsx','app/api/auth/route.ts','app/api/fitness/route.ts','lib/fitness/server-auth.ts']){
  const source=readFileSync(path,'utf8');assert.doesNotMatch(source,/stagingHost|stagingUser|stageAccess|adp_stage_profile|\/api\/staging/);
 }
 const auth=readFileSync('app/api/auth/route.ts','utf8');assert.match(auth,/authConfig\(request\)/);
 const fitness=readFileSync('app/api/fitness/route.ts','utf8');assert.match(fitness,/loadNutritionLogs\(auth\)/);assert.match(fitness,/syncTrainingImports\(db,auth\)/);
});

test('the Chromium synthetic journey origin remains compatible with loopback-only QA authentication',()=>{
 const harness=readFileSync('scripts/qa/browser-journeys.mjs','utf8');
 const origin=harness.match(/const origin\s*=\s*['"]([^'"]+)['"]/);
 assert.ok(origin,'Chromium harness must declare its intercepted fixture origin');
 assert.ok(['https:','http:'].includes(new URL(origin[1]).protocol),'Fixture origin must be HTTP(S)');
 assert.ok(authConfig(new Request(origin[1]+'/api/fitness')),'Synthetic browser requests must use a loopback origin, never a hosted authentication bypass');
 assert.equal(authConfig(new Request('https://adp.test/api/fitness')),null);
});

test('staging stable account assertion is checked against provider before owner work, production unchanged',async t=>{
 const {withStagingAccount}=await import(pathToFileURL(join(dir,'server-auth.mjs')));
 provider(t,()=>Response.json(fixtureUser));
 env.ADP_STAGING_INVITE_ONLY='1';
 try{
  for(const expected of ['signed-out','account:fixture-b','account:fixture-a']){
   const req=request('adp_access=old',{'X-ADP-Staging-Account':expected});
   let ownerWork=0;
   const reply=await withStagingAccount(req,async()=>{
    try{const a=await authenticate(req);ownerWork++;return jsonResponse({owner:a.user.id},200,a.cookies);}
    catch{return jsonResponse({error:'rejected'},503);}
   });
   assert.equal(ownerWork,expected==='account:fixture-a'?1:0);
   assert.equal(reply.status,expected==='account:fixture-a'?200:409);
   assert.equal(reply.headers.get('X-ADP-Staging-Account'),expected==='account:fixture-a'?expected:'mismatch');
  }
  const req=request('',{'X-ADP-Staging-Account':'account:fixture-a'});
  const loss=await withStagingAccount(req,async()=>{try{await authenticate(req);assert.fail('account loss passed');}catch{return jsonResponse({},401);}});
  assert.equal(loss.status,409);assert.equal(loss.headers.get('X-ADP-Staging-Account'),'mismatch');
 }finally{delete env.ADP_STAGING_INVITE_ONLY;}
 const req=request('adp_access=old',{'X-ADP-Staging-Account':'signed-out'});
 const ordinary=await withStagingAccount(req,async()=>jsonResponse({owner:(await authenticate(req)).user.id}));
 assert.equal(ordinary.status,200);assert.equal(ordinary.headers.get('X-ADP-Staging-Account'),null);
});

test('staging proof retains refreshed cookie headers and does not echo the asserted owner',async t=>{
 const {withStagingAccount}=await import(pathToFileURL(join(dir,'server-auth.mjs')));
 env.ADP_STAGING_INVITE_ONLY='1';
 try{
  provider(t,u=>u.pathname.endsWith('/user')?Response.json({}, {status:401}):Response.json(refreshed));
  const req=request('adp_access=old; adp_refresh=old-refresh',{'X-ADP-Staging-Account':'account:fixture-b'});
  const reply=await withStagingAccount(req,async()=>{try{await authenticate(req);assert.fail('unexpected owner');}catch{return jsonResponse({},400);}});
  assert.equal(reply.status,409);assert.equal(reply.headers.get('X-ADP-Staging-Account'),'mismatch');
  assert.equal(reply.headers.getSetCookie().length,2);
  assert.match(reply.headers.getSetCookie()[0],/adp_access=fresh/);assert.match(reply.headers.getSetCookie()[1],/adp_refresh=rotated/);
 }finally{delete env.ADP_STAGING_INVITE_ONLY;}
});
