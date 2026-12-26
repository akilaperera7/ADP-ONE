// Run from the repository root after building. Only the shell is rendered by the
// local Worker. Every API response below is synthetic and no database is opened.
import assert from 'node:assert/strict';
import {mkdir, readFile, stat} from 'node:fs/promises';
import {extname, resolve, relative, isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {defaultTargets, scaleNutrients, shiftDay} from '../../lib/fitness/model.ts';
import {emptyFinance} from '../../lib/fitness/finance.ts';
import {localWorker} from './local-worker.mjs';

const browserEngine = process.env.ADP_ENGINE || 'chromium';
const engines = await import(process.env.ADP_PLAYWRIGHT
  ? pathToFileURL(process.env.ADP_PLAYWRIGHT).href : 'playwright-core');
const intercepted = process.argv.includes('--intercept-fixture');
let origin = 'http://127.0.0.1:8374';
let activeFixture, fixtureServer;
const fixtureErrors=[];
const assets = resolve('dist/client');
const evidence = resolve(process.env.ADP_EVIDENCE || '.sites-runtime/qa/fitness-fold');
const baseline = process.argv.includes('--baseline');
const syntheticNow = new Date('2026-12-07T23:20:00Z');
const today = '2026-12-08'; // Europe/Rome, one day ahead of the browser timezone.
const ownerA = 'fixture-fold-a';
const ownerB = 'fixture-fold-b';
const workoutId = 'fixture-active-upper';
const workoutName = 'Upper strength';
const food = {id:'fixture-oats', name:'Fixture oats', brand:'QA', unit:'g', servingSize:100,
  calories:200, protein:10, carbs:30, fat:4, fiber:3, sugar:null, sodium:null,
  source:'Synthetic fixture', confidence:'User defined'};
const workout = {id:workoutId, templateId:null, name:workoutName, date:today,
  startedAt:syntheticNow.getTime()-1200000, finishedAt:null, status:'active', revision:1,
  cardioMinutes:0, cardioCompleted:false, exercises:[{id:'exercise-slot', exerciseId:'bench',
    rest:0, notes:'', sets:[{id:'set-one', weight:30, reps:8, rpe:null, rir:null, completed:false}]}]};
function diaryEntry(id, date, quantity) {
  return {...food, ...scaleNutrients(food, quantity/100), id, date, meal:'Lunch', foodId:food.id,
    recipeId:null, quantity};
}
function fixture(owner) {
  const state = {targets:{...defaultTargets}, customHabits:[], cardioSessions:[], academicTasks:[],
    studyEvents:[], studySessions:[], exercises:[], routines:[], workouts:[], measurements:[],
    foods:[], entries:[], recipes:[], habitLogs:[], todos:[]};
  if (owner===ownerA) {
    state.foods=[food];
    state.measurements=[[-5,81],[-2,80.5],[-1,80]].map(([offset,weight],i)=>({
      id:'weight-'+i,date:shiftDay(today,offset),weight,bodyFat:null,chest:null,waist:null,arms:null,thighs:null,hips:null,notes:''
    }));
    state.targets.weight=76;
    state.entries=[diaryEntry('oats-1',today,200),diaryEntry('oats-2',today,130),
      diaryEntry('old-oats',shiftDay(today,-1),1000)];
    state.exercises=[{id:'bench',name:'Bench press',muscle:'Chest',equipment:'Barbell',notes:''}];
    state.workouts=[{...structuredClone(workout),date:shiftDay(today,-1),startedAt:syntheticNow.getTime()-7200000}];
  }
  return state;
}
function backend() {
  return {owner:ownerA, states:{[ownerA]:fixture(ownerA),[ownerB]:fixture(ownerB)}, writes:[],
    delayRead:null, readError:false, auth:'account', rejectWorkout:false, wrongAck:false};
}
const types = {'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2',
  '.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
function json(body, status=200) {return {body:JSON.stringify(body),status,contentType:'application/json'};}
async function fixtureApi(req, server, url) {
  const {owner}=server, state=server.states[owner];
  if (url.pathname!=='/api/fitness') {
    if(url.pathname==='/api/recovery' && req.method==='POST') {
      assert.equal(req.headers['x-adp-expected-account'],owner);
      assert.deepEqual(JSON.parse(req.body),{action:'daily'});
      return json({ok:true});
    }
    if (server.polish && url.pathname==='/api/finance') return json(server.finance?.[owner]??emptyFinance());
    if (server.polish && url.pathname==='/api/notifications') return json({preferences:{enabled:false,schedule:true,deadlines:true,lead:15,quietStart:'23:00',quietEnd:'07:00',inApp:false,exams:true,study:true,workouts:true,habits:false,habitTime:'20:00',finance:false,sound:true,privatePreview:true},items:[],publicKey:null,configured:false,lastRun:null});
    if (server.polish && url.pathname==='/api/reminders') return json({times:[],sound:false});
    if (url.pathname==='/api/courses') return json({courses:[]});
    if (url.pathname==='/api/projects') return json({projects:[]});
    if (url.pathname==='/api/hydration') {
      if (server.water) {
        if (server.auth!=='account') return json({error:'Sign in'},401);
        if (req.method==='POST') {
          const mutation=JSON.parse(req.body);
          assert.equal(mutation.expectedOwner,owner);
          assert.equal(mutation.action,'save');
          const {value}=mutation;
          const key=owner+':'+value.id;
          const existing=server.water.get(key);
          if(existing)assert.deepEqual(existing,value);
          server.water.set(key,value);
          server.waterPosts.push(mutation);
          if(value.amountMl===333&&!existing)return json({error:'Fixture lost acknowledgement'},503);
          return json({ok:true});
        }
        assert.equal(url.searchParams.get('expectedOwner'),owner);
        const date=url.searchParams.get('date');
        const entries=[...server.water.entries()].filter(([key,value])=>key.startsWith(owner+':')&&value.date===date).map(([,value])=>value);
        return json({date,entries,totalMl:entries.reduce((sum,value)=>sum+value.amountMl,0)});
      }
      assert.equal(url.searchParams.get('expectedOwner'),owner);
      if(server.hydrationError)return json({error:'Synthetic hydration read unavailable'},503);
      const date=url.searchParams.get('date'),totalMl=server.hydrationMl??0;
      return json({date,totalMl,entries:totalMl?[{id:'synthetic-water',date,amountMl:totalMl}]:[]});
    }
    return json({error:'Outside Training fixture'},404);
  }
  if (req.method==='GET') {
    if (server.delayRead) await server.delayRead;
    if (server.readError) return json({error:'Fixture diary unavailable'},503);
    if (server.auth!=='account') return json({configured:server.auth==='signed-out',user:null},server.auth==='signed-out'?401:200);
    return json({configured:true, user:{id:owner,email:server.desktop?'alex@example.test':owner+'@example.test',name:server.desktop?'Alex Morgan':'QA'},data:state});
  }
  assert.equal(req.headers['x-adp-expected-account'], owner, 'account-scoped write');
  const {collection,value,action} = JSON.parse(req.body);
  assert.equal(action,'save');
  server.writes.push({owner,collection,value:structuredClone(value)});
  let confirmed;
  if (collection==='workouts') {
    if (server.wrongAck) return json({value:{...value,id:'unrelated-id',revision:value.revision+1}});
    if (server.rejectWorkout) return json({error:'Fixture write unconfirmed'},503);
    const existing=state.workouts.find(w=>w.id===value.id);
    assert.equal(value.revision,existing?.revision??0);
    confirmed = {...value,revision:value.revision+1};
  } else if (collection==='habitLogs' && server.habitCalendar) {
    assert.equal(value.id,value.date+'_'+value.habitId);
    confirmed=value;
  } else if (server.desktop&&['studyEvents','academicTasks'].includes(collection))confirmed=value;
  else if (collection==='measurements') confirmed=value;
  else {
    assert.equal(collection,'entries');
    assert.equal(value.foodId,food.id);
    confirmed={...diaryEntry(value.id,value.date,value.quantity),...value};
    if (server.loseFoodResponse) {
      server.loseFoodResponse=false;
      state.entries=[...state.entries.filter(entry=>entry.id!==value.id),confirmed];
      return json({error:'Fixture lost acknowledgement'},503);
    }
  }
  state[collection]=[...state[collection].filter(v=>v.id!==value.id),confirmed];
  return json({value:confirmed});
}
const button = (scope,name)=>scope.getByRole('button',{name,exact:true});
const dock = page=>page.getByRole('navigation',{name:'Main navigation'});
const training = page=>page.locator('.fm-training:visible');
let browser, worker;
async function open(server,width=390,height=844) {
  const context=await browser.newContext({viewport:{width,height},timezoneId:'UTC',isMobile:width<768,
    hasTouch:width<768,colorScheme:'dark',serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',error=>{
    errors.push(error.message);
    console.error('Browser page error',server.phase??'startup',new URL(page.url()).hash,error.stack??error.message);
  });
  await page.clock.setFixedTime(syntheticNow);
  activeFixture=server;
  page.on('requestfailed', req=>{
    if (req.url().startsWith(origin) && req.url().includes('/api/fitness')) {
      console.log('Fixture request failed:',req.method(),new URL(req.url()).pathname,req.failure()?.errorText);
    }
  });
  if (intercepted) {
    await context.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      if (url.origin!==origin) return route.abort();
      return route.fulfill(await fixtureReply(url,{
        method:req.method(), headers:req.headers(), body:req.postData()
      },server));
    });
  } else {
    await context.route(url=>url.origin!==origin,route=>route.abort());
  }
  return {context,page,errors};
}
async function fixtureReply(url,req,server){
  if (url.pathname.startsWith('/api/')) return fixtureApi(req,server,url);
  if (url.pathname==='/') return {body:shell,contentType:'text/html'};
  const file=resolve(assets,'.'+url.pathname), rel=relative(assets,file);
  if (rel.startsWith('..')||isAbsolute(rel)||!await stat(file).then(s=>s.isFile(),()=>false))
    return {status:404,body:''};
  return {body:await readFile(file),contentType:types[extname(file)]};
}
async function startFixture(){
  fixtureServer=createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,origin);
      assert.equal(req.headers.host,new URL(origin).host);
      if (req.method==='POST') assert.equal(req.headers.origin,origin);
      const account=activeFixture;
      const chunks=[];
      for await (const chunk of req) chunks.push(chunk);
      const result=await fixtureReply(url,{
        method:req.method,headers:req.headers,body:Buffer.concat(chunks).toString('utf8')
      },account);
      res.writeHead(result.status??200,{'Content-Type':result.contentType??'application/octet-stream','Cache-Control':'no-store'});
      res.end(result.body);
    } catch (error) {
      fixtureErrors.push(error);
      console.error('Fixture server error:',error);
      res.writeHead(500).end();
    }
  });
  await new Promise((ok,reject)=>fixtureServer.once('error',reject).listen(0,'127.0.0.1',ok));
  origin='http://127.0.0.1:'+fixtureServer.address().port;
}
async function homeToTraining(page) {
  await page.goto(origin+'/#home');
  await page.locator('.one-root[data-screen="home"] .fm-home:visible').first().waitFor();
  await button(dock(page),'Training').click();
  await training(page).getByRole('heading',{name:'Training',exact:true}).waitFor();
  assert.equal(await button(dock(page),'Training').getAttribute('aria-current'),'page');
}
async function shot(page,name) {
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:resolve(evidence,name+'.png'),animations:'disabled'});
}
async function before() {
  const {context,page,errors}=await open(backend());
  try {
    await homeToTraining(page);
    await shot(page,'before-390');
    const positions={};
    for (const [key,locator] of Object.entries({
      nutrition:training(page).getByRole('button',{name:/Nutrition today/}),
      resume:button(training(page),'Resume workout'),dock:dock(page)
    })) positions[key]=await locator.boundingBox();
    console.log('BASELINE 390x844',JSON.stringify(positions));
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}
let shell;
try {
  await mkdir(evidence,{recursive:true});
  worker=await localWorker();
  const response=await worker.dispatchFetch(origin+'/');
  assert.equal(response.status,200);
  shell=await response.text();
  if (!intercepted) await startFixture();
  console.log('Fixture transport:',intercepted?'Playwright interception':'same-origin loopback HTTP');
  browser=await engines[browserEngine].launch({executablePath:process.env.ADP_BROWSER,headless:true});
  if (process.argv.includes('--training-image')) await verifyTrainingImage();
  else if (process.argv.includes('--weekly-report')) await verifyWeeklyReport();
  else if (process.argv.includes('--deep-pages')) await verifyDeepPages();
  else if (process.argv.includes('--weight-goal')) await verifyWeightGoal();
  else if (process.argv.includes('--habit-calendar')) await verifyHabitCalendar();
  else if (process.argv.includes('--desktop')) await (await import('./desktop-workspace.mjs')).desktopJourney({backend,ownerA,ownerB,today,open,origin,shot,button});
  else if (process.argv.includes('--polish')) await verifyPolish();
  else if (process.argv.includes('--water')) await verifyWater();
  else if (baseline) await before();
  else if (process.argv.includes('--routes')) await verifyTrainingRoutes();
  else if (process.argv.includes('--plans-only')) await verifyPlans();
  else if (process.argv.includes('--journey-only')) await verifyJourney();
  else if (process.argv.includes('--nutrition-only')) await verifyNutrition();
  else await after();
  assert.deepEqual(fixtureErrors,[]);
} finally {
  await browser?.close();
  if (fixtureServer) await new Promise(ok=>fixtureServer.close(ok));
  await worker?.dispose();
}
function region(page,name) {return training(page).getByRole('region',{name,exact:true});}
async function metrics(page) {
  const nutrition=training(page).locator('section[aria-label="Nutrition today"]');
  const calories=await nutrition.getByTestId('training-calories').innerText();
  const macros=await nutrition.locator('dl').evaluate(el=>Object.fromEntries(
    [...el.querySelectorAll('dt')].map(term=>[term.textContent.trim(),(term.nextElementSibling?.querySelector('b')??term.nextElementSibling)?.textContent.trim()])));
  return {Calories:calories.replace(/\s+/g,' ').trim(),...macros};
}
async function totals(page,calories,protein) {
  const displayed=await metrics(page);
  assert.match(displayed.Calories,new RegExp('^'+calories+'(?:\\s*kcal)?$'),JSON.stringify(displayed));
  assert.match(displayed.Protein,new RegExp('^'+protein+'(?:\\s*g)?$'),JSON.stringify(displayed));
}
async function assertDock(page,bottom) {
  const nav=dock(page);
  const rect=await nav.boundingBox(), view=page.viewportSize();
  assert.ok(rect && rect.height>=44 && rect.x>=0 && rect.x+rect.width<=view.width+1);
  assert.ok(view.height-rect.y-rect.height>=bottom-1,'dock clears safe area');
  const visible=await nav.locator('small').evaluateAll(labels=>labels.filter(label=>getComputedStyle(label).display!=='none').length);
  assert.equal(visible,0);
}
async function inspectFold(width,height,{fontPercent=100,theme='dark'}={}) {
  const server=backend();
  const data=server.states[ownerA];
  data.targets.theme=theme;
  const completed=structuredClone(data.workouts[0]);
  completed.id='weekly-fixture'; completed.status='completed';
  completed.finishedAt=completed.startedAt+2700000;
  completed.exercises[0].sets[0].completed=true;
  const earlier=structuredClone(completed);
  earlier.id='prior-strength';
  earlier.date=shiftDay(today,-8);
  earlier.startedAt-=7*86400000;
  earlier.finishedAt-=7*86400000;
  earlier.exercises[0].sets[0].weight=25;
  data.workouts.push(completed,earlier);
  const {context,page,errors}=await open(server,width,height);
  try {
    await page.goto(origin+'/#home');
    const home=page.locator('.one-root[data-screen="home"] .fm-home:visible').first();
    const title=home.getByRole('heading',{name:'Today',exact:true});
    await title.waitFor();
    if (fontPercent!==100) await page.addStyleTag({content:'html {font-size:'+fontPercent+'% !important}'});
    const quote=home.getByText(data.targets.quote,{exact:true});
    const box=quote.locator('xpath=ancestor-or-self::*[contains(@class,"quote")][1]');
    const [h,q]=await Promise.all([title.boundingBox(),box.boundingBox()]);
    const border=await box.evaluate(el=>parseFloat(getComputedStyle(el).borderTopWidth));
    assert.ok(h&&q&&border>=1&&q.x>=0&&q.x+q.width<=width+1);
    if(width===390) assert.ok(q.x>h.x+h.width&&q.y<h.y+h.height,'quote beside Today');
    if(width===320) assert.ok(q.y>=h.y+h.height,'quote stacks');
    await shot(page,'home-'+width+(theme==='light'?'-light':'')+(fontPercent!==100?'-font'+fontPercent:''));
    if (width===390 && theme==='dark' && browserEngine==='chromium') {
      const cdp=await context.newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34,left:0,right:0}});
      await assertDock(page,34);
      await button(dock(page),'Training').click();
      await training(page).waitFor();
      await assertDock(page,34);
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}});
    } else {
      await assertDock(page,0);
      await button(dock(page),'Training').click();
    }
    await totals(page,660,33);
    assert.equal(await page.locator('html').evaluate((el,theme)=>el.classList.contains(theme),theme),true);
    if (fontPercent!==100) await page.addStyleTag({content:'html {font-size:'+fontPercent+'% !important}'});
    const app=training(page), bar=dock(page), action=button(app,'Log food'), resume=button(app,'Resume workout');
    const [summary,tap,session,continuation,nav] = await Promise.all(
      [region(page,'Nutrition today'),action,region(page,'Workout'),resume,bar].map(item=>item.boundingBox()));
    assert.ok(summary&&tap&&session&&continuation&&nav);
    assert.ok(tap.y+tap.height<=session.y+1, 'Log food precedes workout');
    if(fontPercent===100)assert.ok(continuation.y>=0&&continuation.y+continuation.height<=nav.y,'Resume clears dock');
    assert.ok(tap.height>=44&&continuation.height>=44,'primary targets at least 44px');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.equal(await page.evaluate(()=>window.scrollY),0,'first fold measured without scrolling');
    assert.match(await region(page,'Training week').innerText(),/1 completed workout/);
    assert.match(await region(page,'Strength progress').innerText(),/\+6[.,]3 kg.*Bench press · estimated 1RM · 30 days/s);
    assert.deepEqual(await bar.locator('button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),
      ['Academics','Financials','Home','Training','Calendar']);
    await shot(page,'training-'+width+(theme==='light'?'-light':'')+(fontPercent!==100?'-font'+fontPercent:''));
    console.log('PASS first fold '+width+'x'+height+' '+theme+' '+fontPercent+'%',JSON.stringify({logFoodY:tap.y,resumeBottom:continuation.y+continuation.height,dockTop:nav.y}));
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}
async function checkDestinations(page) {
  for (const [label,hash] of [['Workout history','training-history'],['Cardio','cardio'],['Progress','progress'],['Food diary','nutrition'],['Weight history','body-weight']]) {
    await button(training(page),label).click();
    await page.locator('.one-root[data-screen="'+hash+'"]').waitFor();
    const [path,query]=new URL(page.url()).hash.split('?');
    assert.equal(path,'#'+hash);
    assert.equal(new URLSearchParams(query).get('from'),'training');
    if (hash==='body-weight') {
      await page.locator('.fm-weight-detail').getByText('76 kg',{exact:true}).waitFor();
      assert.equal(await page.locator('[data-weight-line=trend]').count(),0,'goal alone does not create a forecast');
    }
    if (hash==='training-history') await button(page,'‹ Training').click();
    else if (hash==='cardio') await page.getByRole('link',{name:'‹ Training'}).first().click();
    else await page.goBack();
    await training(page).waitFor();
  }
}
async function journal(page) {
  return page.evaluate(key=>JSON.parse(localStorage.getItem(key)), 'adp-workout-v2:'+ownerA);
}
async function enterLog(page) {
  await button(training(page),'Log food').click();
  const dialog=page.getByRole('dialog');
  await dialog.waitFor();
  assert.equal(new URL(page.url()).hash,'#training');
  return dialog;
}
async function verifyJourney() {
  const server=backend();
  const {context,page,errors}=await open(server);
  try {
    await homeToTraining(page);
    await checkDestinations(page);
    const dialog=await enterLog(page);
    await shot(page,'log-food');
    await button(dialog,'Select ›').click();
    await dialog.getByRole('option',{name:/Fixture oats/}).click();
    await dialog.locator('fieldset input').fill('150');
    server.loseFoodResponse=true;
    await button(dialog,/^(Add to diary|Save entry)$/).click();
    await dialog.getByText(/Unable to confirm/).waitFor();
    await totals(page,660,33);
    await button(dialog,'Retry save').click();
    await dialog.waitFor({state:'hidden'});
    const attempts=server.writes.filter(write=>write.collection==='entries');
    assert.equal(attempts.length,2);
    assert.deepEqual(attempts[0].value,attempts[1].value);
    console.log('PASS lost diary acknowledgement retries the identical meal, quantity and ID.');
    await button(dock(page),'Training').click();
    await totals(page,960,48);
    assert.equal(server.states[ownerA].entries.at(-1).date,today);
    assert.equal(server.states[ownerA].entries.length,4);
    await button(training(page),'Resume workout').click();
    assert.equal((await journal(page)).workout.id,workoutId);
    assert.equal(await page.getByLabel('Bench press, set 1, weight kg',{exact:true}).inputValue(),'30');
    await button(page,'Back to Training').click();
    console.log('PASS online Log food returns to the identical workout and current set.');
    const weightRegion=region(page,'Body weight');
    const initialWeight=await weightRegion.innerText();
    assert.match(initialWeight,/80(?:\.0)?\s*kg/);
    assert.match(initialWeight,/[-−]1(?:\.0)?\s*kg/);
    await button(weightRegion,'Log weight').click();
    const weightForm=page.getByRole('dialog',{name:'Log weight',exact:true});
    await weightForm.waitFor();
    assert.equal(new URL(page.url()).hash,'#training','weigh-in stays on Training');
    await weightForm.getByLabel(/Body weight/).fill('79.5');
    await button(weightForm,'Save measurement').click();
    await weightForm.waitFor({state:'hidden'});
    const updated=await weightRegion.innerText();
    assert.match(updated,/79[.,]5\s*kg/);
    assert.match(updated,/[-−]1[.,]5\s*kg/);
    assert.equal(server.states[ownerA].measurements.at(-1).weight,79.5);
    assert.equal(server.states[ownerA].measurements.at(-1).date,today);
    await shot(page,'weight-updated');
    await button(weightRegion,'Weight history').click();
    await page.getByRole('heading',{name:'Body weight',exact:true}).waitFor();
    await page.getByText('79.5 kg',{exact:true}).first().waitFor();
    await page.goBack();
    await training(page).waitFor();
    console.log('PASS direct Training weigh-in opens existing dialog, saves 79.5 kg for account day and refreshes summary.');
    console.log('PASS actual Log food sheet, 150 g fixture selection, account-day totals update 660/33 → 960/48; prior-day entry excluded.');

    server.rejectWorkout=true;
    await button(training(page),'Resume workout').click();
    const weight=page.getByLabel('Bench press, set 1, weight kg',{exact:true});
    await weight.fill('47.5');
    const tick=page.getByRole('checkbox',{name:'Bench press, set 1, complete'});
    await tick.click();
    await page.locator('.workout-save-state').getByText(/pending/i).waitFor();
    assert.equal(server.states[ownerA].workouts[0].revision,1);
    assert.ok(server.writes.some(w=>w.collection==='workouts'&&w.value.id===workoutId));
    await page.locator('.one-root[data-screen="workout"] button.one-back:visible').click();
    let summary=region(page,'Workout');
    await summary.getByText(/pending|unconfirmed|retry/i).first().waitFor();
    await summary.getByText(/Yesterday/).waitFor();
    assert.doesNotMatch(await summary.innerText(),/\b(saved|synced)\b/i);
    await enterLog(page);
    await page.keyboard.press('Escape');
    await button(dock(page),'Training').click();
    await button(training(page),'Resume workout').click();
    assert.equal(await weight.inputValue(),'47.5');
    assert.equal(await tick.getAttribute('aria-checked'),'true');
    assert.equal((await journal(page)).workout.id,workoutId);
    console.log('PASS rejected workout POST: same workout ID and 47.5 kg edit return via Training → Log food → Training → Resume.');

    assert.deepEqual(errors,[]);
    server.phase='offline';
    await context.setOffline(true);
    await page.getByText(/Offline — changes cannot sync/).waitFor();
    await button(page,'Finish workout').click();
    await button(page,'Finish and save').click();
    await button(page,'Retry workout completion').waitFor();
    assert.equal(await page.getByRole('heading',{name:'Workout complete',exact:true}).count(),0);
    await page.locator('.one-root[data-screen="workout"] button.one-back:visible').click();
    const review=button(training(page),'Review save');
    await review.waitFor();
    const before=await journal(page);
    assert.equal(before.workout.id,workoutId);
    assert.equal(before.workout.status,'completed');
    assert.ok(before.pending||before.dirty);
    assert.equal(server.states[ownerA].workouts[0].status,'active');
    assert.doesNotMatch(await summary.innerText(),/\b(saved|synced)\b/i);
    await page.locator('[data-sonner-toast]').first().waitFor({state:'hidden'});
    await shot(page,'offline-finish');
    await enterLog(page);
    await page.keyboard.press('Escape');
    await button(dock(page),'Training').click();
    await review.click();
    await button(page,'Retry workout completion').waitFor();
    assert.equal((await journal(page)).workout.finishedAt,before.workout.finishedAt);
    await page.locator('.one-root[data-screen="workout"] button.one-back:visible').click();
    // Leave the offline page before reconnecting so its online listener cannot
    // start a retry that the test immediately aborts during navigation.
    await page.goto('about:blank');
    server.phase='reconnect';
    await context.setOffline(false);
    await page.goto(origin+'/#training');
    await review.waitFor();
    console.log('PASS offline completion remains recoverable across logger and connected reload; finish timestamp '+before.workout.finishedAt+' preserved.');

    server.phase='switch to B';
    server.owner=ownerB;
    await page.reload();
    await region(page,'Nutrition today').getByText(/no food logged today/i).waitFor();
    assert.equal(await training(page).getByText(workoutName,{exact:true}).count(),0);
    assert.equal(await review.count(),0);
    assert.equal(server.states[ownerB].workouts.length,0);
    assert.equal(server.states[ownerB].measurements.length,0);
    const otherWeight=await region(page,'Body weight').innerText();
    assert.doesNotMatch(otherWeight,/\d+(?:[.,]\d+)?\s*kg/);
    assert.match(otherWeight,/Needs two logged days/);
    await button(region(page,'Body weight'),'Weight history').click();
    const detail=page.locator('.fm-weight-detail');
    await detail.getByRole('heading',{name:'Body weight',exact:true}).waitFor();
    assert.equal(await detail.getByRole('button',{name:'Goal projection',exact:true}).count(),0);
    assert.equal(await detail.locator('.goal-projection-estimate').count(),0);
    await page.goBack();
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),'adp-workout-v2:'+ownerB),null);
    await shot(page,'empty-account');
    const emptyMetrics=await metrics(page);
    assert.doesNotMatch([emptyMetrics.Calories,emptyMetrics.Protein,emptyMetrics.Carbs,emptyMetrics.Fat].join(' '),/\b0\b/);
    assert.equal(await region(page,'Nutrition today').locator('[data-macro]').count(),0);
    server.states[ownerB].entries=[{...diaryEntry('zero',today,100),calories:0,protein:0}];
    delete server.states[ownerB].targets.protein;
    server.phase='read zero diary';
    await page.reload();
    await region(page,'Nutrition today').waitFor();
    await totals(page,0,0);
    assert.equal(await region(page,'Nutrition today').getByText(/no food logged today/i).count(),0);
    delete server.states[ownerB].entries[0].protein;
    server.phase='read partial diary';
    await page.reload();
    await region(page,'Nutrition today').locator('dl').waitFor();
    const partial=await metrics(page);
    assert.match(partial.Calories,/^0(?:\s*kcal)?$/);
    assert.match(partial.Protein,/^Unknown$/i);
    assert.equal(await region(page,'Nutrition today').locator('[data-macro=protein]').count(),0);
    console.log('PASS missing protein stays unknown while a recorded zero-calorie entry stays zero.');
    server.phase='return to A';
    server.owner=ownerA;
    await page.reload();
    await review.click();
    assert.equal((await journal(page)).workout.id,workoutId);
    await button(page,'Retry workout completion').waitFor();
    server.rejectWorkout=false;
    await button(page,'Retry workout completion').click();
    await page.getByRole('heading',{name:'Workout complete',exact:true}).waitFor();
    const records=server.states[ownerA].workouts.filter(w=>w.id===workoutId);
    assert.equal(records.length,1);
    assert.deepEqual([records[0].status,records[0].finishedAt,records[0].exercises[0].sets[0].weight],
      ['completed',before.workout.finishedAt,47.5]);
    server.phase='return after confirmed finish';
    await button(page,'Return to training').click();
    await totals(page,960,48);
    assert.equal(await review.count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS same-browser A → B → A isolation; absent and confirmed-zero diary distinguished; only retried fixture acknowledgement marks one workout complete.');
  } finally {await context.close();}
}
async function verifyNoData() {
  const server=backend();
  let release;
  server.delayRead=new Promise(resolve=>release=resolve);
  const {context,page,errors}=await open(server);
  try {
    await page.goto(origin+'/#training');
    await page.getByRole('status',{name:'Loading your workspace'}).waitFor();
    assert.equal(await region(page,'Nutrition today').count(),0);
    server.readError=true;
    server.delayRead=null;
    release();
    await region(page,'Nutrition today').getByText(/nutrition unavailable/i).first().waitFor();
    const unavailable=await region(page,'Nutrition today').innerText();
    assert.doesNotMatch(unavailable,/\b\d+\s*(g|kcal)\b/);
    assert.doesNotMatch(unavailable,/no food logged today/i);
    await shot(page,'unavailable');
    server.readError=false;
    await button(region(page,'Nutrition today'),'Retry loading').click();
    await region(page,'Nutrition today').locator('dl').waitFor();
    await totals(page,660,33);
    assert.deepEqual(errors,[]);
    console.log('PASS retry after cold read failure restores authenticated totals.');
    console.log('PASS loading and failed initial read do not render sample or zero account intake.');
  } finally {release();await context.close();}
}
async function after() {
  for (const [w,h] of [[320,568],[390,844],[402,874]]) await inspectFold(w,h);
  await inspectFold(320,568,{fontPercent:125});
  await inspectFold(390,844,{theme:'light'});
  const desktop=await open(backend(),1280,800);
  try {
    await desktop.page.goto(origin+'/#training');
    await training(desktop.page).waitFor();
    assert.equal(await training(desktop.page).count(),1);
    await region(desktop.page,'Nutrition today').waitFor();
    assert.equal(await desktop.page.locator('.one-tabbar:visible').count(),0);
    assert.deepEqual(desktop.errors,[]);
    console.log('PASS unified desktop Training surface and desktop navigation at 1280x800.');
  } finally {await desktop.context.close();}
  await verifyNoData();
  await verifyAuthStates();
  await verifyJourney();
  await verifyPlans();
  if (process.argv.includes('--nutrition')) await verifyNutrition();
}
async function verifyAuthStates() {
  for (const auth of ['signed-out','preview']) {
    const server=backend();
    server.auth=auth;
    const {context,page,errors}=await open(server);
    try {
      await page.goto(origin+'/#training');
      const nutrition=training(page).locator('section[aria-label="Nutrition today"]');
      await nutrition.waitFor();
      if (auth==='signed-out') {
        assert.equal(await nutrition.locator('dl').count(),0);
        await button(nutrition,'Sign in to log food').click();
        await page.getByRole('dialog',{name:'Your personal ADP account'}).waitFor();
      } else {
        await page.getByText(/Demo · Sign in/).waitFor();
        await enterLog(page);
      }
      assert.equal(server.writes.length,0);
      assert.deepEqual(errors,[]);
    } finally {await context.close();}
  }
  console.log('PASS 401 prompts sign-in without fixtures; 200 preview keeps its sample banner and opens preview logger.');
}
async function verifyPlans() {
  const server=backend(),state=server.states[ownerA];
  state.workouts=[];
  const routine={id:'qa-plan',name:'Lower strength',description:'Synthetic plan',days:[3],cardioMinutes:0,
    exercises:[{id:'bench-slot',exerciseId:'bench',sets:1,reps:6,weight:35,rest:0,notes:'',rpe:null,rir:null}]};
  state.routines=[routine];
  const {context,page,errors}=await open(server);
  try {
    await homeToTraining(page);
    const session=region(page,'Workout');
    await session.getByText(routine.name,{exact:true}).waitFor();
    await button(session,'Open workout plan').click();
    await page.getByRole('heading',{name:routine.name,exact:true}).waitFor();
    assert.equal(new URL(page.url()).hash,'#training-tools?routine=qa-plan&from=training');
    assert.equal(state.workouts.length,0,'opening plan does not create a workout');
    await button(page,'History').click();
    await page.getByRole('heading',{name:'Workout history',exact:true,level:1}).waitFor();
    assert.equal(new URL(page.url()).hash,'#training-history?from=training');
    await page.goBack();
    await page.getByRole('heading',{name:routine.name,exact:true}).waitFor();
    routine.days=[2];
    await page.goBack();
    await page.reload();
    await button(session,'Start workout').click();
    await page.locator('.workout-save-state').getByText(/All changes saved/i).waitFor();
    const started=(await journal(page)).workout;
    assert.equal(started.templateId,routine.id);
    assert.equal(state.workouts.length,1);
    assert.equal(state.workouts[0].id,started.id);
    await button(page,'Back to Training').click();
    const nextPlan=training(page).getByRole('button',{name:/Next session.*Lower strength/});
    await nextPlan.click();
    assert.equal(new URL(page.url()).hash,'#training-tools?routine=qa-plan&from=training');
    await page.goBack();
    await button(session,'Resume workout').click();
    assert.equal((await journal(page)).workout.id,started.id);
    const weight=page.getByLabel('Bench press, set 1, weight kg',{exact:true});
    server.wrongAck=true;
    await weight.fill('42');
    await page.locator('.workout-save-state').getByText(/pending|unconfirmed|review/i).waitFor();
    assert.equal(state.workouts[0].exercises[0].sets[0].weight,35);
    await button(page,'Back to Training').click();
    assert.match(await session.innerText(),/pending|unconfirmed|review/i);
    assert.doesNotMatch(await session.innerText(),/\b(saved|synced)\b/i);
    assert.equal((await journal(page)).workout.id,started.id);
    assert.equal(state.workouts.length,1);
    assert.deepEqual(errors,[]);
    console.log('PASS upcoming plan opens exact routine; Start workout today creates one session; wrong-ID acknowledgement preserves pending edits and ID.');
  } finally {await context.close();}
}

