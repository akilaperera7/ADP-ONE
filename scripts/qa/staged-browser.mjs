// Real built Vinext SSR/hydration with local synthetic D1/provider only.
// HTTPS loopback proxy preserves actual HttpOnly cookie semantics and streams.
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';

const ingress='x-adp-staging-ingress',account='x-adp-staging-account';
const financeKey='adp-preview-document-v1:finance:',courseKey='adp-preview-document-v1:course:Fixture';
const workout={id:'legacy-workout',templateId:null,name:'LEGACY WORKOUT',date:'2026-10-07',startedAt:1,finishedAt:2,status:'completed',revision:1,cardioMinutes:0,cardioCompleted:false,exercises:[{id:'ex',exerciseId:'bench',rest:60,notes:'legacy',sets:[{id:'set',weight:10,reps:5,rpe:null,rir:null,completed:true}]}]};
const finance=name=>({revision:1,currency:'EUR',budget:0,accounts:[{id:'fixture-cash',name,kind:'Cash',opening:name==='PRIVATE B'?20000:10000}],transactions:[],recurring:[],goals:[]});
const course={subject:'Fixture',revision:1,notes:'LEGACY COURSE',topics:[{id:'legacy',title:'LEGACY COURSE TOPIC',done:false}],resources:[],weeklyGoalMinutes:731};
const currentWorkout={...workout,id:'current-workout',name:'CURRENT WORKOUT'};
const activeWorkout={...workout,id:'active-fixture',name:'LEGACY ACTIVE DRAFT',status:'active',finishedAt:null};
const journal={version:1,workout:activeWorkout,raw:{'set:weight':'10'},restEnd:null,dirty:true,pending:null};
const legacyFinance={...finance('LEGACY FINANCE'),budget:789100};
const tempSubject='QA Preview Discovery';
const seed={[financeKey]:JSON.stringify(legacyFinance),[courseKey]:JSON.stringify(course),'adp-preview-fitness-v3':JSON.stringify({version:1,data:{workouts:[currentWorkout]}}),'adp-preview-workouts-v2':JSON.stringify([workout]),'adp-preview-focus-v1':'{}','adp-workout-v2:preview':JSON.stringify(journal),'adp-hydration-pending-v1:fixture-a:2026-10-07':'{}','adp-focus-v1:fixture-a':'{}'};
const delay=()=>{let release,arrive,close;const pending=new Promise(r=>release=r),arrived=new Promise(r=>arrive=r),closed=new Promise(r=>close=r);return {pending,arrived,closed,release,arrive,close};};
const within=async(p,label)=>{let timer;try{return await Promise.race([p,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Timeout: '+label)),15000))]);}finally{clearTimeout(timer);}};
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json','.txt':'text/plain'};

export async function verifyStagedBrowsers({worker,config,db,basicHeader}){
 const pw=await import(pathToFileURL(process.env.ADP_PLAYWRIGHT).href);
 const temp=await mkdtemp(join(tmpdir(),'adp-staged-browser-'));
 const evidence=process.env.ADP_STAGED_EVIDENCE;
 if(evidence)await mkdir(evidence,{recursive:true});
 let ordinary,server;
 const tlsDir=process.env.ADP_STAGED_TLS_DIR;
 assert.ok(tlsDir,'ADP_STAGED_TLS_DIR must contain the trusted loopback certificate and key');
 const stagedScriptHash=createHash('sha256').update(await readFile('infra/cloudflare/staging-sw.js')).digest('hex');
 const mode={ordinary:false,holdProbe:null,deny:false,omitMarker:false,stream:null,requests:[],faults:[],workerScripts:[]};
 try{
  ordinary=await localWorker();
  const ordinaryAssets=resolve(process.env.ADP_ORDINARY_DIST,'client');
  for(const [id,name] of [['fixture-a','PRIVATE A'],['fixture-b','PRIVATE B']]){
   await db.prepare('INSERT INTO finance_documents(owner_id,value,revision,updated_at) VALUES(?,?,?,?)').bind(id,JSON.stringify(finance(name)),1,1).run();
  }
  server=createServer({key:await readFile(join(tlsDir,'key.pem')),cert:await readFile(join(tlsDir,'cert.pem'))},async(req,res)=>{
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
    const denied=mode.deny;
    if(!ordinaryMode&&!denied)headers.set('authorization',basicHeader);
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
    const responseBody=Buffer.from(await response.arrayBuffer());
    if(!ordinaryMode&&path==='/sw.js'){
     mode.workerScripts.push({denied,status:response.status,mime:response.headers.get('content-type'),ingress:response.headers.get(ingress),sha256:createHash('sha256').update(responseBody).digest('hex')});
    }
    res.writeHead(response.status,resultHeaders);
    res.end(responseBody);
   }catch(error){mode.faults.push(String(error));if(!res.headersSent)res.writeHead(500);res.end();}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const origin='https://127.0.0.1:'+server.address().port;
  for(const engine of ['chromium','webkit']){
   // Headed under Xvfb: native tab visibility, not a forged visibilitychange.
   const browser=await pw[engine].launch({headless:false});
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
   const page=await context.newPage();page.setDefaultTimeout(15000);await page.bringToFront();
   const scriptStart=mode.workerScripts.length;
   const workerWarnings=[];
   const pageErrors=[];
   const registrationTrace=[];
   await context.exposeBinding('fixtureWorkerEvent',(_source,event)=>registrationTrace.push(event));
   page.on('console',message=>{
    if(/^ADP staging: service worker (unavailable|(?:registration|update) failed)$/.test(message.text()))workerWarnings.push(message.text());
   });
   page.on('pageerror',error=>pageErrors.push(error.name));
   await context.addInitScript(()=>{
    if(window!==window.top)return;
    const documentId=performance.timeOrigin;
    const record=event=>{void window.fixtureWorkerEvent({documentId,...event}).catch(()=>{});};
    record({event:'document',secure:isSecureContext,available:'serviceWorker' in navigator});
    if(!('serviceWorker' in navigator))return;
    const container=navigator.serviceWorker;
    const proto=Object.getPrototypeOf(container);
    const register=proto.register;
    container.addEventListener('controllerchange',()=>record({event:'controllerchange',state:container.controller?.state??null}));
    const summarize=registration=>({
     scope:new URL(registration.scope).pathname,
     installing:registration.installing?.state??null,
     waiting:registration.waiting?.state??null,
     active:registration.active?.state??null,
    });
    const watch=registration=>{
     const worker=registration.installing??registration.waiting??registration.active;
     if(worker)worker.addEventListener('statechange',()=>record({event:'statechange',state:worker.state}));
    };
    proto.register=function(...args){
     const path=new URL(args[0],location.href).pathname;
     record({event:'register',path});
     return Reflect.apply(register,this,args).then(registration=>{
      record({event:'registered',...summarize(registration)});
      watch(registration);
      registration.addEventListener('updatefound',()=>{record({event:'updatefound',...summarize(registration)});watch(registration);});
      return registration;
     },error=>{
      record({event:'rejected',name:error.name,message:error.message});
      throw error;
     });
    };
   });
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
   const noLegacy=async()=>{for(const text of ['LEGACY FINANCE','LEGACY COURSE TOPIC','LEGACY WORKOUT','CURRENT WORKOUT','LEGACY ACTIVE DRAFT'])assert.equal(await page.getByText(text,{exact:true}).count(),0,text);};
   const stage=async(name,capture=true)=>{
    console.log('PASS '+engine+' scenario '+name);
    if(evidence&&capture)await page.screenshot({path:join(evidence,engine+'-'+name+'.png'),animations:'disabled'});
   };
   const go=async(hash,selector)=>{
    await page.evaluate(hash=>location.hash=hash,hash);
    await page.locator(selector).waitFor();
   };
   const home=()=>go('home','[data-screen="home"] .fm-home:visible');
   const directory=async()=>{
    await go('academic-courses','.academic-directory:visible');
    await page.locator('.academic-directory .detail-list-row').first().waitFor();
   };
   const financeScreen=async()=>{await go('financials','.fm-finance:visible');await ready();};
   const budget=async(value)=>{
    await financeScreen();
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    const modal=page.getByRole('dialog');
    await modal.locator('[name=amount]').fill(String(value));
    await modal.getByRole('button',{name:'Save',exact:true}).click();
    await modal.waitFor({state:'hidden'});
   };
   const assertBudget=async(value)=>{
    await financeScreen();
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    const modal=page.getByRole('dialog');
    assert.equal(await modal.locator('[name=amount]').inputValue(),String(value));
    await modal.getByRole('button',{name:'Cancel',exact:true}).click();
    await modal.waitFor({state:'hidden'});
   };
   const setCourseGoal=async(value)=>{
    await go('course?subject='+encodeURIComponent(tempSubject)+'&setup=1','.course-detail-screen');
    const field=page.locator('.course-detail-screen [name=goal]');
    await field.fill(String(value));
    await page.getByRole('button',{name:'Save course details',exact:true}).click();
    await page.getByText('Updated temporary preview (memory only)',{exact:true}).waitFor();
   };
   const checkPreviewConsumers=async(name)=>{
    // Exercise the real history list and active-workout consumer, not a generic
    // negative text scan on Financials. Sample history is a positive control.
    await go('training-history','[data-training-subview="history"] .history-list:visible');
    await page.locator('[data-training-subview="history"] .history-list button').first().waitFor();
    assert.ok(await page.locator('.history-list button').count()>1,'sample history rendered');
    for(const text of ['LEGACY WORKOUT','CURRENT WORKOUT'])assert.equal(await page.locator('.history-list').getByText(text,{exact:true}).count(),0);
    await stage(name+'-workout-history');
    await go('training','.fm-training-hero:visible');
    assert.equal(await page.locator('.fm-training-hero').getByText('LEGACY ACTIVE DRAFT',{exact:true}).count(),0);
    assert.equal(await page.locator('.fm-training-hero').getByRole('button',{name:'Resume workout',exact:true}).count(),0);
    await stage(name+'-workout-draft');
    await directory();
    assert.equal(await page.locator('.academic-directory').getByText('Fixture',{exact:true}).count(),0);
    assert.equal(await page.locator('.academic-directory').getByText(tempSubject,{exact:true}).count(),0);
    await stage(name+'-course-discovery');
    await home();
    await page.locator('.fm-home:visible').getByRole('button',{name:'Budget: —',exact:true}).waitFor();
    // Effects have mounted, and the sample course directory was already checked.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await page.locator('.fm-home:visible').getByText(/Weekly course goals:/).count(),0);
    await stage(name+'-home-overview');
    await assertBudget(0);
    const firstAccount=page.locator('.fm-finance:visible').getByRole('button',{name:'Add first account ›',exact:true});
    await firstAccount.waitFor();await firstAccount.click();
    await page.getByText('No accounts yet. Add your first manual account.',{exact:true}).waitFor();
    for(const name of ['LEGACY FINANCE','PRIVATE A','PRIVATE B'])assert.equal(await page.getByRole('button',{name:'Edit '+name,exact:true}).count(),0);
    await stage(name+'-empty-accounts');
    await page.getByRole('button',{name:'‹ Financials',exact:true}).click();
    await ready();await noLegacy();
   };
   const assertSeedPurged=async()=>{
    const report=await page.evaluate(keys=>{
     const remaining=[];
     for(const [storageType,storage] of Object.entries({localStorage,sessionStorage})){
      for(const key of keys)if(storage.getItem(key)!==null)remaining.push({storageType,key});
     }
     return {remaining,operations:remaining.length?window.fixturePurgeOperations??[]:[]};
    },Object.keys(seed));
    assert.deepEqual(report,{remaining:[],operations:[]},'seeded staging keys must be absent from both storage types');
   };
   const writePreviewConsumers=async(amount,goal,name)=>{
    await budget(amount);await setCourseGoal(goal);
    await directory();await page.locator('.academic-directory').getByText(tempSubject,{exact:true}).waitFor();
    await home();
    await page.locator('.fm-home:visible').getByRole('button',{name:'Budget: '+amount+'€',exact:true}).waitFor();
    await page.locator('.fm-home:visible').getByText('Weekly course goals: 0 / '+goal+' minutes',{exact:true}).waitFor();
    await stage(name+'-memory-overview');
    assert.deepEqual(await page.evaluate(()=>['adp-preview-document-v1:finance:','adp-preview-document-v1:course:QA%20Preview%20Discovery'].flatMap(k=>[localStorage.getItem(k),sessionStorage.getItem(k)])),[null,null,null,null]);
    await financeScreen();
   };
   try{
    // Parse actual protected SSR with JS disabled; scripts cannot fake a DOM assertion.
    const ssr=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block'});
    try{const p=await ssr.newPage();const response=await p.goto(origin+'/');assert.equal(response.status(),200);assert.equal(response.headers()[ingress],'accepted');assert.equal(response.headers()['cache-control'],'private, no-store');assert.equal(await p.locator('main[data-adp-staging-lock]').count(),1);assert.equal(await p.locator('[data-screen]').count(),0);}finally{await ssr.close();}
    await page.bringToFront();
    await context.addInitScript(({seed})=>{
     if(!sessionStorage.getItem('adp-fixture-seeded')){
      const proto=Storage.prototype;
      const watched=new Set(Object.keys(seed));
      const operations=[];
      window.fixturePurgeOperations=operations;
      for(const method of ['setItem','removeItem']){
       const original=proto[method];
       proto[method]=function(key,...args){
        const result=original.call(this,key,...args);
        if(watched.has(key))operations.push({method,key,storageType:this===localStorage?'localStorage':'sessionStorage'});
        return result;
       };
      }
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
    await stage('ssr-hydration-probe');
    await assertSeedPurged();
    assert.equal(await page.evaluate(()=>localStorage.getItem('adp-solid')),'true');
    await checkPreviewConsumers('cold-current-seed');
    // Finance edit is memory-only, but remains functional within the same generation.
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    let dialog=page.getByRole('dialog');
    await dialog.locator('[name=amount]').fill('1234');
    await dialog.getByRole('button',{name:'Save',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    await home();await page.locator('.fm-home:visible').getByRole('button',{name:'Budget: 1234€',exact:true}).waitFor();await stage('finance-home-positive');await financeScreen();
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),financeKey),null);
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    await dialog.locator('[name=amount]').fill('9876');
    const before=await epoch();
    const concealed=await page.evaluate(()=>{
     const old=document.querySelector('[data-adp-staging-workspace]'),dialog=document.querySelector('[role=dialog]');
     dispatchEvent(new Event('pagehide'));
     return {old:old?.inert===true,dialog:dialog?.inert===true,hidden:getComputedStyle(dialog).visibility==='hidden',dialogNotRendered:getComputedStyle(dialog).display==='none',workspaceNotRendered:getComputedStyle(old).display==='none',locked:document.documentElement.dataset.adpStagingLocked==='1'};
    });
    assert.deepEqual(concealed,{old:true,dialog:true,hidden:true,dialogNotRendered:true,workspaceNotRendered:true,locked:true});
    await lock.waitFor();assert.equal(await dialog.count(),0);
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await transition(before);
    await page.locator('.fm-finance:visible').getByRole('button',{name:'Set monthly budget',exact:true}).click();
    assert.equal(await dialog.locator('[name=amount]').inputValue(),'0');
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    await stage('pagehide-portal-remount');
    // Legacy course discovery/readback is blocked; new topics work only within the epoch.
    await page.evaluate(()=>location.hash='course?subject=Fixture');
    await page.locator('.course-detail-screen').waitFor();await noLegacy();
    await page.getByRole('button',{name:'Topics',exact:true}).click();
    await page.locator('summary').filter({hasText:'Add topic'}).click();
    await page.locator('[name=topic]').fill('TEMP COURSE TOPIC');
    await page.getByRole('button',{name:'Add topic',exact:true}).click();
    await page.getByText('TEMP COURSE TOPIC',{exact:true}).waitFor();
    await directory();await page.locator('.academic-directory').getByText('Fixture',{exact:true}).waitFor();await stage('course-discovery-positive');
    await go('course?subject=Fixture','.course-detail-screen');
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),courseKey),null);
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await page.locator('.course-detail-screen').waitFor();
    assert.equal(await page.getByText('TEMP COURSE TOPIC',{exact:true}).count(),0);
    await directory();assert.equal(await page.locator('.academic-directory').getByText('Fixture',{exact:true}).count(),0);await stage('course-discovery-remount');
    await page.evaluate(()=>location.hash='financials');await ready();
    // Storage denied during purge: old bytes can remain, but no record read/write is attempted.
    await page.evaluate(({seed})=>{
     const proto=Storage.prototype;
     const original={getItem:proto.getItem,setItem:proto.setItem,removeItem:proto.removeItem};
     // Isolate the legacy fallback; a valid current document would mask it.
     for(const [key,value] of Object.entries(seed)){if(key==='adp-preview-fitness-v3')continue;original.setItem.call(localStorage,key,value);original.setItem.call(sessionStorage,key,value);}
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
    await checkPreviewConsumers('throwing-legacy-seed');
    await page.evaluate(()=>location.hash='course?subject=Fixture');await page.locator('.course-detail-screen').waitFor();await noLegacy();
    assert.deepEqual(await page.evaluate(()=>window.fixtureStorageAttempts.filter(m=>m!=='removeItem')),[]);
    await page.evaluate(()=>window.fixtureRestoreStorage());
    await page.evaluate(()=>location.hash='financials');await ready();
    storageEpoch=await epoch();await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await transition(storageEpoch);
    await assertSeedPurged();
    // Silent cookie switch: hold anonymous probe response, change actual browser HttpOnly cookie before first private read.
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));await lock.waitFor();
    const interposed=delay();mode.holdProbe=interposed;const from=mode.requests.length;
    await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await within(interposed.arrived,'signed-out probe before cookie change');
    await cookie('fixture-a');interposed.release();
    await ready();await seeOwner('PRIVATE A');
    assert.ok(mode.requests.slice(from).some(v=>v.path==='/api/fitness'&&v.expected==='signed-out'&&v.proof==='mismatch'&&v.status===409));
    assert.equal(await page.getByText('PRIVATE B',{exact:true}).count(),0);await stage('cookie-between-probe-and-read');
    // Same email, different stable owner: no storage event and storage writes throw.
    await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='adp-auth-change')throw Error('disabled fixture storage notification');return original.call(this,k,v);};});
    let old=await epoch();await cookie('fixture-b');
    assert.equal((await fetchFinance()).rejected,'AbortError');await transition(old);
    await ready();await seeOwner('PRIVATE B');
    assert.equal(await page.getByText('PRIVATE A',{exact:true}).count(),0);await stage('silent-same-email-account-switch');
    // Actual network response body is partially sent; account mismatch on another read revokes the generation.
    const streaming=delay();mode.stream=streaming;
    await page.evaluate(()=>{window.fixtureBody=fetch('/api/staging-stream',{signal:new AbortController().signal}).then(async r=>{window.fixtureHeaders=true;return r.json();}).then(()=>({accepted:true}),e=>({rejected:e.name}));});
    await page.waitForFunction(()=>window.fixtureHeaders===true);
    old=await epoch();await cookie('fixture-a');
    assert.equal((await fetchFinance()).rejected,'AbortError');
    const bodyResult=await page.evaluate(()=>window.fixtureBody);
    assert.equal(bodyResult.rejected,'AbortError');
    await within(streaming.arrived,'network response closed on generation abort');streaming.release();
    await transition(old);await ready();await seeOwner('PRIVATE A');await stage('stream-withdrawal');
    // Account loss and successful auth mutations remount, despite throwing storage notification.
    old=await epoch();await cookie(null);assert.equal((await fetchFinance()).rejected,'AbortError');await transition(old);
    assert.equal(await page.getByText('PRIVATE A',{exact:true}).count(),0);
    await stage('silent-account-loss');
    // New previews must not cross actual sign-in and sign-out.
    await writePreviewConsumers(2345,321,'before-sign-in');
    // Real mounted sign-in and sign-out controls, not a navigation/reload substitute.
    old=await epoch();await page.locator('.fm-finance:visible').getByRole('button',{name:'Sign in ›',exact:true}).click();
    await page.getByRole('dialog').locator('input[type=email]').fill('fixture-b@example.test');
    await page.getByRole('dialog').locator('input[type=password]').fill('fixture-password');
    await page.getByRole('dialog').getByRole('button',{name:'Sign in',exact:true}).click();await transition(old);
    await ready();await seeOwner('PRIVATE B');
    await home();await page.locator('.fm-home:visible').getByRole('button',{name:'Budget: —',exact:true}).waitFor();
    assert.equal(await page.locator('.fm-home:visible').getByText(/Weekly course goals:/).count(),0);
    await go('academic-courses','.academic-directory:visible');await page.locator('.academic-directory').getByText('No courses yet.',{exact:true}).waitFor();
    assert.equal(await page.locator('.academic-directory').getByText(tempSubject,{exact:true}).count(),0);await stage('signed-in-no-preview-discovery');
    await page.evaluate(()=>location.hash='settings-account');
    await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();old=await epoch();
    await page.getByRole('button',{name:'Sign out',exact:true}).click();
    await page.getByRole('button',{name:'Set up email account',exact:true}).waitFor();
    assert.notEqual(await epoch(),old);
    await page.evaluate(()=>location.hash='financials');await ready();assert.equal(await page.getByText('PRIVATE B',{exact:true}).count(),0);
    await checkPreviewConsumers('signed-out-new-epoch');
    // Keep held-probe and account-transition assertions in both modes.
    const nativeVisibility=process.env.ADP_NATIVE_VISIBILITY!=='pending-physical-iphone';
    const lifecycle=nativeVisibility?'native-foreground':'synthetic-pageshow';
    await writePreviewConsumers(3456,432,'before-'+lifecycle);
    const prior=await epoch();
    let other;
    try{
     if(nativeVisibility){
      await page.evaluate(()=>{window.fixtureVisibility=[];document.addEventListener('visibilitychange',e=>window.fixtureVisibility.push({trusted:e.isTrusted,state:document.visibilityState}));});
      other=await context.newPage();
      await other.goto('about:blank');await other.bringToFront();
      await page.waitForFunction(()=>document.visibilityState==='hidden'&&window.fixtureVisibility.some(e=>e.trusted&&e.state==='hidden'),null,{polling:100});
     }else{
      console.log('PENDING '+engine+' trusted native visibility: physical iPhone acceptance');
      await page.evaluate(()=>dispatchEvent(new Event('pagehide')));
     }
     await lock.waitFor();assert.equal(await workspace.count(),0);
     const resumeProbe=delay();mode.holdProbe=resumeProbe;
     await cookie('fixture-a');
     if(nativeVisibility)await page.bringToFront();
     else await page.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
     await within(resumeProbe.arrived,lifecycle+' probe');
     if(nativeVisibility){
      assert.equal(await page.evaluate(()=>document.visibilityState),'visible');
      assert.ok(await page.evaluate(()=>window.fixtureVisibility.some(e=>e.trusted&&e.state==='visible')));
     }
     await lock.waitFor();assert.equal(await workspace.count(),0);await stage(lifecycle+'-held-probe');
     resumeProbe.release();await transition(prior);await seeOwner('PRIVATE A');await stage(lifecycle+'-current-account');
    }finally{
     mode.holdProbe?.release();mode.activeProbe?.release();
     if(other){await other.close();await page.bringToFront();}
    }
    old=await epoch();await cookie(null);assert.equal((await fetchFinance()).rejected,'AbortError');await transition(old);
    await checkPreviewConsumers('after-'+lifecycle+'-account-loss');
    // A real fresh document reload discards newly saved preview records.
    await writePreviewConsumers(4567,543,'before-fresh-reload');
    await page.reload({waitUntil:'domcontentloaded'});await ready();await checkPreviewConsumers('fresh-reload');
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
    try{
     await within(page.evaluate(async()=>{await navigator.serviceWorker.ready;return true;}),'staged service worker ready');
     await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
     assert.deepEqual(await page.evaluate(async()=>{
      const registration=await navigator.serviceWorker.ready;
      return [registration.scope,registration.active?.scriptURL,navigator.serviceWorker.controller?.scriptURL];
     }),[origin+'/',origin+'/sw.js',origin+'/sw.js']);
     const responses=mode.workerScripts.slice(scriptStart);
     assert.ok(responses.some(response=>!response.denied&&response.status===200),engine+' fetched the accepted staged service worker');
     for(const response of responses){
      if(response.denied){
       assert.equal(response.status,401);
       assert.equal(response.ingress,'denied');
       assert.equal(response.sha256,createHash('sha256').update('Authentication required').digest('hex'));
       continue;
      }
      assert.equal(response.status,200);
      assert.match(response.mime??'',/^(?:text|application)\/(?:java|ecma)script(?:;|$)/i);
      assert.equal(response.ingress,'accepted');
      assert.equal(response.sha256,stagedScriptHash);
     }
    }catch(error){
     const state=await within(page.evaluate(async()=>{
      const worker=navigator.serviceWorker;
      const registrations=worker?await worker.getRegistrations().then(values=>values.map(value=>({
       scope:new URL(value.scope).pathname,
       installing:value.installing?.state??null,
       waiting:value.waiting?.state??null,
       active:value.active?.state??null,
      })),error=>({error:error.name})):null;
      return {secure:isSecureContext,available:!!worker,controller:worker?.controller?.state??null,registrations,controllerScript:worker?.controller?.scriptURL??null};
     }),'service worker diagnostics').catch(error=>({diagnosticError:error.name}));
     console.error('Staged service-worker diagnostics '+engine,JSON.stringify({state,registrationTrace,workerWarnings,pageErrors,scriptResponses:mode.workerScripts.slice(scriptStart)}));
     throw error;
    }
    assert.deepEqual(await page.evaluate(async()=> (await caches.keys()).filter(k=>k.startsWith('adp-shell-'))),[]);
    await writePreviewConsumers(5678,654,'before-offline-reload');
    const port=server.address().port;
    try{
     await context.setOffline(true);
     await lock.waitFor();
     // Browser emulation can leave service-worker fetches online. Remove the
     // actual loopback listener without changing the registered origin.
     const stopped=new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
     server.closeAllConnections();
     await stopped;
     await context.setOffline(false);
     const offline=await page.reload({waitUntil:'domcontentloaded'});
     assert.equal(offline?.status(),503);
     assert.equal(offline.headers()['cache-control'],'private, no-store');
     if(engine==='chromium')assert.equal(offline.fromServiceWorker(),true);
     await page.getByRole('heading',{name:'Private staging locked',exact:true}).waitFor();
     assert.equal(await workspace.count(),0);
     assert.equal(await page.locator('[data-screen]').count(),0);
     const withoutWorker=await browser.newContext({serviceWorkers:'block'});
     try{
      const noFallback=await withoutWorker.newPage();
      await assert.rejects(noFallback.goto(origin+'/',{timeout:5000}),error=>error.name!=='TimeoutError');
     }finally{await withoutWorker.close();}
    }catch(error){
     console.error('Staged origin-unreachable navigation failed in '+engine+': '+error.name);
     throw error;
    }finally{
     if(!server.listening)await new Promise((resolve,reject)=>{
      const failed=error=>reject(error);
      server.once('error',failed);
      server.listen(port,'127.0.0.1',()=>{server.off('error',failed);resolve();});
     });
     await context.setOffline(false);
    }
    await page.reload({waitUntil:'domcontentloaded'});await ready();await checkPreviewConsumers('offline-reconnect');
    console.log('PASS '+engine+' staged SSR/hydration, preview purge/memory, portal lock, cookie transitions, body cancellation, lifecycle and SW');
   }finally{mode.deny=false;mode.omitMarker=false;mode.holdProbe?.release();mode.activeProbe?.release();mode.holdProbe=null;mode.stream?.release();await context.close();await browser.close();}
  }
  // Separate ordinary worker and ordinary assets (not the staged SW). No gate or proof.
  mode.ordinary=true;
  const browser=await pw.chromium.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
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
   const ordinaryScript=await page.request.get(origin+'/sw.js');
   assert.equal(ordinaryScript.status(),200);
   assert.match(await ordinaryScript.text(),/cache\.addAll/);
   await context.close();
   // Positive controls: each legacy/current fitness document is separately
   // valid and actually restored by ordinary mounted consumers. The legacy
   // active journal is also valid; the staged negative assertions are not
   // satisfied merely by invalid fixture data.
   for(const kind of ['legacy','current']){
    const control=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    try{
     const values={...seed};
     if(kind==='legacy')delete values['adp-preview-fitness-v3'];
     await control.addInitScript(values=>{if(!sessionStorage.getItem('control-seeded')){for(const [k,v] of Object.entries(values))sessionStorage.setItem(k,v);sessionStorage.setItem('control-seeded','1');}},{...values});
     const p=await control.newPage();await p.goto(origin+'/#training-history');
     const expected=kind==='legacy'?'LEGACY WORKOUT':'CURRENT WORKOUT';
     await p.locator('.history-list').getByText(expected,{exact:true}).waitFor();
     await p.evaluate(()=>location.hash='training');
     await p.locator('.fm-training-hero:visible').getByText('LEGACY ACTIVE DRAFT',{exact:true}).waitFor();
     await p.evaluate(()=>location.hash='academic-courses');
     await p.locator('.academic-directory').getByText('Fixture',{exact:true}).waitFor();
     await p.evaluate(()=>location.hash='home');
     await p.locator('.fm-home:visible').getByRole('button',{name:'Budget: 7891€',exact:true}).waitFor();
     await p.locator('.fm-home:visible').getByText('Weekly course goals: 0 / 731 minutes',{exact:true}).waitFor();
     console.log('PASS ordinary '+kind+' fixture: actual workout history/journal, course discovery and home preview restored');
    }finally{await control.close();}
   }
   console.log('PASS ordinary built application: no staging gate, original preview and SW retained');
  }finally{await browser.close();}
  assert.deepEqual(mode.faults,[]);
 }finally{
  mode.holdProbe?.release();mode.activeProbe?.release();mode.stream?.release();
  if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
  await ordinary?.dispose();await rm(temp,{recursive:true,force:true});
 }
}
