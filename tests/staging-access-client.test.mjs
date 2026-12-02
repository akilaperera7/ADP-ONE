import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createStagingAccess,clearStagingJournals,createMemoryPreviewStorage} from '../lib/fitness/staging-access-client.mjs';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
const origin='https://adp-one-staging.fixture.workers.dev';
const accepted={'X-ADP-Staging-Ingress':'accepted'};
const denied={'X-ADP-Staging-Ingress':'denied'};
const proof=id=>({...accepted,'X-ADP-Staging-Account':id===null?'signed-out':'account:'+id});
const auth=(email='a@example.test',id='fixture-a')=>Response.json({configured:true,user:email?{email,id}:null},{headers:proof(email?id:null)});
function fixture(){
  const state={online:true,transport:async()=>auth(),locks:[],opens:[],changes:0};
  const gate=createStagingAccess({origin,transport:(...args)=>state.transport(...args),online:()=>state.online,onLock:(reason,epoch)=>state.locks.push([reason,epoch]),onOpen:epoch=>state.opens.push(epoch),onSessionChange:()=>state.changes++});
  return {state,gate};
}
test('cold launch locked; only valid marked online auth response opens; challenge is not parsed',async()=>{
  const {state,gate}=fixture();
  await assert.rejects(gate.request('/api/fitness'));
  for(const status of [401,403]){
    let parsed=0;
    state.transport=async()=>({status,headers:new Headers(denied),json(){parsed++;throw Error('challenge parsed');}});
    assert.equal(await gate.revalidate(),false);
    assert.equal(parsed,0);
    assert.equal(gate.isOpen(),false);
  }
  state.transport=async()=>Response.json({configured:true,user:null});
  assert.equal(await gate.revalidate(),false);
  state.transport=async()=>auth(null);
  assert.equal(await gate.revalidate(),true);
  assert.equal(gate.isOpen(),true);
});
test('application authorization error is not an ingress challenge; denial locks and aborts in-flight response',async()=>{
  const {state,gate}=fixture();
  await gate.revalidate();
  state.transport=async()=>new Response('ordinary',{status:403,headers:proof('fixture-a')});
  assert.equal((await gate.request('/api/courses')).status,403);assert.equal(gate.isOpen(),true);
  let deliver, signal;
  state.transport=async (url,init)=>String(url).endsWith('/slow')?new Promise(resolve=>{deliver=resolve;signal=init.signal;}):new Response('denied',{status:401,headers:denied});
  const old=gate.request('/api/slow');
  await assert.rejects(gate.request('/api/fitness'));
  assert.equal(signal.aborted,true);assert.equal(gate.isOpen(),false);
  state.transport=async()=>auth();await gate.revalidate();
  deliver(Response.json({private:'old fixture'},{headers:accepted}));
  await assert.rejects(old);
  assert.equal(gate.isOpen(),true);
});
test('offline and foreground generation discard pending auth; reconnect needs fresh proof',async()=>{
  const {state,gate}=fixture();
  let resolve;
  state.transport=async()=>new Promise(r=>resolve=r);
  const old=gate.revalidate();
  state.online=false;gate.lock('offline');
  resolve(auth());assert.equal(await old,false);assert.equal(gate.isOpen(),false);
  assert.equal(await gate.revalidate(),false);
  state.online=true;state.transport=async()=>auth();assert.equal(await gate.revalidate(),true);
  gate.lock('locked');state.transport=async()=>new Response('gateway failure',{status:503});
  assert.equal(await gate.revalidate(),false);assert.equal(gate.isOpen(),false);
});
test('accepted session loss and successful auth mutation discard prior state',async()=>{
  const {state,gate}=fixture();await gate.revalidate();
  state.transport=async()=>auth(null);await gate.revalidate();
  assert.ok(state.locks.some(([reason])=>reason==='session'));assert.equal(gate.isOpen(),true);
  state.transport=async()=>Response.json({ok:true},{headers:proof(null)});
  await assert.rejects(gate.request('/api/auth',{method:'POST'}));
  assert.equal(state.changes,1);assert.equal(gate.isOpen(),false);
});
test('staging journal cleanup leaves unrelated preferences and removes every old owner journal',()=>{
  const data=new Map([['adp-workout-v2:fixture-a','a'],['adp-workout-v2:fixture-b','b'],['adp-workout-v2:preview','c'],['adp-preview-fitness-v3','old'],['adp-preview-workouts-v2','old'],['adp-preview-document-v1:finance:','old'],['adp-preview-document-v1:course:Math','old'],['adp-preview-focus-v1','old'],['adp-focus-v1:a','old'],['adp-hydration-pending-v1:a:today','old'],['adp-solid','true']]);
  clearStagingJournals({get length(){return data.size;},key:i=>Array.from(data.keys())[i],removeItem:key=>data.delete(key)});
  assert.deepEqual(Array.from(data.keys()),['adp-solid']);
});
test('staging journal cleanup survives storage reordering during deletion',()=>{
  const keys=['adp-solid','adp-preview-focus-v1','adp-focus-v1:fixture-a','adp-hydration-pending-v1:fixture-a:today'];
  const removed=[];
  clearStagingJournals({
    get length(){return keys.length;},
    key:index=>keys[index]??null,
    removeItem(key){
      removed.push(key);
      keys.splice(keys.indexOf(key),1);
      keys.reverse();
    },
  });
  assert.deepEqual([...removed].sort(),['adp-focus-v1:fixture-a','adp-hydration-pending-v1:fixture-a:today','adp-preview-focus-v1']);
  assert.deepEqual(keys,['adp-solid']);
});
test('staging SW never writes cache or caches API; production SW is separate',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const sw=read('infra/cloudflare/staging-sw.js');
  assert.doesNotMatch(sw,/caches\.open|cache\.put|cache\.add|cache\.match|indexedDB/);
  assert.match(sw,/request\.mode!=='navigate'/);assert.match(sw,/cache:'no-store'/);
  assert.match(sw,/caches\.delete/);assert.match(read('public/sw.js'),/cache\.addAll/);
  const gate=read('components/fitness/staging-access-gate.tsx');
  for(const event of ['visibilitychange','pagehide','pageshow','offline','online','storage'])assert.ok(gate.includes(event));
  assert.match(gate,/30000/);assert.match(gate,/key=\{state\.epoch\}/);
  const workout=read('components/fitness/workout-state.tsx');
  assert.match(workout,/if\(!alive\.current\|\|staging\)return/);assert.match(workout,/if\(!staging\)try/);
});

