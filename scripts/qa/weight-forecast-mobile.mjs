// Disposable synthetic browser test: no actual account or measurements.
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
const owner='fixture-a';
const serve=async (method='GET',body)=>worker.dispatchFetch(origin+'/api/fitness',{method,headers:{cookie:'adp_access='+owner,'X-ADP-Staging-Account':'account:'+owner,'X-ADP-Expected-Account':owner,origin,'Content-Type':'application/json','X-ADP-Document-Version':'2'},...(body?{body:JSON.stringify(body)}:{})});
await page.route('**/*',async route=>{
 try{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==origin)return await route.abort();
  const f=resolve('dist/client','.'+u.pathname);
  if(u.pathname!=='/'&&f.startsWith(resolve('dist/client')+'/')&&await stat(f).then(s=>s.isFile(),()=>false))return await route.fulfill({body:await readFile(f),contentType:({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(f)]});
  const headers={...req.headers(),cookie:'adp_access='+owner};
  const r=await worker.dispatchFetch(req.url(),{method:req.method(),headers,...(req.postData()?{body:req.postData()}:{})});
  const responseHeaders=Object.fromEntries(r.headers);
  delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];
  responseHeaders['x-adp-staging-ingress']='accepted';
  responseHeaders['x-adp-staging-account']='account:'+owner;
  return await route.fulfill({status:r.status,headers:responseHeaders,body:Buffer.from(await r.arrayBuffer())});
 }catch(e){if(!String(e).match(/closed|disposed|intercept|canceled/i))console.error(e.message);}
});
try{
 const today='2026-12-04';
 await page.clock.install({time:new Date(today+'T12:00:00Z')});
 await page.goto(origin+'/#home');
 const card=page.getByRole('button',{name:/^Body weight/});
 await card.getByText('No recent weigh-ins').waitFor();
 assert.equal(await card.locator('[data-weight-line=trend]').count(),0);
 const save=async (collection,value)=>{
  const response=await serve('POST',{action:'save',collection,value});
  assert.equal(response.status,200,await response.clone().text());
 };
 const existing=(await (await serve()).json()).data.targets;
 await save('targets',{...existing,weight:75});
 for(const [date,weight] of [['2026-11-20',93],['2026-11-27',92.2],[today,92]]){
  await save('measurements',{id:'forecast-'+date,date,weight,bodyFat:null,waist:null,chest:null,arms:null,thighs:null,hips:null,notes:''});
 }
 await page.reload();
 await card.locator('svg circle').first().waitFor();
 assert.equal(await card.locator('svg circle').count(),3);
 await card.click();
 await page.getByRole('heading',{name:'Body weight',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'14 days',exact:true}).getAttribute('aria-pressed'),'true');
 for(const width of [320,390,402]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  assert.equal(await page.locator('[data-weight-line=actual]').isVisible(),true);
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:/Set weekly trend/}).click();
 assert.equal(await page.getByLabel('Start date').inputValue(),'2026-11-20');
 await page.getByRole('button',{name:'Save weekly trend'}).click();
 await page.locator('[data-weight-line=trend]').waitFor();
 await page.getByText('1 kg above trend on 4 Dec.',{exact:false}).waitFor();
 await page.reload();await page.locator('[data-weight-line=trend]').waitFor();
 assert.equal(await page.locator('.weight-plot svg polyline').count(),2);
 await page.evaluate(()=>window.scrollTo(0,0));
 if(process.env.ADP_SCREENSHOT)await page.screenshot({path:process.env.ADP_SCREENSHOT,fullPage:true,animations:'disabled'});
 await page.getByRole('button',{name:'7 days',exact:true}).click();
 assert.equal(await page.locator('.weight-plot svg circle').count(),2);
 const after=(await(await serve()).json()).data;
 assert.equal(after.measurements.length,3);assert.equal(after.targets.weight,75);assert.deepEqual(after.targets.weightPaceGuide,{startDate:'2026-11-20',kgPerWeek:1});
 console.log('PASS 320/390/402 mobile, Home entry, single dashed fixed trend, no-data gate, seven-day display, unchanged stored records and goal.');
}finally{await browser.close();await worker.dispose();}

