import {test} from 'node:test';
import assert from 'node:assert/strict';
import {habitProgress,HABITS} from '../lib/fitness/model.ts';
test('only active known habits count as logged',()=>{const custom=[{id:'custom-a',label:'Read',period:'Evening',target:1,unit:'times',startDate:'2026-11-26'}];const logs=[{habitId:'custom-a',date:'2026-11-25',value:1},{habitId:'unknown',date:'2026-11-25',value:1},{habitId:'custom-a',date:'2026-11-26',value:1}];assert.equal(habitProgress(logs,'2026-11-25',custom).logged,0);assert.equal(habitProgress(logs,'2026-11-26',custom).logged,1);assert.equal(habitProgress(logs,'2026-11-26',custom).total,HABITS.length+1);});
import {habitSeries,habitStreak,dayKey} from '../lib/fitness/model.ts';
test('custom consistency excludes days before creation, retains zero, partial and missing logs',()=>{
 const custom=[{id:'custom-read',label:'Read',period:'Evening',target:10,unit:'pages',startDate:'2026-11-24'}];
 const logs=[{habitId:'custom-read',date:'2026-11-23',value:10},{habitId:'custom-read',date:'2026-11-24',value:10},{habitId:'custom-read',date:'2026-11-25',value:5},{habitId:'custom-read',date:'2026-11-26',value:0}];
 const points=habitSeries(logs,'custom-read','2026-11-27',5,custom);
 assert.deepEqual(points.map(p=>[p.active,p.value,p.completed]),[[false,null,null],[true,10,true],[true,5,false],[true,0,false],[true,null,null]]);
 assert.equal(points.filter(p=>p.active).length,4);assert.equal(points.filter(p=>p.completed).length,1);
 assert.equal(habitStreak(logs,'custom-read','2026-11-24',custom),1);assert.equal(habitStreak(logs,'custom-read','2026-11-26',custom),0);
 assert.equal(habitProgress(logs,'2026-11-25',custom).logged,1);assert.equal(habitProgress(logs,'2026-11-25',custom).completed,0);
 assert.equal(habitStreak(logs,'custom-deleted','2026-11-26',custom),0);assert.equal(habitSeries(logs,'custom-deleted','2026-11-26',1,custom)[0].active,false);
});
test('profile day keys differ at midnight; independent log sets stay independent',()=>{
 const instant=new Date('2026-11-25T23:30:00Z');assert.equal(dayKey(instant,'Europe/Rome'),'2026-11-26');assert.equal(dayKey(instant,'UTC'),'2026-11-25');
 const first=[{habitId:'steps',date:'2026-11-26',value:10000}];assert.equal(habitProgress(first,'2026-11-26').completed,1);assert.equal(habitProgress([],'2026-11-26').completed,0);
});
