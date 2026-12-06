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
async function api(path,body,id=owner){
 const r=await worker.dispatchFetch(origin+'/api/'+path,{headers:{cookie:'adp_access='+id,origin,'X-ADP-Document-Version':'2','Content-Type':'application/json','X-ADP-Expected-Account':id},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal(r.status,200,await r.clone().text());return r.json();
}
const writeFitness=(collection,value)=>api('fitness',{action:'save',collection,value,expectedOwner:owner});
const assetTypes={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
async function fixturePage(width,identity,colorScheme){
 const context=await browser.newContext({viewport:{width,height:844},timezoneId:'Europe/Rome',colorScheme,serviceWorkers:'block'});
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
 await api('courses',{subject,revision:0,notes:'',topics:[],resources:[]});
 await api('projects',{action:'save',expectedOwner:owner,value:{id:crypto.randomUUID(),revision:0,title:'Fixture engineering project',description:'',dueDate:null,status:'active',milestones:[],cards:[],links:[]}});
 for(const source of ['timer','manual'])await writeFitness('studySessions',{id:crypto.randomUUID(),subject,topic:source,date,seconds:3600,startedAt:Date.now()-3650000,finishedAt:Date.now()-50000,source});
 for(const title of ['Lab submission','Exam registration'])await writeFitness('academicTasks',{id:crypto.randomUUID(),title,subject,dueDate:date,priority:'High',completed:false,createdAt:Date.now()});
 for(const [width,theme] of [[320,'dark'],[390,'dark'],[402,'light']]){
  fixtureAccount=await fixturePage(width,owner,theme);
  const {context,page}=fixtureAccount;
  await page.goto(origin+'/#academics');
  const app=page.locator('.fm-academics:visible');await app.waitFor();
  await app.getByRole('timer',{name:/Finals countdown/}).waitFor();
  assert.match(await app.locator('.fm-finals b').innerText(),/\d+d \d+h \d+m \d+s/);
  assert.match(await app.locator('.fm-study-chart strong').innerText(),/1\.00 h/);
  await app.getByText('Date not confirmed').first().waitFor();
  await app.getByText('Fixture engineering project').waitFor();
  const layout=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert.equal(layout.document,layout.viewport,'no horizontal overflow at '+width);
  if(width===390){
   await app.getByRole('button',{name:'Study plans',exact:true}).click();
   await page.getByLabel('Tasks, in study order').fill(task+'\nReview Bode plots');
   await page.getByRole('button',{name:'Save copied plan'}).click();
   await page.getByText('Plan copied for this device.').waitFor();
   await page.goto(origin+'/#academics');
   await app.getByText(task,{exact:true}).waitFor();
   const next=app.locator('.fm-next-study');
   await next.getByRole('button',{name:'Start',exact:true}).click();
   await app.locator('.fm-study-tile').getByRole('button',{name:'Pause',exact:true}).waitFor();
   await app.getByRole('button',{name:'Study timer',exact:true}).click();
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
   await app.locator('.fm-study-chart').click();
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
 const b=await fixturePage(390,'fixture-b','dark');fixtureAccount=b;
 await b.page.goto(origin+'/#academics');await b.page.locator('.fm-academics:visible').waitFor();
 await b.page.getByText('No study plan connected').waitFor();
 assert.equal(await b.page.getByText('Fixture engineering project').count(),0,'other account cannot see the first account project');
 await b.context.close();fixtureAccount=undefined;
 console.log('Synthetic account isolation passed.');
}finally{await fixtureAccount?.context.close();await browser.close();await worker.dispose();}