test('foreground probe deadline locks even if transport ignores abort',async()=>{
  let release, notify, captured;
  const locked=new Promise(resolve=>notify=resolve);
  let transport=async()=>auth();
  const gate=createStagingAccess({origin,transport:(...args)=>transport(...args),online:()=>true,onLock:reason=>notify(reason),onOpen:()=>{},onSessionChange:()=>{},probeTimeoutMs:10});
  assert.equal(await gate.revalidate(),true);
  transport=async(_url,init)=>new Promise(resolve=>{captured=init.signal;release=resolve;});
  const pending=gate.revalidate();
  assert.equal(await locked,'unavailable');
  assert.equal(gate.isOpen(),false);assert.equal(captured.aborted,true);
  release(auth());assert.equal(await pending,false);assert.equal(gate.isOpen(),false);
});

test('generation-local preview documents are revocable and cannot restore on remount',()=>{
 const old=createMemoryPreviewStorage();
 for(const key of ['adp-preview-document-v1:finance:','adp-preview-document-v1:course:Math'])old.setItem(key,'synthetic draft');
 assert.equal(old.length,2);assert.equal(old.getItem(old.key(0)),'synthetic draft');
 old.close();assert.equal(old.length,0);assert.equal(old.getItem('adp-preview-document-v1:finance:'),null);
 assert.throws(()=>old.setItem('late','old draft'),{name:'AbortError'});
 assert.equal(createMemoryPreviewStorage().length,0);
 assert.doesNotThrow(()=>clearStagingJournals({get length(){throw Error('disabled');}}));
});

