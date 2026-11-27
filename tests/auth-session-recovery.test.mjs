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
compile('server-auth',[["'./iphone-staging'","'./runtime.mjs'"],["'cloudflare:workers'","'./runtime.mjs'"],["'./repository'","'./runtime.mjs'"]]);
compile('private-files',[["'./server-auth'","'./server-auth.mjs'"],["'cloudflare:workers'","'./runtime.mjs'"],["'./repository'","'./runtime.mjs'"]]);
const {authenticate,changedAccount,jsonResponse}=await import(pathToFileURL(join(dir,'server-auth.mjs')));
const {files}=await import(pathToFileURL(join(dir,'private-files.mjs')));
const {env}=await import(pathToFileURL(join(dir,'runtime.mjs')));
const request=(cookie='adp_access=old; adp_refresh=refresh',headers={})=>new Request('https://app.example.test/api/course-uploads',{headers:{cookie,...headers}});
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
