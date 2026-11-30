import assert from 'node:assert/strict';
import {localWorker} from './local-worker.mjs';

// Fresh ephemeral Worker D1 + synthetic provider only; no external requests.
const a='fixture-a',b='fixture-b';
const id='10000000-0000-4000-8000-000000000001',id2='10000000-0000-4000-8000-000000000002';
const profile={nutrition_target:{revision:'fixture-r1',calories:2000,protein:120,carbs:200,fat:60,fiber:25},goal_weight_kg:65,workouts_per_week:3,current_weight_kg:70,recorded_on:'2026-01-01'};
const plan={exercises:[{id:'fixture-exercise',name:'Fixture exercise',muscle:'Back',equipment:'Machine',notes:''}],routines:[{id:'fixture-routine',name:'Fixture routine',description:'',cardioMinutes:15,days:[1],exercises:[{id:'fixture-child',exerciseId:'fixture-exercise',sets:3,reps:10,weight:5,rest:30,notes:'',rpe:null,rir:null}]}]};
const invalid=structuredClone(plan);invalid.routines[0].exercises[0].exerciseId='missing';
let mode='training-down',logoutDown=true;
const worker=await localWorker({accounts:true,providerFixture:async(request,owner)=>{
  const url=new URL(request.url);
  if(url.pathname==='/auth/v1/user')return Response.json({id:owner,email:owner+'@example.test',user_metadata:{fitness_profile:profile}});
  if(url.pathname==='/auth/v1/logout')return new Response(null,{status:logoutDown?503:204});
  if(url.pathname==='/rest/v1/training_plan_imports'){
    assert.equal(url.searchParams.get('user_id'),'eq.'+owner);
    if(owner===a&&mode==='training-down')return Response.json({},{status:503});
    return Response.json(owner===b?[{id,payload:plan}]:[{id,payload:plan},{id:id2,payload:mode==='invalid-second'?invalid:plan}]);
  }
  if(url.pathname==='/rest/v1/nutrition_logs'&&owner===a&&mode==='nutrition-down')return Response.json({},{status:503});
}});
try{
  const db=await worker.getD1Database('DB');
  const scalar=async(query,...args)=>Object.values(await db.prepare(query).bind(...args).first())[0];
  const count=(table,owner)=>scalar('SELECT count(*) FROM '+table+' WHERE owner_id=?',owner);
  const calories=owner=>scalar('SELECT calories FROM nutrition_targets WHERE owner_id=?',owner);
  const receiptCount=owner=>count('training_import_receipts',owner);
  const name=owner=>scalar("SELECT name FROM routines WHERE owner_id=? AND id='fixture-routine'",owner);
  const edit=(query,...args)=>db.prepare(query).bind(...args).run();
  async function call(path,owner,body,expected=owner){
    const headers={origin:'http://localhost','Content-Type':'application/json'};
    if(owner){headers.cookie='adp_access='+owner;headers['X-ADP-Expected-Account']=expected;}
    const response=await worker.dispatchFetch('http://localhost/api/'+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
    return {status:response.status,value:await response.json()};
  }
  const expect=async(path,owner,status,body,expected=owner)=>{
    const result=await call(path,owner,body,expected);assert.equal(result.status,status,JSON.stringify(result.value).slice(0,200));return result.value;
  };
  await expect('fitness',null,401);
  assert.equal(await scalar('SELECT count(*) FROM profiles'),0);
  await expect('fitness',b,200);
  assert.equal(await calories(b),2000);assert.equal(await receiptCount(b),1);
  await expect('fitness',a,503);
  assert.equal(await count('profiles',a),1);assert.equal(await calories(a),2000);
  assert.equal(await count('profile_import_receipts',a),2);assert.equal(await receiptCount(a),0);
  assert.equal(await count('measurements',a),1);
  await edit('UPDATE nutrition_targets SET calories=? WHERE owner_id=?',2150,a);
  mode='invalid-second';
  await expect('fitness',a,400);
  assert.equal(await receiptCount(a),1);assert.equal(await count('routine_exercises',a),1);
  await edit("UPDATE routines SET name=? WHERE owner_id=? AND id='fixture-routine'",'A edit',a);
  mode='nutrition-down';
  await expect('fitness',a,503);
  assert.equal(await receiptCount(a),2);assert.equal(await calories(a),2150);assert.equal(await name(a),'A edit');
  mode='ok';
  const repeated=await Promise.all([expect('fitness',a,200),expect('fitness',a,200)]);
  for(const result of repeated){assert.equal(result.data.targets.calories,2150);assert.equal(result.data.routines.find(r=>r.id==='fixture-routine').name,'A edit');}
  assert.equal(await count('routine_exercises',a),1);assert.equal(await count('measurements',a),1);
  assert.equal(await calories(b),2000);assert.equal(await name(b),'Fixture routine');assert.equal(await receiptCount(b),1);
  console.log('PASS first-load HTTP partial failures, concurrent retries, import receipt and owner isolation');

  const point=(await expect('recovery',a,200,{action:'create'})).snapshots[0].id;
  await expect('recovery',b,404,{action:'restore',id:point});
  await edit('DELETE FROM profile_import_receipts WHERE owner_id=?',a);
  await edit('DELETE FROM training_import_receipts WHERE owner_id=?',a);
  await edit('UPDATE nutrition_targets SET calories=? WHERE owner_id=?',2500,a);
  await edit("UPDATE routines SET name=? WHERE owner_id=? AND id='fixture-routine'",'A later edit',a);
  await expect('recovery',a,200,{action:'restore',id:point});
  assert.equal(await count('profile_import_receipts',a),2);assert.equal(await receiptCount(a),2);
  await expect('fitness',a,200);
  assert.equal(await calories(a),2150);assert.equal(await name(a),'A edit');assert.equal(await count('routine_exercises',a),1);
  assert.equal(await calories(b),2000);assert.equal(await receiptCount(b),1);assert.equal(await name(b),'Fixture routine');
  console.log('PASS actual recovery endpoint restores receipts with data, prevents replay and preserves other owner');

  for(const [owner,subscriptionId] of [[a,'push-a1'],[a,'push-a2'],[b,'push-b1']]){
    await edit('INSERT INTO push_subscriptions(id,owner_id,subscription,created_at) VALUES(?,?,?,?)',subscriptionId,owner,'{}',1);
  }
  await expect('auth',a,503,{action:'logout'});
  assert.equal(await count('push_subscriptions',a),0);assert.equal(await count('push_subscriptions',b),1);
  logoutDown=false;
  await expect('auth',a,200,{action:'logout'});
  assert.equal(await count('push_subscriptions',b),1);
  console.log('PASS documented logout partial failure: owner-only subscription removal persists; retry leaves other owner intact');
}finally{await worker.dispose();}