test('cookie identity changes without storage notifications reject private adoption and revalidate stable IDs',async()=>{
 const {state,gate}=fixture();let owner=null,seen=[];
 state.transport=async (url,init)=>{
  if(String(url).endsWith('/api/auth'))return auth(owner?'same@example.test':null,owner);
  const expected=init.headers.get('X-ADP-Staging-Account');seen.push(expected);
  const actual=proof(owner)['X-ADP-Staging-Account'];
  return expected===actual?Response.json({owner},{status:owner?200:401,headers:proof(owner)}):Response.json({error:'changed'},{status:409,headers:{...accepted,'X-ADP-Staging-Account':'mismatch'}});
 };
 assert.equal(await gate.revalidate(),true);
 assert.equal((await gate.request('/api/fitness')).status,401);
 for(const next of ['fixture-a','fixture-b',null]){
  const old=gate.epoch();owner=next;
  await assert.rejects(gate.request('/api/fitness'),{name:'AbortError'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(gate.epoch()>old);assert.equal(gate.isOpen(),true);
  assert.equal((await (await gate.request('/api/fitness')).json()).owner,next);
 }
 assert.deepEqual(seen,['signed-out','signed-out','account:fixture-a','account:fixture-a','account:fixture-b','account:fixture-b','signed-out']);
});

test('wrong or missing response proof and unexpected anonymous 401 never expose response',async()=>{
 const {state,gate}=fixture();
 for(const headers of [proof('fixture-b'),accepted]){
  state.transport=async()=>auth(null);await gate.revalidate();
  state.transport=async()=>Response.json({private:'wrong'},{headers});
  await assert.rejects(gate.request('/api/finance'));
  await new Promise(resolve=>setImmediate(resolve));
  gate.lock();
 }
 state.transport=async()=>auth(null);await gate.revalidate();
 state.transport=async()=>Response.json({}, {status:401,headers:proof(null)});
 await assert.rejects(gate.request('/api/courses'));
 assert.ok(state.locks.some(([reason])=>reason==='session'));
});

test('late body completion is rejected after generation withdrawal even when transport ignores abort',async()=>{
 const {state,gate}=fixture();await gate.revalidate();
 let stream;
 state.transport=async()=>new Response(new ReadableStream({start(c){stream=c;}}),{headers:proof('fixture-a')});
 const response=await gate.request('/api/finance');
 const reading=response.json();
 gate.lock('session');state.transport=async()=>auth('same@example.test','fixture-b');await gate.revalidate();
 stream.enqueue(new TextEncoder().encode('{"private":"old fixture"}'));stream.close();
 await assert.rejects(reading,{name:'AbortError'});
 assert.equal(gate.isOpen(),true);
});

test('native fetch caller cancellation and generation withdrawal cancel response bodies and close the connection',async()=>{
 const closed=new Map();
 const server=createServer((req,res)=>{
  if(req.url==='/api/auth'){
   res.writeHead(200,{'Content-Type':'application/json',...proof('fixture-a')});
   res.end(JSON.stringify({configured:true,user:{id:'fixture-a',email:'a@example.test'}}));return;
  }
  res.on('close',()=>closed.get(req.url)?.());
  res.writeHead(200,{'Content-Type':'application/json',...proof('fixture-a')});res.write('{"private":"');
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const gate=createStagingAccess({transport:fetch,origin:'http://127.0.0.1:'+server.address().port,online:()=>true,onLock:()=>{},onOpen:()=>{},onSessionChange:()=>{}});
 try{
  assert.equal(await gate.revalidate(),true);
  for(const path of ['/api/caller','/api/generation']){
   const controller=new AbortController();
   const connectionClosed=new Promise(resolve=>closed.set(path,resolve));
   const response=await gate.request('http://127.0.0.1:'+server.address().port+path,{signal:controller.signal});
   const reading=response.json();
   if(path==='/api/caller')controller.abort();else gate.lock('session');
   await assert.rejects(reading,{name:'AbortError'});
   let timer;try{await Promise.race([connectionClosed,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('response not cancelled')),3000))]);}finally{clearTimeout(timer);}
   assert.equal(gate.isOpen(),path==='/api/caller');
  }
 }finally{gate.lock();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

test('old form owner assertion cannot be rebound to a different validated account',async()=>{
 const {state,gate}=fixture();state.transport=async()=>auth('same@example.test','fixture-b');await gate.revalidate();
 let privateCalls=0;
 state.transport=async url=>{if(!String(url).endsWith('/api/auth'))privateCalls++;return auth('same@example.test','fixture-b');};
 await assert.rejects(gate.request('/api/fitness',{method:'POST',headers:{'X-ADP-Expected-Account':'fixture-a'}}),{name:'AbortError'});
 assert.equal(privateCalls,0);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(gate.isOpen(),true);
});
