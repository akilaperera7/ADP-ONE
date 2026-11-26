import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
import {mkdirSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
const folder='.sites-runtime/data-tests';mkdirSync(folder,{recursive:true});writeFileSync(folder+'/package.json','{"type":"commonjs"}');
for(const name of ['model','sample','validation','repository','training-imports','academics','numeric','workout-session','calendar','reminders','profile-imports'])writeFileSync(folder+'/'+name+'.js',ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(import.meta.url);const {initialize,loadState,saveRecord,deleteRecord}=require('../'+folder+'/repository.js');const {estimated1RM,workoutVolume,sumNutrients,recipeNutrients,HABITS,habitLogId,habitProgress,habitSeries,habitStreak}=require('../'+folder+'/model.js');
const {emptyState,sampleState}=require('../'+folder+'/sample.js');
writeFileSync(folder+'/server-auth.js','exports.authConfig=()=>null');
const {importTrainingPlan}=require('../'+folder+'/training-imports.js');
const file=folder+'/data.sqlite';rmSync(file,{force:true});let sql=new DatabaseSync(file);sql.exec('PRAGMA foreign_keys=ON');for(const migration of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+migration,'utf8'));
class Statement {constructor(query,values=[]){this.query=query;this.values=values;}bind(...values){return new Statement(this.query,values);}async first(){return sql.prepare(this.query).get(...this.values)||null;}async all(){return {results:sql.prepare(this.query).all(...this.values)};}async run(){const s=sql.prepare(this.query);if(/^SELECT/.test(this.query))return {results:s.all(...this.values),meta:{changes:0}};const r=s.run(...this.values);return {results:[],meta:{changes:Number(r.changes)}};}}
const db={prepare:s=>new Statement(s),batch:async statements=>{sql.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
let count=0;async function test(name,fn){await fn();count++;console.log('PASS '+name);}
await test('New accounts initialize with empty history and isolated exercise copies',async()=>{await initialize(db,'alice','alice@example.test');await initialize(db,'bob','bob@example.test');let a=await loadState(db,'alice');assert.equal(a.workouts.length,0);assert.equal(a.foods.length,0);assert.equal(a.exercises.length,14);await saveRecord(db,'alice','exercises',{...a.exercises[0],name:'Alice custom bench'});assert.notEqual((await loadState(db,'bob')).exercises.find(e=>e.id===a.exercises[0].id).name,'Alice custom bench');});
const food={id:'f1',name:'Test oats',brand:'Example',unit:'g',servingSize:50,calories:400,protein:10,carbs:60,fat:8,fiber:9,sugar:null,sodium:null,source:'Manually entered test fixture',confidence:'User defined'};
await test('Meal quantities compute server-side and ignore forged client nutrients',async()=>{await saveRecord(db,'alice','foods',food);const entry=await saveRecord(db,'alice','entries',{id:'entry1',date:'2026-10-07',meal:'Breakfast',foodId:'f1',recipeId:null,quantity:75,calories:999999});assert.equal(entry.calories,300);assert.equal(entry.protein,7.5);assert.equal(entry.sugar,null);});
await test('Historical nutrition stays unchanged after editing a product',async()=>{await saveRecord(db,'alice','foods',{...food,calories:500});const a=await loadState(db,'alice');assert.equal(a.entries[0].calories,300);const changed=await saveRecord(db,'alice','entries',{id:'entry1',date:'2026-10-07',meal:'Breakfast',foodId:'f1',recipeId:null,quantity:150});assert.equal(changed.calories,600);});
await test('Recipes calculate full and fractional portions without intermediate rounding',async()=>{await saveRecord(db,'alice','recipes',{id:'recipe1',name:'Test bowl',portions:4,notes:'',ingredients:[{id:'ingredient1',foodId:'f1',quantity:300}]});const entry=await saveRecord(db,'alice','entries',{id:'entry2',date:'2026-10-07',meal:'Lunch',foodId:null,recipeId:'recipe1',quantity:1.5});assert.equal(entry.calories,562.5);assert.equal(entry.protein,11.25);});
await test('Cross-account references and deletes are rejected',async()=>{await assert.rejects(saveRecord(db,'bob','entries',{id:'bad',date:'2026-10-07',meal:'Lunch',foodId:'f1',recipeId:null,quantity:100}),/Food not found/);await assert.rejects(deleteRecord(db,'bob','entries','entry1'),/not found/);assert.equal((await loadState(db,'bob')).entries.length,0);assert.equal((await loadState(db,'alice')).entries.length,2);});
const workout={id:'w1',templateId:null,name:'Test workout',date:'2026-10-07',startedAt:1000,finishedAt:null,status:'active',revision:0,exercises:[{id:'we1',exerciseId:'bench',rest:120,notes:'',sets:[{id:'s1',weight:75,reps:10,rpe:8,rir:2,completed:false},{id:'s2',weight:80,reps:10,rpe:null,rir:null,completed:false}]}]};let saved;
await test('Workouts round-trip as normalized exercises and sets',async()=>{saved=await saveRecord(db,'alice','workouts',workout);assert.equal(saved.revision,1);const loaded=(await loadState(db,'alice')).workouts[0];assert.deepEqual(loaded,saved);});
await test('Completed sets count; incomplete sets never inflate volume or PRs',async()=>{saved.exercises[0].sets[0].completed=true;saved=await saveRecord(db,'alice','workouts',saved);assert.equal(workoutVolume(saved),750);assert.equal(estimated1RM(saved.exercises[0].sets[0]),100);assert.equal(estimated1RM({weight:100,reps:1}),100);assert.equal(estimated1RM({weight:50,reps:15}),0);});
await test('Stale device revision is rejected without changing saved sets',async()=>{await assert.rejects(saveRecord(db,'alice','workouts',{...saved,revision:1,exercises:saved.exercises.map(e=>({...e,sets:e.sets.map(s=>({...s,weight:77}))}))}),/another device/);assert.equal((await loadState(db,'alice')).workouts[0].revision,2);assert.equal((await loadState(db,'alice')).workouts[0].exercises[0].sets[0].completed,true);});
await test('One active workout per account is enforced atomically',async()=>{await assert.rejects(saveRecord(db,'alice','workouts',{...workout,id:'w2',exercises:[{...workout.exercises[0],id:'we2',sets:[{...workout.exercises[0].sets[0],id:'s3'}]}]}),/UNIQUE/);assert.equal((await loadState(db,'alice')).workouts.length,1);});
await test('Data persists after closing and reopening the database',async()=>{sql.close();sql=new DatabaseSync(file);sql.exec('PRAGMA foreign_keys=ON');assert.equal((await loadState(db,'alice')).entries[0].calories,600);assert.equal((await loadState(db,'alice')).workouts[0].revision,2);});
await test('Comma-parsed decimal weights retain precision in the workout database',async()=>{const {parseNumeric}=require('../'+folder+'/numeric.js');saved.exercises[0].sets[0].weight=parseNumeric('7,375').value;saved=await saveRecord(db,'alice','workouts',saved);assert.equal((await loadState(db,'alice')).workouts[0].exercises[0].sets[0].weight,7.375);});
await test('Repeated completion submissions return the existing workout without another revision',async()=>{const request={...saved,status:'completed',finishedAt:60000};const first=await saveRecord(db,'alice','workouts',request);const retry=await saveRecord(db,'alice','workouts',request);assert.deepEqual(retry,first);assert.equal((await loadState(db,'alice')).workouts.length,1);assert.equal(workoutVolume(first),73.75);assert.equal((await loadState(db,'bob')).workouts.length,0);});
await test('Deleting workout cascades its child records but preserves other records',async()=>{await deleteRecord(db,'alice','workouts','w1');assert.equal((await loadState(db,'alice')).workouts.length,0);assert.equal(sql.prepare('SELECT count(*) AS n FROM workout_sets WHERE owner_id=?').get('alice').n,0);assert.equal((await loadState(db,'alice')).entries.length,2);});
await test('Negative amounts and invalid dates are rejected',async()=>{await assert.rejects(saveRecord(db,'alice','entries',{id:'bad1',date:'2026-02-30',meal:'Lunch',foodId:'f1',recipeId:null,quantity:100}));await assert.rejects(saveRecord(db,'alice','foods',{...food,protein:-1}));});
await test('Account-owned plan import is atomic, idempotent and preserves later edits',async()=>{
 const ex={id:'import-ex',name:'Test lift',muscle:'Back',equipment:'Cable',notes:''};
 const routine={id:'import-plan',name:'Imported plan',description:'Warm-up instructions',days:[1],exercises:[{id:'import-slot',exerciseId:ex.id,sets:3,reps:10,weight:0,rest:0,notes:'Target: 10–12 reps',rpe:null,rir:null}]};
 const payload={exercises:[ex],routines:[routine]};const id='73dfab03-67aa-4ffa-b99e-0b6a940f2267';
 assert.equal(await importTrainingPlan(db,'alice',id,payload),true);
 assert.equal((await loadState(db,'alice')).routines.find(r=>r.id===routine.id).exercises[0].notes,'Target: 10–12 reps');
 assert.equal((await loadState(db,'bob')).routines.length,0);
 await saveRecord(db,'alice','routines',{...routine,name:'My edited plan'});
 assert.equal(await importTrainingPlan(db,'alice',id,payload),false);
 assert.equal((await loadState(db,'alice')).routines.find(r=>r.id===routine.id).name,'My edited plan');
 await deleteRecord(db,'alice','routines',routine.id);await importTrainingPlan(db,'alice',id,payload);
 assert.equal((await loadState(db,'alice')).routines.some(r=>r.id===routine.id),false);
 await assert.rejects(()=>importTrainingPlan(db,'alice','83dfab03-67aa-4ffa-b99e-0b6a940f2267',{exercises:[],routines:[routine]}),/missing exercise/);
});
const habit=(date,habitId,value)=>({id:habitLogId(date,habitId),date,habitId,value});
await test('New accounts and empty state have no pretend habits or tasks',async()=>{
 const a=await loadState(db,'alice');assert.deepEqual(a.habitLogs,[]);assert.deepEqual(a.todos,[]);
 assert.deepEqual(emptyState().habitLogs,[]);assert.deepEqual(emptyState().todos,[]);
 assert.equal(HABITS.length,8);assert.equal(HABITS.find(h=>h.id==='steps').target,10000);
 const demo=sampleState('2026-10-15');assert.ok(demo.habitLogs.length>0);
 assert.ok(demo.habitLogs.every(log=>log.date<='2026-10-15'&&log.id===habitLogId(log.date,log.habitId)));
 assert.ok(demo.todos.every(todo=>new Date(todo.createdAt).toISOString().startsWith('2026-10-15')));
});
await test('Habit saves are per habit, canonical, reversible and account scoped',async()=>{
 await saveRecord(db,'alice','habitLogs',{...habit('2026-10-15','pushups',5),ownerId:'bob'});
 await saveRecord(db,'alice','habitLogs',habit('2026-10-15','pullups',3));
 await saveRecord(db,'alice','habitLogs',habit('2026-10-14','steps',11230));
 await saveRecord(db,'bob','habitLogs',habit('2026-10-15','pushups',2));
 await saveRecord(db,'alice','habitLogs',habit('2026-10-15','pushups',0));
 let logs=(await loadState(db,'alice')).habitLogs;
 assert.equal(logs.length,3);assert.equal(logs.find(log=>log.habitId==='pushups').value,0);
 assert.equal(logs.find(log=>log.habitId==='pullups').value,3);
 await saveRecord(db,'alice','habitLogs',habit('2026-10-15','pushups',8));
 logs=(await loadState(db,'alice')).habitLogs;assert.equal(logs.length,3);
 assert.equal(logs.find(log=>log.habitId==='pushups').value,8);
 assert.equal((await loadState(db,'bob')).habitLogs[0].value,2);
 await assert.rejects(saveRecord(db,'alice','habitLogs',{...habit('2026-10-15','pushups',5),id:'duplicate'}));
 assert.throws(()=>sql.prepare('INSERT INTO habit_logs(owner_id,id,date,habit_id,value) VALUES(?,?,?,?,?)').run('alice','duplicate','2026-10-15','pushups',5),/CHECK|UNIQUE/);
});
await test('Habit validation rejects invalid dates, IDs, negative, fractional and non-binary values',async()=>{
 for(const input of [habit('2026-02-30','pushups',5),habit('2026-10-15','pushups',-1),habit('2026-10-15','pullups',2.5),habit('2026-10-15','pushups',1001),habit('2026-10-15','steps',100001),habit('2026-10-15','steps',Infinity),habit('2026-10-15','supplements_am',2),habit('2026-10-15','supplements_pm',0.5),habit('2026-10-15','healthy_eating',2),habit('2026-10-15','unknown',1)])await assert.rejects(saveRecord(db,'alice','habitLogs',input));
 for(const habitId of ['supplements_am','supplements_pm','healthy_eating','prayer_am','prayer_pm']){
  await assert.rejects(saveRecord(db,'alice','habitLogs',habit('2026-10-15',habitId,2)));
  await saveRecord(db,'alice','habitLogs',habit('2026-10-15',habitId,1));
  await saveRecord(db,'alice','habitLogs',habit('2026-10-15',habitId,0));
  assert.equal((await loadState(db,'alice')).habitLogs.find(log=>log.habitId===habitId).value,0);
 }
});
await test('To-dos trim text, round-trip, edit and toggle independently for each account',async()=>{
 const todo={id:'shared-todo',text:'  Prepare lunch  ',completed:false,createdAt:1792051200000};
 assert.equal((await saveRecord(db,'alice','todos',{...todo,ownerId:'bob'})).text,'Prepare lunch');
 await saveRecord(db,'bob','todos',{...todo,text:'Bob task'});
 await saveRecord(db,'alice','todos',{...todo,text:'Prepare lunch and water',completed:true});
 let a=(await loadState(db,'alice')).todos[0];assert.equal(a.completed,true);assert.equal(a.text,'Prepare lunch and water');
 assert.equal((await loadState(db,'bob')).todos[0].text,'Bob task');
 await saveRecord(db,'alice','todos',{...a,completed:false});
 a=(await loadState(db,'alice')).todos[0];assert.equal(a.completed,false);assert.equal(a.createdAt,todo.createdAt);
 for(const invalid of [{text:'   '},{text:'x'.repeat(501)},{completed:1},{createdAt:-1},{createdAt:1.5},{id:'bad/id'}])await assert.rejects(saveRecord(db,'alice','todos',{...todo,...invalid}));
});
await test('Habits and to-dos persist through a database restart',async()=>{
 const before=await loadState(db,'alice');sql.close();sql=new DatabaseSync(file);sql.exec('PRAGMA foreign_keys=ON');
 const after=await loadState(db,'alice');assert.deepEqual(after.habitLogs,before.habitLogs);assert.deepEqual(after.todos,before.todos);
 assert.equal(after.habitLogs.find(log=>log.habitId==='steps').value,11230);
});
await test('Habit and to-do deletes cannot remove another account records',async()=>{
 await assert.rejects(deleteRecord(db,'bob','habitLogs',habitLogId('2026-10-14','steps')),/not found/);
 await saveRecord(db,'alice','todos',{id:'alice-only',text:'Only Alice',completed:false,createdAt:1792051200000});
 await assert.rejects(deleteRecord(db,'bob','todos','alice-only'),/not found/);
 await deleteRecord(db,'alice','todos','shared-todo');await deleteRecord(db,'alice','habitLogs',habitLogId('2026-10-15','pushups'));
 assert.equal((await loadState(db,'bob')).todos.find(todo=>todo.id==='shared-todo').text,'Bob task');
 assert.equal((await loadState(db,'bob')).habitLogs.find(log=>log.habitId==='pushups').value,2);
 assert.equal((await loadState(db,'alice')).todos.some(todo=>todo.id==='shared-todo'),false);
 assert.equal((await loadState(db,'alice')).habitLogs.some(log=>log.habitId==='pushups'),false);
 assert.equal((await loadState(db,'alice')).habitLogs.find(log=>log.habitId==='pullups').value,3);
});
await test('Habit graphs preserve gaps, zero values, targets and streak boundaries',async()=>{
 const logs=[habit('2026-10-12','steps',10000),habit('2026-10-13','steps',14000),habit('2026-10-15','steps',0),habit('2026-10-15','pushups',5)];
 const points=habitSeries(logs,'steps','2026-10-15',4);
 assert.deepEqual(points.map(point=>point.value),[10000,14000,null,0]);
 assert.deepEqual(points.map(point=>point.completed),[true,true,null,false]);
 assert.ok(points.every(point=>point.target===10000));
 assert.deepEqual(habitProgress(logs,'2026-10-15'),{completed:1,logged:2,total:8,percent:13});
 assert.deepEqual(habitProgress(logs,'2026-10-14'),{completed:0,logged:0,total:8,percent:0});
 assert.equal(habitStreak(logs,'steps','2026-10-14'),2);assert.equal(habitStreak(logs,'steps','2026-10-15'),0);
 assert.equal(habitStreak([habit('2026-12-31','pushups',5),habit('2027-01-01','pushups',7)],'pushups','2027-01-01'),2);
});

const {eventOnDate,studySeries,studyStats,elapsedFocus,focusSession}=require('../'+folder+'/academics.js');
const task={id:'task-test',title:'  Review state feedback  ',subject:'Control',dueDate:'2026-10-26',priority:'High',completed:false,createdAt:1};
const event={id:'event-test',title:'Lecture',subject:'Control',date:'2026-10-24',startTime:'09:00',endTime:'10:30',repeat:'weekly',repeatUntil:'2026-11-07',kind:'Lecture',notes:''};
const session={id:'session-test',date:'2026-10-24',subject:'Control',topic:'State feedback',seconds:1500,startedAt:1792832400000,finishedAt:1792833900000,source:'timer'};
await test('Academic tasks, recurring events and study sessions are owner scoped and round-trip',async()=>{
 for(const [collection,record] of [['academicTasks',task],['studyEvents',event],['studySessions',session]]){
  const saved=await saveRecord(db,'alice',collection,record);assert.equal((await loadState(db,'alice'))[collection].length,1);assert.equal((await loadState(db,'bob'))[collection].length,0);
  await assert.rejects(deleteRecord(db,'bob',collection,record.id),/not found/);
 }
 assert.equal((await loadState(db,'alice')).academicTasks[0].title,'Review state feedback');
 await saveRecord(db,'alice','academicTasks',{...task,completed:true});assert.equal((await loadState(db,'alice')).academicTasks[0].completed,true);
});
await test('Retrying a completed study save cannot duplicate its session or totals',async()=>{await saveRecord(db,'alice','studySessions',session);assert.equal((await loadState(db,'alice')).studySessions.length,1);});
await test('Academic validation rejects impossible dates, durations and overnight events',async()=>{
 await assert.rejects(saveRecord(db,'alice','academicTasks',{...task,dueDate:'2026-02-30'}));
 await assert.rejects(saveRecord(db,'alice','studyEvents',{...event,endTime:'08:00'}));
 await assert.rejects(saveRecord(db,'alice','studyEvents',{...event,repeatUntil:'2026-10-01'}));
 await assert.rejects(saveRecord(db,'alice','studySessions',{...session,seconds:1600}));
 await assert.rejects(saveRecord(db,'alice','studySessions',{...session,seconds:-1}));
});
await test('Weekly recurrence respects first date, end date and calendar days across DST',async()=>{
 assert.equal(eventOnDate(event,'2026-10-17'),false);assert.equal(eventOnDate(event,'2026-10-24'),true);assert.equal(eventOnDate(event,'2026-10-31'),true);assert.equal(eventOnDate(event,'2026-11-07'),true);assert.equal(eventOnDate(event,'2026-11-14'),false);assert.equal(eventOnDate(event,'2026-10-25'),false);
});
await test('Study graphs total actual seconds, fill zero days, and handle year-boundary streaks',async()=>{
 const records=[{...session,date:'2026-12-31',seconds:60},{...session,id:'s2',date:'2027-01-01',seconds:120}];
 assert.deepEqual(studySeries(records,'2027-01-02',3).map(d=>d.minutes),[1,2,0]);assert.equal(studyStats(records,'2027-01-02').streak,2);assert.equal(studyStats(records,'2027-01-02').week,180);
});
await test('Timer derives elapsed time from timestamps, freezes pauses and caps background elapsed time',async()=>{
 const d={id:'timer-test',subject:'Control',topic:'Exercises',duration:1500,elapsed:60,anchor:100000,startedAt:10000,mode:'focus',status:'running'};
 assert.equal(elapsedFocus(d,160000),120);assert.equal(elapsedFocus({...d,status:'paused',anchor:null},9999999),60);assert.equal(elapsedFocus(d,9999999),1500);assert.equal(elapsedFocus(JSON.parse(JSON.stringify(d)),160000),120);
 assert.equal(focusSession({...d,mode:'break'},160000,'Europe/Rome'),null);assert.equal(focusSession(d,160000,'Europe/Rome').seconds,120);
 assert.equal(focusSession({...d,status:'complete',elapsed:120,anchor:null,endedAt:160000},9999999,'Europe/Rome').finishedAt,160000);
});
await test('New accounts have empty academic history; new records persist after database reopen',async()=>{
 assert.equal(emptyState().studySessions.length,0);assert.equal(emptyState().studyEvents.length,0);assert.equal(emptyState().academicTasks.length,0);
 sql.close();sql=new DatabaseSync(file);sql.exec('PRAGMA foreign_keys=ON');const state=await loadState(db,'alice');assert.equal(state.studySessions[0].topic,'State feedback');assert.equal(state.studyEvents[0].repeat,'weekly');assert.equal(state.academicTasks[0].completed,true);
 await deleteRecord(db,'alice','studySessions',session.id);assert.equal((await loadState(db,'alice')).studySessions.length,0);assert.equal((await loadState(db,'alice')).studyEvents.length,1);
});

await test('Quote is saved per account and survives a database reopen',async()=>{
 const before=(await loadState(db,'alice')).targets;
 await saveRecord(db,'alice','targets',{...before,quote:'Keep showing up.'});
 sql.close();sql=new DatabaseSync(file);sql.exec('PRAGMA foreign_keys=ON');
 assert.equal((await loadState(db,'alice')).targets.quote,'Keep showing up.');
 assert.notEqual((await loadState(db,'bob')).targets.quote,'Keep showing up.');
 await saveRecord(db,'alice','targets',{...before,quote:''});
 assert.equal((await loadState(db,'alice')).targets.quote,'');
 await assert.rejects(saveRecord(db,'alice','targets',{...before,quote:'x'.repeat(301)}));
});
await test('Treadmill defaults on routines, persists completion, and never adds strength volume',async()=>{
 const routine={id:'cardio-plan',name:'Upper 1',description:'',days:[1,2,4,5],exercises:[{id:'cp-e',exerciseId:'bench',sets:3,reps:10,weight:10,rest:90,notes:'',rpe:null,rir:null}]};
 const plan=await saveRecord(db,'alice','routines',routine);assert.equal(plan.cardioMinutes,30);
 let w=await saveRecord(db,'alice','workouts',{...workout,id:'cardio-w',cardioMinutes:plan.cardioMinutes,cardioCompleted:false});
 w=await saveRecord(db,'alice','workouts',{...w,cardioCompleted:true});
 const loaded=(await loadState(db,'alice')).workouts.find(x=>x.id===w.id);
 assert.equal(loaded.cardioMinutes,30);assert.equal(loaded.cardioCompleted,true);assert.equal(workoutVolume(loaded),0);
 const toggled=await saveRecord(db,'alice','workouts',{...loaded,cardioCompleted:false});
 assert.equal((await loadState(db,'alice')).workouts.find(x=>x.id===w.id).cardioCompleted,false);
 assert.equal((await loadState(db,'bob')).workouts.length,0);
 await saveRecord(db,'alice','routines',{...plan,cardioMinutes:0});assert.equal((await loadState(db,'alice')).routines.find(x=>x.id===plan.id).cardioMinutes,0);
});
await test('Micronutrients scale from labels, retain historical snapshots and preserve unknown values',async()=>{
 const enriched={...food,id:'micros-food',micronutrients:{calcium:120,iron:2,vitaminD:0}};
 await saveRecord(db,'alice','foods',enriched);
 assert.equal((await loadState(db,'alice')).foods.find(x=>x.id===enriched.id).micronutrients.calcium,120);
 const input={id:'micros-entry',date:'2026-10-28',meal:'Breakfast',foodId:enriched.id,recipeId:null,quantity:50};
 const entry=await saveRecord(db,'alice','entries',input);
 assert.equal(entry.micronutrients.calcium,60);assert.equal(entry.micronutrients.vitaminD,0);assert.equal(entry.micronutrients.potassium,null);
 await saveRecord(db,'alice','foods',{...enriched,micronutrients:{calcium:999}});
 const edited=await saveRecord(db,'alice','entries',{...input,quantity:100});assert.equal(edited.micronutrients.calcium,120);
 assert.equal(sumNutrients([entry,edited]).micronutrients.calcium,180);
 assert.equal(sumNutrients([entry,food]).micronutrients.calcium,null);
 await assert.rejects(saveRecord(db,'alice','foods',{...food,micronutrients:{iron:-1}}));
});

const {moveCalendarEvent,layoutDay}=require('../'+folder+'/calendar.js');
await test('Drag preserves duration, weekly history offset and bounds at midnight',async()=>{
 const moved=moveCalendarEvent(event,'2026-10-31','2026-11-02',600);
 assert.equal(moved.date,'2026-10-26');assert.equal(moved.repeatUntil,'2026-11-09');assert.equal(moved.startTime,'10:00');assert.equal(moved.endTime,'11:30');
 const late=moveCalendarEvent(event,event.date,event.date,1430);assert.equal(late.endTime,'24:00');assert.equal(late.startTime,'22:30');
 assert.equal(moveCalendarEvent(event,event.date,'2026-10-25').date,'2026-10-25');
});
await test('Overlap layout allocates separate columns and reuses free columns',async()=>{
 const make=(id,startTime,endTime)=>({...event,id,startTime,endTime,repeat:'none'});
 const items=layoutDay([make('a','09:00','11:00'),make('b','09:30','10:00'),make('c','10:00','10:30'),make('d','12:00','13:00')],event.date);
 assert.equal(items[0].columns,2);assert.equal(items[1].column,1);assert.equal(items[2].column,1);assert.equal(items[3].columns,1);
});
await test('Calendar colours reject invalid payloads and default for existing records',async()=>{
 await assert.rejects(saveRecord(db,'alice','studyEvents',{...event,color:'javascript:bad'}));
 assert.equal((await saveRecord(db,'alice','studyEvents',event)).color,'');
});


const {accountProfile,syncProfileImport}=require('../'+folder+'/profile-imports.js');
await test('Profile import fills the dashboard once, keeps nutrition targets and isolates accounts',async()=>{
 await initialize(db,'profile-user','profile@example.test');
 const user={id:'profile-user',email:'profile@example.test',metadata:{full_name:'Profile tester',fitness_profile:{age:24,sex:'female',height_cm:150,current_weight_kg:54,goal_weight_kg:50,workouts_per_week:3,recorded_on:'2026-11-04',owner_id:'bob'}}};
 assert.equal(accountProfile(user).profile.owner_id,undefined);
 assert.equal(await syncProfileImport(db,user),true);
 let data=await loadState(db,user.id);
 assert.equal(data.targets.weight,50);assert.equal(data.targets.weeklyWorkouts,3);assert.equal(data.targets.calories,2200);
 assert.equal(data.measurements.length,1);assert.equal(data.measurements[0].weight,54);assert.equal(data.measurements[0].date,'2026-11-04');
 assert.equal((await loadState(db,'bob')).targets.weight,null);
 await saveRecord(db,user.id,'targets',{...data.targets,weight:51,weeklyWorkouts:2});
 await deleteRecord(db,user.id,'measurements',data.measurements[0].id);
 assert.equal(await syncProfileImport(db,user),false);
 data=await loadState(db,user.id);assert.equal(data.measurements.length,0);assert.equal(data.targets.weight,51);assert.equal(data.targets.weeklyWorkouts,2);
});
await test('Profile sync ignores invalid metadata and never invents or overwrites a weight measurement',async()=>{
 await initialize(db,'profile-other','other@example.test');
 const user={id:'profile-other',email:'other@example.test',metadata:{fitness_profile:{current_weight_kg:54,recorded_on:'2026-11-04'}}};
 const existing={id:'existing-weight',date:'2026-11-04',weight:55,bodyFat:null,waist:null,chest:null,arms:null,thighs:null,hips:null,notes:'User entry'};
 await saveRecord(db,user.id,'measurements',existing);await syncProfileImport(db,user);
 assert.deepEqual((await loadState(db,user.id)).measurements,[existing]);
 assert.equal(accountProfile({...user,metadata:{fitness_profile:{current_weight_kg:-2}}}).profile,null);
 assert.equal(await syncProfileImport(db,{...user,id:'invalid-profile',metadata:{fitness_profile:{recorded_on:'2026-02-30'}}}),false);
 await initialize(db,'undated-profile','undated@example.test');
 await syncProfileImport(db,{...user,id:'undated-profile',metadata:{fitness_profile:{current_weight_kg:54}}});
 assert.equal((await loadState(db,'undated-profile')).measurements.length,0);
});

await test('Nutrition revisions apply after profile import and preserve subsequent dashboard edits',async()=>{
 const user={id:'profile-user',email:'profile@example.test',metadata:{fitness_profile:{nutrition_target:{revision:'test-1200',calories:1200,protein:100,carbs:110,fat:40,fiber:25}}}};
 await syncProfileImport(db,user);let state=await loadState(db,user.id);
 assert.equal(state.targets.calories,1200);assert.equal(state.targets.protein,100);assert.equal(state.targets.carbs,110);assert.equal(state.targets.fat,40);assert.equal(state.targets.weight,51);
 assert.equal((await loadState(db,'bob')).targets.calories,2200);
 await saveRecord(db,user.id,'targets',{...state.targets,calories:1450});await syncProfileImport(db,user);
 assert.equal((await loadState(db,user.id)).targets.calories,1450);
});







await test('Extended calendar and treadmill fields persist and remain account scoped',async()=>{
const base=(await loadState(db,'alice')).studyEvents[0]||{id:'new-event',title:'Night study',subject:'Other',date:'2026-11-13',startTime:'23:00',endTime:'01:00',kind:'Study',repeat:'none',repeatUntil:'',notes:'',color:''};
const event={...base,id:'glass-night-test',repeat:'none',repeatUntil:'',date:'2026-11-13',endDate:'2026-11-14',startTime:'23:00',endTime:'01:00',location:'Test room',reminderMinutes:10};
await saveRecord(db,'alice','studyEvents',event);const loaded=(await loadState(db,'alice')).studyEvents.find(e=>e.id===event.id);assert.equal(loaded.endDate,event.endDate);assert.equal(loaded.location,'Test room');assert.equal(loaded.reminderMinutes,10);assert.equal((await loadState(db,'bob')).studyEvents.some(e=>e.id===event.id),false);
const routine={id:'glass-routine-test',name:'Test treadmill',description:'',days:[1],exercises:[{id:'glass-slot',exerciseId:(await loadState(db,'alice')).exercises[0].id,sets:3,reps:10,weight:10,rest:90,notes:'',rpe:null,rir:null}],cardioMinutes:30,cardioIncline:8.5,cardioSpeed:4.5};await saveRecord(db,'alice','routines',routine);const r=(await loadState(db,'alice')).routines.find(r=>r.id===routine.id);assert.equal(r.cardioIncline,8.5);assert.equal(r.cardioSpeed,4.5);
await assert.rejects(saveRecord(db,'alice','studyEvents',{...event,endDate:'2026-11-12'}));
});
await test('Dark glass preferences and task status survive reload and preserve owners',async()=>{
 const before=await loadState(db,'alice');
 await saveRecord(db,'alice','targets',{...before.targets,theme:'system'});
 assert.equal((await loadState(db,'alice')).targets.theme,'system');
 assert.notEqual((await loadState(db,'bob')).targets.theme,'system');
 const task={id:'dark-task-test',title:'Regression task',subject:'Electronics',dueDate:'2026-11-14',priority:'High',completed:false,inProgress:true,createdAt:Date.now()};
 await saveRecord(db,'alice','academicTasks',task);
 let loaded=await loadState(db,'alice');assert.equal(loaded.academicTasks.find(t=>t.id===task.id).inProgress,true);
 assert.equal((await loadState(db,'bob')).academicTasks.some(t=>t.id===task.id),false);
 await saveRecord(db,'alice','academicTasks',{...task,completed:true,dueDate:'2026-11-20',priority:'Low'});
 loaded=await loadState(db,'alice');assert.equal(loaded.academicTasks.find(t=>t.id===task.id).dueDate,'2026-11-20');
 assert.deepEqual(loaded.measurements,before.measurements);assert.deepEqual(loaded.workouts,before.workouts);
 await deleteRecord(db,'alice','academicTasks',task.id);assert.equal((await loadState(db,'alice')).academicTasks.some(t=>t.id===task.id),false);
 await assert.rejects(saveRecord(db,'alice','targets',{...before.targets,theme:'invalid'}));
});


await test('Calendar event at midnight retains its duration after a move',async()=>{
 const block={...event,id:'synthetic-late-event',startTime:'23:00',endTime:'24:00',repeat:'none'};
 assert.equal((await saveRecord(db,'alice','studyEvents',block)).endTime,'24:00');
 assert.equal(moveCalendarEvent(block,block.date,block.date,9*60).endTime,'10:00');
 assert.equal(layoutDay([block],block.date)[0].columns,1);
 await assert.rejects(saveRecord(db,'alice','studyEvents',{...block,startTime:'24:00'}));
});
sql.close();console.log(`${count} data integrity checks passed.`);
