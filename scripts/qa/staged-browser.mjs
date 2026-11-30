// Real built Vinext SSR/hydration with local synthetic D1/provider only.
// HTTPS loopback proxy preserves actual HttpOnly cookie semantics and streams.
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';

const ingress='x-adp-staging-ingress',account='x-adp-staging-account';
const financeKey='adp-preview-document-v1:finance:',courseKey='adp-preview-document-v1:course:Fixture';
const workout={id:'legacy-workout',templateId:null,name:'LEGACY WORKOUT',date:'2026-10-07',startedAt:1,finishedAt:2,status:'completed',revision:1,cardioMinutes:0,cardioCompleted:false,exercises:[{id:'ex',exerciseId:'bench',rest:60,notes:'legacy',sets:[{id:'set',weight:10,reps:5,rpe:null,rir:null,completed:true}]}]};
const finance=name=>({revision:1,currency:'EUR',budget:0,accounts:[{id:'fixture-cash',name,kind:'Cash',opening:name==='PRIVATE B'?20000:10000}],transactions:[],recurring:[],goals:[]});
const course={subject:'Fixture',revision:1,notes:'LEGACY COURSE',topics:[{id:'legacy',title:'LEGACY COURSE TOPIC',done:false}],resources:[]};
const seed={[financeKey]:JSON.stringify(finance('LEGACY FINANCE')),[courseKey]:JSON.stringify(course),'adp-preview-fitness-v3':JSON.stringify({version:1,data:{workouts:[workout]}}),'adp-preview-workouts-v2':JSON.stringify([workout]),'adp-preview-focus-v1':'{}','adp-workout-v2:preview':'{}','adp-hydration-pending-v1:fixture-a:2026-10-07':'{}','adp-focus-v1:fixture-a':'{}'};
const delay=()=>{let release,arrive,close;const pending=new Promise(r=>release=r),arrived=new Promise(r=>arrive=r),closed=new Promise(r=>close=r);return {pending,arrived,closed,release,arrive,close};};
const within=async(p,label)=>{let timer;try{return await Promise.race([p,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Timeout: '+label)),15000))]);}finally{clearTimeout(timer);}};
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json','.txt':'text/plain'};

export async function verifyStagedBrowsers({worker,config,db,basicHeader}){
 const pw=await import(pathToFileURL(process.env.ADP_PLAYWRIGHT).href);
 const temp=await mkdtemp(join(tmpdir(),'adp-staged-browser-'));
 let ordinary,server;
 const mode={ordinary:false,holdProbe:null,deny:false,omitMarker:false,stream:null,requests:[],faults:[]};
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',join(temp,'key.pem'),'-out',join(temp,'cert.pem')],{stdio:'ignore'});
  ordinary=await localWorker();
  const ordinaryAssets=resolve(process.env.ADP_ORDINARY_DIST,'client');
  for(const [id,name] of [['fixture-a','PRIVATE A'],['fixture-b','PRIVATE B']]){
   await db.prepare('INSERT INTO finance_documents(owner_id,value,revision,updated_at) VALUES(?,?,?,?)').bind(id,JSON.stringify(finance(name)),1,1).run();
  }
  server=createServer({key:await readFile(join(temp,'key.pem')),cert:await readFile(join(temp,'cert.pem'))},async(req,res)=>{
   try{
    const browserOrigin='https://127.0.0.1:'+server.address().port;
    const url=new URL(req.url,browserOrigin);
    if(url.origin!==browserOrigin){res.writeHead(403).end();return;}
    const ordinaryMode=mode.ordinary;
    const origin=ordinaryMode?browserOrigin:config.vars.APP_ORIGIN;
    const path=url.pathname;
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers))if(value!==undefined&&!['host','connection','content-length','accept-encoding'].includes(key))headers.set(key,Array.isArray(value)?value.join(', '):value);
    if(headers.has('origin'))headers.set('origin',origin);
    if(!ordinaryMode&&!mode.deny)headers.set('authorization',basicHeader);
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const body=chunks.length?Buffer.concat(chunks):undefined;
    if(ordinaryMode&&path!=='/'&&!path.startsWith('/api/')){
     const file=resolve(ordinaryAssets,'.'+path);
     if(file.startsWith(ordinaryAssets+'/')&&await stat(file).then(s=>s.isFile(),()=>false)){
      res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));return;
     }
    }
    const target=ordinaryMode?ordinary:worker;
    if(path==='/api/staging-stream'&&!ordinaryMode){
     const proof=await worker.dispatchFetch(origin+'/api/auth',{headers});
     assert.equal(proof.status,200);
     const gate=mode.stream;assert.ok(gate);
     res.writeHead(200,{'Content-Type':'application/json',[ingress]:proof.headers.get(ingress),[account]:proof.headers.get(account),'Cache-Control':'private, no-store'});
     res.write('{"private":"');res.on('close',()=>gate.arrive());
     await gate.pending;
     if(!res.destroyed)res.end('late"}');
     return;
    }
    const response=await target.dispatchFetch(origin+url.pathname+url.search,{method:req.method,headers,...(body?{body}:{})});
    if(path.startsWith('/api/'))mode.requests.push({path,method:req.method,expected:headers.get(account),proof:response.headers.get(account),status:response.status});
    if(!ordinaryMode&&path==='/api/auth'&&req.method==='GET'&&mode.holdProbe){
     const gate=mode.holdProbe;mode.holdProbe=null;mode.activeProbe=gate;res.once('close',gate.close);gate.arrive();await gate.pending;mode.activeProbe=null;
    }
    const resultHeaders=Object.fromEntries(response.headers);
    delete resultHeaders['content-length'];delete resultHeaders['content-encoding'];delete resultHeaders['transfer-encoding'];
    if(response.headers.has('set-cookie'))resultHeaders['set-cookie']=response.headers.getSetCookie();
    if(mode.omitMarker&&!ordinaryMode&&path==='/api/finance')delete resultHeaders[ingress];
    res.writeHead(response.status,resultHeaders);
    res.end(Buffer.from(await response.arrayBuffer()));
   }catch(error){mode.faults.push(String(error));if(!res.headersSent)res.writeHead(500);res.end();}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const origin='https://127.0.0.1:'+server.address().port;
  for(const engine of ['chromium','webkit']){
   const browser=await pw[engine].launch({headless:true});
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},serviceWorkers:'allow'});
   const page=await context.newPage();page.setDefaultTimeout(15000);
   const lock=page.locator('main[data-adp-staging-lock]');
   const workspace=page.locator('[data-adp-staging-workspace]');
   const ready=async()=>{await workspace.waitFor({state:'attached'});await page.locator('.fm-finance:visible').waitFor();await page.waitForFunction(()=>!document.documentElement.dataset.adpStagingLocked);};
   const seeOwner=async(name)=>{
    const financeView=page.locator('.fm-finance:visible');
    await financeView.getByRole('button',{name:/^Cash /}).click();
    await page.getByRole('button',{name:'Edit '+name,exact:true}).waitFor();
    await page.getByRole('button',{name:'‹ Financials',exact:true}).click();
    await financeView.waitFor();
   };
   const epoch=()=>workspace.getAttribute('data-adp-staging-workspace');
   const transition=async old=>{await page.waitForFunction(old=>{const el=document.querySelector('[data-adp-staging-workspace]');return el&&el.getAttribute('data-adp-staging-workspace')!==old&&!document.documentElement.dataset.adpStagingLocked;},old);await ready();};
   const cookie=async id=>{await context.clearCookies();if(id)await context.addCookies([{name:'adp_access',value:id,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);};
   const fetchFinance=()=>page.evaluate(async()=>{try{const r=await fetch('/api/finance');return {status:r.status,body:await r.json()};}catch(e){return {rejected:e.name};}});
   const noLegacy=async()=>{for(const text of ['LEGACY FINANCE','LEGACY COURSE TOPIC','LEGACY WORKOUT'])assert.equal(await page.getByText(text,{exact:true}).count(),0);};
   try{
    // Parse actual protected SSR with JS disabled; scripts cannot fake a DOM assertion.
    const ssr=await browser.newContext({ignoreHTTPSErrors:true,javaScriptEnabled:false,serviceWorkers:'block'});
    try{const p=await ssr.newPage();const response=await p.goto(origin+'/');assert.equal(response.status(),200);assert.equal(response.headers()[ingress],'accepted');assert.equal(response.headers()['cache-control'],'private, no-store');assert.equal(await p.locator('main[data-adp-staging-lock]').count(),1);assert.equal(await p.locator('[data-screen]').count(),0);}finally{await ssr.close();}
    await context.addInitScript(({seed})=>{
     if(!sessionStorage.getItem('adp-fixture-seeded')){
      for(const [key,value] of Object.entries(seed)){sessionStorage.setItem(key,value);localStorage.setItem(key,value);}
      sessionStorage.setItem('adp-fixture-seeded','1');localStorage.setItem('adp-solid','true');
     }
    },{seed});
    // Delay the true auth probe: hydrated lock remains and no private request can start.
    const first=delay();mode.holdProbe=first;const start=mode.requests.length;
    await page.goto(origin+'/#financials',{waitUntil:'domcontentloaded'});
    await within(first.arrived,'auth probe');await lock.waitFor();
    assert.equal(await workspace.count(),0);
    assert.deepEqual(mode.requests.slice(start).map(v=>v.path),['/api/auth']);
    first.release();await ready();await noLegacy();
    assert.deepEqual(await page.evaluate(keys=>keys.flatMap(k=>[localStorage.getItem(k),sessionStorage.getItem(k)]).filter(v=>v!==null),Object.keys(seed)),[]);
    assert.equal(await page.evaluate(()=>localStorage.getItem('adp-solid')),'true');
    // Finance edit is memory-only, but remains functional within the same generation.
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    let dialog=page.getByRole('dialog');
    await dialog.locator('[name=amount]').fill('1234');
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),financeKey),null);
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    await dialog.locator('[name=amount]').fill('9876');
    const before=await epoch();
    const concealed=await page.evaluate(()=>{
     const old=document.querySelector('[data-adp-staging-workspace]'),dialog=document.querySelector('[role=dialog]');
     dispatchEvent(new Event('pagehide'));
     return {old:old?.inert===true,dialog:dialog?.inert===true,hidden:getComputedStyle(dialog).visibility==='hidden',locked:document.documentElement.dataset.adpStagingLocked==='1'};
    });
    assert.deepEqual(concealed,{old:true,dialog:true,hidden:true,locked:true});
    await lock.waitFor();assert.equal(await dialog.count(),0);
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await transition(before);
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    assert.equal(await dialog.locator('[name=amount]').inputValue(),'0');
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    // Legacy course discovery/readback is blocked; new topics work only within the epoch.
    await page.evaluate(()=>location.hash='course?subject=Fixture');
    await page.locator('.course-detail-screen').waitFor();await noLegacy();
    await page.getByRole('button',{name:'Topics',exact:true}).click();
    await page.locator('summary').filter({hasText:'Add topic'}).click();
    await page.locator('[name=topic]').fill('TEMP COURSE TOPIC');
    await page.getByRole('button',{name:'Add topic',exact:true}).click();
    await page.getByText('TEMP COURSE TOPIC',{exact:true}).waitFor();
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),courseKey),null);
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await page.locator('.course-detail-screen').waitFor();
    assert.equal(await page.getByText('TEMP COURSE TOPIC',{exact:true}).count(),0);
    await page.evaluate(()=>location.hash='financials');await ready();
    // Storage denied during purge: old bytes can remain, but no record read/write is attempted.
    await page.evaluate(({seed})=>{
     const proto=Storage.prototype;
     const original={getItem:proto.getItem,setItem:proto.setItem,removeItem:proto.removeItem};
     for(const [key,value] of Object.entries(seed)){original.setItem.call(localStorage,key,value);original.setItem.call(sessionStorage,key,value);}
     const record=key=>Object.keys(seed).includes(key)||key.startsWith('adp-preview-')||key.startsWith('adp-workout-v2:');
     window.fixtureStorageAttempts=[];
     for(const method of ['getItem','setItem','removeItem'])proto[method]=function(key,...args){
      if(record(String(key))){window.fixtureStorageAttempts.push(method);throw Error('fixture record storage disabled');}
      return original[method].call(this,key,...args);
     };
     window.fixtureRestoreStorage=()=>Object.assign(proto,original);
    },{seed});
    let storageEpoch=await epoch();await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await transition(storageEpoch);
    await noLegacy();
    await page.evaluate(()=>location.hash='course?subject=Fixture');await page.locator('.course-detail-screen').waitFor();await noLegacy();
    assert.deepEqual(await page.evaluate(()=>window.fixtureStorageAttempts.filter(m=>m!=='removeItem')),[]);
    await page.evaluate(()=>window.fixtureRestoreStorage());
    await page.evaluate(()=>location.hash='financials');await ready();
    storageEpoch=await epoch();await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await transition(storageEpoch);
    assert.deepEqual(await page.evaluate(keys=>keys.flatMap(k=>[localStorage.getItem(k),sessionStorage.getItem(k)]).filter(v=>v!==null),Object.keys(seed)),[]);
    // Silent cookie switch: hold anonymous probe response, change actual browser HttpOnly cookie before first private read.
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    const interposed=delay();mode.holdProbe=interposed;const from=mode.requests.length;
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await within(interposed.arrived,'signed-out probe before cookie change');
    await cookie('fixture-a');interposed.release();
    await ready();await seeOwner('PRIVATE A');
    assert.ok(mode.requests.slice(from).some(v=>v.path==='/api/fitness'&&v.expected==='signed-out'&&v.proof==='mismatch'&&v.status===409));
    assert.equal(await page.getByText('PRIVATE B',{exact:true}).count(),0);
    // Same email, different stable owner: no storage event and storage writes throw.
    await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='adp-auth-change')throw Error('disabled fixture storage notification');return original.call(this,k,v);};});
    let old=await epoch();await cookie('fixture-b');
    assert.equal((await fetchFinance()).rejected,'AbortError');await transition(old);
    await ready();await seeOwner('PRIVATE B');
    assert.equal(await page.getByText('PRIVATE A',{exact:true}).count(),0);
    // Actual network response body is partially sent; account mismatch on another read revokes the generation.
    const streaming=delay();mode.stream=streaming;
    await page.evaluate(()=>{window.fixtureBody=fetch('/api/staging-stream',{signal:new AbortController().signal}).then(async r=>{window.fixtureHeaders=true;return r.json();}).then(()=>({accepted:true}),e=>({rejected:e.name}));});
    await page.waitForFunction(()=>window.fixtureHeaders===true);
    old=await epoch();await cookie('fixture-a');
    assert.equal((await fetchFinance()).rejected,'AbortError');
    const bodyResult=await page.evaluate(()=>window.fixtureBody);
    assert.equal(bodyResult.rejected,'AbortError');
    await within(streaming.arrived,'network response closed on generation abort');streaming.release();
    await transition(old);await ready();await seeOwner('PRIVATE A');
    // Account loss and successful auth mutations remount, despite throwing storage notification.
    old=await epoch();await cookie(null);assert.equal((await fetchFinance()).rejected,'AbortError');await transition(old);
    assert.equal(await page.getByText('PRIVATE A',{exact:true}).count(),0);
    // Real mounted sign-in and sign-out controls, not a navigation/reload substitute.
    old=await epoch();await page.locator('.fm-finance:visible').getByRole('button',{name:'Sign in ›',exact:true}).click();
    await page.getByRole('dialog').locator('input[type=email]').fill('fixture-b@example.test');
    await page.getByRole('dialog').locator('input[type=password]').fill('fixture-password');
    await page.getByRole('dialog').getByRole('button',{name:'Sign in',exact:true}).click();await transition(old);
    await ready();await seeOwner('PRIVATE B');
    await page.evaluate(()=>location.hash='settings-account');
    await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();old=await epoch();
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    await page.getByRole('button',{name:'Set up email account',exact:true}).waitFor();
    assert.notEqual(await epoch(),old);
    await page.evaluate(()=>location.hash='financials');await ready();assert.equal(await page.getByText('PRIVATE B',{exact:true}).count(),0);
    // Normal storage event, missing marker, denied ingress and explicit retry.
    old=await epoch();await page.evaluate(()=>dispatchEvent(new StorageEvent('storage',{key:'adp-auth-change'})));await transition(old);
    mode.omitMarker=true;assert.equal((await fetchFinance()).rejected,'AbortError');await lock.waitFor();mode.omitMarker=false;
    await lock.getByRole('button',{name:'Verify access'}).click();await ready();
    mode.deny=true;assert.ok((await fetchFinance()).rejected);await lock.waitFor();mode.deny=false;
    await lock.getByRole('button',{name:'Verify access'}).click();await ready();
    // A real held probe exceeds the controller deadline and closes the request.
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    const deadline=delay();mode.holdProbe=deadline;
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await within(deadline.arrived,'deadline probe arrival');await within(deadline.closed,'probe deadline cancellation');
    deadline.release();await lock.waitFor();assert.equal(await workspace.count(),0);
    await lock.getByRole('button',{name:'Verify access'}).click();await ready();
    await page.evaluate(()=>dispatchEvent(new Event('offline')));await lock.waitFor();
    await page.evaluate(()=>dispatchEvent(new Event('online')));await ready();
    // SW registered by mounted staging app; no cached old shell or API. Reload stays locked when ingress denied.
    await within(page.evaluate(async()=>{await navigator.serviceWorker.ready;return true;}),'staged service worker ready');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    assert.deepEqual(await page.evaluate(async()=> (await caches.keys()).filter(k=>k.startsWith('adp-shell-'))),[]);
    await context.setOffline(true);
    try{
     await lock.waitFor();
     await page.reload({waitUntil:'domcontentloaded'});
     await page.getByRole('heading',{name:'Private staging locked'}).waitFor();
     assert.equal(await page.locator('[data-screen]').count(),0);
    }finally{await context.setOffline(false);}
    await page.reload({waitUntil:'domcontentloaded'});await ready();
    console.log('PASS '+engine+' staged SSR/hydration, preview purge/memory, portal lock, cookie transitions, body cancellation, lifecycle and SW');
   }finally{mode.deny=false;mode.omitMarker=false;mode.holdProbe?.release();mode.activeProbe?.release();mode.holdProbe=null;mode.stream?.release();await context.close();await browser.close();}
  }
  // Separate ordinary worker and ordinary assets (not the staged SW). No gate or proof.
  mode.ordinary=true;
  const browser=await pw.chromium.launch({headless:true});
  try{
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},serviceWorkers:'block'});
   await context.addInitScript(({key,value})=>{if(!sessionStorage.getItem('ordinary-fixture-seeded')){sessionStorage.setItem(key,value);sessionStorage.setItem('ordinary-fixture-seeded','1');}},{key:financeKey,value:JSON.stringify(finance('ORDINARY PREVIEW'))});
   const page=await context.newPage();const response=await page.goto(origin+'/#financials');
   assert.equal(response.headers()[ingress],undefined);assert.equal(await page.locator('main[data-adp-staging-lock]').count(),0);
   const seeOrdinary=async()=>{
    await page.locator('.fm-finance:visible').getByRole('button',{name:/^Cash /}).click();
    await page.getByRole('button',{name:'Edit ORDINARY PREVIEW',exact:true}).waitFor();
    await page.getByRole('button',{name:'‹ Financials',exact:true}).click();
   };
   await seeOrdinary();
   await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
   await page.getByRole('dialog').locator('[name=amount]').fill('456');
   await page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click();
   await page.getByRole('dialog').waitFor({state:'hidden'});
   assert.equal(await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).budget,financeKey),45600);
   await page.reload();await seeOrdinary();
   assert.equal(await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).budget,financeKey),45600);
   assert.equal(await page.evaluate(k=>!!sessionStorage.getItem(k),financeKey),true);
   assert.match(await (await page.request.get(origin+'/sw.js')).text(),/cache\.addAll/);
   await context.close();console.log('PASS ordinary built application: no staging gate, original preview and SW retained');
  }finally{await browser.close();}
  assert.deepEqual(mode.faults,[]);
 }finally{
  mode.holdProbe?.release();mode.activeProbe?.release();mode.stream?.release();
  if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
  await ordinary?.dispose();await rm(temp,{recursive:true,force:true});
 }
}
