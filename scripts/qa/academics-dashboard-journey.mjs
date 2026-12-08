import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {resolve,relative,extname,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';

const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const root=resolve('dist/client'),origin='http://127.0.0.1:8374';
const worker=await localWorker({accounts:true});
const browser=await chromium.launch({executablePath:process.env.ADP_BROWSER,headless:true});
const now=new Date(),date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome'}).format(now);
const subject='Automatic Control',task='Work through state feedback';
const owner='fixture-a';
const routineLabels=['Gym','General study','Morning routine','Sleep','Break','Meals'];
const realCourses=[subject,'Modeling and Simulations','Machine Design','Electronics','Engineering Seminar'];
async function api(path,body,id=owner){
 const r=await worker.dispatchFetch(origin+'/api/'+path,{headers:{cookie:'adp_access='+id,origin,'X-ADP-Document-Version':'2','Content-Type':'application/json','X-ADP-Expected-Account':id},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal(r.status,200,await r.clone().text());return r.json();
}
const writeFitness=(collection,value)=>api('fitness',{action:'save',collection,value,expectedOwner:owner});
const assetTypes={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
async function fixturePage(width,identity,colorScheme){
 const context=await browser.newContext({viewport:{width,height:width===402?874:844},timezoneId:'Europe/Rome',colorScheme,serviceWorkers:'block'});
 const page=await context.newPage();page.setDefaultTimeout(7500);
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  const resource=resolve(root,'.'+url.pathname),rel=relative(root,resource);
  if(rel&&!rel.startsWith('..')&&!isAbsolute(rel)&&await stat(resource).then(s=>s.isFile(),()=>false))
   return route.fulfill({body:await readFile(resource),contentType:assetTypes[extname(resource)]});
  const response=await worker.dispatchFetch(req.url(),{headers:{...req.headers(),cookie:'adp_access='+identity},method:req.method(),...(req.postData()?{body:req.postData()}:{})});
  const headers=Object.fromEntries(response.headers);delete headers['content-encoding'];delete headers['content-length'];
  return route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
 });
 return {context,page};
}
let fixtureAccount;
try{
 for(const name of [subject,'Modeling and Simulations','Machine Design','Electronics'])await api('courses',{subject:name,revision:0,notes:'',topics:[],resources:[]});
 for(const label of routineLabels){
  await writeFitness('studyEvents',{id:crypto.randomUUID(),title:'Fixture routine',subject:label,date,startTime:'06:00',endTime:'06:15',kind:label==='Gym'?'Gym':label==='General study'?'Study':'Personal',repeat:'none',repeatUntil:'',notes:''});
  await writeFitness('studySessions',{id:crypto.randomUUID(),subject:label,topic:'Existing session',date,seconds:60,startedAt:Date.now()-115000,finishedAt:Date.now()-55000,source:'manual'});
 }
 await writeFitness('studySessions',{id:crypto.randomUUID(),subject:'Session-only label',topic:'Existing session',date,seconds:60,startedAt:Date.now()-115000,finishedAt:Date.now()-55000,source:'manual'});
 await writeFitness('studyEvents',{id:crypto.randomUUID(),title:'Seminar',subject:'Engineering Seminar',date,startTime:'09:00',endTime:'10:00',kind:'Lecture',repeat:'none',repeatUntil:'',notes:''});
 await writeFitness('studyEvents',{id:crypto.randomUUID(),title:'Travel',subject:'Travel buffer',date,startTime:'08:00',endTime:'08:30',kind:'Personal',repeat:'none',repeatUntil:'',notes:''});
 const dayAfter=n=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 for(const [name,n] of [['Modeling and Simulations',14],['Machine Design',19]])await writeFitness('studyEvents',{id:crypto.randomUUID(),title:name+' exam',subject:name,date:dayAfter(n),startTime:'10:00',endTime:'12:00',kind:'Exam',repeat:'none',repeatUntil:'',notes:''});
 for(const [i,minutes] of [85,115,55,120,75,105].entries()){const back=6-i;await writeFitness('studySessions',{id:crypto.randomUUID(),subject:'Modeling and Simulations',topic:'Sample session',date:dayAfter(-back),seconds:minutes*60,startedAt:Date.now()-back*86400000-minutes*60000-50000,finishedAt:Date.now()-back*86400000-50000,source:'timer'});}
 await api('projects',{action:'save',expectedOwner:owner,value:{id:crypto.randomUUID(),revision:0,title:'Fixture engineering project',description:'',dueDate:null,status:'active',milestones:[],cards:[],links:[]}});
 for(const source of ['timer','manual'])await writeFitness('studySessions',{id:crypto.randomUUID(),subject,topic:source,date,seconds:3600,startedAt:Date.now()-3650000,finishedAt:Date.now()-50000,source});
 for(const title of ['Lab submission','Exam registration'])await writeFitness('academicTasks',{id:crypto.randomUUID(),title,subject,dueDate:date,priority:'High',completed:false,createdAt:Date.now()});
 for(const [width,theme] of [[320,'dark'],[390,'dark'],[402,'light']]){
  fixtureAccount=await fixturePage(width,owner,theme);
  const {context,page}=fixtureAccount;
  if(width===402){const previous=await api('fitness');const lab=previous.data.academicTasks.find(t=>t.title==='Lab submission');if(lab?.completed)await writeFitness('academicTasks',{...lab,completed:false,dueDate:dayAfter(1)});}
  if(width===402)await page.addInitScript(({key,days})=>{const make=(titles,done)=>titles.map((title,i)=>({id:crypto.randomUUID(),title,done:i<done}));localStorage.setItem(key,JSON.stringify({goals:Object.fromEntries(days.map((date,i)=>[date,[120,150,90,120,90,130,100][i]])),activePlanSubject:'Modeling and Simulations',hidden:[],plans:{'Other':{copiedAt:Date.now(),tasks:make(['A deliberately copied course task'],1)},'Legacy Robotics':{copiedAt:Date.now(),tasks:make(['Robot kinematics'],1)},'Modeling and Simulations':{copiedAt:Date.now(),tasks:make(['Identify poles','Compare damping ratios','Review stability margins','Check eigenvalues','Derive state equations','Plot step response','State-space damping response','Check steady state','Create revision sheet','Solve exam exercise'],6)},'Machine Design':{copiedAt:Date.now(),tasks:make(['Shaft fatigue check','Sketch load diagram','Calculate stresses','Check bearings','Review failure criteria'],2)},'Electronics':{copiedAt:Date.now(),tasks:make(['RC transient practice','Plot response','Calculate time constants'],1)}}}));},{key:'adp-academics-device-v1:fixture-a',days:Array.from({length:7},(_,i)=>dayAfter(i-6))});
  await page.goto(origin+'/#academics');
  const app=page.locator('.fm-academics:visible');await app.waitFor();
  await app.getByRole('timer',{name:/until Finals/}).waitFor();
  assert.equal((await app.locator('.finals-bar .countdown b').allTextContents()).filter(n=>/^\d+$/.test(n)).length,4);
  assert.match(await app.locator('.study-summary strong').innerText(),/10h 15m/);
  await app.getByText('Date not confirmed').first().waitFor();
  const roster=app.getByRole('region',{name:'Subjects',exact:true});
  for(const name of realCourses)await roster.getByText(name,{exact:true}).waitFor();
  await roster.getByText('No plan connected',{exact:true}).first().waitFor();
  for(const name of [...routineLabels,'Travel buffer','Session-only label']){
   assert.equal(await roster.getByText(name,{exact:true}).count(),0,'not a course: '+name);
   assert.equal(await app.locator('.mini-exams').getByText(name,{exact:true}).count(),0,'not an exam subject: '+name);
  }
  await app.getByText('Fixture engineering project').waitFor();
  const layout=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.equal(layout.document,layout.viewport,'no horizontal overflow at '+width);
  if(width===402){await roster.getByText('Legacy Robotics',{exact:true}).waitFor();await roster.getByText('Other',{exact:true}).waitFor();await app.getByText('State-space damping response',{exact:true}).waitFor();await page.screenshot({path:'.sites-runtime/qa/academics-fidelity-top.png'});await app.locator('.exams').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:'.sites-runtime/qa/academics-fidelity-lower.png'});}
  if(width===390){
   await app.getByRole('button',{name:'Study plans',exact:true}).click();
   await page.getByLabel('Tasks, in study order').fill(task+'\nReview Bode plots');
   await page.getByRole('button',{name:'Save copied plan'}).click();
   await page.getByText('Plan copied for this device.').waitFor();
   await page.goto(origin+'/#academics');
   await app.getByText(task,{exact:true}).waitFor();
   const next=app.locator('.hero');
   await next.getByRole('button',{name:'Start',exact:true}).click();
   await app.getByRole('button',{name:'Pause',exact:true}).waitFor();
   await app.getByRole('button',{name:'Timer details',exact:true}).click();
   const focus=page.locator('.mobile-focus-view:visible');
   await focus.waitFor();
   assert.equal(await focus.getByLabel('Focus subject').inputValue(),subject);
   assert.equal(await focus.getByLabel('Study topic').inputValue(),task);
   page.once('dialog',dialog=>dialog.accept());
   await focus.getByRole('button',{name:'Reset',exact:true}).click();
   await focus.getByRole('button',{name:'Scroll to choose minutes'}).click();
   const wheel=focus.getByRole('listbox');
   await wheel.press('Home');await wheel.press('ArrowDown');await wheel.press('ArrowDown');
   assert.equal(await focus.locator('input[aria-label="Session length in minutes"]').inputValue(),'3');
   await page.getByRole('button',{name:'Exit focus view'}).click();
   await app.getByRole('button',{name:'Countdown',exact:true}).click();
   const countdown=page.getByRole('dialog',{name:'Focus countdown'});await countdown.getByRole('button',{name:'Custom',exact:true}).click();
   await countdown.getByRole('listbox',{name:'Hours'}).press('ArrowDown');
   assert.equal(await countdown.getByRole('option',{name:'01',selected:true}).count(),1);
   const sheetBox=await countdown.boundingBox();assert.ok(sheetBox&&sheetBox.y>0&&sheetBox.height<844&&sheetBox.y+sheetBox.height>=830,'countdown uses an inset bottom sheet');
   await page.screenshot({path:'.sites-runtime/qa/academics-fidelity-countdown.png'});
   await countdown.getByRole('button',{name:'Start countdown'}).click();await app.getByText('Timer only',{exact:true}).waitFor();
   await app.getByRole('button',{name:'Stop',exact:true}).click();
   await app.getByRole('button',{name:/See breakdown/}).click();
   await page.getByRole('dialog',{name:'Study time'}).getByRole('button',{name:'Edit daily goals'}).click();
   await page.getByText('Only ADP One timer sessions count here.').waitFor();
   await page.getByLabel('Hours',{exact:true}).fill('1,50');
   await page.getByRole('button',{name:'Save daily goal'}).click();
   await page.getByText('Daily goal saved on this device.').waitFor();
   await page.goto(origin+'/#academics');await app.waitFor();
   await app.getByRole('button',{name:'Complete Lab submission'}).click();
   await app.getByRole('button',{name:'Complete Lab submission'}).waitFor({state:'detached'});
   await app.getByRole('button',{name:'Complete Exam registration'}).waitFor();
   await page.reload();await app.getByText(task,{exact:true}).waitFor();
   assert.equal(await app.getByRole('button',{name:'Complete Lab submission'}).count(),0);
   const privateSettings=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('adp-academics-device-v1:')));
   assert.deepEqual(privateSettings,['adp-academics-device-v1:fixture-a']);
   await page.goto(origin+'/#academic-courses?manage=1');
   await page.getByRole('heading',{name:'Manage subjects'}).waitFor();
   await page.getByRole('button',{name:'Hide',exact:true}).first().click();
   await page.getByText('Subject hidden on this device. History kept.').waitFor();
   await page.getByRole('button',{name:'Restore',exact:true}).first().click();
   await page.getByText('Subject restored on this device.').waitFor();
  }
  console.log('Academics browser checks passed:',width,theme);await context.close();fixtureAccount=undefined;
 }
 const snapshot=await api('fitness');
 for(const label of routineLabels){
  assert.ok(snapshot.data.studyEvents.some(e=>e.subject===label),'routine event remains: '+label);
  assert.ok(snapshot.data.studySessions.some(e=>e.subject===label&&e.seconds===60),'session remains: '+label);
 }
 assert.ok(snapshot.data.studySessions.some(e=>e.subject==='Session-only label'&&e.seconds===60));
 const b=await fixturePage(390,'fixture-b','dark');fixtureAccount=b;
 await b.page.goto(origin+'/#academics');await b.page.locator('.fm-academics:visible').waitFor();
 await b.page.getByText('No study plan connected').waitFor();
 assert.equal(await b.page.getByText('Fixture engineering project').count(),0,'other account cannot see the first account project');
 await b.context.close();fixtureAccount=undefined;
 console.log('Synthetic account isolation passed.');
}finally{await fixtureAccount?.context.close();await browser.close();await worker.dispose();}