async function verifyNutrition() {
  const server=backend();
  for (const [width,height] of [[320,568],[390,844],[402,874]]) {
    const {page,context,errors}=await open(server,width,height);
    try {
      await homeToTraining(page);
      await training(page).getByRole('link',{name:'Nutrition',exact:true}).click();
      const nutrition=page.locator('.one-food-page');
      const overview=nutrition.getByRole('region',{name:'Energy and macros'});
      await overview.waitFor();
      assert.equal(await overview.getByTestId('nutrition-wheel').getByText('660',{exact:true}).count(),1);
      for(const label of ['Protein','Carbs','Fat']) await overview.getByText(label,{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await assertDock(page,0);
      await shot(page,'nutrition-overview-'+width);
      await button(nutrition,'Saved foods & recipes').click();
      await nutrition.getByRole('heading',{name:'Food library'}).waitFor();
      await nutrition.getByRole('tab',{name:/Recipes/}).click();
      await nutrition.getByRole('tab',{name:/Foods/}).click();
      await nutrition.getByRole('heading',{name:'Saved foods'}).waitFor();
      assert.equal(await nutrition.locator('.nutrition-overview').isVisible(),false);
      await shot(page,'saved-foods-'+width);
      await button(nutrition,'‹ Nutrition').click();
      await overview.waitFor();
      const mealAdd=nutrition.getByRole('button',{name:'Add food to Breakfast',exact:true}).filter({visible:true});
      assert.ok((await mealAdd.boundingBox()).height>=44);
      await mealAdd.click();
      const dialog=page.getByRole('dialog');
      await dialog.getByRole('heading',{name:'Log food',exact:true}).waitFor();
      assert.match(await dialog.innerText(),/Breakfast/);
      await shot(page,'nutrition-logger-'+width);
      await button(dialog,'Select ›').click();
      await dialog.getByRole('option',{name:/Fixture oats/}).click();
      await dialog.locator('fieldset input').fill('150');
      await dialog.getByText('300',{exact:true}).waitFor();
      await shot(page,'nutrition-portion-'+width);
      if(width===390) {
        const count=server.states[ownerA].entries.length;
        await button(dialog,'Add to diary').click();
        await dialog.waitFor({state:'hidden'});
        assert.equal(server.states[ownerA].entries.length,count+1);
        assert.equal(server.states[ownerA].entries.at(-1).meal,'Breakfast');
        await overview.getByTestId('nutrition-wheel').getByText('960',{exact:true}).waitFor();
        await nutrition.getByRole('button',{name:/Open food diary for/}).click();
        await nutrition.getByRole('heading',{name:'Food diary',exact:true}).waitFor();
        await nutrition.locator('#fm-meal-Breakfast').getByRole('button',{name:'Edit Fixture oats'}).waitFor();
        assert.equal(await nutrition.locator('.nutrition-overview').isVisible(),false);
        await shot(page,'nutrition-diary-390');
        server.states[ownerA].entries.pop();
      }
      assert.deepEqual(errors,[]);
    } finally {await context.close();}
  }
  console.log('PASS Nutrition overview and meal sheet at 320/390/402px, one energy total, three macros, direct Breakfast, calculated portion, one save and existing diary.');
}

async function verifyTrainingRoutes() {
  for (const [width,height] of [[390,844],[320,568]]) {
    const server=backend();
    server.hydrationMl=900;
    const {context,page,errors}=await open(server,width,height);
    const local=()=>page.getByRole('navigation',{name:'Training destinations',exact:true});
    const current=label=>local().getByRole('link',{name:label,exact:true}).and(local().locator('[aria-current=page]')).waitFor();
    try {
      if(width===320)await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='125%'));
      await homeToTraining(page);
      const nutrition=training(page).locator('section[aria-label="Nutrition today"]');
      await nutrition.getByTestId('training-water').filter({hasText:/^0\.9 L$/}).waitFor();
      assert.deepEqual(await nutrition.locator('[data-macro]').evaluateAll(arcs=>arcs.map(arc=>[arc.dataset.macro,Number(arc.getAttribute('r'))])),
        [['protein',47],['carbs',38],['fat',29]]);
      assert.equal(await nutrition.getByText('660',{exact:true}).count(),1);
      const [title,tabs,card,log,diary,resume,mainDock]=await Promise.all([
        training(page).getByRole('heading',{name:'Training',exact:true}),local(),nutrition,button(nutrition,'Log food'),
        button(nutrition,'Food diary'),button(training(page),'Resume workout'),dock(page),
      ].map(node=>node.boundingBox()));
      assert.ok(title.y+title.height<=tabs.y+1&&tabs.y+tabs.height<=card.y+1,'top tabs between title and cards');
      assert.ok(Math.abs(log.y-diary.y)<1&&log.height>=44&&diary.height>=44,'food actions in one 44px row');
      if(width===390)assert.ok(resume.y+resume.height<=mainDock.y,'Resume clears dock');
      await shot(page,'training-'+width);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      for(const label of ['Nutrition','Workouts','Weight','Strength']){
        const rect=await local().getByRole('link',{name:label,exact:true}).boundingBox();
        assert.ok(rect.height>=44);
      }
      await local().getByRole('link',{name:'Nutrition',exact:true}).click();
      await page.getByTestId('hydration-total').filter({hasText:/^900 ml$/}).waitFor();
      server.hydrationMl=350;
      await page.reload();
      await page.getByTestId('hydration-total').filter({hasText:/^350 ml$/}).waitFor();
      server.hydrationError=true;
      await page.reload();
      await page.getByText('Could not load water records. Try again.',{exact:true}).waitFor();
      assert.equal(await page.getByTestId('hydration-total').innerText(),'— ml');
      await local().locator('..').getByRole('link',{name:'‹ Training',exact:true}).click();
      await nutrition.getByTestId('training-water').getByLabel('Water unavailable').waitFor();
      server.hydrationError=false;
      await button(training(page),'Food diary').click();
      await page.getByRole('heading',{name:'Food diary',exact:true}).waitFor();
      await current('Nutrition');
      await page.reload();
      await page.getByRole('heading',{name:'Food diary',exact:true}).waitFor();
      await current('Nutrition');
      await shot(page,'training-diary-'+width);
      await local().getByRole('link',{name:'Weight',exact:true}).click();
      await current('Weight');
      assert.equal(await page.locator('.one-tabbar [aria-label="Training"]').getAttribute('aria-current'),'page');
      await page.goBack();
      await page.getByRole('heading',{name:'Food diary',exact:true}).waitFor();
      await local().getByRole('link',{name:'Workouts',exact:true}).click();
      await current('Workouts');
      await button(page,'Exercise library').click();
      await page.getByLabel('Search exercises').waitFor();
      await page.reload();
      await page.getByLabel('Search exercises').waitFor();
      await shot(page,'training-library-'+width);
      await local().getByRole('link',{name:'Strength',exact:true}).click();
      await current('Strength');
      assert.equal(new URL(page.url()).hash,'#progress?from=training');
      await page.goto(origin+'/#body-weight');
      await page.locator('.fm-weight-detail').waitFor();
      assert.equal(await local().count(),0);
      assert.equal(await page.locator('.one-tabbar [aria-label="Home"]').getAttribute('aria-current'),'page');
      await page.getByRole('link',{name:'‹ Home',exact:true}).click();
      await page.locator('.one-root[data-screen="home"]').waitFor();
      for(const url of ['#nutrition','#nutrition-log','#nutrition-nutrients']){
        await page.goto(origin+'/'+url);
        await page.locator('.one-root[data-screen="nutrition"]').waitFor();
        assert.equal(await local().count(),0);
        assert.equal(await page.locator('.one-tabbar [aria-label="Home"]').getAttribute('aria-current'),'page');
      }
      await page.goto(origin+'/#settings');
      await page.getByRole('link',{name:/Export data/}).filter({visible:true}).click();
      await page.getByText('Export all your records as JSON, or choose a table for CSV.').waitFor();
      assert.deepEqual(errors,[]);
      console.log('PASS Fitness origins, diary reload, browser Back, exercise library reload, legacy Home and Settings export',width);
    } finally {await context.close();}
  }
  await verifyJourney();
  await verifyPlans();
}

