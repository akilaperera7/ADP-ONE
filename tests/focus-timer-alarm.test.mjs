import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFocusTimerAlarm} from '../infra/cloudflare/focus-timer-alarm.mjs';

function fixture(config={}){
 let alarm;
 const records=new Map(),posts=[];
 const storage={
  transaction:async fn=>fn(storage),get:async k=>records.get(k),put:async(k,v)=>records.set(k,v),
  setAlarm:async when=>{alarm=when;},deleteAlarm:async()=>{alarm=undefined;},
 };
 class Base {ctx={waitUntil(){}};}
 const app={fetch:async r=>{
  assert.equal(r.url,'https://adp-fixture.example.test/api/focus-alert-delivery');
  assert.equal(r.headers.get('authorization'),'Bearer fixture');
  posts.push(await r.json());
  return new Response(null,{status:204});
 }};
 const Alarm=createFocusTimerAlarm(Base,app);
 const env={APP_ORIGIN:'https://adp-fixture.example.test',REMINDER_SECRET:'fixture',...config};
 return {object:new Alarm({storage},env),readAlarm:()=>alarm,posts};
}
const input={owner:'this-owner',device:'device-a',sessionId:'session-a'};

test('focus alarms do not arm or send when feature is disabled',async()=>{
 const {object,readAlarm,posts}=fixture();
 await assert.rejects(object.transition({...input,revision:1,deadline:500}),/disabled/);
 await object.alarm();
 assert.equal(readAlarm(),undefined);
 assert.deepEqual(posts,[]);
});

test('out-of-order and repeated transitions do not bring back a canceled timer',async t=>{
 t.mock.method(Date,'now',()=>100);
 const {object,readAlarm,posts}=fixture({FOCUS_ALERTS_ENABLED:'1'});
 assert.deepEqual(await object.transition({...input,revision:10,deadline:500}),{armed:true});
 assert.equal(readAlarm(),500);
 assert.deepEqual(await object.transition({...input,revision:12}),{armed:false});
 assert.equal(readAlarm(),undefined);
 assert.deepEqual(await object.transition({...input,revision:11,deadline:500}),{armed:false});
 assert.deepEqual(await object.transition({...input,revision:12,deadline:500}),{armed:false});
 assert.equal(readAlarm(),undefined);
 await object.alarm();
 assert.deepEqual(posts,[]);
});

test('resume re-arms, delays old alarm, and claims a due notification exactly once',async t=>{
 let now=100;
 t.mock.method(Date,'now',()=>now);
 const {object,readAlarm,posts}=fixture({FOCUS_ALERTS_ENABLED:'1'});
 await object.transition({...input,revision:10,deadline:300});
 await object.transition({...input,revision:11});
 await object.transition({...input,revision:12,deadline:500});
 now=300;
 await object.alarm();
 assert.equal(readAlarm(),500);
 assert.deepEqual(posts,[]);
 now=500;
 await object.alarm();
 await object.alarm();
 assert.deepEqual(posts,[{owner:input.owner,device:input.device,deadline:500}]);
 assert.deepEqual(await object.transition({...input,revision:12,deadline:600}),{armed:false});
});
