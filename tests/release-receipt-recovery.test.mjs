import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {stripTypeScriptTypes} from 'node:module';
import {mkdtempSync, readFileSync, copyFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// Execute current import persistence functions verbatim, using already-validated
// synthetic inputs and a transactional SQLite D1 adapter. Not a Worker, Zod,
// hosted provider or full migration test. No network or external DB configuration.
function load(name, start, exports, dependencies) {
  const source = readFileSync(new URL('../lib/fitness/'+name+'.ts', import.meta.url), 'utf8');
  const index = source.indexOf(start);
  assert.notEqual(index, -1, 'source boundary changed: '+name);
  const js = stripTypeScriptTypes(source.slice(index).replace(/^export /gm, ''), {mode:'strip'});
  return new Function(...Object.keys(dependencies), js+'\nreturn { '+exports.join(',')+' };')(...Object.values(dependencies));
}
const {syncProfileImport} = load('profile-imports', 'export async function syncProfileImport', ['syncProfileImport'], {accountProfile: user=>({profile:user.metadata.fitness_profile})});
class AppError extends Error { constructor(message,status=400){super(message);this.status=status;} }
const {syncTrainingImports} = load('training-imports','export async function importTrainingPlan',['syncTrainingImports'],{
  z:{string:()=>({uuid:()=>({parse:id=>assert.match(id,/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)})})},
  planSchema:{parse:input=>structuredClone(input)}, AppError,
  authConfig:()=>({url:'http://127.0.0.1:9009',key:'fixture-only'}),
  fetch:async (url,init)=>provider(url,init)
});
const a='fixture-a', b='fixture-b', id='10000000-0000-4000-8000-000000000001', id2='10000000-0000-4000-8000-000000000002';
const auth=owner=>({user:{id:owner},accessToken:owner});
const profile=(owner,revision='r1',calories=2000)=>({id:owner,metadata:{fitness_profile:{nutrition_target:{revision,calories,protein:120,carbs:200,fat:60,fiber:25},goal_weight_kg:65,workouts_per_week:3,current_weight_kg:70,recorded_on:'2026-01-01'}}});
const plan={exercises:[{id:'fixture-exercise',name:'Fixture exercise',muscle:'Back',equipment:'Machine',notes:''}],routines:[{id:'fixture-routine',name:'Fixture routine',description:'',cardioMinutes:15,days:[1],exercises:[{id:'fixture-child',exerciseId:'fixture-exercise',sets:3,reps:10,weight:5,rest:30,notes:'',rpe:null,rir:null}]}]};
let provider;
function setProvider(rows,status=200){provider=async (url,init)=>{
  const u=new URL(url),owner=init.headers.Authorization.slice(7);
  assert.equal(u.origin,'http://127.0.0.1:9009');assert.equal(u.pathname,'/rest/v1/training_plan_imports');
  assert.ok([a,b].includes(owner));assert.equal(u.searchParams.get('user_id'),'eq.'+owner);
  return Response.json(rows,{status});
};}
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'adp-receipts-')), path=join(dir,'fixture.sqlite'), sql=new DatabaseSync(path);
  t.after(()=>{sql.close();rmSync(dir,{recursive:true,force:true});});
  sql.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE nutrition_targets(owner_id TEXT PRIMARY KEY, calories REAL NOT NULL,protein REAL NOT NULL,carbs REAL NOT NULL,fat REAL NOT NULL,fiber REAL NOT NULL,weight REAL,weekly_workouts INTEGER NOT NULL);
    CREATE TABLE profile_import_receipts(owner_id TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(owner_id,id));
    CREATE TABLE training_import_receipts(owner_id TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(owner_id,id));
    CREATE TABLE measurements(owner_id TEXT NOT NULL,id TEXT NOT NULL,date TEXT NOT NULL,weight REAL,notes TEXT NOT NULL,PRIMARY KEY(owner_id,id),UNIQUE(owner_id,date));
    CREATE TABLE exercises(owner_id TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,muscle TEXT NOT NULL,equipment TEXT NOT NULL,notes TEXT NOT NULL,PRIMARY KEY(owner_id,id));
    CREATE TABLE routines(owner_id TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,description TEXT NOT NULL,cardio_minutes INTEGER NOT NULL,PRIMARY KEY(owner_id,id));
    CREATE TABLE routine_days(owner_id TEXT NOT NULL,routine_id TEXT NOT NULL,day INTEGER NOT NULL,PRIMARY KEY(owner_id,routine_id,day),FOREIGN KEY(owner_id,routine_id) REFERENCES routines(owner_id,id) ON DELETE CASCADE);
    CREATE TABLE routine_exercises(owner_id TEXT NOT NULL,id TEXT NOT NULL,routine_id TEXT NOT NULL,exercise_id TEXT NOT NULL,position INTEGER NOT NULL,sets INTEGER NOT NULL,reps INTEGER NOT NULL,weight REAL NOT NULL,rest INTEGER NOT NULL,notes TEXT NOT NULL,rpe REAL,rir REAL,PRIMARY KEY(owner_id,id),FOREIGN KEY(owner_id,routine_id) REFERENCES routines(owner_id,id) ON DELETE CASCADE,FOREIGN KEY(owner_id,exercise_id) REFERENCES exercises(owner_id,id));
    CREATE TABLE fixture_migration_ledger(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    INSERT INTO fixture_migration_ledger VALUES(1,'fixture-schema-v1');
    INSERT INTO nutrition_targets VALUES('fixture-a',1500,100,100,50,20,NULL,2),('fixture-b',1700,100,100,50,20,NULL,2);
  `);
  return {sql,dir,path,db:adapter(sql)};
}
function adapter(sql){return {
  prepare(query){return {bind(...values){return {first:async()=>sql.prepare(query).get(...values),run:()=>sql.prepare(query).run(...values)};}};},
  async batch(statements){sql.exec('BEGIN IMMEDIATE');try{const result=statements.map(s=>s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}
};}
const scalar=(sql,query,...args)=>Object.values(sql.prepare(query).get(...args))[0];
const count=(sql,table,owner)=>scalar(sql,'SELECT count(*) FROM '+table+' WHERE owner_id=?',owner);
const calories=(sql,owner)=>scalar(sql,'SELECT calories FROM nutrition_targets WHERE owner_id=?',owner);
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex');

test('concurrent profile + Training imports produce one receipt and child per owner, never shared records',async t=>{
  const {sql,db}=fixture(t);setProvider([{id,payload:plan}]);
  await Promise.all([syncProfileImport(db,profile(a)),syncProfileImport(db,profile(a)),syncProfileImport(db,profile(b))]);
  await Promise.all([syncTrainingImports(db,auth(a)),syncTrainingImports(db,auth(a)),syncTrainingImports(db,auth(b))]);
  for(const owner of [a,b]){
    assert.equal(count(sql,'profile_import_receipts',owner),2);
    for(const table of ['measurements','training_import_receipts','exercises','routines','routine_days','routine_exercises'])assert.equal(count(sql,table,owner),1,table);
  }
  sql.prepare('UPDATE routines SET name=? WHERE owner_id=?').run('A edit',a);
  await syncTrainingImports(db,auth(a));
  assert.equal(scalar(sql,'SELECT name FROM routines WHERE owner_id=?',a),'A edit');
  assert.equal(scalar(sql,'SELECT name FROM routines WHERE owner_id=?',b),'Fixture routine');
});

test('failed provider after profile commit leaves receipts; retry does not overwrite intervening owner edit',async t=>{
  const {sql,db}=fixture(t);setProvider([],503);
  await syncProfileImport(db,profile(a));
  await assert.rejects(syncTrainingImports(db,auth(a)),e=>e.status===503);
  assert.equal(calories(sql,a),2000);assert.equal(count(sql,'profile_import_receipts',a),2);
  assert.equal(count(sql,'training_import_receipts',a),0);assert.equal(calories(sql,b),1700);
  sql.prepare('UPDATE nutrition_targets SET calories=? WHERE owner_id=?').run(2150,a);
  setProvider([{id,payload:plan}]);await syncProfileImport(db,profile(a));await syncTrainingImports(db,auth(a));
  assert.equal(calories(sql,a),2150);assert.equal(count(sql,'training_import_receipts',a),1);
  assert.equal(count(sql,'routines',b),0);
});

test('later invalid import does not roll back an earlier valid import; retry preserves edit and completes only missing receipt',async t=>{
  const {sql,db}=fixture(t);const invalid=structuredClone(plan);invalid.routines[0].exercises[0].exerciseId='missing';
  setProvider([{id,payload:plan},{id:id2,payload:invalid}]);
  await assert.rejects(syncTrainingImports(db,auth(a)),/missing exercise/);
  assert.equal(count(sql,'training_import_receipts',a),1);assert.equal(count(sql,'routine_exercises',a),1);
  sql.prepare('UPDATE routines SET name=? WHERE owner_id=?').run('A edit',a);
  setProvider([{id,payload:plan},{id:id2,payload:plan}]);await syncTrainingImports(db,auth(a));
  assert.equal(count(sql,'training_import_receipts',a),2);assert.equal(count(sql,'routine_exercises',a),1);
  assert.equal(scalar(sql,'SELECT name FROM routines WHERE owner_id=?',a),'A edit');assert.equal(count(sql,'training_import_receipts',b),0);
});

test('receipt insert failure rolls back target update; corrected retry applies once',async t=>{
  const {sql,db}=fixture(t);
  sql.exec("CREATE TRIGGER reject_receipt BEFORE INSERT ON profile_import_receipts WHEN NEW.id='nutrition-r1' BEGIN SELECT RAISE(ABORT,'fixture receipt failure'); END;");
  await assert.rejects(syncProfileImport(db,profile(a)),/fixture receipt failure/);
  assert.equal(calories(sql,a),1500);assert.equal(count(sql,'profile_import_receipts',a),0);
  sql.exec('DROP TRIGGER reject_receipt');await syncProfileImport(db,profile(a));
  assert.equal(calories(sql,a),2000);assert.equal(count(sql,'profile_import_receipts',a),2);
});

test('file backup + separate restore preserves schema, ledger, owners, receipts and edits; missing receipt control demonstrates replay',async t=>{
  const {sql,db,dir}=fixture(t);setProvider([{id,payload:plan}]);
  for(const owner of [a,b]){await syncProfileImport(db,profile(owner));await syncTrainingImports(db,auth(owner));}
  sql.prepare('UPDATE nutrition_targets SET calories=? WHERE owner_id=?').run(2300,a);
  sql.prepare('UPDATE routines SET name=? WHERE owner_id=?').run('A edit',a);
  const backup=join(dir,'backup.sqlite'),restored=join(dir,'restored.sqlite');
  sql.prepare('VACUUM INTO ?').run(backup);const checksum=digest(backup);copyFileSync(backup,restored);assert.equal(digest(restored),checksum);
  const recovery=new DatabaseSync(restored);try{
    assert.equal(scalar(recovery,'PRAGMA integrity_check'),'ok');assert.deepEqual(recovery.prepare('PRAGMA foreign_key_check').all(),[]);
    assert.equal(scalar(recovery,'SELECT name FROM fixture_migration_ledger'),'fixture-schema-v1');
    const recovered=adapter(recovery);await syncProfileImport(recovered,profile(a));await syncTrainingImports(recovered,auth(a));
    assert.equal(calories(recovery,a),2300);assert.equal(calories(recovery,b),2000);
    assert.equal(count(recovery,'profile_import_receipts',a),2);assert.equal(count(recovery,'training_import_receipts',a),1);
    assert.equal(scalar(recovery,'SELECT name FROM routines WHERE owner_id=?',a),'A edit');
    assert.equal(count(recovery,'routine_exercises',b),1);
    // Negative control is confined to the restored disposable copy.
    recovery.prepare('DELETE FROM profile_import_receipts WHERE owner_id=? AND id=?').run(a,'nutrition-r1');
    await syncProfileImport(recovered,profile(a));assert.equal(calories(recovery,a),2000);assert.equal(calories(sql,a),2300);
    assert.equal(digest(backup),checksum);
  }finally{recovery.close();}
});
