// Uses the built app and disposable synthetic Worker/D1 accounts only.
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';
const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const worker=await localWorker({accounts:true,staging:true});
const browser=await chromium.launch({executablePath:process.env.ADP_BROWSER,headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Rome',serviceWorkers:'block',colorScheme:'dark'});
const page=await context.newPage();
page.setDefaultTimeout(7500);
const origin='http://127.0.0.1:8374',owner='fixture-a',date='2026-12-04';
const serve=async (path,body)=>{
 const response=await worker.dispatchFetch(origin+path,{method:body?'POST':'GET',headers:{cookie:'adp_access='+owner,'X-ADP-Staging-Account':'account:'+owner,'X-ADP-Expected-Account':owner,origin,'Content-Type':'application/json','X-ADP-Document-Version':'2'},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal(response.status,200,await response.clone().text());return response.json();
};
await page.route('**/*',async route=>{
 try{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin)return await route.abort();
  const file=resolve('dist/client','.'+u.pathname);
  if(u.pathname!=='/'&&file.startsWith(resolve('dist/client')+'/')&&await stat(file).then(s=>s.isFile(),()=>false))return await route.fulfill({body:await readFile(file),contentType:({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(file)]});
  const response=await worker.dispatchFetch(req.url(),{method:req.method(),headers:{...req.headers(),cookie:'adp_access='+owner},...(req.postData()?{body:req.postData()}:{})});
  const headers=Object.fromEntries(response.headers);
  delete headers['content-encoding'];delete headers['content-length'];
  headers['x-adp-staging-ingress']='accepted';
  return await route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
 }catch(e){if(!String(e).match(/closed|disposed|intercept|canceled/i))console.error(e.message);}
});
try{
 const save=(collection,value)=>serve('/api/fitness',{action:'save',collection,value});
 const course=(subject,target)=>serve('/api/courses',{subject,revision:0,credits:6,weeklyGoalMinutes:target,notes:'',topics:[{id:'one',title:'Worked example',done:true},{id:'two',title:'Review',done:false}],resources:[]});
 const event=(id,title,subject,day,startTime,endTime,kind='Study',repeat='none')=>save('studyEvents',{id,title,subject,date:day,startTime,endTime,kind,repeat,repeatUntil:'',notes:''});
 const session=(i,d,subject,seconds)=>{const start=Date.parse(d+'T08:00:00Z');return save('studySessions',{id:'demo-hours-'+i,subject,topic:'Example study log',date:d,seconds,startedAt:start,finishedAt:start+seconds*1000,source:'manual'});};
 await course('Machine Design',420);await course('Modeling & Simulation',240);await course('Electronics',240);await course('Automatic Control',180);
 for(const [i,d,s,sec] of [[1,'2026-11-30','Machine Design',9000],[2,'2026-12-01','Electronics',10800],[3,'2026-12-02','Automatic Control',8280],[4,'2026-12-03','Modeling & Simulation',5040],[5,date,'Machine Design',8280],[6,'2026-11-23','Machine Design',5760],[7,'2026-11-24','Machine Design',9000],[8,'2026-11-25','Machine Design',6840],[9,'2026-11-26','Machine Design',4320],[10,'2026-11-27','Machine Design',7920]])await session(i,d,s,sec);
 await event('study-past','Welded-joint tutorial','Machine Design',date,'09:00','10:00');
 await event('study-next','RC/RL transient response','Electronics','2026-11-27','17:15','18:00','Study','weekly');
 await event('study-later','Feedback loops','Automatic Control',date,'18:15','19:15');
 await event('exam-a','Modeling & Simulation','Modeling & Simulation','2027-01-20','09:00','10:00','Exam');
 await event('exam-b','Machine Design','Machine Design','2027-01-21','09:00','10:00','Exam');
 const project=(id,title,next)=>serve('/api/projects',{action:'save',expectedOwner:owner,value:{id,revision:0,title,description:'Synthetic preview',status:'active',dueDate:null,milestones:[{id:crypto.randomUUID(),title:next,done:false,dueDate:null,position:0}],cards:[{id:crypto.randomUUID(),title:'Initial draft',notes:'',status:'done',position:0,dueDate:null,taskId:null}],links:[]}});
 await project('10000000-0000-4000-8000-000000000001','Electronics Lab Report','Finalize Bode plots');
 await project('10000000-0000-4000-8000-000000000002','Mechatronic Systems Project','Validate dynamic model');
 await page.clock.install({time:new Date(date+'T15:30:00Z')});
 await page.goto(origin+'/#academics');
 const dash=page.locator('[data-academic-dashboard]');
 await dash.locator('.ac-urgent').getByText('47d',{exact:true}).waitFor();
 await dash.locator('.ac-next').getByText('17:15–18:00',{exact:true}).waitFor();
 await dash.getByText('Electronics Lab Report',{exact:true}).waitFor();
 await dash.getByText('11.5 h',{exact:true}).waitFor();
 await dash.getByText('+22% vs last week to date',{exact:true}).waitFor();
 await dash.getByRole('button',{name:'Today',exact:true}).click();
 await dash.getByText('2.3 h',{exact:true}).waitFor();
 await dash.getByRole('button',{name:'Month',exact:true}).click();
 await dash.getByText('9 h',{exact:true}).waitFor();
 await dash.getByRole('button',{name:'Week',exact:true}).click();
 await dash.getByLabel('Plan date').fill('2026-12-05');await dash.getByText('Nothing academic scheduled for this day.').waitFor();
 await dash.getByLabel('Plan date').fill(date);
 for(const theme of ['dark','light']){
  await page.evaluate(theme=>document.documentElement.classList.toggle('dark',theme==='dark'),theme);
  for(const width of [320,390,402]){
   await page.setViewportSize({width,height:844});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   assert.equal(await dash.locator('.ac-next').isVisible(),true);
   assert.equal(await dash.getByRole('button',{name:'Add task'}).isVisible(),true);
  }
 }
 await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await page.setViewportSize({width:390,height:844});
 const timer=dash.getByRole('button',{name:'Study timer',exact:true});
 await timer.click();const focus=page.locator('.mobile-focus-view');
 await focus.getByLabel('Focus subject').fill('Machine Design');await focus.getByLabel('Study topic').fill('Welded joints');
 await focus.getByLabel('Session length in minutes').fill('45');await focus.getByRole('button',{name:'Start',exact:true}).click();
 await page.getByRole('button',{name:'Exit focus view'}).click();await page.clock.fastForward(1578000);
 await dash.getByText('18:42',{exact:true}).waitFor();
 const dock=page.getByRole('complementary',{name:'Active focus timer'});
 await dash.locator('.ac-focus[data-in-view="true"]').waitFor();await dock.waitFor({state:'hidden'});
 await dash.locator('.ac-actions').scrollIntoViewIfNeeded();await dock.waitFor();
 await page.evaluate(()=>window.scrollTo(0,0));await dock.waitFor({state:'hidden'});
 if(process.env.ADP_SCREENSHOT){
  await page.screenshot({path:process.env.ADP_SCREENSHOT,fullPage:true,animations:'disabled',style:'.one-tabbar,.one-focus-dock{visibility:hidden!important}'});
  await page.screenshot({path:process.env.ADP_SCREENSHOT.replace(/\.png$/,'-Viewport.png'),animations:'disabled'});
 }
 await dash.getByRole('button',{name:'Pause',exact:true}).click();await dash.getByRole('button',{name:'Resume',exact:true}).waitFor();
 await dash.getByRole('button',{name:'End timer and save elapsed session'}).click();
 await page.getByText('Focus session saved',{exact:true}).waitFor();
 await dash.getByRole('button',{name:'Log study',exact:true}).click();await page.getByRole('dialog',{name:'Log study session'}).waitFor();
 await page.getByRole('dialog').getByRole('button',{name:'‹ Academics',exact:true}).click();
 await dash.getByRole('button',{name:'Add task'}).click();await page.getByRole('dialog',{name:'New task'}).waitFor();
 await page.getByRole('dialog').getByLabel('Task',{exact:true}).fill('Practice fixture weld calculation');
 await page.getByRole('dialog').getByRole('button',{name:'Save task',exact:true}).click();
 await page.getByText('Task saved',{exact:true}).waitFor();
 assert((await serve('/api/fitness')).data.academicTasks.some(t=>t.title==='Practice fixture weld calculation'));
 await dash.getByRole('button',{name:/Electronics Lab Report/}).click();await page.getByRole('heading',{name:'Electronics Lab Report'}).waitFor();
 console.log('PASS real mobile dashboard: 3 widths, 2 themes, comparisons, recurring block and exam countdown, focus controls, logging, tasks and project navigation.');
}finally{await browser.close();await worker.dispose();}
