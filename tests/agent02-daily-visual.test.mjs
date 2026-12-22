import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const folder=mkdtempSync(join(tmpdir(),'agent02-visual-'));
writeFileSync(join(folder,'package.json'),'{"type":"commonjs"}');
for(const name of ['model','daily-analytics'])writeFileSync(join(folder,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(join(folder,'test.cjs'));const {HABITS,habitProgress,habitStreak}=require('./model.js');const {habitConsistency,dailyAnalytics,habitMonth}=require('./daily-analytics.js');rmSync(folder,{recursive:true,force:true});
const today='2026-11-26',habit={id:'custom-reading',label:'Reading',period:'Evening',target:10,unit:'pages',startDate:'2026-11-23'};
const log=(date,value)=>({id:date+'_'+habit.id,date,habitId:habit.id,value});
const logs=[log('2026-11-21',10),log('2026-11-23',10),log('2026-11-24',5),log('2026-11-25',0)];
const state={targets:{timezone:'Europe/Rome'},customHabits:[habit],habitLogs:logs,academicTasks:[],todos:[],studySessions:[]};
test('35-day diagram uses actual recorded values, all five states and eligible denominator',()=>{
 const s=habitConsistency(logs,habit,today,35,[habit]);assert.equal(s.series.length,35);assert.equal(s.active,4);assert.equal(s.logged,3);assert.equal(s.completed,1);assert.equal(s.percent,25);assert.equal(s.series.filter(p=>!p.active).length,31);assert.deepEqual(s.series.slice(-5).map(p=>[p.active,p.value,p.completed]),[[false,null,null],[true,10,true],[true,5,false],[true,0,false],[true,null,null]]);assert.equal(habitStreak(logs,habit.id,today,[habit]),0);
});
test('empty and partial periods are distinct, same denominator in diagram and Analytics',()=>{
 const empty=dailyAnalytics({...state,habitLogs:[]},'2026-11-20',today,today);assert.equal(empty.habits,null);assert.equal(empty.habitTotals.total,7*HABITS.length+4);assert.equal(empty.topHabits.length,0);
 const a=dailyAnalytics(state,'2026-11-20',today,today);assert.deepEqual(a.habitTotals,{completed:1,total:60,logged:3});assert.equal(a.habits,2);assert.equal(a.topHabits[0].percent,25);assert.equal(a.topHabits[0].active,4);assert.equal(habitProgress(logs,'2026-11-21',[habit]).logged,0);assert.equal(a.trend.find(d=>d.date==='2026-11-24').habits,0);
});
test('module source is wired to existing prefix route and has real write, not fake fill',()=>{
 const hub=readFileSync('components/fitness/redesign-panels.tsx','utf8'),detail=readFileSync('components/fitness/daily-habit-details.tsx','utf8'),analytics=readFileSync('components/fitness/tasks-habits-analytics.tsx','utf8');
 assert.ok(hub.includes("hash==='#my-tasks-habit-details'"));assert.ok(hub.includes("openDetail={habit=>navigateDaily('my-tasks-habit-details',habit)}"));assert.ok(readFileSync('components/fitness/habits.tsx','utf8').includes('onClick={()=>openDetail(habit.id)}'));assert.ok(hub.includes("initialHabit={detailHabit} today={today}"));assert.ok(detail.includes('consistency.series.map'));assert.ok(detail.includes('data-state={state}'));assert.ok(detail.includes("save('habitLogs',{id:habitLogId(today,habit.id)"));assert.ok(detail.includes('if(valid)void record(Number(draft))'));assert.ok(analytics.includes('href="#my-tasks-progress"'));
});

test('habit-details shell route has one back action, no dock, and preserves Academics origin',()=>{
 const shell=readFileSync('components/fitness/one.tsx','utf8'),detail=readFileSync('components/fitness/daily-habit-details.tsx','utf8'),css=readFileSync('components/fitness/daily-views.module.css','utf8');
 assert.ok(shell.includes("const habitDetails=page==='my-tasks-habit-details';"));assert.match(shell,/data-subscreen=\{habitDetails\?'habit-details':(?:settingsSurface\?page:)?undefined\}/,"Habit Details retains its own subscreen identifier");assert.ok(shell.includes('{!habitDetails&&<nav className="one-tabbar"'));assert.match(shell,/\{legacy&&\(!trainingOrigin\|\|viewPage==='workout'\)&&!habitDetails(?:&&!settingsSurface)?&&<button className="one-back"/,"Legacy back button must exclude Habit Details");assert.ok(shell.includes("get('from')==='academics'?'?from=academics':''"));assert.ok(shell.includes('className="one-habit-details-back" onClick={backToHabits}'));assert.ok(!detail.includes('onClick={back}'));assert.ok(css.includes('[data-subscreen="habit-details"] .one-content'));assert.ok(detail.indexOf('<AddHabit/>')<detail.indexOf('aria-label="Habit detail pages"'));
});
test('four synthetic custom habits occupy a full four-card page with independent eligible histories',()=>{
 const customs=[habit,...['Study','Exercise','Hydration'].map((label,i)=>({id:'custom-'+label.toLowerCase(),label,period:'Daytime',target:1,unit:'done',startDate:'2026-11-01'}))];
 const all=HABITS.concat(customs).filter(h=>!h.startDate||h.startDate<=today),page=Math.floor(all.findIndex(h=>h.id===habit.id)/4);assert.deepEqual(all.slice(page*4,page*4+4).map(h=>h.label),['Reading','Study','Exercise','Hydration']);
 const allLogs=[...logs,...customs.slice(1).map((h,i)=>({id:'2026-11-26_'+h.id,date:'2026-11-26',habitId:h.id,value:i===1?0:1}))];
 const results=customs.map(h=>habitConsistency(allLogs,h,today,35,customs));assert.deepEqual(results.map(r=>r.series.length),[35,35,35,35]);assert.deepEqual(results.map(r=>r.active),[4,26,26,26]);assert.deepEqual(results.map(r=>r.completed),[1,1,0,1]);assert.deepEqual(results.map(r=>r.logged),[3,1,1,1]);
});

test('Settings routes use their own subscreen marker without replacing Habit Details navigation',()=>{
 const shell=readFileSync('components/fitness/one.tsx','utf8'),css=readFileSync('app/figma-mobile.css','utf8');
 assert.ok(shell.includes("data-subscreen={habitDetails?'habit-details':settingsSurface?page:undefined}"));
 assert.match(shell,/\{legacy&&\(!trainingOrigin\|\|viewPage==='workout'\)&&!habitDetails&&!settingsSurface&&<button className="one-back"/);
 assert.ok(shell.includes("settingsSurface?<button className=\"settings-header-back\""));
 assert.ok(css.includes('[data-screen="settings-detail"],[data-screen="notifications"]) .one-tabbar{display:none!important}'));
});

test('selected month, leap year and first-of-month cutoffs use profile-local dates',()=>{
 const feb=habitMonth([], [habit], '2024-02-04','2026-12-08');
 assert.equal(feb.days.length,29);
 assert.equal(feb.days.at(-1).date,'2024-02-29');
 assert.equal(feb.rows.length,HABITS.length);
 assert.equal(feb.percent,null);
 const jan=habitMonth([],[],'2027-01-01','2027-01-01');
 assert.equal(jan.days.length,1);
 assert.equal(jan.days[0].date,'2027-01-01');
 assert.equal(habitMonth([],[],'2026-12-01','2027-01-01').days.length,31);
});
test('monthly tiles and rows agree on partial, logged zero, missing, future and pre-creation days',()=>{
 const view=habitMonth([...logs,log('2026-11-27',10)], [habit],'2026-11-08',today);
 const row=view.rows.find(row=>row.habit.id===habit.id);
 assert.equal(view.days.length,26);
 assert.equal(view.days[20].total,HABITS.length);
 assert.equal(view.days[22].total,HABITS.length+1);
 assert.deepEqual([row.stats.active,row.stats.completed,row.stats.logged],[4,1,3]);
 assert.deepEqual(view.days.slice(-4).map(d=>[d.completed,d.logged]),[[1,1],[0,1],[0,1],[0,0]]);
 assert.deepEqual([view.loggedDays,view.total,view.completed],[3,26*HABITS.length+4,1]);
 assert.equal(view.completed,view.rows.reduce((n,r)=>n+r.stats.completed,0));
 assert.equal(view.total,view.rows.reduce((n,r)=>n+r.stats.active,0));
 assert.equal(habitMonth([log('2026-11-25',0)],[habit],today,today).percent,0);
});
