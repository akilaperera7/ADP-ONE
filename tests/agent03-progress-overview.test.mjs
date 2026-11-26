import {test} from 'node:test';
import assert from 'node:assert/strict';
import {countProgressRecords,progressTrendPercent} from '../lib/fitness/training-progress.ts';
const point=(date,e1rm)=>({date,e1rm});
test('record count uses earlier baseline, ignores ties and future sessions, counts per exercise',()=>{
 assert.equal(countProgressRecords([
  [point('2026-10-30',100),point('2026-11-01',90),point('2026-11-02',100),point('2026-11-05',110),point('2026-12-01',120)],
  [point('2026-11-01',20),point('2026-11-02',25)],
  []
 ],'2026-11-01','2026-11-30'),3);
});
test('unknown record and strength trend are not fabricated',()=>{
 assert.equal(countProgressRecords([[point('2026-11-01',0),point('2026-11-02',NaN)]],'2026-11-01','2026-11-30'),0);
 assert.equal(progressTrendPercent([]),null);assert.equal(progressTrendPercent([100]),null);
 assert.equal(progressTrendPercent([0,NaN,100]),null);
});
test('strength change can increase, decrease or stay level',()=>{
 assert.equal(progressTrendPercent([100,120]),20);
 assert.equal(progressTrendPercent([100,90]),-10);
 assert.equal(progressTrendPercent([100,100]),0);
});
