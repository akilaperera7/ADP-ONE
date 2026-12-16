import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {readFileSync,writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const dir=mkdtempSync(join(tmpdir(),'adp-journey-'));after(()=>rmSync(dir,{recursive:true,force:true}));
writeFileSync(join(dir,'package.json'),' {"type":"commonjs"}');
for(const name of ['model','nutrition-draft','nutrition-entry','nutrition-period','workout-journey','workout-history'])writeFileSync(join(dir,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(join(dir,'test.cjs'));
const {workoutJournalKey,recoverableWorkout,createWorkoutDraft}=require('./workout-journey.js');
const {filterWorkoutHistory}=require('./workout-history.js');
const {diaryEntryNutrients,recentSavedFoodPortions}=require('./nutrition-entry.js');
const {nutritionPeriod,summarizeNutritionPeriod}=require('./nutrition-period.js');
const {sumNutrients,workoutVolume}=require('./model.js');
const food={id:'food-a',name:'Synthetic dry rice',unit:'g',calories:200,protein:20,carbs:10,fat:8,fiber:2,sugar:null,sodium:100,micronutrients:{iron:2}};
const recipe={id:'recipe-a',name:'Synthetic recipe',portions:4,ingredients:[{foodId:food.id,quantity:400}],notes:'Synthetic yield'};
const date='2026-11-26',daily=nutritionPeriod(date,1,'');
const entry=(id,quantity,source,meal='Lunch')=>({...diaryEntryNutrients(null,quantity,source==='food'?food:undefined,source==='recipe'?recipe:undefined,[food]),id,date,meal,foodId:source==='food'?food.id:null,recipeId:source==='recipe'?recipe.id:null,quantity,unit:source==='food'?'g':'portion'});
test('food and recipe save, historical edit, meal movement, delete and totals using the actual UI calculation',()=>{
 const a=entry('a',100,'food'),b=entry('b',1,'recipe');let diary=[a,b];
 assert.equal(summarizeNutritionPeriod(diary,daily).total.calories,400);
 const changed={...recipe,portions:2};const changedFood={...food,calories:500};
 assert.equal(diaryEntryNutrients(null,1,undefined,changed,[changedFood]).calories,1000);
 const edited={...b,...diaryEntryNutrients(b,1.5,undefined,changed,[changedFood]),quantity:1.5,meal:'Dinner'};diary=diary.map(e=>e.id===edited.id?edited:e);
 assert.equal(edited.calories,300);assert.equal(edited.protein,30);assert.equal(edited.micronutrients.iron,3);assert.equal(edited.sugar,null);
 assert.equal(sumNutrients(diary.filter(e=>e.meal==='Lunch')).calories,200);assert.equal(sumNutrients(diary.filter(e=>e.meal==='Dinner')).calories,300);
 assert.equal(summarizeNutritionPeriod(diary,daily).total.calories,500);
 assert.equal(diaryEntryNutrients(edited,2,undefined,undefined,[]).calories,400);
 diary=diary.filter(e=>e.id!==edited.id);assert.equal(summarizeNutritionPeriod(diary,daily).total.calories,200);assert.equal(recipe.portions,4);assert.equal(food.calories,200);
});
test('account journal namespaces and recoverable workout selection do not expose another scope',()=>{
 const a=workoutJournalKey(true,false,'owner-a'),b=workoutJournalKey(true,false,'owner-b'),preview=workoutJournalKey(true,true,'owner-a');
 assert.notEqual(a,b);assert.notEqual(a,preview);assert.equal(workoutJournalKey(false,false,'owner-a'),null);assert.equal(workoutJournalKey(true,false,undefined),null);
 const local={id:'w-a',status:'active'};const map=new Map([[a,{workout:local,dirty:true,pending:null}]]);
 assert.equal(recoverableWorkout(map.get(a),[]),local);assert.equal(recoverableWorkout(map.get(b),[]),undefined);assert.equal(recoverableWorkout(map.get(preview),[]),undefined);
 const finish={...local,status:'completed'};assert.equal(recoverableWorkout({workout:finish,dirty:true,pending:finish},[finish]),finish);
 assert.equal(recoverableWorkout({workout:finish,dirty:false,pending:null},[finish]),undefined);
 assert.equal(recoverableWorkout(null,[finish,local]),local);
});
test('new routine draft starts revision zero, owns distinct IDs and completed-only history',()=>{
 const routine={id:'r',name:'Synthetic',cardioMinutes:0,exercises:[{exerciseId:'bench',sets:2,reps:10,weight:10,rest:60,notes:''}]};
 const data={targets:{timezone:'Europe/Rome'},workouts:[]};const w=createWorkoutDraft(data,routine,Date.parse('2026-11-26T09:00:00Z'));
 assert.equal(w.revision,0);assert.equal(w.date,date);assert.equal(w.status,'active');assert.equal(w.templateId,'r');assert.equal(w.exercises[0].sets.length,2);assert.notEqual(w.exercises[0].sets[0].id,w.exercises[0].sets[1].id);assert.equal(filterWorkoutHistory([w],'','').length,0);
 w.exercises[0].sets[0].completed=true;const done={...w,status:'completed',finishedAt:w.startedAt+1000};assert.equal(workoutVolume(done),100);assert.deepEqual(filterWorkoutHistory([done],'','r').map(x=>x.id),[w.id]);
});

test('recent portions require matching nutrition, unit and saved identity',()=>{
 const candidate={...entry('recent',175,'food'),name:food.name,brand:food.brand,source:food.source,confidence:food.confidence};
 const stale={...candidate,id:'stale',calories:candidate.calories+10,date:'2026-11-27'};
 assert.deepEqual(recentSavedFoodPortions([stale,candidate],[food],'2026-11-27'),[{food,quantity:175}]);
 assert.deepEqual(recentSavedFoodPortions([candidate],[{...food,calories:300}],date),[]);
 assert.deepEqual(recentSavedFoodPortions([{...candidate,unit:'ml'}],[food],date),[]);
 assert.deepEqual(recentSavedFoodPortions([candidate],[food],'2026-11-25'),[]);
});
