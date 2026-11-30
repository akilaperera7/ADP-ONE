import assert from 'node:assert/strict';
import {localWorker} from './local-worker.mjs';
const worker=await localWorker({accounts:true});
try {
  async function call(path, owner, body, expected=owner,version='2') {
    const headers={cookie:'adp_access='+owner,origin:'http://localhost','X-ADP-Expected-Account':expected,'Content-Type':'application/json'};
    if(version)headers['X-ADP-Document-Version']=version;
    const response=await worker.dispatchFetch('http://localhost/api/'+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
    return {status:response.status,value:await response.json()};
  }
  const a='fixture-a', b='fixture-b';
  const doc={subject:'Control lab',revision:0,notes:'Legacy',credits:6,weeklyGoalMinutes:180,titledNotes:[{id:'n',title:'Setup',body:'Read first'}],topics:[{id:'t',title:'Sensors',done:false,progress:40}],resources:[{id:'r',title:'June',url:'https://example.test/exam',category:'Past exams'}]};
  assert.equal((await call('courses',a,{...doc,revision:9})).status,409);
  assert.deepEqual(await call('courses',a,doc),{status:200,value:{...doc,revision:1}});
  const updated={...doc,weeklyGoalMinutes:240,revision:1};
  assert.deepEqual(await call('courses',a,updated),{status:200,value:{...updated,revision:2}});
  assert.equal((await call('courses',a,updated)).status,409);
  assert.deepEqual((await call('courses',a)).value.courses,[{...updated,revision:2}]);
  assert.deepEqual((await call('courses?subject=Control%20lab',a)).value,{...updated,revision:2});
  assert.equal((await call('courses',b,doc,a)).status,409);
  assert.deepEqual((await call('courses',b)).value.courses,[]);
  console.log('PASS course HTTP 200/409 checks, individual/list field round-trip, switched cookie, independent owner');
  const legacyCourse={subject:doc.subject,notes:'',topics:[],resources:[],revision:2};
  for(const version of ['', '1']){
    assert.equal((await call('courses',a,legacyCourse,a,version)).status,428);
    assert.deepEqual((await call('courses',a)).value.courses,[{...updated,revision:2}]);
  }
  const legacy=JSON.parse(await (await import('node:fs/promises')).readFile('tests/fixtures/agent04/legacy-finance.json','utf8'));
  const finance={...legacy,revision:0,categoryBudgets:[{id:'budget1',category:'Rent',limit:35000,alertPercent:90}],recurring:legacy.recurring.map(r=>({...r,anchorDay:31})),goals:legacy.goals.map(g=>g.kind==='Goal'?{...g,targetDate:'2027-06-01',linkedAccountId:'reserve-legacy'}:{...g,scheduledPayment:5000})};
  assert.equal((await call('finance',a,{...finance,revision:3})).status,409);
  for(const version of ['', '1'])assert.equal((await call('finance',a,finance,a,version)).status,428);
  assert.deepEqual(await call('finance',a,finance),{status:200,value:{...finance,revision:1}});
  for(const version of ['', '1']){
    assert.equal((await call('finance',a,{...legacy,revision:1},a,version)).status,428);
    assert.deepEqual((await call('finance',a)).value,{...finance,revision:1});
  }
  assert.equal((await call('finance',a,finance)).status,409);
  assert.deepEqual((await call('finance',a)).value,{...finance,revision:1});
  assert.deepEqual(await call('finance',a,{...finance,revision:1}),{status:200,value:{...finance,revision:2}});
  console.log('PASS both document APIs reject obsolete clients holding current revisions (428, unchanged), reject stale/missing-row revisions (409), and round-trip complete v2 fields (200)');
  const todo={action:'save',collection:'todos',value:{id:'pending',text:'Owner A task',completed:false,createdAt:1}};
  assert.equal((await call('fitness',b,todo,a)).status,409);
  assert.equal((await call('fitness',a,todo)).status,200);
  const stateA=await call('fitness',a),stateB=await call('fitness',b);
  assert.equal(stateA.status,200,JSON.stringify(stateA.value).slice(0,200));assert.equal(stateB.status,200);
  assert(stateA.value.data.todos.some(t=>t.id==='pending'));assert(!stateB.value.data.todos.some(t=>t.id==='pending'));
  console.log('PASS fitness HTTP write ownership with two fixture identities and migrated local D1');
  const writeWater=(id,amountMl,owner=a)=>call('hydration',owner,{action:'save',expectedOwner:owner,value:{id,date:'2026-11-26',amountMl}});
  assert.equal((await writeWater('glass',250)).status,200);
  assert.equal((await writeWater('glass',500,b)).status,200);
  assert.deepEqual((await call('hydration?scope=export&expectedOwner='+a,a)).value.entries,[{id:'glass',date:'2026-11-26',amountMl:250,deleted:0}]);
  assert.equal((await call('hydration?scope=export&expectedOwner='+a,b)).status,409);
  const recovery=await call('recovery',a,{action:'create'});assert.equal(recovery.status,200,JSON.stringify(recovery.value));
  const point=recovery.value.snapshots[0].id;
  assert.equal((await call('recovery',b,{action:'restore',id:point})).status,404);
  assert.equal((await writeWater('second',300)).status,200);
  assert.equal((await call('recovery',a,{action:'restore',id:point})).status,200);
  assert.equal((await call('hydration?date=2026-11-26&expectedOwner='+a,a)).value.totalMl,250);
  assert.equal((await call('hydration?date=2026-11-26&expectedOwner='+b,b)).value.totalMl,500);
  assert.deepEqual((await call('courses?subject=Control%20lab',a)).value,{...updated,revision:3});
  assert.equal((await call('courses',a,{...doc,revision:2})).status,409);
  const undo=(await call('recovery',a)).value.snapshots.find(s=>s.kind==='before restore');
  assert.equal((await call('recovery',a,{action:'restore',id:undo.id})).status,200);
  assert.equal((await call('hydration?date=2026-11-26&expectedOwner='+a,a)).value.totalMl,550);
  assert.equal((await call('recovery',a,{action:'schedule',enabled:true})).status,200);
  await call('recovery',a,{action:'daily'});await call('recovery',a,{action:'daily'});
  assert.equal((await call('recovery',a)).value.snapshots.filter(s=>s.kind==='daily').length,1);
  console.log('PASS hydration export, owner isolation, atomic D1 restore, undo, revision advancement and daily checkpoint deduplication');
} finally {await worker.dispose();}

// Dedicated fresh fixture for the write-capable first-login/recovery gate.
await import('./test-first-login-recovery.mjs');
