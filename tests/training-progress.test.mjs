import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exactRepLoads,muscleSetCounts} from '../lib/fitness/training-progress.ts';
const exercises=[{id:'a',muscle:'Core'},{id:'b',muscle:'Chest'}];
const entry=(exerciseId,...completed)=>({exerciseId,sets:completed.map(completed=>({completed}))});
const workout=(date,status,...exercises)=>({date,status,exercises});
test('inclusive dates and completed sessions and sets only',()=>{
 const records=[workout('2026-11-01','completed',entry('a',true,false)),workout('2026-11-25','completed',entry('a',true,true)),workout('2026-11-26','completed',entry('a',true)),workout('2026-11-02','active',entry('a',true))];
 assert.deepEqual(muscleSetCounts(records,exercises,'2026-11-01','2026-11-25'),{Core:3});
});
test('zero completed sets do not create misleading categories',()=>assert.deepEqual(muscleSetCounts([workout('2026-11-01','completed',entry('b',false))],exercises,'2026-11-01','2026-11-25'),{}));
test('deleted exercises retain completed workload as Other',()=>assert.deepEqual(muscleSetCounts([workout('2026-11-01','completed',entry('deleted',true))],exercises,'2026-11-01','2026-11-25'),{Other:1}));

test('exact rep loads use confirmed variant and weight semantics without blending rep counts',()=>{
 const bench={id:'a',name:'Bench press',equipment:'Barbell',notes:''};
 const make=(id,date,exerciseId,weight,reps,status='completed',notes='')=>({id,date,status,startedAt:Date.parse(date),exercises:[
   {exerciseId,notes,sets:[{weight,reps,completed:true}]},
 ]});
 const rows=[
   make('first','2026-11-01','a',57.5,8),make('intervening','2026-11-02','a',62.5,5),
   make('latest','2026-11-03','a',60,8),make('other','2026-11-03','b',100,8),
   make('active','2026-11-04','a',100,8,'active'),make('assisted','2026-11-04','a',90,8,'completed','Band assisted'),
 ];
 assert.deepEqual(exactRepLoads(rows,bench,'2026-11-01','2026-11-04').filter(point=>point.reps===8).map(point=>point.weight),[57.5,60]);
 assert.deepEqual(exactRepLoads(rows,{...bench,equipment:'Unknown'},'2026-11-01','2026-11-04'),[]);
});
