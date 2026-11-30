import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createStagingAccess,clearStagingJournals} from '../lib/fitness/staging-access-client.mjs';
import {readFileSync} from 'node:fs';
const origin='https://adp-one-staging.fixture.workers.dev';
const accepted={'X-ADP-Staging-Ingress':'accepted'};
const denied={'X-ADP-Staging-Ingress':'denied'};
const auth=(email='a@example.test')=>Response.json({configured:true,user:email?{email}:null},{headers:accepted});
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
  state.transport=async()=>new Response('ordinary',{status:403,headers:accepted});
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
  state.transport=async()=>Response.json({ok:true},{headers:accepted});
  await assert.rejects(gate.request('/api/auth',{method:'POST'}));
  assert.equal(state.changes,1);assert.equal(gate.isOpen(),false);
});
test('staging journal cleanup leaves unrelated preferences and removes every old owner journal',()=>{
  const data=new Map([['adp-workout-v2:fixture-a','a'],['adp-workout-v2:fixture-b','b'],['adp-workout-v2:preview','c'],['adp-solid','true']]);
  clearStagingJournals({get length(){return data.size;},key:i=>Array.from(data.keys())[i],removeItem:key=>data.delete(key)});
  assert.deepEqual(Array.from(data.keys()),['adp-solid']);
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