async function verifyTrainingImage() {
  assert.ok(!intercepted,'resource timing requires actual loopback HTTP');
  for (const [width,height] of [[390,844],[1280,900]]) {
    const {context,page}=await open(backend(),width,height);
    try {
      const requests=[];
      page.on('request',request=>{
        if(new URL(request.url()).pathname==='/assets/training-dumbbell-v2.png')requests.push(request);
      });
      await page.goto(origin+'/#home');
      await page.getByRole('button',{name:'Training',exact:true}).filter({visible:true}).first().click();
      await page.waitForURL(/#training$/);
      await page.locator('.one-workout-art').waitFor({state:'attached'});
      await page.waitForFunction(()=>!!document.querySelector('.fm-training,.fm-training-desktop'));
      if(width>=768||process.argv.includes('--image-before'))await page.waitForFunction(()=>document.querySelector('.one-workout-art')?.naturalWidth>0);
      else await page.waitForFunction(()=>performance.now()>1500);
      const stats=await page.locator('.one-workout-art').evaluate(async img=>{
        if(img.currentSrc)await img.decode();
        return {width:img.naturalWidth,height:img.naturalHeight,rgbaBytes:img.naturalWidth*img.naturalHeight*4};
      });
      const resources=await Promise.all(requests.map(async request=>{
        const response=await request.response();
        assert.equal(response.status(),200);
        await response.finished();
        const sizes=await request.sizes();
        return {transfer:sizes.responseHeadersSize+sizes.responseBodySize,encoded:sizes.responseBodySize,
          decoded:(await response.body()).byteLength};
      }));
      console.log('Cold Training image',width,JSON.stringify({requests:requests.length,...stats,resources}));
      if(!process.argv.includes('--image-before')&&width===390) {
        assert.equal(requests.length,0);
        assert.equal(stats.rgbaBytes,0);
      } else {
        assert.equal(requests.length,1);
        assert.ok(stats.rgbaBytes>0&&resources[0].transfer>0&&resources[0].decoded>0);
      }
      await shot(page,'image-'+width);
    } finally {await context.close();}
  }
}

async function verifyWeeklyReport() {
  const server=backend();
  const data=server.states[ownerA];
  data.exercises.push({id:'row',name:'Fixture row',muscle:'Back',equipment:'Cable',notes:''});
  const entry=(id,offset,status,exerciseId,sets)=>({
    ...workout,id,date:shiftDay(today,offset),status,finishedAt:status==='completed'?syntheticNow.getTime():null,
    exercises:[{...workout.exercises[0],exerciseId,sets:sets.map((completed,i)=>({...workout.exercises[0].sets[0],id:id+i,completed}))}],
  });
  data.workouts.push(entry('current-chest',0,'completed','bench',[true,false,true]));
  data.workouts.push(entry('prior-chest',-7,'completed','bench',[true]));
  data.workouts.push(entry('later-last-week',-6,'completed','bench',[true,true,true]));
  data.workouts.push(entry('current-back',0,'completed','row',[true]));
  data.workouts.push(entry('future-back',1,'completed','row',[true,true,true]));
  data.workouts.push(entry('current-unclassified',0,'completed','deleted-lift',[true]));
  data.workouts[0].exercises[0].sets[0].completed=true;

  for(const width of [320,390]) {
    const {context,page,errors}=await open(server,width,width===390?844:568);
    try {
      await homeToTraining(page);
      if(width===320)await page.addStyleTag({content:'html{font-size:150% !important}'});
      if(width===390)await page.getByRole('navigation',{name:'Training destinations'}).getByRole('link',{name:'Workouts',exact:true}).click();
      await page.getByText('Weekly report',{exact:true}).filter({visible:true}).first().click();
      const report=page.getByRole('region',{name:'Weekly report',exact:true});
      const list=report.getByRole('group',{name:'Muscle list'});
      const history=page.getByRole('region',{name:'Selected muscle history'});
      await report.getByText(/4 completed sets$/).waitFor();
      assert.equal(await list.getByRole('button',{name:'Calves 0',exact:true}).isVisible(),false);
      await page.getByRole('link',{name:'Workouts',exact:true}).and(page.locator('[aria-current=page]')).waitFor();
      const back=list.getByRole('button',{name:'Back 1',exact:true});
      assert.ok((await back.boundingBox()).height>=44);
      await back.press('Enter');
      await history.getByText('Fixture row',{exact:true}).waitFor();
      assert.equal(await history.getByText(/Same days last week/).count(),0);
      await page.goBack();
      await report.getByRole('heading',{name:'Weekly report'}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.evaluate(()=>window.scrollTo(0,0));
      await shot(page,'weekly-report-'+width);
      await report.locator('path[data-muscle=Chest]').first().click();
      await history.getByRole('heading',{name:'Chest',exact:true}).waitFor();
      await history.getByRole('heading',{name:'2 sets',exact:true}).waitFor();
      await history.getByText('Same days last week',{exact:true}).waitFor();
      assert.equal(await history.getByText('Bench press',{exact:true}).count(),3);
      await history.getByText('Set 1',{exact:true}).waitFor();
      await history.getByText('Set 3',{exact:true}).waitFor();
      assert.equal(await history.getByText('Set 2',{exact:true}).count(),0);
      await page.reload();
      await history.getByRole('heading',{name:'Chest',exact:true}).waitFor();
      await shot(page,'weekly-report-detail-'+width);
      await history.getByRole('button',{name:'‹ Weekly report'}).click();
      await list.getByRole('button',{name:'Unclassified 1',exact:true}).click();
      await history.getByText('Unknown exercise',{exact:true}).waitFor();
      await page.goBack();
      await list.getByText('All muscles',{exact:true}).click();
      await list.getByRole('button',{name:'Calves 0',exact:true}).click();
      await history.getByText('No completed sets recorded for this group.',{exact:true}).waitFor();
      assert.deepEqual(errors,[]);
      assert.equal(server.writes.length,0);
      console.log('PASS weekly report',width,'confirmed sets, prior matched dates, history, map and keyboard selection, reload, no writes');
    } finally {await context.close();}
  }
}

async function verifyDeepPages() {
  for(const [width,height,scale] of [[390,844,100],[320,568,150]]) {
    const server=backend();
    const data=server.states[ownerA];
    const recent=data.measurements.at(-1);
    data.workouts[0].exercises[0].rest=90;
    recent.waist=81;
    const olderDate=shiftDay(today,-20);
    data.measurements.push({...recent,id:'older-weigh-in',date:olderDate,weight:83});
    data.measurements.push({...recent,id:'duplicate-day',date:shiftDay(today,-2),weight:80.7});
    data.workouts.push(...[0,-1,-2].map((offset,i)=>({
      ...structuredClone(workout),id:'finished-'+i,date:shiftDay(today,offset),
      startedAt:workout.startedAt+offset*86400000,finishedAt:syntheticNow.getTime()+offset*86400000,status:'completed',exercises:[{
        ...workout.exercises[0],sets:[{...workout.exercises[0].sets[0],weight:[60,62.5,57.5][i],reps:i===1?5:8,completed:true}],
      }],
    })));
    const {context,page,errors}=await open(server,width,height);
    const destinations=page.getByRole('navigation',{name:'Training destinations'});
    const go=name=>destinations.getByRole('link',{name,exact:true}).click();
    const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    try {
      await homeToTraining(page);
      if(scale!==100)await page.addStyleTag({content:`html{font-size:${scale}% !important}`});
      await go('Weight');
      const weight=page.locator('.fm-weight-detail');
      await weight.getByRole('heading',{name:'Body weight'}).waitFor();
      assert.equal(await weight.locator('.recorded-weight-latest time').getAttribute('datetime'),recent.date);
      for(const period of ['30 days','90 days','7 days']) {
        const option=button(weight,period);
        await option.click();
        assert.equal(await option.getAttribute('aria-pressed'),'true');
        assert.equal(await weight.locator(`.weight-records > ul button time[datetime="${olderDate}"]`).count(),0);
        assert.equal(await weight.locator('.recorded-weight-plot circle').count(),period==='7 days'?4:5);
      }
      await weight.locator('.recorded-weight-row button[aria-pressed]').nth(1).click();
      await weight.getByRole('status').filter({hasText:/80.5 kg/}).waitFor();
      const points=await weight.locator('.recorded-weight-plot circle').evaluateAll(items=>items.map(item=>item.getAttribute('cx')));
      assert.equal(new Set(points).size,3,'same-day readings share a date axis position');
      await noOverflow();
      if(width===390){
        const [latestBox,logBox]=await Promise.all([weight.getByRole('heading',{name:'Latest measurement'}).boundingBox(),button(weight,'+ Log weight').boundingBox()]);
        assert.ok(logBox.x>latestBox.x&&logBox.height>=44,'Log weight sits beside the latest reading');
      }
      await shot(page,'weight-'+width);
      await button(weight,'+ Log weight').click();
      const weightForm=page.getByRole('dialog',{name:'Log weight',exact:true});
      await weightForm.getByLabel('Date',{exact:true}).fill(recent.date);
      await weightForm.getByLabel(/^Body weight/).fill('79');
      assert.equal(await weightForm.getByLabel(/^Waist/).isVisible(),false);
      await shot(page,'log-weight-'+width);
      await button(weightForm,'Save measurement').click();
      await weightForm.waitFor({state:'hidden'});
      assert.equal(data.measurements.find(item=>item.id===recent.id).waist,81);
      await weight.getByRole('button',{name:/Edit weigh-in/}).first().click();
      const edit=page.getByRole('dialog',{name:'Edit measurement',exact:true});
      await edit.getByText('Optional measurements',{exact:true}).click();
      assert.equal(await edit.getByLabel(/^Waist/).inputValue(),'81');
      await edit.getByLabel(/^Waist/).fill('82');
      await button(edit,'Save measurement').click();
      await edit.waitFor({state:'hidden'});
      assert.equal(data.measurements.find(item=>item.id===recent.id).waist,82);

      await go('Strength');
      await page.getByRole('heading',{name:'Strength',exact:true}).waitFor();
      await page.getByText(/Previous logged session.*57.5 kg.*2.5 kg change at 8 reps/).waitFor();
      await page.getByText('60 kg × 8',{exact:true}).first().waitFor();
      assert.equal(await page.getByText('Body trend',{exact:true}).count(),0);
      await noOverflow();
      await page.locator('[data-sonner-toast]').filter({hasText:'Measurement saved'}).first().waitFor({state:'hidden'});
      await shot(page,'strength-'+width);
      await page.getByRole('link',{name:/Muscle map in Weekly report/}).click();
      await page.getByRole('heading',{name:'Weekly report',exact:true}).waitFor();
      await page.goBack();
      await page.getByRole('heading',{name:'Strength',exact:true}).waitFor();

      await go('Nutrition');
      const nutrition=page.getByRole('region',{name:'Energy and macros'});
      const wheel=nutrition.getByTestId('nutrition-wheel');
      await wheel.getByText('660',{exact:true}).waitFor();
      const arcs=await wheel.locator('[data-macro]').evaluateAll(nodes=>nodes.map(node=>[
        node.dataset.macro,Number(node.getAttribute('stroke-dasharray').split(' ')[0]),
      ]));
      assert.deepEqual(arcs.map(([key])=>key),['protein','carbs','fat']);
      for(const [i,[key,progress]] of arcs.entries())assert.ok(Math.abs(progress-[33,99,13.2][i]/data.targets[key]*100)<0.01);
      await noOverflow();
      if(width===390){
        const log=page.getByRole('button',{name:'Log food',exact:true}).filter({visible:true});
        const [logBox,dockBox]=await Promise.all([log.boundingBox(),dock(page).boundingBox()]);
        assert.ok(logBox.height>=44&&logBox.y+logBox.height<=dockBox.y);
        assert.equal(await page.getByRole('heading',{name:'Nutrition',exact:true}).count(),1);
        const mealGrid=page.getByRole('heading',{name:'Food diary',exact:true}).locator('../..');
        const [diaryBox,waterBox]=await Promise.all([mealGrid.boundingBox(),page.getByRole('region',{name:'Hydration',exact:true}).boundingBox()]);
        const gutter=waterBox.y-(diaryBox.y+diaryBox.height);
        assert.ok(gutter>=7&&gutter<=12,'rendered diary to hydration gutter '+gutter);
        const headings=await page.getByRole('heading',{name:/^(Energy & macros|Food diary|Hydration|Micronutrients)$/}).evaluateAll(nodes=>nodes.map(node=>{
          const style=getComputedStyle(node);
          return [node.textContent,style.fontSize,style.fontWeight,style.lineHeight];
        }));
        const wheelBox=await wheel.boundingBox();
        const headingBox=await nutrition.getByRole('heading',{name:'Energy & macros',exact:true}).boundingBox();
        console.log('Nutrition layout',JSON.stringify({wheelWidth:wheelBox.width,wheelTop:wheelBox.y,headingToWheel:wheelBox.y-headingBox.y-headingBox.height,gutter,headings}));
        assert.ok(wheelBox.width>=129&&wheelBox.width<=132);
        assert.equal(headings.length,4);
        assert.equal(new Set(headings.map(([,size,weight,height])=>[size,weight,height].join('/'))).size,1);
        for(const name of ['Breakfast','Lunch','Dinner','Snacks']){
          const mealAction=mealGrid.getByRole('button',{name:'Add food to '+name,exact:true});
          assert.ok((await mealAction.boundingBox()).height>=44);
          assert.equal(await mealAction.getByText('Add',{exact:true}).count(),1);
        }
      }
      await shot(page,'nutrition-'+width);
      await page.getByRole('button',{name:'Log food',exact:true}).filter({visible:true}).click();
      const recentPicker=page.getByRole('dialog',{name:'Log food',exact:true});
      await recentPicker.getByText(/Review for Lunch/).waitFor();
      await recentPicker.getByRole('button',{name:/Fixture oats/}).click();
      const portion=page.getByRole('dialog',{name:'Set portion',exact:true});
      const qty=portion.locator('fieldset input');
      assert.ok(['130','200'].includes(await qty.inputValue()));
      await qty.fill('125');
      await portion.getByText('250',{exact:true}).waitFor();
      await shot(page,'recent-portion-'+width);
      assert.equal(server.writes.filter(w=>w.collection==='entries').length,0);
      if(width===390){
        await portion.getByRole('button',{name:'Add to diary',exact:true}).click();
        await portion.waitFor({state:'hidden'});
        const entries=server.writes.filter(w=>w.collection==='entries');
        assert.equal(entries.length,1);
        assert.deepEqual([entries[0].value.date,entries[0].value.meal,entries[0].value.quantity],[today,'Lunch',125]);
      } else await portion.getByRole('button',{name:'Cancel',exact:true}).click();
      await button(nutrition,'Diary').click();
      const diary=page.locator('.one-food-page');
      await diary.getByRole('heading',{name:'Food diary',exact:true}).waitFor();
      await button(diary,'Previous diary day').click();
      await diary.getByRole('region',{name:'Daily diary totals'}).getByText('2,000 kcal',{exact:true}).waitFor();
      await button(diary,'Next diary day').click();
      await diary.getByRole('region',{name:'Daily diary totals'}).getByText(width===390?'910 kcal':'660 kcal',{exact:true}).waitFor();
      await shot(page,'diary-'+width);
      await destinations.locator('..').getByRole('link',{name:'‹ Training',exact:true}).click();
      const workoutButton=button(training(page),'Resume workout');
      await workoutButton.click();
      const active=page.locator('.training-workout');
      await active.getByLabel('Bench press, set 1, weight kg',{exact:true}).waitFor();
      await noOverflow();
      await shot(page,'active-workout-'+width);
      await page.reload();
      assert.equal(await active.getByLabel('Bench press, set 1, weight kg',{exact:true}).inputValue(),'30');
      await active.getByRole('checkbox',{name:'Bench press, set 1, complete',exact:true}).click();
      await active.getByRole('button',{name:'Add 15 seconds of rest'}).waitFor();
      await shot(page,'rest-active-'+width);
      await button(active,'Skip').click();
      await active.getByRole('button',{name:'Add 15 seconds of rest'}).waitFor({state:'hidden'});
      await button(active,'Finish workout').click();
      const finish=page.getByRole('dialog',{name:'Finish workout?'});await finish.waitFor();
      await button(finish,'Keep training').click();
      assert.deepEqual(errors,[]);
      console.log('PASS Fitness deep pages',width,'text',scale,'weight preservation, period, Strength, wheel, diary dates, exact active set and reload');
    } finally {await context.close();}
  }
}

async function verifyWeightGoal() {
  const server=backend();
  const data=server.states[ownerA];
  const template=data.measurements[0];
  data.measurements=[-35,-28,-21,-14,-7,0].map((offset,i)=>({...template,id:'goal-'+i,date:shiftDay(today,offset),weight:84-i}));
  const {page,context,errors}=await open(server,390,844);
  try {
    await homeToTraining(page);
    await page.getByRole('navigation',{name:'Training destinations'}).getByRole('link',{name:'Weight',exact:true}).click();
    const weight=page.locator('.recorded-weight');
    await weight.getByRole('heading',{name:'Body weight'}).waitFor();
    const toggle=button(weight,'Goal projection');
    const plot=weight.locator('.recorded-weight-plot');
    const dots=plot.locator('circle');
    const estimate=plot.locator('.goal-projection-estimate');
    const target=plot.locator('.goal-projection-target');
    const month=weight.getByText(/Estimated at current trend · around/);
    const thirty=button(weight,'30 days');
    await thirty.click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(await dots.count(),5);
    assert.equal(await estimate.count(),0);
    assert.equal(await plot.count(),1);
    await shot(page,'weight-projection-off-390');
    await toggle.click();
    await month.waitFor();
    assert.equal(await estimate.count(),1);
    assert.equal(await target.count(),1);
    assert.equal(await plot.count(),1);
    assert.equal(await dots.count(),5);
    assert.equal(await thirty.getAttribute('aria-pressed'),'true');
    await shot(page,'weight-projection-on-390');
    await button(weight,'7 days').click();
    await month.waitFor();
    assert.equal(await estimate.count(),1);
    assert.equal(await dots.count(),1);
    assert.equal(await weight.getByText(/from first to last reading/).count(),0);
    await toggle.click();
    assert.equal(await estimate.count(),0);
    data.measurements=data.measurements.slice(-2);
    await page.reload();
    await toggle.click();
    await weight.getByText(/An estimate needs at least six measured days/).waitFor();
    assert.equal(await plot.count(),1);
    assert.equal(await target.count(),1);
    assert.equal(await estimate.count(),0);
    assert.equal(server.writes.length,0);
    assert.deepEqual(errors,[]);
    await shot(page,'weight-projection-sparse-390');
    console.log('PASS one Weight plot, projection off/on/sparse, exact selected range points, and no writes');
  } finally {await context.close();}
}

async function verifyWater() {
  const unauthenticated=await worker.dispatchFetch(origin+'/api/hydration?date='+today+'&expectedOwner='+ownerA);
  assert.equal(unauthenticated.status,401);
  console.log('PASS unauthenticated local Worker GET /api/hydration: 401');
  const server=backend();
  server.water=new Map();
  server.waterPosts=[];
  const {page,context,errors}=await open(server);
  const water=page.getByRole('region',{name:'Hydration',exact:true});
  const total=value=>water.getByTestId('hydration-total').getByText(value+' ml',{exact:true}).waitFor();
  const retry=button(water,'Retry water update');
  try {
    await page.goto(origin+'/#home');
    const home=page.locator('.one-root[data-screen="home"] .fm-home:visible').first();
    await home.getByRole('button',{name:/^Body weight/}).click();
    await page.locator('.recorded-weight').waitFor();
    assert.equal(await page.locator('.recorded-weight-plot').count(),1);
    assert.equal(await page.getByRole('navigation',{name:'Training destinations'}).count(),0);
    await page.goBack();
    await button(home,'Log Nutrition').click();
    await page.getByRole('dialog',{name:'Log food'}).waitFor();
    assert.equal(new URL(page.url()).hash,'#nutrition-log');
    await homeToTraining(page);
    await page.getByRole('navigation',{name:'Training destinations'}).getByRole('link',{name:'Nutrition',exact:true}).click();
    await total(0);
    for(const [amount,value] of [[250,250],[500,750]]){
      const add=button(water,'Add '+amount+' mL water');
      assert.ok((await add.boundingBox()).height>=44);
      await add.click();
      await total(value);
    }
    await button(water,'Custom').click();
    const dialog=page.getByRole('dialog',{name:'Add water'});
    await dialog.getByLabel('Custom amount (mL)').fill('333');
    await shot(page,'nutrition-custom-390');
    await button(dialog,'Add custom water').click();
    await button(dialog,'Retry water update').waitFor();
    await button(dialog,'Close').click();
    await retry.waitFor();
    await total(750);
    const pending=server.waterPosts.at(-1);
    const originalDate=pending.value.date;
    server.owner=ownerB;
    await page.reload();
    await total(0);
    assert.equal(await retry.count(),0);
    assert.equal(server.waterPosts.length,3);
    server.owner=ownerA;
    await page.reload();
    await total('1,083');
    await retry.waitFor();
    await page.getByRole('button',{name:/Change date/}).click();
    await page.getByRole('button',{name:'Previous day',exact:true}).click();
    await total(0);
    assert.equal(await retry.count(),0);
    assert.equal(server.waterPosts.length,3);
    await page.getByRole('button',{name:'Next day',exact:true}).click();
    await total('1,083');
    await retry.click();
    await retry.waitFor({state:'hidden'});
    assert.equal(server.waterPosts.length,4);
    assert.deepEqual(server.waterPosts.at(-1),pending);
    assert.equal(server.water.size,3);
    assert.ok([...server.water.values()].every(value=>value.date===originalDate));
    await page.reload();
    await total('1,083');
    assert.equal(await retry.count(),0);
    assert.equal(server.waterPosts.length,4);
    await water.evaluate(node=>node.scrollIntoView({block:'center'}));
    await shot(page,'nutrition-water-390');
    server.auth='preview';
    await page.reload();
    await water.getByText(/water logging is not available in preview/).waitFor();
    assert.equal(await button(water,'Add 250 mL water').count(),0);
    assert.equal(await button(water,'Custom').count(),0);
    assert.equal(server.waterPosts.length,4);
    assert.deepEqual(errors,[]);
    console.log('PASS Home shortcuts and read-only demo');
    console.log('PASS water 0 → 250 → 750 → 1083, date and A/B isolation, lost custom acknowledgement, same-ID retry, and reload');
  } finally {await context.close();}
}

async function verifyPolish() {
  const destinations=[
    ['Home','home'],['Academics','academics'],['Financials','financials'],
    ['Training','training'],['Calendar','calendar'],
  ];
  const details=[
    ['my-tasks-habits','my-tasks'],['my-tasks-habit-details','my-tasks'],
    ['academic-courses','academic-courses'],['academic-study','academic-study'],
    ['academic-exams','academic-exams'],['academic-tasks','academic-tasks'],
    ['nutrition?from=training','nutrition'],['workout?from=training','workout'],
    ['body-weight?from=training','body-weight'],['progress?from=training','progress'],
    ['training-week','training-week'],['settings','settings'],
    ['settings-preferences','settings-detail'],['settings-training','settings-detail'],
    ['settings-nutrition','settings-detail'],['settings-account','settings-detail'],
    ['notifications','notifications'],
  ];
  for(const [width,height,scale] of [[390,844,100],[320,700,150],[1366,900,100]]) {
    const server=backend();
    server.polish=true;
    server.finance={[ownerA]:{...emptyFinance(),budget:35000,
      accounts:[{id:'qa-cash',name:'Fixture wallet',kind:'Cash',opening:7800}],
      transactions:[{id:'qa-expense',accountId:'qa-cash',toAccountId:'',kind:'Expense',amount:1200,date:today,category:'Groceries',note:'Fixture shop',recurringId:''}]}};
    const data=server.states[ownerA];
    data.academicTasks=[{id:'academic-task',title:'Fixture report deadline',subject:'Control systems',dueDate:shiftDay(today,1),priority:'High',completed:false,createdAt:syntheticNow.getTime()}];
    data.studyEvents=[
      {id:'repeat-study',title:'Fixture weekly study',subject:'Control systems',kind:'Study',notes:'',date:shiftDay(today,-7),startTime:'10:00',endTime:'11:00',repeat:'weekly',repeatUntil:''},
      {id:'overnight',title:'Fixture overnight study',subject:'Control systems',kind:'Study',notes:'',date:shiftDay(today,-1),endDate:today,startTime:'23:40',endTime:'00:40',repeat:'none',repeatUntil:''},
      {id:'routine',title:'Fixture gym',subject:'Gym',kind:'Gym',notes:'',date:today,startTime:'07:00',endTime:'08:00',repeat:'none',repeatUntil:''},
    ];
    const {context,page,errors}=await open(server,width,height);
    page.on('console',message=>{if(message.type()==='error')console.log('BROWSER',message.text());});
    await page.addInitScript(({scale,owner,today})=>{
      if(scale!==100)document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('font-size',scale+'%','important'));
      localStorage.setItem('adp-academics-device-v1:'+owner,JSON.stringify({activePlanSubject:'Control systems',goals:{},hidden:[],plans:{'Control systems':{
        copiedAt:Date.parse(today+'T00:00:00Z'),tasks:[{id:'079908bf-4d3b-4828-935e-ec2f60758b71',title:'Verify the controller state',done:false}],
      }}}));
    },{scale,owner:ownerA,today});
    const root=page.locator('.one-root');
    const nav=width<768?dock(page):page.getByRole('navigation',{name:'Workspace',exact:true});
    const visit=async(hash,screen)=>{
      await page.goto(origin+'/#'+hash);
      await root.and(page.locator('[data-screen="'+screen+'"]')).waitFor();
      await page.locator('.workspace-loading').waitFor({state:'hidden'});
    };
    const capture=async(name)=>{
      await page.evaluate(()=>window.scrollTo(0,0));
      await shot(page,name+'-'+width);
      const audit=await page.evaluate(()=>{
        const usable=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
        const small=[...document.querySelectorAll('button,a[href],summary')].filter(usable)
          .map(e=>({text:(e.getAttribute('aria-label')||e.textContent).trim().slice(0,50),h:Math.round(e.getBoundingClientRect().height),w:Math.round(e.getBoundingClientRect().width)}))
          .filter(e=>e.h<44||e.w<44);
        const viewport=document.documentElement.clientWidth;
        const offscreen=[...document.querySelectorAll('.one-content :is(main,article,section,form)')].filter(usable)
          .map(e=>({name:e.className?.toString().slice(0,95),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)}))
          .filter(e=>e.left<-1||e.right>viewport+1).slice(0,10);
        return {viewport,width:document.documentElement.scrollWidth,small:small.slice(0,12),smallCount:small.length,offscreen};
      });
      console.log('LAYOUT',name,width,JSON.stringify(audit));
      if(!baseline){
        assert.equal(audit.width,audit.viewport,name+' overflow at '+width);
        assert.deepEqual(audit.offscreen,[],name+' offscreen panels at '+width);
        assert.equal(audit.smallCount,0,name+' undersized buttons, links or disclosures at '+width);
      }
    };
    try {
      await visit('home','home');
      await capture('home');
      for(const [name,screen] of destinations.slice(1)){
        if(baseline)await visit(screen,screen);
        else await button(nav,name).click();
        await root.and(page.locator('[data-screen="'+screen+'"]')).waitFor();
        if(!baseline)assert.equal(await button(nav,name).getAttribute('aria-current'),'page');
        await capture(screen);
      }
      for(const [hash,screen] of details){
        await visit(hash,screen);
        await capture(hash.split('?')[0]);
      }
      if(width<768){
        await visit('academics','academics');
        await page.getByText('Verify the controller state',{exact:true}).waitFor();
        const plan=page.getByRole('button',{name:'Study plans',exact:true});
        const agenda=page.getByRole('button',{name:'7-day agenda',exact:true});
        const hasPlan=await plan.isVisible();
        await agenda.focus();
        await page.keyboard.press('Enter');
        const sheet=page.getByRole('dialog',{name:'7-day agenda'});
        await sheet.waitFor();
        const hasRecurring=await sheet.getByText(/Fixture weekly study/).isVisible();
        const hasOvernight=await sheet.getByText(/Fixture overnight study/).isVisible();
        console.log('ACADEMICS',width,JSON.stringify({hasPlan,hasRecurring,hasOvernight}));
        await shot(page,'agenda-sheet-'+width);
        if(!baseline){
          assert.ok(hasPlan&&hasRecurring&&hasOvernight);
          assert.equal(await sheet.getByText(/Fixture gym/).count(),0);
          assert.equal(await sheet.getByText(/00:00–00:40 · Fixture overnight study/).count(),1);
          assert.equal(await sheet.getByText(/10:00–11:00 · Fixture weekly study/).count(),1);
          await page.keyboard.press('Escape');
          await sheet.waitFor({state:'hidden'});
          assert.equal(await agenda.evaluate(el=>el===document.activeElement),true);
          await plan.click();
          await root.and(page.locator('[data-screen="academic-courses"]')).waitFor();
          await page.getByLabel('Tasks, in study order').waitFor();
          await page.goBack();
          await root.and(page.locator('[data-screen="academics"]')).waitFor();
          await button(root,'Settings').click();
          const search=page.getByLabel('Search settings',{exact:true});
          await search.fill('study plan');
          const link=page.locator('a[href="#academic-courses?plans=1"]');
          await link.waitFor();
          assert.equal(await page.locator('.prefs-list a').count(),1);
          await shot(page,'study-search-'+width);
          await button(root,'Clear search').click();
          assert.equal(await search.evaluate(e=>e===document.activeElement),true);
          await search.fill('copied');
          await link.focus();
          await page.keyboard.press('Enter');
          await page.getByLabel('Tasks, in study order').waitFor();
          await page.goBack();
          await search.waitFor();
          console.log('PASS keyboard agenda, local-day times, Study plans from Academics and Settings, focus, back',width);
        }
      }
      assert.deepEqual(errors,[]);
      assert.equal(server.writes.length,0);
    }finally{await context.close();}
  }
}

