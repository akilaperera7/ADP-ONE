import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {runInNewContext} from 'node:vm';

// Exercise the real handler with synthetic SQLite metadata and injected auth.
// This is not a substitute for the built-Worker or hosted account test.
test('staging PDF policy hides ready metadata and denies all writes/downloads without touching the database',async t=>{
  const id='10000000-0000-4000-8000-000000000001';
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
  sql.exec('CREATE TABLE course_uploads(owner_id TEXT,id TEXT,subject TEXT,object_key TEXT,original_name TEXT,size_bytes INTEGER,state TEXT,revision INTEGER,created_at INTEGER)');
  sql.prepare('INSERT INTO course_uploads VALUES(?,?,?,?,?,?,?,?,?)').run('fixture-a',id,'fixture','synthetic','fixture.pdf',8,'ready',1,1);
  const rows=()=>sql.prepare('SELECT * FROM course_uploads').all();const before=rows();
  let queries=0;
  const env={ADP_STAGING_INVITE_ONLY:'1',DB:{prepare(query){queries++;return {bind(...values){return {first:async()=>sql.prepare(query).get(...values),all:async()=>({results:sql.prepare(query).all(...values)})};}};}}};
  const authenticate=async request=>({cookies:[],user:request.headers.get('X-Fixture-Owner')?{id:request.headers.get('X-Fixture-Owner')}:null});
  class AppError extends Error{constructor(message,status=400){super(message);this.status=status;}}
  const code=readFileSync(new URL('../lib/fitness/private-files.ts',import.meta.url),'utf8').replace(/^import .*\r?\n/gm,'').replace(/^export /gm,'');
  const files=new Function('env','authenticate','changedAccount','checkOrigin','jsonResponse','AppError',stripTypeScriptTypes(code)+'\nreturn files;')(env,authenticate,()=>undefined,()=>{},(body,status)=>Response.json(body,{status}),AppError);
  const call=(owner,method='GET',body)=>new Request('https://fixture.example.test/api/course-uploads?subject=fixture',{method,headers:{...(owner?{'X-Fixture-Owner':owner}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal((await files(call(null))).status,401);
  for(const owner of ['fixture-a','fixture-b']){
    assert.deepEqual(await (await files(call(owner))).json(),{enabled:false,files:[]});
    assert.equal((await files(call(owner),id)).status,404);
    assert.equal((await files(call(owner,'POST',{action:'delete',id,revision:1}))).status,503);
    assert.equal((await files(call(owner,'POST',{}))).status,503);
  }
  assert.equal(queries,0);assert.deepEqual(rows(),before);
  // Non-staging control retains the original owner-scoped behavior.
  delete env.ADP_STAGING_INVITE_ONLY;
  const list=await (await files(call('fixture-a'))).json();assert.equal(list.files[0].id,id);
  assert.deepEqual((await (await files(call('fixture-b'))).json()).files,[]);
  assert.equal((await files(call('fixture-a'),id)).status,503);
  assert.ok(queries>0);assert.deepEqual(rows(),before);
});

test('staging service worker purges old shell cache and never serves cached private HTML or API data',async()=>{
  const listeners=new Map(),deleted=[];let claims=0,skip=0,requests=0,offline=false;
  const origin='https://fixture.example.test';
  const self={location:{origin},addEventListener:(name,fn)=>listeners.set(name,fn),skipWaiting:async()=>{skip++;},clients:{claim:async()=>{claims++;}}};
  const caches={keys:async()=>['adp-shell-v10','unrelated'],delete:async key=>deleted.push(key)};
  const fetch=async(_request,init)=>{requests++;assert.equal(init.cache,'no-store');if(offline)throw Error('offline');return new Response('denied',{status:401});};
  runInNewContext(readFileSync(new URL('../infra/cloudflare/staging-sw.js',import.meta.url),'utf8'),{self,caches,fetch,URL,Response});
  const run=async event=>{let task;listeners.get(event)({waitUntil:value=>task=value});await task;};
  await run('install');await run('activate');assert.equal(skip,1);assert.equal(claims,1);assert.deepEqual(deleted,['adp-shell-v10']);
  const navigate=async(path,mode='navigate')=>{let response;listeners.get('fetch')({request:{url:origin+path,method:'GET',mode},respondWith:value=>response=value});return response;};
  assert.equal((await navigate('/')).status,401);
  assert.equal(await navigate('/api/fitness'),undefined);assert.equal(await navigate('/assets/chunk.js','cors'),undefined);
  offline=true;const fallback=await navigate('/');assert.equal(fallback.status,503);assert.equal(fallback.headers.get('Cache-Control'),'private, no-store');assert.match(await fallback.text(),/Private staging locked/);assert.equal(requests,2);
});
