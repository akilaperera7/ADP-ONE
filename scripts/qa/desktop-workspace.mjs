// Uses the same isolated HTTP fixture and built assets as the mobile route checks.
import assert from 'node:assert/strict';
import {shiftDay} from '../../lib/fitness/model.ts';
import {emptyFinance} from '../../lib/fitness/finance.ts';

export async function desktopJourney({backend,ownerA,ownerB,today,open,origin,shot,button}){
  const server=backend();
  server.desktop=server.polish=true;
  const data=server.states[ownerA];
  data.entries[0].meal='Breakfast';
  for(const entry of [...data.entries,...data.foods]){
    entry.name='Oat and berry bowl';entry.brand='Homemade';
  }
  const sampleDate=n=>shiftDay(today,n);
  const spending=[2450,1200,4380,1650,3100,1880,2670];
  server.finance={[ownerA]:{...emptyFinance(),budget:65000,
    accounts:[{id:'card',name:'Everyday',kind:'Card',opening:145000},{id:'save',name:'Reserve',kind:'Savings',opening:85000}],
    recurring:[{id:'rent',title:'Internet',accountId:'card',amount:2490,category:'Utilities',active:true,nextDate:sampleDate(3)}],
    transactions:spending.map((amount,i)=>({id:'expense-'+i,accountId:'card',toAccountId:'',kind:'Expense',
      date:sampleDate(i-6),amount,category:['Groceries','Travel','Dining'][i%3],
      note:['Market','Train ticket','Lunch'][i%3],recurringId:''}))}};
  data.academicTasks=['Finish the lab report','Review lecture notes','Submit CAD drawings','Book exam slot'].map((title,i)=>({
    id:'task-'+i,title,subject:['Electronics','Automatic Control','Machine Design','Electronics'][i],
    dueDate:sampleDate(i),completed:false,priority:'Medium',createdAt:i+1}));
  data.studyEvents=[
    [0,'Feedback systems','Automatic Control','Study','09:00','10:30'],
    [0,'Circuit design lab','Electronics','Lab','12:00','14:00'],
    [0,'Upper strength','Gym','Gym','17:30','18:30'],
    [1,'Study group','Machine Design','Library','11:00','13:00'],
    [2,'Design review','Machine Design','Lecture','14:00','16:00'],
    [3,'Control theory','Automatic Control','Lecture','10:00','12:00'],
    [4,'Lower strength','Gym','Gym','16:00','17:00'],
    [37,'Electronics','Electronics','Exam','11:00','13:00'],
  ].map(([offset,title,subject,kind,startTime,endTime],i)=>({id:'event-'+i,title,subject,kind,startTime,endTime,
    date:sampleDate(offset),repeat:'none',repeatUntil:'',notes:''}));
  data.studySessions=[60,90,35,0,120,105].map((minutes,i)=>({id:'session-'+i,date:sampleDate(i-6),
    subject:i%2?'Automatic Control':'Electronics',topic:'Practice',source:'timer',seconds:minutes*60,
    startedAt:Date.parse(sampleDate(i-6)+'T10:00Z'),finishedAt:Date.parse(sampleDate(i-6)+'T10:00Z')+minutes*60000})).filter(s=>s.seconds);
  data.habitLogs=['prayer_am','pushups','pullups','healthy_eating'].map((habitId,i)=>({
    date:today,id:today+'_'+habitId,habitId,value:[1,5,5,1][i]}));
  const {context,page,errors}=await open(server,1440,960);
  const rail=page.getByRole('navigation',{name:'Workspace',exact:true});
  const bar=page.locator('.desk-bar');
  const dialog=page.getByRole('dialog');
  const quick=async name=>{
    await button(bar,'Quick add').click();
    await dialog.getByRole('option',{name,exact:true}).click();
    await page.locator('.desk-palette').waitFor({state:'hidden'});
    await dialog.waitFor();
  };
  const dismiss=async()=>{await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});};
  const go=async (route,reload=false)=>{
    if(page.url()!==origin+'/#'+route)await page.goto(origin+'/#'+route);
    if(reload)await page.reload();
    const screen=route.startsWith('my-tasks')?'my-tasks':route;
    await page.locator('.one-root[data-screen="'+screen+'"]').waitFor();
    await rail.waitFor();
    await page.locator('.workspace-loading').waitFor({state:'hidden'});
    if(route==='financials')await page.locator('.fm-finance').waitFor();
    if(route==='home'&&server.owner===ownerA)await page.locator('b:visible').filter({hasText:/451,80/}).first().waitFor();
    await page.evaluate(()=>{window.scrollTo(0,0);return document.fonts.ready;});
  };
  const capture=async name=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await shot(page,name);
    const dimensions=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
    assert.equal(dimensions[0],dimensions[1],name+' document width');
  };
  try{
    await page.addInitScript(({owner,today})=>{
      localStorage.setItem('adp-academics-device-v1:'+owner,JSON.stringify({activePlanSubject:'Automatic Control',goals:{[today]:120},
        hidden:[],plans:{'Automatic Control':{copiedAt:Date.parse(today+'T00:00Z'),tasks:[
          {id:'079908bf-4d3b-4828-935e-ec2f60758b71',title:'Solve the state feedback problem',done:false}]}}}));
    },{owner:ownerA,today});
    await go('home');
    await page.getByText('Feedback systems',{exact:false}).first().waitFor();
    await page.evaluate(async()=>{const image=new Image();image.src='/assets/home/alpine.webp';await image.decode();});
    await capture('home');
    await page.getByRole('button',{name:/Wednesday,? 9 December/}).click();
    await page.getByText(/Study group/).first().waitFor();
    await page.getByRole('button',{name:/Tuesday,? 8 December/}).click();
    assert.equal(server.writes.length,0);
    await page.keyboard.press('Control+k');
    await dialog.getByRole('combobox').fill('lab report');
    await dialog.getByRole('option').first().waitFor();
    await capture('search');
    await page.keyboard.press('Enter');
    await page.getByPlaceholder('What needs to get done?').waitFor();
    assert.equal(await page.getByPlaceholder('What needs to get done?').inputValue(),'Finish the lab report');
    await dismiss();
    await button(rail,'Home').click();
    await button(page,'Complete Finish the lab report').click();
    await button(page,'Undo').click();
    await button(page,'Complete Finish the lab report').waitFor();
    assert.equal(data.academicTasks.find(t=>t.id==='task-0').completed,false);
    await button(bar,'Quick add').click();
    await capture('quick-add');
    await dismiss();
    await quick('New task');
    await page.getByPlaceholder('What needs to get done?').fill('Compare motor designs');
    await button(dialog,'Save task').click();
    await dialog.waitFor({state:'hidden'});
    await quick('New event');
    await page.getByPlaceholder('What are you making time for?').fill('Project sync');
    await page.getByLabel('Start time',{exact:true}).fill('15:00');
    await page.getByLabel('End time',{exact:true}).fill('16:00');
    await button(dialog,'Save event').click();
    await dialog.waitFor({state:'hidden'});
    await quick('Log weight');await dismiss();
    await quick('Log food');await dismiss();
    await quick('Add transaction');
    await dialog.locator('.finance-transaction-form').waitFor();await dismiss();
    await go('home',true);
    await button(page,'Complete Compare motor designs').waitFor();
    assert.ok(data.studyEvents.some(e=>e.title==='Project sync'&&e.date===today));
    console.log('PASS schedule selection, search keyboard, task completion and undo, Quick add, task and event save, reload');
    await page.keyboard.press('Control+k');
    await dialog.getByRole('combobox').fill('Project sync');
    await dialog.getByRole('option').first().waitFor();
    await page.keyboard.press('Enter');
    await page.getByPlaceholder('What are you making time for?').waitFor();
    assert.equal(await page.getByPlaceholder('What are you making time for?').inputValue(),'Project sync');
    await dismiss();
    await button(rail,'Home').click();
    await button(rail,'Edit pinned pages').click();
    await button(dialog,'Transactions').click();
    await capture('pins');
    await button(dialog,'Done').click();
    await button(bar,'Collapse sidebar').click();
    await go('home',true);
    await button(rail,'Transactions').waitFor();
    await button(bar,'Expand sidebar').waitFor();
    await capture('compact');
    server.owner=ownerB;
    await go('home',true);await button(bar,'Collapse sidebar').waitFor();
    assert.equal(await button(rail,'Transactions').count(),0);
    await page.keyboard.press('Control+k');
    await dialog.getByRole('combobox').fill('Compare motor designs');
    await dialog.getByText(/No matches/).waitFor();
    await dismiss();
    assert.ok(server.writes.every(w=>w.owner===ownerA));
    server.owner=ownerA;
    await go('home',true);
    await button(bar,'Expand sidebar').click();
    console.log('PASS pin persistence, compact sidebar, account isolation');
    await page.mouse.move(0,0);
    for(const [width,height,scale] of [[1440,960,100],[1024,768,100],[1280,800,125],[1920,1080,100]]){
      await page.setViewportSize({width,height});
      for(const route of ['home','academics','financials','training','calendar','nutrition','my-tasks-habits','settings']){
        await go(route);
        await page.evaluate(p=>document.documentElement.style.setProperty('font-size',p+'%','important'),scale);
        await capture(route+'-'+width);
      }
      console.log('PASS workspace routes',width,height,scale);
    }
    await page.setViewportSize({width:1440,height:960});
    await button(rail,'Projects').click();
    await button(page,'New project').click();
    await page.getByLabel('Project title').fill('Motor speed controller');
    await page.getByLabel('Description').fill('Tune the controller and compare measured step responses with the simulation.');
    await page.getByRole('combobox',{name:'Status'}).selectOption('active');
    await page.getByLabel('Due date',{exact:true}).fill(sampleDate(9));
    await button(page,'Add milestone').click();
    await page.getByLabel('Milestone 1').fill('Bench test');
    await page.getByLabel('Milestone due date').fill(sampleDate(6));
    for(const [lane,title,note] of [
      ['To do','Compare step responses','Overlay the measured and simulated curves.'],
      ['In progress','Tune the feedback loop','Check the overshoot at two speeds.'],
      ['Done','Choose the motor','Confirm torque and encoder resolution.'],
    ]){
      await button(page,'Add card to '+lane).click();
      await page.getByLabel('Card title').last().fill(title);
      await page.getByLabel('Card notes').last().fill(note);
    }
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.mouse.move(0,0);
    await capture('projects');
    const cancel=page.waitForEvent('dialog').then(d=>d.dismiss());
    await button(rail,'Home').click();
    await cancel;
    assert.equal(await page.getByLabel('Project title').inputValue(),'Motor speed controller');
    const leave=page.waitForEvent('dialog').then(d=>d.accept());
    await button(rail,'Home').click();
    await leave;
    await page.locator('.one-root[data-screen=home]').waitFor();
    console.log('PASS three project lanes, unsaved draft guard, cancel and confirm');
    data.targets.theme='light';
    await go('home',true);await page.locator('html.light').waitFor();await capture('light-home');
    console.log('PASS saved light theme after full reload');
    assert.deepEqual(errors,[]);
  }catch(error){
    console.log('FAILED',page.url());
    await shot(page,'failure');throw error;
  }finally{await context.close();}
}