// The existing checklist is the only place that writes. A date is a navigation action.
async function verifyHabitCalendar() {
  for(const [width,height,scale] of [[390,844,100],[320,700,150],[1366,900,100]]){
    const server=backend();
    server.polish=server.habitCalendar=true;
    const fixture=server.states[ownerA];
    fixture.customHabits=[{id:'custom-book',label:'Read a chapter',period:'Evening',target:1,unit:'done',startDate:'2026-12-03'}];
    const add=(date,habitId,value)=>fixture.habitLogs.push({date,habitId,value,id:date+'_'+habitId});
    add('2026-12-01','prayer_am',1);
    add('2026-12-02','steps',0);
    add('2026-12-04','custom-book',1);
    add('2026-12-07','steps',4500);
    add('2026-12-08','steps',10390);
    add('2026-12-08','prayer_am',1);
    add('2026-11-30','pushups',5);
    const {context,page,errors}=await open(server,width,height);
    try{
      if(scale!==100)await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('font-size','150%','important')));
      await page.goto(origin+'/#home');
      const home=page.locator('[data-screen="home"]');
      await home.waitFor();
      if(width<768){
        await button(home,'Tasks & Habits').click();
        await button(page.getByRole('group',{name:'Tasks and habits sections'}),'Habits').click();
      }else await page.goto(origin+'/#my-tasks-habits');
      const history=page.locator('details').filter({has:page.locator('summary',{hasText:'Change date and view monthly progress'})}).first();
      const reveal=async()=>{
        const heading=history.locator('summary').first();
        await heading.waitFor();
        if(!await history.evaluate(el=>el.open))await heading.click();
        await heading.evaluate(el=>el.scrollIntoView({block:'start'}));
      };
      await reveal();
      await shot(page,'habit-month-'+width);
      const input=history.getByLabel('Selected date',{exact:true});
      await input.fill('2026-11-30');
      await page.getByRole('heading',{name:/Habits ·/}).waitFor();
      await reveal();
      const dated=history.getByRole('group',{name:'November 2026'});
      console.log('MONTH',width,'date',await input.inputValue(),'matches',await dated.count());
      await shot(page,'habit-prior-'+width);
      if(baseline)continue;
      await dated.waitFor();
      assert.equal(await dated.locator('button[data-day]').count(),30);
      assert.equal(await history.getByText('Read a chapter',{exact:true}).count(),0);
      await input.fill(today);
      const current=history.getByRole('group',{name:'December 2026'});
      await current.waitFor();
      assert.equal(await current.locator('button[data-day]').count(),8);
      assert.ok(await current.locator('button[data-day]').evaluateAll(days=>days.every(el=>el.offsetWidth>=44&&el.offsetHeight>=44)));
      const day=n=>current.locator('[data-day="2026-12-0'+n+'"]');
      assert.match(await day(2).getAttribute('aria-label'),/0 of 8.*1 logged/);
      assert.match(await day(3).getAttribute('aria-label'),/No entries/);
      assert.match(await day(4).getAttribute('aria-label'),/1 of 9/);
      assert.equal(server.writes.length,0);
      await day(2).focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.activeElement?.tagName==='H2'&&document.activeElement.textContent.includes('Habits'));
      await shot(page,'habit-selected-'+width);
      assert.equal(await input.inputValue(),'2026-12-02');
      assert.equal(server.writes.length,0);
      const habit=page.getByRole('checkbox',{name:'Morning prayer',exact:true}).first();
      await habit.click();
      await page.waitForFunction(()=>document.querySelector('[role=checkbox][aria-checked=true]'));
      assert.equal(server.writes.length,1);
      assert.deepEqual(server.writes[0],{owner:ownerA,collection:'habitLogs',value:{id:'2026-12-02_prayer_am',date:'2026-12-02',habitId:'prayer_am',value:1}});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      for(const owner of [ownerB,ownerA]){
        server.owner=owner;
        await page.reload();
        await reveal();
        await current.waitFor();
        assert.equal(await input.inputValue(),today);
        assert.match(await day(2).getAttribute('aria-label'),owner===ownerA?/1 of 8.*2 logged/:/No entries/);
      }
      assert.equal(server.writes.length,1);
      assert.deepEqual(errors,[]);
      console.log('PASS selected month, dates and historical save, no write on navigation, A/B/A reload',width);
    }finally{await context.close();}
  }
}
