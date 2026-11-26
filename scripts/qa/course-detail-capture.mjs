import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {localWorker} from './local-worker.mjs';
const {chromium}=await import(process.env.ADP_PLAYWRIGHT?pathToFileURL(process.env.ADP_PLAYWRIGHT).href:'playwright-core');
const output=resolve(process.env.ADP_EVIDENCE??'screenshots/agent04-course');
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
  const subject='Automatic Control',hash='course?subject='+encodeURIComponent(subject),url='courses?subject='+encodeURIComponent(subject);
  const topics=['System modeling','Stability','Time response','Frequency response','Controller design'].map((title,i)=>({id:'topic-'+i,title,progress:[100,100,80,50,25][i],done:i<2}));
  const fixture={subject,revision:0,credits:6,weeklyGoalMinutes:180,notes:'Original synthetic notes',topics,resources:[{id:'legacy-link',title:'Lecture link',url:'https://example.test/lecture'},{id:'past-link',title:'Exam paper',url:'https://example.test/exam',category:'Past exams'}],titledNotes:[{id:'note-1',title:'Stability summary',body:'Synthetic note 1'},{id:'note-2',title:'Second-order systems',body:'Synthetic note 2'}]};
  const initial=await call('courses',fixture);
  await route(hash);await page.locator('[data-figma-node="10:1076"]').waitFor();await page.getByRole('progressbar',{name:'Topic completion'}).waitFor();assert.equal(await page.getByRole('progressbar',{name:'Topic completion'}).getAttribute('aria-valuenow'),'71');await capture('course-overview');
  await page.getByRole('button',{name:'Topics',exact:true}).click();await page.locator('[data-figma-node="27:2543"]').waitFor();await capture('course-topics');
  await page.getByLabel('Progress for Time response').selectOption('100');await page.getByText('Saved',{exact:true}).waitFor();let saved=await call(url);assert.equal(saved.topics[2].done,true);assert.equal(saved.topics[2].id,'topic-2');assert.equal(saved.revision,initial.revision+1);
  await page.getByRole('button',{name:'Notes',exact:true}).click();await page.locator('[data-figma-node="27:2597"]').waitFor();await capture('course-notes-collapsed');
  assert.equal(await page.locator('[data-note-view=collapsed] textarea').count(),0);
  assert.equal(await page.getByLabel('Note title').count(),0);
  await page.getByRole('button',{name:/Stability summary/}).click();await page.locator('[data-note-view=editing]').waitFor();assert.equal(await page.getByLabel('Note title').inputValue(),'Stability summary');await capture('course-notes-editing');
  await page.getByLabel('Note body').fill('Changed titled note');const reject=async d=>d.dismiss();page.on('dialog',reject);await page.getByRole('button',{name:/Original notes/}).click();assert.equal(await page.getByLabel('Note body').inputValue(),'Changed titled note');await page.getByRole('button',{name:'Cancel editing'}).click();assert.equal(await page.getByLabel('Note body').inputValue(),'Changed titled note');page.off('dialog',reject);
  await page.getByRole('button',{name:'Save titled note'}).click();await page.locator('[data-note-view=collapsed]').waitFor();let noteSaved=await call(url);assert.equal(noteSaved.titledNotes[0].id,'note-1');assert.equal(noteSaved.titledNotes[0].body,'Changed titled note');assert.equal(noteSaved.notes,fixture.notes);
  await page.getByRole('button',{name:/Original notes/}).click();await page.locator('[data-note-view=legacy-editing]').waitFor();assert.equal(await page.getByLabel('Course notes',{exact:true}).inputValue(),fixture.notes);await capture('course-notes-legacy-editing');await page.getByLabel('Course notes',{exact:true}).fill('Legacy draft');page.on('dialog',reject);await page.getByRole('button',{name:'Resources',exact:true}).click();assert.equal(await page.getByLabel('Course notes',{exact:true}).inputValue(),'Legacy draft');page.off('dialog',reject);page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Cancel editing'}).click();await page.locator('[data-note-view=collapsed]').waitFor();assert.equal((await call(url)).notes,fixture.notes);
  await page.getByRole('button',{name:/Original notes/}).click();await page.getByLabel('Course notes',{exact:true}).fill('Updated synthetic legacy notes');await page.getByRole('button',{name:'Save notes',exact:true}).click();await page.locator('[data-note-view=collapsed]').waitFor();noteSaved=await call(url);assert.equal(noteSaved.notes,'Updated synthetic legacy notes');assert.equal(noteSaved.titledNotes[0].id,'note-1');assert.equal(noteSaved.titledNotes[0].body,'Changed titled note');fixture.notes=noteSaved.notes;
  await page.getByRole('button',{name:'+ New note',exact:true}).click();await page.getByLabel('Note title').fill('Unsaved draft');await page.getByLabel('Note body').fill('Keep this until confirmed');
  const dismiss=async d=>d.dismiss();page.on('dialog',dismiss);await page.getByRole('button',{name:'Resources',exact:true}).click();assert.equal(await page.getByLabel('Note title').inputValue(),'Unsaved draft');await page.getByRole('link',{name:'‹ Courses'}).click();assert.equal(await page.getByLabel('Note body').inputValue(),'Keep this until confirmed');page.off('dialog',dismiss);
  await page.getByRole('button',{name:'Save titled note'}).click();await page.locator('[data-note-view=collapsed]').waitFor();saved=await call(url);assert.equal(saved.titledNotes.length,3);assert.equal(saved.notes,fixture.notes);assert.deepEqual(saved.resources,fixture.resources);
  await page.getByRole('button',{name:'Resources',exact:true}).click();await page.locator('[data-figma-node="27:2640"]').waitFor();await page.getByText('PDF uploads require connected private storage and scanning.').waitFor();assert.equal(await page.locator('input[type=file]').count(),0);await capture('course-resources');
  await page.getByRole('button',{name:/Past exams/}).click();await page.getByRole('link',{name:'Exam paper ›'}).waitFor();await page.getByLabel('Resource title').fill('Synthetic new link');await page.getByLabel('URL',{exact:true}).fill('https://example.test/new');await page.getByRole('button',{name:'Add resource'}).click();await page.getByText('Saved',{exact:true}).waitFor();saved=await call(url);assert.equal(saved.resources.length,3);assert.equal(saved.resources[0].id,'legacy-link');assert.equal(saved.notes,fixture.notes);assert.equal(saved.weeklyGoalMinutes,180);assert.equal(saved.titledNotes.length,3);await capture('course-resources-expanded');
  await page.getByRole('button',{name:'Overview',exact:true}).click();await page.getByRole('button',{name:'Details',exact:true}).click();await page.locator('input[name=goal]').fill('240');await page.getByRole('button',{name:'Save course details'}).click();await page.getByText('Saved',{exact:true}).waitFor();saved=await call(url);assert.equal(saved.weeklyGoalMinutes,240);assert.equal(saved.notes,fixture.notes);
  await page.getByRole('button',{name:'Overview',exact:true}).click();await page.getByRole('button',{name:'Log study',exact:true}).click();assert.equal(await page.getByLabel('Subject',{exact:true}).inputValue(),subject);await capture('course-manual-study');
  console.log('PASS four course tabs, topic progress, rejected dirty navigation, titled note, private scanner-disabled state, resource add, metadata and prefilled study log');
}finally{await browser.close();await worker.dispose();}
