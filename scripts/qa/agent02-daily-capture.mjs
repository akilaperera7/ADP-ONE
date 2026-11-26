// Run against a local built worker only. No production endpoints or accounts.
import assert from 'node:assert/strict';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';
const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const before=process.argv.includes('--before');
const output=resolve(process.env.ADP_EVIDENCE??'screenshots/agent02/'+(before?'before':'after'));
await mkdir(output,{recursive:true});
const worker=await localWorker({accounts:true});let browser;
const origin='https://adp.test',owner='fixture-a',today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome'}).format(new Date());
const day=n=>new Date(Date.parse(today+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
const habit={id:'custom-agent02-reading',label:'Reading',period:'Evening',target:10,unit:'pages',startDate:day(-3)};
const headers={cookie:'adp_access='+owner,origin,'X-ADP-Document-Version':'2','Content-Type':'application/json','X-ADP-Expected-Account':owner};
async function call(body){const r=await worker.dispatchFetch(origin+'/api/fitness',{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});assert.equal(r.status,200,await r.clone().text());return r.json();}
const save=(collection,value)=>call({action:'save',collection,value});
const log=(n,value)=>save('habitLogs',{id:day(n)+'_'+habit.id,date:day(n),habitId:habit.id,value});
try{
 browser=await chromium.launch({executablePath:process.env.ADP_BROWSER,headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Rome',serviceWorkers:'block',isMobile:true,hasTouch:true,deviceScaleFactor:1});const page=await context.newPage();page.setDefaultTimeout(10000);
 await context.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();const root=resolve('dist/client'),resource=resolve(root,'.'+url.pathname);if(url.pathname!=='/'&&resource.startsWith(root+'/')&&await stat(resource).then(s=>s.isFile(),()=>false))return route.fulfill({body:await readFile(resource),contentType:({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'})[extname(resource)]});const r=await worker.dispatchFetch(req.url(),{headers:{...req.headers(),cookie:'adp_access='+owner},method:req.method(),...(req.postData()?{body:req.postData()}:{})});const h=Object.fromEntries(r.headers);delete h['content-encoding'];delete h['content-length'];return route.fulfill({status:r.status,headers:h,body:Buffer.from(await r.arrayBuffer())});});
 async function capture(name){await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);await page.screenshot({path:`${output}/${name}-390x844.png`,animations:'disabled'});await page.screenshot({path:`${output}/${name}-full.png`,fullPage:true,animations:'disabled'});}
 async function route(hash){await page.goto(origin+'/#'+hash);await page.locator('[data-screen="my-tasks"]').waitFor();}
 const analytics=page.locator('.daily-analytics');
 await call();await route('my-tasks-analytics');await analytics.waitFor();await analytics.getByText('No habit history in this period.',{exact:true}).waitFor();assert.equal(await analytics.locator('.daily-productivity strong').allTextContents().then(v=>v[1]),'—');await capture('analytics-empty');
 if(!before){await route('my-tasks-habit-details');const card=page.locator('[data-habit=prayer_am]');await card.waitFor();assert.equal(await card.locator('[data-state=missing]').count(),35);await card.getByText('—',{exact:true}).waitFor();await capture('habit-details-empty');}
 await save('customHabits',habit);await log(-5,10);await log(-3,10);await log(-2,5);await log(-1,0);
 for(const [i,completed] of [true,false].entries())await save('academicTasks',{id:'agent02-task-'+i,title:'Fixture task '+i,subject:'Other',dueDate:day(-2),priority:'Medium',completed,createdAt:Date.parse(day(-3)+'T10:00:00Z')});
 const startedAt=Date.parse(day(-2)+'T10:00:00Z');await save('studySessions',{id:'agent02-session',date:day(-2),subject:'Other',topic:'Fixture',seconds:5400,startedAt,finishedAt:startedAt+5400000,source:'manual'});
 const stored=(await call()).data;assert.equal(stored.habitLogs.filter(l=>l.habitId===habit.id).length,4);assert.equal(stored.customHabits.find(h=>h.id===habit.id).startDate,habit.startDate);
 await route('my-tasks-analytics');await page.reload();await analytics.getByText('Reading',{exact:true}).waitFor();assert.deepEqual(await analytics.locator('.daily-productivity strong').allTextContents(),['50%','2%','1.5 h']);await capture('analytics-partial');
 if(before){await route('my-tasks-habits');const card=page.locator('#daily-habit-'+habit.id);await card.waitFor();await card.scrollIntoViewIfNeeded();await capture('habit-details-partial');}
 else{
  await route('my-tasks-habit-details');await page.locator('[data-daily-view="habit-details"]').waitFor();await capture('habit-details-first');
  await route('my-tasks-habit-details?habit='+habit.id);const card=page.locator('[data-habit="'+habit.id+'"]');await card.waitFor();assert.equal(await card.locator('[data-state=inactive]').count(),31);for(const state of ['complete','partial','zero','missing'])assert.equal(await card.locator('[data-state='+state+']').count(),1);await card.getByText('25%',{exact:true}).waitFor();await capture('habit-details-partial');
  await card.getByRole('button',{name:'Log value for Reading'}).focus();await page.keyboard.press('Enter');await card.getByRole('spinbutton').fill('10');await capture('habit-details-value-editor');await card.getByRole('button',{name:'Save',exact:true}).click();await card.getByText('50%',{exact:true}).waitFor();assert.equal((await call()).data.habitLogs.find(l=>l.habitId===habit.id&&l.date===today).value,10);await page.reload();await card.getByText('50%',{exact:true}).waitFor();
  await page.getByRole('button',{name:'‹ Tasks & Habits'}).click();await page.getByRole('button',{name:'Habit details ›'}).waitFor();await page.goBack();await card.getByText('50%',{exact:true}).waitFor();
  // Append three synthetic habits to Reading, forming a complete four-card page.
  const extraHabits=[{id:'custom-agent02-study',label:'Study',period:'Evening',target:1,unit:'done',startDate:day(-34)},{id:'custom-agent02-exercise',label:'Exercise',period:'Daytime',target:1,unit:'done',startDate:day(-34)},{id:'custom-agent02-hydration',label:'Hydration',period:'Daytime',target:1,unit:'done',startDate:day(-34)}];
  for(const [i,h] of extraHabits.entries()){await save('customHabits',h);for(let n=-34;n<=0;n++)if((n+34+i)%5!==0)await save('habitLogs',{id:day(n)+'_'+h.id,date:day(n),habitId:h.id,value:(n+34+i)%4===0?0:1});}
  assert.equal((await call()).data.customHabits.filter(h=>[habit,...extraHabits].some(f=>f.id===h.id)).length,4);
  const details=page.locator('[data-daily-view="habit-details"]'),dock=page.getByRole('navigation',{name:'Main navigation'}),back=page.getByRole('button',{name:'‹ Tasks & Habits'});
  await route('my-tasks-habits?from=academics');await page.reload();await dock.waitFor();await page.getByRole('button',{name:'Habit details ›'}).waitFor();
  await page.locator('.habit-summary-link').filter({hasText:'Reading'}).click();await details.waitFor();
  assert.equal(new URL(page.url()).hash,'#my-tasks-habit-details?from=academics&habit='+habit.id);
  assert.equal(await dock.count(),0);assert.equal(await page.locator('.one-back').count(),0);assert.equal(await back.count(),1);
  const cards=details.locator('[data-habit]');assert.equal(await cards.count(),4);assert.deepEqual(new Set(await cards.locator('h2').allTextContents()),new Set([habit,...extraHabits].map(h=>h.label)));
  for(const h of [habit,...extraHabits])assert.equal(await details.locator('[data-habit="'+h.id+'"] [data-day]').count(),35);
  const boxes=await cards.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}));
  assert.ok(boxes.every(r=>r.x>=0&&r.x+r.width<=390));assert.equal(boxes[0].y,boxes[1].y);assert.equal(boxes[2].y,boxes[3].y);assert.equal(boxes[0].x,boxes[2].x);assert.equal(boxes[1].x,boxes[3].x);assert.ok(boxes[2].y>=boxes[0].y+boxes[0].height);
  await capture('habit-details-four');await page.reload();await details.waitFor();assert.equal(await cards.count(),4);assert.equal(await dock.count(),0);
  await back.focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Habit details ›'}).waitFor();await dock.waitFor();assert.equal(new URL(page.url()).hash,'#my-tasks-habits?from=academics');
  await page.goBack();await details.waitFor();assert.equal(await dock.count(),0);assert.equal(await cards.count(),4);
  await route('my-tasks-analytics');await dock.waitFor();await analytics.getByRole('link',{name:'Study progress ›'}).click();await page.getByText('Your study rhythm',{exact:true}).waitFor();await page.goBack();await analytics.waitFor();await dock.waitFor();
 }
 console.log('PASS isolated persisted history, '+(before?'baseline captures':'five cell states, numeric save/reload, route/back, study progress and 390px capture'));
}finally{await browser?.close();await worker.dispose();}
