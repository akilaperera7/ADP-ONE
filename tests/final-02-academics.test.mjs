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
for(const name of ['model','academics','reminders','calendar','academic-agenda','study-overview'])writeFileSync(join(folder,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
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
const {academicAgenda,upcomingExams}=require('./academic-agenda.js');
const {timerWeek,FINALS_AT}=require('./study-overview.js');
const zone='Europe/Rome';
const weekly={id:'repeat',kind:'Study',date:'2026-11-20',startTime:'10:00',endTime:'11:00',repeat:'weekly',repeatUntil:''};
test('agenda expands older series and overnight carry-in in order and edits the original',()=>{
 const overnight={...weekly,id:'night',kind:'Lab',date:'2026-11-19',endDate:'2026-11-20',startTime:'23:20',endTime:'01:15',repeatUntil:'2026-11-26'};
 const agenda=academicAgenda([weekly,overnight,{...weekly,id:'routine',kind:'Gym'},{...weekly,id:'expired',repeatUntil:'2026-11-23'}],date,zone);
 assert.equal(agenda.length,7);
 assert.deepEqual(agenda[0].entries.map(x=>[x.source.id,x.startTime,x.endTime]),[['night','00:00','01:15'],['repeat','10:00','11:00']]);
 assert.equal(agenda[0].entries[0].source,overnight);
 assert.equal(agenda[0].entries[0].source.startTime,'23:20');
 assert.equal(agenda[6].entries.length,0);
});
test('agenda excludes midnight ends and nonexistent wall times, next exam skips past starts',()=>{
 const dst={...weekly,kind:'Lecture',date:'2026-03-22',startTime:'02:10',endTime:'03:00'};
 const midnight={...dst,id:'midnight',date:'2026-03-21',startTime:'21:00',endDate:'2026-03-22',endTime:'00:00'};
 assert.deepEqual(academicAgenda([dst,midnight],'2026-03-29',zone)[0].entries,[]);
 const exam={...weekly,kind:'Exam'};
 const earlier={...exam,id:'first',date:'2026-11-29',repeat:'none'};
 assert.deepEqual(upcomingExams([exam,earlier,weekly],date,zone,now).map(x=>x.date),['2026-11-29','2026-12-04']);
});
test('study dashboard shares an exact rolling timer-only total with Home and separates goals',()=>{
 const timer={subject:'Electronics',date,seconds:72,source:'timer'};
 const result=timerWeek([timer,{...timer,source:'manual'},{...timer,date:'2026-11-28'},{...timer,date:'2026-11-20'},{...timer,subject:'Control',date:'2026-11-21'}],date,{[date]:90,'2026-11-20':150});
 assert.equal(result.seconds,144);
 assert.equal(result.bySubject.get('Control'),72);
 assert.deepEqual(result.series.map(day=>day.seconds),[72,0,0,0,0,0,72]);
 assert.equal(result.goalMinutes,90);
 assert.equal(result.series[6].goalMinutes,90);
 assert.equal(FINALS_AT,Date.parse('2027-01-10T23:00:00Z'));
});
