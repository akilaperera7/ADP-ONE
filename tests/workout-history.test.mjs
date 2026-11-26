import assert from 'node:assert/strict';
import {test} from 'node:test';
import {filterWorkoutHistory} from '../lib/fitness/workout-history.ts';
const records=[{id:'a',name:'Push',templateId:'one',status:'completed',startedAt:1},{id:'b',name:'Push',templateId:'two',status:'completed',startedAt:2},{id:'c',name:'Push',templateId:'one',status:'active',startedAt:3},{id:'d',name:'Pull',templateId:null,status:'completed',startedAt:4}];
test('history excludes active workouts and preserves source order',()=>{assert.deepEqual(filterWorkoutHistory(records,'','').map(w=>w.id),['d','b','a']);assert.equal(records[0].id,'a');});
test('routine identity distinguishes identical names',()=>assert.deepEqual(filterWorkoutHistory(records,' PUSH ','one').map(w=>w.id),['a']));
test('deleted routines remain searchable and missing filters return empty',()=>{assert.equal(filterWorkoutHistory(records,'pull','')[0].id,'d');assert.deepEqual(filterWorkoutHistory(records,'','missing'),[]);});
