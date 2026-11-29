import assert from 'node:assert/strict';
// Integrate into the existing synthetic browser-journeys harness, not a live site.
// The supplied call/route/capture functions must use its local fixture Worker.
export async function verifyCalendarSettingsBrowser({page,route,call,capture,day}){
 const title='Agent 04 synthetic calendar event',edited=title+' edited';
 await route('calendar');
 const views=page.getByLabel('Calendar view',{exact:true});
 async function openAgenda(){
  const prefs=page.locator('.fm-calendar-actions').getByRole('button',{name:'Prefs',exact:true});
  await prefs.waitFor({state:'visible'});
  if(await prefs.getAttribute('aria-expanded')!=='true')await prefs.click();
  await page.locator('.fm-calendar-options').getByRole('button',{name:'Agenda',exact:true}).click();
  await page.locator('.planner-agenda-view').waitFor();
 }
 await views.getByRole('button',{name:'Day',exact:true}).click();
 await page.locator('.fm-calendar-actions').getByRole('button',{name:'Event',exact:true}).click();
 const dialog=page.getByRole('dialog');
 await dialog.getByLabel('Title',{exact:true}).fill(title);
 await dialog.getByLabel('Subject / topic',{exact:true}).fill('Fixture topic');
 await dialog.getByLabel('Date',{exact:true}).fill(day());
 await dialog.getByLabel('Start time',{exact:true}).fill('21:00');
 await dialog.getByLabel('End time',{exact:true}).fill('21:15');
 await dialog.getByRole('button',{name:'Save event',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 const stored=(await call('fitness')).data.studyEvents.find(e=>e.title===title);
 assert.ok(stored);assert.equal(stored.startTime,'21:00');assert.equal(stored.endTime,'21:15');
 await openAgenda();
 await page.locator('.planner-agenda-event').filter({hasText:title}).click();
 await dialog.getByLabel('Title',{exact:true}).fill(edited);
 await dialog.getByRole('button',{name:'Save event',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 assert.equal((await call('fitness')).data.studyEvents.find(e=>e.id===stored.id)?.title,edited);
 await page.reload();await openAgenda();
 await page.locator('.planner-agenda-event').filter({hasText:edited}).click();
 page.once('dialog',d=>d.accept());
 await dialog.getByRole('button',{name:'Delete',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 assert.ok(!(await call('fitness')).data.studyEvents.some(e=>e.id===stored.id));
 for(const mode of ['Day','Week','Month']){
  await views.getByRole('button',{name:mode,exact:true}).click();
  if(mode!=='Month'){
   const scroller=page.locator('.planner-time-scroll');
   const visibleHour=async hour=>page.waitForFunction(h=>{
    const scroll=document.querySelector('.planner-time-scroll');
    const header=scroll?.querySelector('.planner-time-head');
    const label=scroll?.querySelector('.planner-hour-labels > span:nth-child('+(h+1)+')');
    if(!scroll||!header||!label)return false;
    const s=scroll.getBoundingClientRect(),r=label.getBoundingClientRect(),top=header.getBoundingClientRect().bottom;
    return r.height>0&&r.top>=Math.max(top,s.top)-1&&r.bottom<=s.bottom+1;
   },hour);
   await visibleHour(6);
   const timeline=await scroller.evaluate(el=>{
    const body=el.querySelector('.planner-time-body');
    return {height:body.getBoundingClientRect().height,expected:24*parseFloat(getComputedStyle(body).getPropertyValue('--planner-hour'))};
   });
   assert.ok(Math.abs(timeline.height-timeline.expected)<=1,mode+' timeline geometry '+JSON.stringify(timeline));
   const initial=await scroller.evaluate(el=>el.scrollTop);
   await scroller.evaluate(el=>{el.scrollTop=0;});await visibleHour(0);
   await scroller.evaluate(el=>{el.scrollTop=el.scrollHeight;});await visibleHour(24);
   await capture('agent04-'+mode.toLowerCase()+'-midnight');
   await scroller.evaluate((el,top)=>{el.scrollTop=top;},initial);await visibleHour(6);
   console.log('PASS '+mode+' initial 06:00 label and reachable 00:00/24:00');
  }
  await capture('agent04-'+mode.toLowerCase());
 }
 await route('settings-app-layout');
 const select=page.getByLabel('Calendar default view');
 const previous=await select.inputValue();
 try{
  await select.selectOption('Day');await page.reload();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Calendar default view"]')?.value==='Day');
  await route('calendar');await page.locator('.planner-views button[aria-pressed="true"]').filter({hasText:'Day'}).waitFor();
 }finally{
  await route('settings-app-layout');await select.selectOption(previous);
 }
 await route('settings-preferences');
 const solid=page.getByRole('button',{name:/Solid panels/});
 const before=await solid.getAttribute('aria-pressed');
 try{
  await solid.click();const next=before==='true'?'false':'true';
  await page.reload();await page.waitForFunction(expected=>document.querySelector('button.settings-option-row[aria-pressed="'+expected+'"]')?.textContent?.includes('Solid panels')||Array.from(document.querySelectorAll('button.settings-option-row')).some(b=>b.textContent?.includes('Solid panels')&&b.getAttribute('aria-pressed')===expected),next);
  await capture('agent04-appearance');
 }finally{
  if(await solid.getAttribute('aria-pressed')!==before)await solid.click();
 }
 await route('notifications');
 await page.getByText('Web Push server: not configured',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Enable installed-app alerts'}).isDisabled(),true);
 await capture('agent04-notifications');
 console.log('PASS synthetic browser Calendar CRUD and reload, three views, device preference persistence and unconfigured push gate');
}
