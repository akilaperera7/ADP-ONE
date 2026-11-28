import assert from 'node:assert/strict';
import {localWorker} from './local-worker.mjs';
// Always uses disposable local Miniflare with synthetic auth and migrated D1.
const worker=await localWorker({accounts:true});
try{
 const a='fixture-a',b='fixture-b';
 async function call(path,owner,body,expected=owner){
  const response=await worker.dispatchFetch('http://localhost/api/'+path,{headers:{cookie:'adp_access='+owner,origin:'http://localhost','X-ADP-Expected-Account':expected,'X-ADP-Document-Version':'2','Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  return {status:response.status,value:await response.json()};
 }
 const ok=async(...args)=>{const r=await call(...args);assert.equal(r.status,200,JSON.stringify(r.value));return r.value;};
 const event={id:'agent04-night',title:'Synthetic overnight event',subject:'Control lab',kind:'Lab',date:'2026-12-01',endDate:'2026-12-02',startTime:'23:30',endTime:'01:15',repeat:'weekly',repeatUntil:'2026-12-29',notes:'QA'};
 const save=(owner,value)=>ok('fitness',owner,{action:'save',collection:'studyEvents',value});
 const read=async owner=>(await ok('fitness',owner)).data.studyEvents.find(e=>e.id===event.id);
 await ok('fitness',a);await ok('fitness',b);
 await save(a,event);assert.equal((await read(a)).endDate,event.endDate);assert.equal((await read(a)).repeatUntil,event.repeatUntil);assert.equal(await read(b),undefined);
 const point=(await ok('recovery',a,{action:'create'})).snapshots[0].id;
 await save(a,{...event,title:'Edited fixture',endTime:'02:00'});assert.equal((await read(a)).endTime,'02:00');
 assert.equal((await call('fitness',b,{action:'delete',collection:'studyEvents',id:event.id},a)).status,409);
 await ok('fitness',a,{action:'delete',collection:'studyEvents',id:event.id});assert.equal(await read(a),undefined);
 assert.equal((await call('recovery',b,{action:'restore',id:point})).status,404);
 await ok('recovery',a,{action:'restore',id:point});assert.equal((await read(a)).title,event.title);assert.equal(await read(b),undefined);
 console.log('PASS Calendar recurring overnight event create/edit/delete, owner isolation and recovery restore');
 const stateA=await ok('notifications',a),stateB=await ok('notifications',b);
 const lead=stateA.preferences.lead===30?15:30;
 await ok('notifications',a,{action:'preferences',value:{...stateA.preferences,lead,enabled:false}});
 assert.equal((await ok('notifications',a)).preferences.lead,lead);
 assert.deepEqual((await ok('notifications',b)).preferences,stateB.preferences);
 for(const path of ['notifications','notifications?scope=device'])assert.equal((await call(path,b,undefined,a)).status,409);
 assert.equal((await call('notifications',b,{action:'preferences',value:{...stateA.preferences,lead:120}},a)).status,409);
 assert.deepEqual((await ok('notifications',b)).preferences,stateB.preferences);
 console.log('PASS reminder preference persistence, device-scope and regular stale-owner reads, stale-owner writes and independent owners (no push delivery)');
}finally{await worker.dispose();}
