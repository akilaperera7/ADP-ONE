// Run from the built application root with ADP_ENGINE=chromium or webkit.
// Playwright intercepts every URL. Only a disposable Worker can read or write records.
import assert from 'node:assert/strict';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,relative,isAbsolute,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';

const engine=process.env.ADP_ENGINE||'chromium';
const engines=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const output=resolve(process.env.ADP_EVIDENCE||'.sites-runtime/qa/accessibility',engine);
const assets=resolve('dist/client'), origin='http://127.0.0.1:8374';
const report=[],errors=[],baseline=process.argv.includes('--baseline');
const types={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const first='fixture-a',second='fixture-b';
const byButton=(page,name)=>page.getByRole('button',{name,exact:true});
const button=(page,name)=>byButton(page,name).click();
const nav=page=>page.getByRole('navigation',{name:'Main navigation'});
const worker=await localWorker({accounts:true});
let browser;
async function read(path,account=first){
  const res=await worker.dispatchFetch(origin+'/api/'+path,{headers:{origin,cookie:'adp_access='+account,
    'X-ADP-Expected-Account':account,'X-ADP-Document-Version':'2'}});
  assert.equal(res.status,200,path);
  return res.json();
}

async function journey(width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,locale:'en-GB',
    reducedMotion:'reduce',timezoneId:'Europe/Rome',serviceWorkers:'block'});
  const page=await context.newPage();
  let owner=first,failTarget=false;
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(7500);
  if(width===320)await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
    document.documentElement.style.setProperty('font-size','150%','important');
  }));
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    const file=resolve(assets,'.'+url.pathname),rel=relative(assets,file);
    if(rel&&!rel.startsWith('..')&&!isAbsolute(rel)&&await stat(file).then(s=>s.isFile(),()=>false))
      return route.fulfill({body:await readFile(file),contentType:types[extname(file)]});
    if(failTarget&&url.pathname==='/api/fitness'&&req.method()==='POST'&&req.postDataJSON().collection==='targets'){
      failTarget=false;
      return route.fulfill({status:503,json:{error:'Fixture save unavailable'}});
    }
    const response=await worker.dispatchFetch(req.url(),{method:req.method(),headers:{...req.headers(),cookie:'adp_access='+owner},
      ...(req.postData()?{body:req.postData()}:{})});
    const headers=Object.fromEntries(response.headers);
    delete headers['content-encoding'];
    delete headers['content-length'];
    return route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
  });
  async function ready(hash){
    const base=hash.split('?')[0];
    const screen=base.startsWith('settings-')?'settings-detail':base.startsWith('nutrition-')?'nutrition':base;
    await page.locator('.one-root[data-screen="'+screen+'"]'+(screen==='settings-detail'?'[data-subscreen="'+base+'"]':'')).waitFor();
    await page.locator('.workspace-loading').waitFor({state:'hidden'});
  }
  async function visit(hash){
    await page.goto(origin+'/#'+hash);
    await ready(hash);
  }
  async function scan(name){
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const check=await page.evaluate(()=>{
      const active=document.querySelector('[role=dialog][data-state=open]')||document;
      const small=[],unlabeled=[];
      for(const el of active.querySelectorAll('a[href],button,summary,input,textarea,select,[role=button]')){
        if(!el.getClientRects().length||getComputedStyle(el).visibility!=='visible'||el.closest('[aria-hidden=true]'))continue;
        // Chromium can return layout boxes for descendants of collapsed disclosures.
        // The first summary stays actionable only when all its ancestor panels are open.
        const parent=el.matches('details > summary:first-of-type')?el.parentElement.parentElement:el;
        if(parent?.closest('details:not([open])'))continue;
        const label=el.getAttribute('aria-label')||el.innerText||el.labels?.[0]?.innerText||el.title||el.getAttribute('alt')||'';
        const id=(label.trim()||el.outerHTML).slice(0,70).replace(/\s+/g,' ');
        if(!label.trim()&&!el.hasAttribute('aria-labelledby')&&!el.querySelector('img[alt]'))unlabeled.push(id);
        const box=el.getBoundingClientRect();
        // A wrapping checkbox/radio label is clickable. A text input's label does not expand its target.
        const proxy=el.matches('input[type=checkbox],input[type=radio]')?el.labels?.[0]?.getBoundingClientRect():null;
        const hit=proxy&&proxy.height*proxy.width>box.height*box.width?proxy:box;
        const w=Math.round(hit.width),h=Math.round(hit.height);
        if(w<44||h<44)small.push({id,w,h});
      }
      return {viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,small,unlabeled};
    });
    await page.screenshot({path:resolve(output,name+'-'+width+'.png'),animations:'disabled'});
    report.push({name,width,...check});
    console.log('VIEW',name,width,JSON.stringify(check));
  }
  async function sheet(opener,name){
    await opener.focus();
    await opener.press('Enter');
    const dialog=page.getByRole('dialog');
    await dialog.waitFor();
    await page.waitForFunction(()=>document.activeElement?.closest('[role=dialog]')!==null);
    if(name==='weight-editor')await dialog.getByText('Optional measurements',{exact:true}).click();
    await scan(name);
    await page.keyboard.press('Tab');
    assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),name+' keyboard focus');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    const restored=await opener.evaluate(async el=>{for(let i=0;i<30&&el!==document.activeElement;i++)await new Promise(r=>requestAnimationFrame(r));return el===document.activeElement;});
    console.log('FOCUS',name,width,restored?'restored':'not restored');
    if(!baseline)assert.ok(restored,name+' focus restoration');
  }
  async function write(path,control,status=200){
    const pending=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/'+path&&r.request().method()==='POST');
    await control.click();
    assert.equal((await pending).status(),status);
    await page.locator('.workspace-loading').waitFor({state:'hidden'});
  }
  try{
    await visit('home');
    assert.equal(await nav(page).getByRole('button').count(),5);
    if(!baseline){
      await button(page,'Tasks & Habits');
      await button(page.getByRole('group',{name:'Tasks and habits sections'}),'Habits');
      const summary=page.locator('summary',{hasText:'Change date and view monthly progress'}).first();
      await summary.click();
      const history=page.getByRole('region',{name:'Habit tracker',exact:true});
      const input=page.getByLabel('Selected date',{exact:true}).first();
      const today=await input.inputValue();
      const previous=new Date(today.slice(0,7)+'-01T12:00Z');
      previous.setUTCDate(width===390?0:-1);
      const day=previous.toISOString().slice(0,10);
      await input.fill(day);
      const tile=history.locator('[data-day="'+day+'"]');
      await tile.waitFor();
      await summary.evaluate(el=>el.scrollIntoView({block:'start'}));
      await scan('habit-calendar');
      const records=async account=>(await read('fitness',account)).data.habitLogs.filter(log=>log.date===day&&log.habitId==='prayer_am');
      assert.deepEqual(await records(first),[]);
      await tile.click();
      const habit=page.getByRole('checkbox',{name:'Morning prayer',exact:true}).first();
      await write('fitness',habit);
      const saved=await records(first);
      assert.equal(saved.length,1);
      assert.equal(saved[0].value,1);
      assert.deepEqual(await records(second),[]);
      await page.reload();
      await summary.click();
      await input.fill(day);
      await tile.waitFor();
      assert.match(await tile.getAttribute('aria-label'),/1 of .*1 logged/);
      assert.deepEqual(await records(first),saved);
      console.log('PASS',width,'Historical habit saved and reloaded on its original date with local Worker account isolation');
      const study=page.locator('summary',{hasText:'Study progress and task tools'}).first();
      await study.click();
      await study.evaluate(el=>el.scrollIntoView({block:'start'}));
      await scan('study-tools');
      const focus=page.locator('summary',{hasText:'Focus session'}).first();
      await focus.click();
      await focus.evaluate(el=>el.scrollIntoView({block:'start'}));
      await scan('study-focus');
      if(process.argv.includes('--habit-history-only'))return;
      await visit('home');
    }
    await button(page,'Settings');
    await ready('settings');
    const hubLinks=['settings-preferences','settings-layout','settings-app-layout','settings-units',
      'settings-training','settings-nutrition','settings-targets','settings-integrations','settings-privacy',
      'settings-account','settings-data','settings-quote','notifications','academic-courses?manage=1'];
    for(const hash of hubLinks){
      const link=page.locator('a[href="#'+hash+'"]:visible').first();
      await link.click();
      await ready(hash);
      const daily=page.getByRole('checkbox',{name:'Daily backup while ADP One is open'});
      if(hash==='settings-data')await daily.waitFor();
      await scan(hash.replace('?manage=1','-manage'));
      if(hash==='settings-data'&&!baseline){
        const before=await daily.isChecked(),other=await read('recovery',second);
        await daily.press('Space');
        await page.getByText('Backup preference saved.',{exact:true}).waitFor();
        await page.reload();
        await daily.waitFor();
        assert.equal(await daily.isChecked(),!before);
        await write('recovery',daily);
        await page.getByText('Backup preference saved.',{exact:true}).waitFor();
        assert.equal((await read('recovery')).automatic,before);
        await write('recovery',byButton(page,'Create recovery point'));
        await page.getByText('Recovery point saved.',{exact:true}).waitFor();
        const restore=byButton(page,'Restore').first();
        await restore.waitFor();
        assert.ok(await restore.getAttribute('aria-describedby'));
        assert.deepEqual(await read('recovery',second),other);
        await scan('settings-recovery');
        console.log('PASS',width,'Keyboard backup preference, reload, revert and create an isolated recovery point');
      }
      await page.goBack();
      await ready('settings');
    }
    await visit('settings-preferences');
    const motion=page.getByRole('button',{name:/Reduce motion/});
    await motion.click();
    await page.reload();
    await page.locator('html[data-motion=reduce]').waitFor();
    await motion.and(page.locator('[aria-pressed=true]')).waitFor();
    assert.equal(await motion.getAttribute('aria-pressed'),'true');
    await motion.click();
    await visit('settings-app-layout');
    const view=page.getByLabel('Calendar default view');
    await view.selectOption('Day');
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Calendar default view"]')?.value==='Day');
    await view.selectOption('Week');
    await visit('notifications');
    const preview=byButton(page,'Preview reminder');
    if(await preview.isVisible()){
      await preview.click();
      await page.getByText('Your in-app reminders are ready').waitFor();
      await button(page,'Dismiss');
    }
    await page.locator('a[href="#settings-notification-timing"]').click();
    await ready('settings-notification-timing');
    const lead=page.getByLabel('Schedule lead time');
    const previous=(await read('notifications',second)).preferences.lead;
    const value=width===390?'30':'60';
    await lead.selectOption(value);
    await write('notifications',byButton(page,'Save reminder preferences'));
    await page.reload();
    await ready('settings-notification-timing');
    await page.locator('select:enabled').first().waitFor();
    assert.equal(await lead.inputValue(),value);
    assert.equal((await read('notifications')).preferences.lead,Number(value));
    assert.equal((await read('notifications',second)).preferences.lead,previous);
    await scan('settings-notification-timing');

    await visit('settings-quote');
    const quote=page.locator('textarea'),text='Practice session '+width;
    await quote.fill(text);
    const save=byButton(page,'Save quote');
    failTarget=true;
    await write('fitness',save,503);
    assert.equal(await quote.inputValue(),text);
    assert.notEqual((await read('fitness')).data.targets.quote,text);
    await scan('settings-quote-retry');
    await write('fitness',save);
    await page.reload();
    await ready('settings-quote');
    assert.equal(await quote.inputValue(),text);
    assert.equal((await read('fitness')).data.targets.quote,text);
    owner=second;
    await page.reload();
    await ready('settings-quote');
    assert.notEqual(await quote.inputValue(),text);
    owner=first;
    await page.reload();
    await ready('settings-quote');
    assert.equal(await quote.inputValue(),text);
    console.log('PASS',width,'Settings links, device preferences, reminder timing, quote retry, switch and reload');

    await visit('projects');
    await scan('projects');
    await button(page,'New project');
    const project='Control lab '+width;
    await page.getByLabel('Project title').fill(project);
    await page.getByRole('combobox',{name:/Status/}).selectOption('active');
    await button(page,'Add milestone');
    await page.getByLabel('Milestone 1').fill('Validate model');
    await button(page,'Add card to To do');
    await page.getByLabel('Card title').fill('Compare measurements');
    await scan('project-editor');
    await write('projects',byButton(page,'Save project'));
    await page.getByText('Project saved.',{exact:true}).waitFor();
    await page.reload();
    await page.getByRole('button',{name:new RegExp(project)}).click();
    assert.equal(await page.getByLabel('Milestone 1').inputValue(),'Validate model');
    assert.equal(await page.getByLabel('Card title').inputValue(),'Compare measurements');
    assert.equal((await read('projects',second)).projects.length,0);

    await visit('cardio');
    await button(page,'Save cardio session');
    await page.getByRole('alert').waitFor();
    await page.getByLabel('Duration',{exact:true}).fill('24');
    await write('fitness',byButton(page,'Save cardio session'));
    await page.reload();
    await page.getByRole('button',{name:/24 min/}).first().click();
    await page.getByLabel('Duration',{exact:true}).fill('28');
    await write('fitness',byButton(page,'Save changes'));
    await page.getByText('Cardio session updated').waitFor();
    await scan('cardio');
    assert.ok((await read('fitness')).data.cardioSessions.some(x=>x.minutes===28));
    assert.equal((await read('fitness',second)).data.cardioSessions.length,0);
    console.log('PASS',width,'Project, milestone and card save and reload, cardio validation, creation, edit and isolation');

    for(const hash of ['habits','career','training-history','training-tools?view=exercises','training-tools']){
      await visit(hash);
      await scan(hash.replace('?view=exercises','-exercises'));
    }
    await sheet(page.locator('.training-subpage button[aria-haspopup=dialog]').first(),'training-settings-sheet');
    await visit('body-weight?from=training');
    await sheet(byButton(page,'+ Log weight'),'weight-editor');
    await visit('course?subject=Automatic%20Control');
    await page.getByRole('progressbar',{name:'Topic completion'}).waitFor();
    await scan('course-overview');
    await sheet(byButton(page,'+ Add task'),'course-task-editor');
    for(const tab of ['Topics','Notes','Resources','Details']){
      await button(page,tab);
      if(tab==='Topics')await page.locator('summary').filter({hasText:'Add topic'}).click();
      await scan('course-'+tab.toLowerCase());
      if(tab!=='Details')await button(page,'Overview');
    }
    console.log('PASS',width,'Secondary routes and keyboard dismissal');
  }catch(error){
    await page.screenshot({path:resolve(output,'failure-'+width+'.png')}).catch(()=>{});
    console.error('Failed at',new URL(page.url()).hash);
    throw error;
  }finally{await context.close();}
}
try{
  await mkdir(output,{recursive:true});
  browser=await engines[engine].launch({headless:true,executablePath:process.env.ADP_BROWSER});
  for(const [w,h] of [[390,844],[320,700]])await journey(w,h);
  assert.deepEqual(errors,[]);
  const overflows=report.filter(r=>r.scrollWidth>r.viewport);
  const targetCount=report.reduce((n,r)=>n+r.small.length,0);
  const unnamed=report.reduce((n,r)=>n+r.unlabeled.length,0);
  console.log('RESULTS',engine,report.length,'screens',overflows.length,'overflows',targetCount,'small targets',unnamed,'missing label candidates');
  if(!baseline)assert.deepEqual(overflows,[]);
  if(process.argv.includes('--strict-targets'))assert.equal(targetCount+unnamed,0);
}finally{
  await writeFile(resolve(output,'controls.json'),JSON.stringify(report,null,2));
  await browser?.close();
  await worker.dispose();
}
