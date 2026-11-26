import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';
const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const output=resolve(process.env.ADP_EVIDENCE??'screenshots/agent04-finance');
await mkdir(output,{recursive:true});
const worker=await localWorker({accounts:true});
const browser=await chromium.launch({executablePath:process.env.ADP_BROWSER,headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Rome',serviceWorkers:'block'});
const origin='https://adp.test';
const ownerA='fixture-a',ownerB='fixture-b';
let owner=ownerA;
const results=[];
const day=(offset=0)=>{const start=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome'}).format(new Date());return new Date(Date.parse(start+'T12:00:00Z')+86400000*offset).toISOString().slice(0,10);};
async function call(path,body,id=owner) {
  const r=await worker.dispatchFetch(origin+'/api/'+path,{headers:{cookie:'adp_access='+id,origin,'X-ADP-Document-Version':'2','Content-Type':'application/json','X-ADP-Expected-Account':id},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  assert.equal(r.status,200,await r.clone().text());return r.json();
}
let hold,started,dropWater=false;
const waterWrites=[];
const pending=new Promise(resolve=>started=resolve);
const page=await context.newPage();
page.setDefaultTimeout(8000);
await context.route('**/*',async route=>{
  try {
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return await route.abort();
    const resource=resolve('dist/client','.'+url.pathname);
    if(url.pathname!=='/'&&resource.startsWith(resolve('dist/client')+'/')&&await stat(resource).then(s=>s.isFile(),()=>false)){
      return await route.fulfill({body:await readFile(resource),contentType:({'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'})[extname(resource)]});
    }
    const headers={...req.headers(),cookie:'adp_access='+owner};
    const r=await worker.dispatchFetch(req.url(),{headers,method:req.method(),...(req.postData()?{body:req.postData()}: {})});
    const body=Buffer.from(await r.arrayBuffer());
    if(hold&&url.pathname==='/api/courses'&&req.method()==='POST'){started();await hold;}
    if(url.pathname==='/api/hydration'&&req.method()==='POST'){
      const write=JSON.parse(req.postData());waterWrites.push(write);
      if(dropWater&&write.value.amountMl===750&&r.ok){dropWater=false;return await route.abort('failed');}
    }
    const responseHeaders=Object.fromEntries(r.headers);delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];
    await route.fulfill({status:r.status,headers:responseHeaders,body});
  }catch(e){if(!String(e).match(/closed|disposed|intercept|canceled/i))console.error(e.message);}
});
const route=async hash=>{await page.goto(origin+'/#'+hash);await page.locator('[data-screen]').waitFor();};
async function capture(name,scroll='top'){
  if(process.env.ADP_CAPTURE_ONLY&&!process.env.ADP_CAPTURE_ONLY.split(',').includes(name))return;
  await page.evaluate(async position=>{await document.fonts.ready;window.scrollTo({top:position==='bottom'?document.documentElement.scrollHeight:0,behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));},scroll);
  await page.screenshot({path:output+'/'+name+'-390x844.png',animations:'disabled'});
  await page.screenshot({path:output+'/'+name+'-full.png',fullPage:true,animations:'disabled'});
  const size=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}));
  assert.equal(size.width,390,name+' horizontal overflow');
  results.push({route:name,...size});console.log('CAPTURE',name,size);
}
try{
  await call('fitness');
  const month=day().slice(0,7),date=month+'-01';
  const tx=(id,kind,amount,category)=>({id,kind,amount,category,date,accountId:'bank',toAccountId:kind==='Transfer'?'cash':'',note:id,recurringId:''});
  const initial={revision:0,currency:'EUR',budget:70000,accounts:[{id:'bank',name:'Bank',kind:'Card',opening:0},{id:'cash',name:'Cash',kind:'Cash',opening:0}],transactions:[tx('Income fixture','Income',85000,'Salary'),tx('Food fixture','Expense',18000,'Food'),tx('Transport fixture','Expense',5500,'Transport'),tx('Other fixture','Expense',22500,'Other'),tx('Transfer fixture','Transfer',1000,'Other')],recurring:[],goals:[],categoryBudgets:[{id:'food-budget',category:'Food',limit:25000,alertPercent:80},{id:'transport-budget',category:'Transport',limit:10000,alertPercent:80},{id:'other-budget',category:'Other',limit:35000,alertPercent:80}]};
  await call('finance',initial);
  await route('financials');await page.locator('.fm-finance:visible').waitFor();await capture('finance-dashboard');
  await page.getByRole('button',{name:/Spending by category/}).click();
  await page.locator('[data-figma-node="10:1139"]').waitFor();
  assert.match(await page.getByTestId('insights-spent').innerText(),/460,00/);
  assert.match(await page.getByTestId('insights-remaining').innerText(),/240,00/);
  await capture('spending-insights');
  await page.getByLabel('Spending period').selectOption({index:1});assert.match(await page.getByTestId('insights-spent').innerText(),/0,00/);await capture('spending-insights-empty');
  await page.getByLabel('Spending period').selectOption(month);
  await page.getByRole('button',{name:'View budgets',exact:true}).click();await page.locator('#finance-budgets').waitFor();
  await page.locator('#finance-budgets').getByRole('button',{name:'Edit',exact:true}).first().click();
  await page.locator('input[name=amount]').fill('260');await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('input[name=amount]'));assert.equal((await call('finance')).categoryBudgets[0].limit,26000);
  await page.locator('#finance-ledger').getByRole('button',{name:'Food fixture',exact:true}).click();
  await page.locator('input[name=amount]').fill('181.23');await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('input[name=amount]'));const saved=await call('finance');assert.equal(saved.transactions.find(t=>t.id==='Food fixture').amount,18123);assert.equal(saved.transactions.length,5);
  await route('financials?view=insights');await page.locator('[data-figma-node="10:1139"]').waitFor();assert.match(await page.getByTestId('insights-spent').innerText(),/461,23/);await capture('spending-insights-edited');
  console.log('PASS authenticated synthetic ledger, reloadable insights, month filter, budget edit, transaction edit and reconciliation');
}finally{await browser.close();await worker.dispose();}
