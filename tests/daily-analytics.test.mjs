import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const folder=mkdtempSync(join(tmpdir(),'adp-daily-analytics-'));
writeFileSync(join(folder,'package.json'),'{"type":"commonjs"}');
for(const name of ['model','daily-analytics'])writeFileSync(join(folder,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(join(folder,'test.cjs'));
const {DAILY_TABS,dailyTabHash,dailyTabFromHash,habitConsistency,dailyAnalytics,rangeDays,threeMonthStart}=require('./daily-analytics.js');
const {HABITS}=require('./model.js');
rmSync(folder,{recursive:true,force:true});
const today='2026-11-26',start='2026-11-23';
const empty=()=>({academicTasks:[],todos:[],habitLogs:[],customHabits:[],studySessions:[],targets:{timezone:'Europe/Rome'}});
const custom={id:'custom-read',label:'Reading',period:'Evening',target:10,unit:'pages',startDate:'2026-11-24'};
const log=(date,value,habitId=custom.id)=>({id:`${date}_${habitId}`,date,value,habitId});
test('tab order and reload/back hash decoding preserve study-progress route',()=>{
 assert.deepEqual(DAILY_TABS,['Overview','Tasks','Habits','Analytics']);
 for(const tab of DAILY_TABS)assert.equal(dailyTabFromHash('#'+dailyTabHash(tab)),tab);
 assert.equal(dailyTabHash('Analytics'),'my-tasks-analytics');
 assert.equal(dailyTabFromHash('#my-tasks-analytics?x=1'),'Analytics');
 assert.deepEqual(['#my-tasks','#my-tasks-tasks','#my-tasks-analytics','#my-tasks-tasks','#my-tasks'].map(dailyTabFromHash),['Overview','Tasks','Analytics','Tasks','Overview']);
 assert.equal(dailyTabFromHash('#my-tasks-progress'),'Overview');
});
test('empty history has no fictitious task or habit percentages or focus',()=>{
 const a=dailyAnalytics(empty(),start,today,today);
 assert.equal(a.tasks,null);assert.equal(a.habits,null);assert.equal(a.seconds,0);assert.deepEqual(a.topHabits,[]);
 assert.equal(a.trend.length,4);assert.ok(a.trend.every(p=>p.tasks===null&&p.habits===null));
 assert.deepEqual(a.habitTotals,{completed:0,total:4*HABITS.length,logged:0});
});
test('individual consistency excludes pre-creation dates and distinguishes partial, zero and missing',()=>{
 const logs=[log('2026-11-22',10),log('2026-11-23',10),log('2026-11-24',10),log('2026-11-25',5),log('2026-11-26',0),log('2026-11-28',10)];
 const h=habitConsistency(logs,custom,'2026-11-27',5,[custom]);
 assert.deepEqual(h.series.map(p=>[p.active,p.value,p.completed]),[[false,null,null],[true,10,true],[true,5,false],[true,0,false],[true,null,null]]);
 assert.deepEqual([h.active,h.completed,h.logged,h.percent],[4,1,3,25]);
 const never=habitConsistency(logs,{...custom,startDate:'2026-12-01'},today,4,[{...custom,startDate:'2026-12-01'}]);assert.equal(never.percent,null);assert.equal(never.logged,0);
});
test('aggregate rates count active habit-days, exclude unknown/pre-start/future logs, and partial is not complete',()=>{
 const d=empty();d.customHabits=[custom];d.habitLogs=[log('2026-11-23',10),log('2026-11-24',10),log('2026-11-25',5),log('2026-11-26',1,'unknown'),log('2026-11-27',10)];
 const a=dailyAnalytics(d,start,today,today);assert.deepEqual(a.habitTotals,{completed:1,total:4*HABITS.length+3,logged:2});assert.equal(a.habits,3);assert.deepEqual(a.trend.map(p=>p.habits),[null,11,0,null]);assert.deepEqual(a.topHabits.map(h=>[h.label,h.percent,h.active]),[['Reading',33,3]]);
 const b=dailyAnalytics({...d,habitLogs:[log('2026-11-25',5)]},start,today,today);assert.equal(b.habits,0);assert.equal(b.topHabits[0].percent,0);
});
test('task cohorts and study duration use date boundaries and account timezone',()=>{
 const d=empty(),t=(id,dueDate,completed,createdAt=Date.parse('2026-11-20T09:00:00Z'))=>({id,dueDate,completed,createdAt});
 d.academicTasks=[t('a','2026-11-23',true),t('b','2026-11-23',false),t('c','2026-11-27',true),t('d','',true,Date.parse('2026-11-25T23:30:00Z'))];
 d.todos=[{id:'todo',completed:false,createdAt:Date.parse('2026-11-25T23:30:00Z')}];
 d.studySessions=[{date:'2026-11-23',seconds:3600},{date:'2026-11-26',seconds:1800},{date:'2026-11-27',seconds:9000},{date:'2026-11-22',seconds:9000}];
 const a=dailyAnalytics(d,start,today,today);assert.equal(a.tasks,50);assert.equal(a.taskTotal,4);assert.deepEqual(a.trend.map(p=>p.tasks),[50,null,null,50]);assert.equal(a.seconds,5400);
 assert.deepEqual(dailyAnalytics({...d,targets:{timezone:'UTC'}},start,today,today).trend.map(p=>p.tasks),[50,null,50,null]);
});
test('custom and three-month periods reject invalid and future dates and clamp month ends',()=>{
 assert.equal(rangeDays(today,today,today),1);assert.equal(rangeDays(start,today,today),4);
 for(const [a,b] of [['2026-02-30',today],[today,start],[start,'2026-11-27'],['2020-01-01',today],['',today]])assert.equal(rangeDays(a,b,today),null);
 assert.equal(threeMonthStart('2026-05-31'),'2026-03-01');assert.equal(threeMonthStart('2024-05-31'),'2024-03-01');
 assert.equal(dailyAnalytics(empty(),today,start,today),null);
});
test('active shell maps reloadable hash; original study and back paths remain wired (source assertions)',()=>{
 const shell=readFileSync('components/fitness/one.tsx','utf8'),hub=readFileSync('components/fitness/redesign-panels.tsx','utf8'),legacy=readFileSync('components/fitness/my-tasks.tsx','utf8'),analytics=readFileSync('components/fitness/tasks-habits-analytics.tsx','utf8');
 assert.ok(shell.includes("page.startsWith('my-tasks')?'my-tasks'"));assert.ok(shell.includes("window.addEventListener('hashchange',sync)"));assert.ok(shell.includes("viewPage==='my-tasks'?<div className=\"one-legacy\"><TasksHub/>"));
 assert.ok(hub.includes('setTab(dailyTabFromHash(hash))'));assert.ok(hub.includes('location.hash=dailyTabHash(next)'));assert.ok(hub.includes("if(hash==='#my-tasks-progress')setLegacyOpen(true)"));assert.ok(hub.includes("tab==='Analytics'&&<TasksHabitsAnalytics today={today}/>"));
 assert.ok(analytics.includes('href="#my-tasks-progress"'));assert.ok(legacy.includes("if(location.hash==='#my-tasks-progress')setSection('progress')"));assert.ok(shell.includes('Back to {viewPage'));
});
