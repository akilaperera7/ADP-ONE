import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';
import {verifyTraining} from './training-journey.mjs';
import {verifyNutritionDetails} from './nutrition-detail-journey.mjs';
import {verifyCalendarSettingsBrowser} from './calendar-settings-browser.mjs';
const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const output=resolve(process.env.ADP_EVIDENCE??'screenshots/integration');
await mkdir(output,{recursive:true});
const worker=await localWorker({accounts:true});
const browser=await chromium.launch({executablePath:process.env.ADP_BROWSER,headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Rome',serviceWorkers:'block'});
const origin='http://127.0.0.1:8374';
const ownerA='fixture-a',ownerB='fixture-b';
let owner=ownerA;
const results=[];
const day=(offset=0)=>{const start=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome'}).format(new Date());return new Date(Date.parse(start+'T12:00:00Z')+86400000*offset).toISOString().slice(0,10);};
async function call(path,body,id=owner) {
  const r=await worker.dispatchFetch(origin+'/api/'+path,{headers:{cookie:'adp_access='+id,origin,'X-ADP-Document-Version':'2','Content-Type':'application/json','X-ADP-Expected-Account':id},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  assert.equal(r.status,200,await r.clone().text());return r.json();
}
let hold,started,dropWater=false,dropFinance=false,financeResponseFault='';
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
    if(dropFinance&&url.pathname==='/api/finance'&&req.method()==='POST'&&r.ok){dropFinance=false;return await route.abort('failed');}
    if(financeResponseFault&&url.pathname==='/api/finance'&&req.method()==='POST'&&r.ok){
      const fault=financeResponseFault;financeResponseFault='';
      if(fault==='ambiguous-400')return await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Financials could not be saved'})});
      if(fault==='stale-success'){const stale=JSON.parse(body.toString());stale.revision--;return await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(stale)});}
      throw Error('Unknown synthetic finance response fault');
    }
    const responseHeaders=Object.fromEntries(r.headers);delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];
    await route.fulfill({status:r.status,headers:responseHeaders,body});
  }catch(e){if(!String(e).match(/closed|disposed|intercept|canceled/i))console.error(e.message);}
});
const route=async hash=>{await page.goto(origin+'/#'+hash);await page.locator('[data-screen]').waitFor();};
async function capture(name,scroll='top'){
  if(process.env.ADP_CAPTURE_ONLY&&!process.env.ADP_CAPTURE_ONLY.split(',').includes(name))return;
  await page.evaluate(async position=>{await document.fonts.ready;if(position!=='current')window.scrollTo({top:position==='bottom'?document.documentElement.scrollHeight:0,behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));},scroll);
  const viewport=page.viewportSize();
  await page.screenshot({path:output+'/'+name+'-'+viewport.width+'x'+viewport.height+'.png',animations:'disabled'});
  await page.screenshot({path:output+'/'+name+'-full.png',fullPage:true,animations:'disabled'});
  const size=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}));
  assert.equal(size.width,viewport.width,name+' horizontal overflow');
  results.push({route:name,...size});console.log('CAPTURE',name,size);
}


