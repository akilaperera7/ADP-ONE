import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const folder=mkdtempSync(join(tmpdir(),'adp-final-02-'));
after(()=>rmSync(folder,{recursive:true,force:true}));
writeFileSync(join(folder,'package.json'),'{"type":"commonjs"}');
for(const name of ['model','academics'])writeFileSync(join(folder,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(join(folder,'test.cjs'));
const {newFocus,elapsedFocus,focusSession,studyStats,durationLabel}=require('./academics.js');
const now=Date.parse('2026-11-27T10:00:00Z');
const date='2026-11-27';
const session=(day,seconds)=>({date:day,seconds});
test('short session today does not erase yesterday’s qualifying streak',()=>{
 assert.equal(studyStats([session('2026-11-25',60),session('2026-11-26',120),session(date,20)],date).streak,2);
 assert.equal(studyStats([session('2026-11-26',120),session(date,60)],date).streak,2);
});
test('study totals retain exact seconds and exclude future and prior-week sessions',()=>{
 const s=studyStats([session('2026-11-22',3600),session('2026-11-23',120),session(date,20),session('2026-11-28',3600)],date);
 assert.deepEqual(s,{today:20,week:140,count:2,streak:0});
 assert.equal(durationLabel(20),'20s');
});
test('focus elapsed survives serialized running and paused drafts, excluding pauses',()=>{
 let d={...newFocus(1),id:'fixture-timer',status:'running',startedAt:now,anchor:now};
 assert.equal(elapsedFocus(JSON.parse(JSON.stringify(d)),now+18000),18);
 d={...d,status:'paused',elapsed:18,anchor:null};
 assert.equal(elapsedFocus(d,now+30000),18);
 d={...d,status:'running',anchor:now+30000};
 assert.equal(elapsedFocus(d,now+42000),30);
 assert.equal(elapsedFocus(d,now+90000),60);
});
test('completed focus session has stable identity and completion time on retry',()=>{
 const d={...newFocus(1),id:'fixture-timer',status:'complete',startedAt:now,endedAt:now+45000,elapsed:30};
 const a=focusSession(d,now+50000,'Europe/Rome');
 const b=focusSession(JSON.parse(JSON.stringify(d)),now+90000,'Europe/Rome');
 assert.deepEqual(a,b);assert.equal(a.id,d.id);assert.equal(a.seconds,30);assert.equal(a.finishedAt,d.endedAt);
});
test('break and zero-length focus do not generate study records',()=>{
 const d={...newFocus(1),status:'complete',startedAt:now,endedAt:now+1000};
 assert.equal(focusSession(d,now+1000,'Europe/Rome'),null);
 assert.equal(focusSession({...d,mode:'break',elapsed:60},now+60000,'Europe/Rome'),null);
});
