import {test} from 'node:test';
import assert from 'node:assert/strict';
import {muscleSetCounts} from '../lib/fitness/training-progress.ts';
const exercises=[{id:'a',muscle:'Core'},{id:'b',muscle:'Chest'}];
const entry=(exerciseId,...completed)=>({exerciseId,sets:completed.map(completed=>({completed}))});
const workout=(date,status,...exercises)=>({date,status,exercises});
test('inclusive dates and completed sessions and sets only',()=>{
 const records=[workout('2026-11-01','completed',entry('a',true,false)),workout('2026-11-25','completed',entry('a',true,true)),workout('2026-11-26','completed',entry('a',true)),workout('2026-11-02','active',entry('a',true))];
 assert.deepEqual(muscleSetCounts(records,exercises,'2026-11-01','2026-11-25'),{Core:3});
});
test('zero completed sets do not create misleading categories',()=>assert.deepEqual(muscleSetCounts([workout('2026-11-01','completed',entry('b',false))],exercises,'2026-11-01','2026-11-25'),{}));
test('deleted exercises retain completed workload as Other',()=>assert.deepEqual(muscleSetCounts([workout('2026-11-01','completed',entry('deleted',true))],exercises,'2026-11-01','2026-11-25'),{Other:1}));