try {
 const fitness=await call('fitness'); const e=fitness.data.exercises[0];
 const plan={id:'quick-plan',name:'QA scheduled workout',description:'Test only',days:[0,1,2,3,4,5,6],cardioMinutes:0,exercises:[{id:'quick-slot',exerciseId:e.id,sets:2,reps:10,weight:0,rest:60,notes:'',rpe:null,rir:null}]};
 await call('fitness',{action:'save',collection:'routines',value:plan});
 const measurement={id:'qa-measurement',date:day(),weight:80,bodyFat:22,waist:null,chest:null,arms:null,thighs:null,hips:null,notes:'Keep this'};
 await call('fitness',{action:'save',collection:'measurements',value:measurement});
 const event=(id,title,date,startTime,endTime)=>({id,title,subject:'Daily life',date,startTime,endTime,repeat:'none',repeatUntil:'',kind:'Study',notes:'',location:'Library'});
 const dayEvents=[
  event('home-morning','Morning reading',day(),'08:30','09:00'),
  event('home-class','Project work',day(),'09:00','10:00'),
  event('home-overlap','Parallel session',day(),'09:15','09:45'),
  event('home-lunch','Lunch break',day(),'13:00','13:30'),
  event('home-evening','Evening review',day(),'20:00','21:00'),
  event('home-yesterday','Yesterday’s event',day(-1),'10:00','11:30')
 ];
 for(const value of dayEvents)await call('fitness',{action:'save',collection:'studyEvents',value});
 await route('home');
 const home=page.locator('.fm-home-daily');
 const actions=home.getByRole('region',{name:'Quick actions'});
 const nav=page.getByRole('navigation',{name:'Main navigation'});
 await actions.getByRole('button',{name:'Log food'}).waitFor();
 for(const width of [320,390,402]){
  await page.setViewportSize({width,height:844});
  for(const theme of ['dark','light']){
   await page.evaluate(t=>{document.documentElement.classList.remove('dark','light');document.documentElement.classList.add(t)},theme);
   await page.waitForTimeout(330);
   const p=await actions.evaluate(el=>({width:document.documentElement.scrollWidth,bottom:el.getBoundingClientRect().bottom,left:el.getBoundingClientRect().left,buttons:[...el.querySelectorAll('button')].map(e=>[e.getBoundingClientRect().width,e.getBoundingClientRect().height]),bg:getComputedStyle(el).backgroundColor}));
   const colors=await home.locator(".fm-plan-heading h2,.fm-plan-day").evaluateAll(els=>els.map(e=>getComputedStyle(e).color)); assert(colors.length===3 && colors.every(c=>c===(theme==="dark"?"rgb(244, 245, 253)":"rgb(19, 34, 56)")),JSON.stringify(colors));
   const graph=await home.getByRole('group',{name:'Scheduled time this week'}).getByRole('button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().width));
   assert(graph.length===7&&graph.every(w=>w>=35));
   const dock=await nav.boundingBox();const h=await home.locator('.fm-agenda').boundingBox();const t=await home.locator('.fm-home-tasks').boundingBox();const m=await home.locator('.fm-metrics').boundingBox();
   const cardBg=await home.locator('.fm-agenda').evaluate(e=>[getComputedStyle(e).backgroundImage,getComputedStyle(e).backgroundColor]);
   assert.deepEqual(cardBg,['none',theme==='dark'?'rgb(27, 38, 53)':'rgb(255, 255, 255)']);
   assert.equal(p.width,width,JSON.stringify(p));assert(p.bottom<=dock.y-5,JSON.stringify([p,dock]));
   assert(p.buttons.length===5&&p.buttons.every(([w,h])=>w>=44&&h>=44),JSON.stringify(p));
   assert(h.y<t.y&&t.y<m.y,[h.y,t.y,m.y]);
   if(width===390)await capture('home-agenda-'+theme);
   console.log(width,theme,p);
  }
 }
 const agenda=home.getByRole('region',{name:'Agenda',exact:true});
 await agenda.getByRole('button',{name:/3 hr 0 min scheduled/}).waitFor();
 assert.equal(await agenda.getByRole('button',{name:/Evening review/}).count(),0);
 await agenda.getByRole('button',{name:'Show 1 more event'}).click();
 await agenda.getByRole('button',{name:/Evening review/}).waitFor();
 await agenda.getByRole('button',{name:/1 hr 30 min scheduled/}).click();
 await agenda.getByRole('button',{name:/Yesterday’s event/}).waitFor();
 await agenda.getByRole('button',{name:/Yesterday’s event/}).click();
 await page.locator('[data-screen="calendar"]').waitFor();
 await page.getByRole('dialog').getByRole('heading',{name:/Edit calendar event/}).waitFor();
 await route('home');
 const habits=home.getByRole('region',{name:'Today’s habits',exact:false});
 await actions.getByRole('button',{name:'Log habits',exact:true}).click();
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'fm-home-habits-title');
 const prayer=habits.getByRole('button',{name:'Morning prayer'});
 await prayer.click();
 await page.locator('.fm-habit-line[aria-label="Morning prayer"][aria-pressed="true"]').waitFor();
 assert.equal((await call('fitness')).data.habitLogs.find(h=>h.habitId==='prayer_am').value,1);
 assert.equal((await call('fitness',undefined,ownerB)).data.habitLogs.length,0);
 await prayer.click();
 await page.locator('.fm-habit-line[aria-label="Morning prayer"][aria-pressed="false"]').waitFor();
 assert.equal((await call('fitness')).data.habitLogs.find(h=>h.habitId==='prayer_am').value,0);
 await habits.getByRole('button',{name:/Show all .* habits/}).click();
 await habits.getByRole('button',{name:/10,000 steps/}).click();
 await habits.getByRole('textbox',{name:'Daily 10,000 steps value'}).fill('6789');
 await habits.getByRole('button',{name:'Save',exact:true}).click();
 await habits.getByRole('button',{name:/6,789/}).waitFor();
 assert.equal((await call('fitness')).data.habitLogs.find(h=>h.habitId==='steps').value,6789);
 await capture('home-habits','current');
 await actions.getByRole('button',{name:'Add water'}).click();
 const dialog=page.getByRole('dialog');
 await dialog.getByRole('heading',{name:'Add water'}).waitFor();
 await dialog.getByRole('button',{name:'+ 250 ml',exact:true}).click();
 await dialog.getByText(/250 ml · Daily goal not set/).waitFor();
 assert.equal((await call('hydration?date='+day()+'&expectedOwner='+owner)).totalMl,250);
 await dialog.getByRole('button',{name:'Close',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 await actions.getByRole('button',{name:'Log weight'}).click();
 await dialog.getByRole('heading',{name:'Edit measurement'}).waitFor();
 await dialog.getByRole('textbox',{name:'Body weight'}).fill('81');
 await dialog.getByRole('button',{name:/Save measurement/i}).click();
 await dialog.waitFor({state:'hidden'});
 let updated=(await call('fitness')).data.measurements.find(m=>m.id===measurement.id);
 assert.deepEqual([updated.weight,updated.bodyFat,updated.notes],[81,22,'Keep this']);
 await actions.getByRole('button',{name:'Log food'}).click();
 await dialog.waitFor();
 assert.match(await dialog.innerText(),/Log food/i);
 await page.keyboard.press('Escape');
 await route('home');
 await actions.getByRole('button',{name:'Start today’s workout'}).click();
 await page.getByRole('heading',{name:'Workout session'}).waitFor();
 await page.getByText('All changes saved',{exact:true}).waitFor({timeout:20000});
 await route('home');
 await actions.getByRole('button',{name:'Resume workout'}).click();
 await page.getByRole('heading',{name:'Workout session'}).waitFor();
 assert.equal((await call('fitness')).data.workouts.filter(w=>w.status==='active').length,1);
 console.log('PASS daily hierarchy, dock clearance, one-tap water, weight preservation, food dialog, workout start and resume');
} catch(e){console.error((await page.locator('body').innerText()).slice(0,3500));throw e;}
finally {await browser.close();await worker.dispose();}
