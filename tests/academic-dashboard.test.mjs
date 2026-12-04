import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import ts from 'typescript';
const root=mkdtempSync(join(tmpdir(),'adp-academic-'));
writeFileSync(join(root,'package.json'),'{"type":"commonjs"}');
for(const name of ['model','academic-dashboard'])writeFileSync(join(root,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(join(root,'index.js'));
const {academicPerformance,diffAcademicDays}=require('./academic-dashboard.js');
const session=(date,hours)=>({date,seconds:hours*3600});
test('weekly comparison uses the same elapsed weekdays and marks future days',()=>{
 const summary=academicPerformance([session('2026-11-23',2),session('2026-11-24',1),session('2026-11-29',8),session('2026-11-30',3),session('2026-12-01',2),session('2026-12-02',8)],'2026-12-01','Week');
 assert.equal(summary.total,18000);assert.equal(summary.previous,10800);
 assert.equal(summary.today,7200);assert.equal(summary.yesterday,10800);
 assert.equal(summary.bars[2].future,true);assert.equal(summary.bars[6].previous,28800);
});
test('month comparison clips mismatched month lengths and preserves week ranges',()=>{
 const summary=academicPerformance([session('2024-02-29',2),session('2024-03-01',1),session('2024-03-31',4)],'2024-03-31','Month');
 assert.equal(summary.total,18000);assert.equal(summary.previous,7200);
 assert.equal(summary.bars.at(-1).label,'29–31');assert.equal(summary.bars.at(-1).previous,7200);
});
test('today and yesterday remain separate across year boundary and zero values stay zero',()=>{
 const summary=academicPerformance([session('2025-12-31',1)],'2026-01-01','Today');
 assert.equal(summary.total,0);assert.equal(summary.previous,3600);assert.equal(summary.bars.length,2);
 assert.equal(diffAcademicDays('2026-01-01','2025-12-31'),1);
});
test.after(()=>rmSync(root,{recursive:true,force:true}));
