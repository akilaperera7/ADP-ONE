// Calls only the local Miniflare fixture. No live requests or real credentials.
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
export async function check(worker,origin){
const pw=await import(pathToFileURL(process.env.ADP_PLAYWRIGHT).href);
const evidence=process.env.ADP_EVIDENCE||'.sites-runtime/qa/desktop-entry';
await mkdir(evidence,{recursive:true});
const engine=process.env.ADP_ENGINE||'chromium';
const browser=await pw[engine].launch({headless:true,executablePath:process.env.ADP_BROWSER});
const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:960},colorScheme:'dark'});
const page=await context.newPage(),errors=[];
let signedIn=false;
page.setDefaultTimeout(13500);
page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message.slice(0,98))});
page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,118))});
await context.route('**/*',async route=>{
 const req=route.request(),url=new URL(req.url());
 if(url.origin!==origin)return route.abort();
 const headers=await req.allHeaders();
 if(signedIn)headers.cookie='adp_access=fixture-a';
 const response=await worker.dispatchFetch(req.url(),{method:req.method(),headers,body:req.postDataBuffer()??undefined});
 const h=Object.fromEntries(response.headers);
 for(const key of ['content-length','content-encoding','transfer-encoding','set-cookie','mf-content-encoding'])delete h[key];
 if(response.status>=400&&response.status!==401)console.log('status',response.status,url.pathname);
 if(response.status===200&&url.pathname==='/api/auth'&&req.method()==='POST')signedIn=true;
 const buf=Buffer.from(await response.arrayBuffer());
 await route.fulfill({status:response.status,headers:h,body:buf}).catch(()=>{});
});
try {
 await page.goto(origin+'/?desktop=1');
 const dialog=page.getByRole('dialog');
 await dialog.locator('input[type=email]').waitFor();
 console.log('PASS sign-in form reached');
 await page.screenshot({path:evidence+'/'+engine+'-sign-in.png'});
 await dialog.locator('input[type=email]').fill('fixture-a@example.test');
 await dialog.locator('input[type=password]').fill('fixture-password');
 await dialog.getByRole('button',{name:'Sign in',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 const rail=page.getByRole('navigation',{name:'Workspace',exact:true});
 await rail.waitFor();
 await page.locator('.one-root[data-screen=home]').waitFor();
 await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:evidence+'/'+engine+'-home.png'});
 for(const [name,route] of [['Academics','academics'],['Calendar','calendar'],['Training','training'],['Nutrition','nutrition'],['Home','home']]){
  await rail.getByRole('button',{name,exact:true}).click();
  await page.locator('.one-root[data-screen="'+route+'"]').waitFor();
  assert.equal(new URL(page.url()).search,'?desktop=1');
 }
 await page.reload();await rail.waitFor();
 await page.keyboard.press('Control+k');await dialog.getByRole('combobox').waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS combined Worker',engine,'with isolated synthetic sign in, original account handling, desktop navigation, reload and keyboard search');
} catch(e){await page.screenshot({path:evidence+'/'+engine+'-failure.png'}).catch(()=>{});throw e}
finally{await browser.close()}
}
