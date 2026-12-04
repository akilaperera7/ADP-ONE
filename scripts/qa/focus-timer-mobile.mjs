// Disposable staging simulation: no real account, push, or cloud requests.
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';
const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const worker=await localWorker({accounts:true,staging:true});
const browser=await chromium.launch({executablePath:process.env.ADP_BROWSER,headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Rome',serviceWorkers:'block'});
const page=await context.newPage();
const origin='http://127.0.0.1:8374';
const endpoint='https://web.push.apple.com/synthetic-focus';
let owner='fixture-a';
const alerts=[];
const serve=async (req,method='GET',body)=>worker.dispatchFetch(origin+req,{method,headers:{cookie:'adp_access='+owner,'X-ADP-Staging-Account':'account:'+owner,'X-ADP-Expected-Account':owner,origin,'Content-Type':'application/json','X-ADP-Document-Version':'2'},...(body?{body:JSON.stringify(body)}:{})});
await page.addInitScript(po=>{
 Object.defineProperty(Notification,'permission',{configurable:true,get:()=>'granted'});
 if(navigator.serviceWorker)Object.defineProperty(navigator.serviceWorker,'getRegistration',{configurable:true,value:async()=>({pushManager:{getSubscription:async()=>({endpoint:po})}})});
},endpoint);
await page.route('**/*',async route=>{
 try{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin)return await route.abort();
  if(u.pathname==='/api/focus-alert'){
   const input=JSON.parse(req.postData());
   assert.equal(req.headers()['x-adp-expected-account'],owner);
   assert.equal(input.endpoint,endpoint);alerts.push(input);
   return await route.fulfill({status:200,json:{ok:true,armed:input.action==='schedule'},headers:{'X-ADP-Staging-Ingress':'accepted','X-ADP-Staging-Account':'account:'+owner}});
  }
  const f=resolve('dist/client','.'+u.pathname);
  if(u.pathname!=='/'&&f.startsWith(resolve('dist/client')+'/')&&await stat(f).then(s=>s.isFile(),()=>false))return await route.fulfill({body:await readFile(f),contentType:({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(f)]});
  const headers={...req.headers(),cookie:'adp_access='+owner};
  const r=await worker.dispatchFetch(req.url(),{method:req.method(),headers,...(req.postData()?{body:req.postData()}:{})});
  const responseHeaders=Object.fromEntries(r.headers);
  delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];
  responseHeaders['x-adp-staging-ingress']='accepted';
  return await route.fulfill({status:r.status,headers:responseHeaders,body:Buffer.from(await r.arrayBuffer())});
 }catch(e){if(!String(e).match(/closed|disposed|intercept|canceled/i))console.error(e.message);}
});
async function setHidden(hidden){
 await page.evaluate(h=>{
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});
  document.dispatchEvent(new Event('visibilitychange'));
 },hidden);
}
try{
 await page.clock.install();
 await page.goto(origin+'/#academics');
 await page.getByRole('button',{name:'Study timer',exact:true}).click();
 const focus=page.locator('.mobile-focus-view'), bar=page.getByRole('complementary',{name:'Active focus timer'});
 await focus.getByLabel('Focus subject').fill('Synthetic focus timer');
 await focus.getByLabel('Session length in minutes').fill('1');
 await focus.getByRole('button',{name:'Start',exact:true}).click();
 await focus.getByText('Lock-screen alert set for this timer.').waitFor();
 await page.getByRole('button',{name:'Exit focus view'}).click();
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 await nav.getByRole('button',{name:'Calendar'}).click();
 await bar.waitFor();
 for(const width of [320,390,402]){
  await page.setViewportSize({width,height:844});
  const geom=await bar.boundingBox(),dock=await nav.boundingBox();assert(geom.y+geom.height<=dock.y,JSON.stringify([geom,dock]));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
 }
 await page.clock.fastForward(5000);
 const oldTime=await bar.locator('b').textContent();
 await setHidden(true);
 await page.locator('[data-adp-staging-lock=true]').waitFor();
 assert.equal(await bar.count(),0);
 await page.clock.fastForward(14000);
 await setHidden(false);
 await bar.waitFor();
 const newTime=await bar.locator('b').textContent();
 assert(newTime<oldTime,[newTime,oldTime]);
 assert.equal(await page.evaluate(()=>[...Object.keys(localStorage),...Object.keys(sessionStorage)].some(k=>k.startsWith('adp-focus')||k.startsWith('focus:'))),false);
 await bar.getByRole('button',{name:'Pause focus'}).click();
 await bar.getByRole('button',{name:'Resume focus'}).waitFor();
 await page.clock.fastForward(5000);
 assert.equal(await bar.locator('b').textContent(),newTime);
 await bar.getByRole('button',{name:'Resume focus'}).click();
 await bar.getByRole('button',{name:'Pause focus'}).waitFor();
 await setHidden(true);await page.locator('[data-adp-staging-lock=true]').waitFor();
 await page.clock.fastForward(70000);
 await setHidden(false);
 await page.getByText('Focus timer finished',{exact:true}).waitFor();
 await page.getByText('Focus session saved',{exact:true}).waitFor();
 assert.deepEqual(alerts.map(x=>x.action),['schedule','cancel','schedule']);
 assert(alerts[1].revision>alerts[0].revision&&alerts[2].revision>alerts[1].revision);
 let records=(await (await serve('/api/fitness')).json()).data.studySessions;
 assert.equal(records.length,1);assert.equal(records[0].seconds,60);
 // A safe second cycle checks that a different owner never sees A's draft.
 await nav.getByRole('button',{name:'Academics'}).click();
 await page.getByRole('button',{name:'Study timer',exact:true}).click();
 await focus.getByRole('button',{name:'Start',exact:true}).click();
 await page.getByRole('button',{name:'Exit focus view'}).click();
 await nav.getByRole('button',{name:'Calendar'}).click();
 await bar.waitFor();
 await setHidden(true);await page.locator('[data-adp-staging-lock=true]').waitFor();
 owner='fixture-b';
 await setHidden(false);
 await nav.waitFor();
 assert.equal(await bar.count(),0);
 records=(await (await serve('/api/fitness')).json()).data.studySessions;
 assert.equal(records.length,0);
 console.log('PASS three mobile widths, in-app navigation, private staging hide/resume, elapsed-time catch-up, completion notice, one save, alert transition ordering and cross-account isolation');
}finally{await browser.close();await worker.dispose();}
