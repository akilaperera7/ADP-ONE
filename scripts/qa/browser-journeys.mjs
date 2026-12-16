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

async function verifyFinance(){
  // This journey only runs against localWorker's disposable fixture accounts.
  // All mutations below go through the mounted UI; the Worker is the oracle.
  const screen=page.locator('.fm-finance:visible');
  const button=(root,name)=>root.getByRole('button',{name,exact:true});
  const dialog=page.getByRole('dialog');
  const finance=()=>call('finance');
  const euros=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n/100);
  const checkBalance=async(name,cents)=>{
    const row=page.getByRole('button',{name:'Edit '+name,exact:true});
    await row.waitFor();
    assert.equal((await row.locator('strong').innerText()).replace(/\s/g,''),euros(cents).replace(/\s/g,''),name+' balance');
  };
  const waitRevision=async previous=>{
    const value=await finance();
    assert.equal(value.revision,previous+1,'exactly one committed financial mutation');
    return value;
  };
  const initial=await finance();
  assert.equal(initial.accounts.length,0);
  assert.equal(initial.transactions.length,0);
  await screen.waitFor();
  assert.equal(await button(screen,'Add transaction').isDisabled(),true);
  assert.equal(await button(screen,'Transfer').isDisabled(),true);
  await capture('finance-empty');
  await button(screen,'Add first account ›').click();
  const addAccount=async(name,kind,opening,previous)=>{
    await button(page,'+ Add account').click();
    const form=page.locator('.finance-account-form');
    await form.locator('[name=name]').fill(name);
    await form.locator('[name=kind]').selectOption(kind);
    await form.locator('[name=amount]').fill(opening);
    await button(form,'Save account').click();
    await form.waitFor({state:'hidden'});
    return waitRevision(previous);
  };
  let state=await addAccount('QA Cash','Cash','100',initial.revision);
  assert.equal(state.accounts.length,1);
  await checkBalance('QA Cash',10000);
  assert.equal(await button(page,'Transfer between accounts').isDisabled(),true);
  state=await addAccount('QA Bank','Card','200',state.revision);
  assert.equal(state.accounts.length,2);
  const cash=state.accounts.find(a=>a.name==='QA Cash').id;
  const bank=state.accounts.find(a=>a.name==='QA Bank').id;
  await checkBalance('QA Bank',20000);
  await capture('finance-two-accounts');
  await button(page,'‹ Financials').click();
  await screen.waitFor();
  const fillTx=async(kind,account,amount,category,note,destination)=>{
    await dialog.locator('[name=kind]').selectOption(kind);
    await dialog.locator('[name=account]').selectOption(account);
    if(kind==='Transfer'){
      const dest=dialog.locator('[name=to]');
      assert.equal(await dest.locator('option').evaluateAll((options,id)=>options.some(o=>o.value===id),account),false,'same-account transfer unavailable');
      await dest.selectOption(destination);
    }
    await dialog.locator('[name=amount]').fill(amount);
    await dialog.locator('[name=date]').fill(day());
    await dialog.locator('[name=category]').fill(category);
    await dialog.locator('[name=note]').fill(note);
  };
  const assertEditorBounds=async()=>{
    const geometry=await dialog.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,translate:s.translate,transform:s.transform};});
    try{
      assert(Math.abs(geometry.left)<=1&&Math.abs(geometry.top)<=1&&Math.abs(geometry.right-geometry.viewportWidth)<=1&&Math.abs(geometry.bottom-geometry.viewportHeight)<=1,'Finance editor must fit viewport: '+JSON.stringify(geometry));
    }catch(e){await page.screenshot({path:output+'/finance-editor-bounds-failure.png',animations:'disabled'});await writeFile(output+'/finance-editor-bounds-failure.json',JSON.stringify(geometry,null,2));throw e;}
  };
  const saveTx=async previous=>{
    await assertEditorBounds();
    try{await button(dialog,'Save').click();}catch(e){await page.screenshot({path:output+'/finance-save-failure.png',animations:'disabled'});throw e;}
    await dialog.waitFor({state:'hidden'});
    return waitRevision(previous);
  };
  await button(screen,'Add transaction').click();
  await fillTx('Expense',cash,'0','QA Groceries','QA invalid');
  assert.equal(await dialog.locator('[name=amount]').evaluate(el=>el.validity.valid),false);
  await button(dialog,'Save').click();
  assert.equal((await finance()).revision,state.revision,'invalid input must not persist');
  await fillTx('Expense',cash,'12.50','QA Groceries','QA expense');
  state=await saveTx(state.revision);
  const expenseId=state.transactions.find(t=>t.note==='QA expense').id;
  assert.equal(state.transactions.find(t=>t.id===expenseId).amount,1250);
  await button(screen,'Add transaction').click();
  await fillTx('Income',bank,'50','QA Income','QA income');
  state=await saveTx(state.revision);
  await button(screen,'Transfer').click();
  await fillTx('Transfer',bank,'25','QA Transfer','QA transfer',cash);
  await capture('finance-transfer-editor');
  state=await saveTx(state.revision);
  const transfer=state.transactions.find(t=>t.note==='QA transfer');
  assert.deepEqual([transfer.accountId,transfer.toAccountId,transfer.amount],[bank,cash,2500]);
  assert.equal(state.transactions.length,3);
  await button(screen,'Accounts ›').click();
  await checkBalance('QA Cash',11250);
  await checkBalance('QA Bank',22500);
  await button(page,'‹ Financials').click();
  await button(screen,'Ledger ›').click();
  const ledger=page.locator('.finance-detail-screen:visible');
  await button(ledger,'QA expense').click();
  await dialog.locator('[name=amount]').fill('15');
  state=await saveTx(state.revision);
  assert.equal(state.transactions.length,3);
  assert.equal(state.transactions.find(t=>t.id===expenseId).amount,1500,'edit preserves ID');
  await page.reload();
  await ledger.waitFor();
  await button(ledger,'QA expense').waitFor();
  assert.deepEqual(await finance(),state,'reload retains committed ledger');
  await capture('finance-ledger');
  await button(ledger,'QA expense').click();
  await button(dialog,'Delete transaction…').click();
  await button(dialog,'Cancel').click();
  assert.equal((await finance()).revision,state.revision,'cancel must not delete');
  await button(dialog,'Delete transaction…').click();
  await button(dialog,'Delete transaction').click();
  await dialog.waitFor({state:'hidden'});
  state=await waitRevision(state.revision);
  assert.equal(state.transactions.length,2);
  assert.equal(state.transactions.some(t=>t.id===expenseId),false);
  await button(ledger,'‹ Financials').click();
  await button(screen,'Accounts ›').click();
  await checkBalance('QA Cash',12500);
  await checkBalance('QA Bank',22500);
  await capture('finance-after-delete');
  await page.reload();
  await checkBalance("QA Cash",12500);
  await button(page,"‹ Financials").click();
  await screen.waitFor();
  assert.deepEqual(await finance(),state,'delete persists after reload');
  assert.equal((await call('finance',undefined,ownerA)).accounts.length,0);
  assert.equal((await call('finance',undefined,ownerA)).transactions.length,0);
  owner=ownerA;
  await page.reload();
  await screen.waitFor();
  await button(screen,'Add first account ›').waitFor();
  assert.equal(await button(screen,'Add transaction').isDisabled(),true);
  assert.equal((await finance()).transactions.length,0);
  owner=ownerB;
  await page.reload();
  await screen.waitFor();
  assert.deepEqual(await finance(),state,'switching back preserves only original owner records');
  await button(screen,'Accounts ›').click();
  await checkBalance('QA Cash',12500);
  await checkBalance('QA Bank',22500);
  console.log('PASS finance UI: account onboarding, validation, income, expense, transfer, balances, edit, cancel/delete, reload and fixture account separation');

  // Continue on the same two-account fixture. Budgets, commitments and
  // goal contributions must not introduce hidden ledger mutations.
  await button(page,'‹ Financials').click();
  await screen.waitFor();
  const detail=page.locator('.finance-detail-screen:visible');
  const safe=screen.locator('.fm-safe strong');
  const expectSafe=async cents=>{
    await safe.waitFor();
    assert.equal((await safe.innerText()).replace(/\s/g,''),euros(cents).replace(/\s/g,''),'safe to spend');
  };
  await button(screen,'Set monthly budget').click();
  await dialog.locator('[name=amount]').fill('300');
  await assertEditorBounds();
  await capture('finance-budget-editor');
  state=await saveTx(state.revision);
  assert.equal(state.budget,30000);
  await expectSafe(30000);
  await button(screen,'Budgets ›').click();
  await button(detail,'Add category budget').click();
  await dialog.locator('[name=category]').fill('QA Utilities');
  await dialog.locator('[name=amount]').fill('25');
  await dialog.locator('[name=alertPercent]').fill('80');
  state=await saveTx(state.revision);
  assert.deepEqual(state.categoryBudgets.map(({category,limit,alertPercent})=>({category,limit,alertPercent})),[{category:'QA Utilities',limit:2500,alertPercent:80}]);
  await button(detail,'Add category budget').click();
  await dialog.locator('[name=category]').fill(' qa utilities ');
  await dialog.locator('[name=amount]').fill('50');
  await button(dialog,'Save').click();
  await dialog.getByRole('alert').filter({hasText:'A budget for that category already exists.'}).waitFor();
  assert.deepEqual(await finance(),state,'duplicate category budget cannot mutate state');
  await button(dialog,'Cancel').click();
  await dialog.waitFor({state:'hidden'});
  await button(detail,'‹ Financials').click();
  await button(screen,'Recurring payments ›').click();
  await button(detail,'+ Recurring payment').click();
  const due=day();
  await dialog.locator('[name=name]').fill('QA subscription');
  await dialog.locator('[name=account]').selectOption(bank);
  await dialog.locator('[name=amount]').fill('20');
  await dialog.locator('[name=category]').fill('QA Utilities');
  await dialog.locator('[name=date]').fill(due);
  state=await saveTx(state.revision);
  const recurring=state.recurring.find(x=>x.title==='QA subscription');
  assert.equal(recurring.nextDate,due);
  assert.equal(state.transactions.length,2,'scheduled payment is not a ledger expense');
  await button(detail,'‹ Financials').click();
  await expectSafe(28000);
  await button(screen,'Recurring payments ›').click();
  const recurringRow=detail.locator('.v2-task').filter({hasText:'QA subscription'});
  const paid=button(recurringRow,'Mark paid');
  const pause=recurringRow.getByRole('button',{name:'Pause QA subscription',exact:true});
  await pause.click();
  await recurringRow.getByText('Resume',{exact:true}).waitFor();
  state=await waitRevision(state.revision);
  assert.equal(state.recurring.find(x=>x.id===recurring.id).active,false);
  assert.equal(await paid.isDisabled(),true,'paused bill cannot be posted');
  await button(recurringRow,'Resume QA subscription').click();
  await recurringRow.getByText('Pause',{exact:true}).waitFor();
  state=await waitRevision(state.revision);
  assert.equal(state.recurring.find(x=>x.id===recurring.id).active,true);
  const [year,month,anchor]=due.split('-').map(Number);
  const expectedNext=new Date(Date.UTC(year,month,Math.min(anchor,new Date(Date.UTC(year,month+1,0)).getUTCDate()))).toISOString().slice(0,10);
  await paid.click();
  await recurringRow.getByText(new RegExp('^'+expectedNext+' ·')).waitFor();
  state=await waitRevision(state.revision);
  const posted=state.transactions.filter(t=>t.recurringId===recurring.id);
  assert.equal(posted.length,1);
  assert.deepEqual([posted[0].kind,posted[0].accountId,posted[0].amount,posted[0].date],['Expense',bank,2000,due]);
  assert.equal(state.transactions.length,3);
  assert.equal(state.recurring.find(x=>x.id===recurring.id).nextDate,expectedNext);
  assert.equal(await paid.isDisabled(),true,'future bill must not be posted a second time');
  await page.reload();
  await recurringRow.waitFor();
  assert.equal(await paid.isDisabled(),true);
  assert.deepEqual(await finance(),state,'posted payment and next date persist');
  await capture('finance-recurring-posted');
  await button(detail,'‹ Financials').click();
  await expectSafe(28000); // commitment became expense, not both
  await button(screen,'Budgets ›').click();
  const categoryRow=detail.locator('.v2-task').filter({hasText:'QA Utilities'});
  await categoryRow.getByRole('status').filter({hasText:'Spending threshold reached'}).waitFor();
  const usage=(await categoryRow.innerText()).replace(/\s/g,'');
  assert(usage.includes(euros(2000).replace(/\s/g,'')+'/'+euros(2500).replace(/\s/g,'')));
  await capture('finance-category-threshold');
  await button(detail,'‹ Financials').click();
  await button(screen,'Accounts ›').click();
  await checkBalance('QA Cash',12500);
  await checkBalance('QA Bank',20500);
  await button(page,'‹ Financials').click();
  const ledgerBeforeGoals=state.transactions;
  const goalBeforeAccounts=state.accounts;
  const createGoal=async(kind,title,target,saved)=>{
    await button(detail,kind==='Goal'?'Add savings goal':'Add debt').click();
    assert.equal(await dialog.locator('[name=kind]').inputValue(),kind);
    await dialog.locator('[name=name]').fill(title);
    await dialog.locator('[name=amount]').fill(target);
    await dialog.locator('[name=saved]').fill(saved);
    await dialog.locator('[name=linkedAccountId]').selectOption(bank);
    state=await saveTx(state.revision);
    const goal=state.goals.find(g=>g.title===title);
    assert.equal(goal.kind,kind);
    assert.equal(goal.linkedAccountId,bank);
    return goal.id;
  };
  await screen.getByText('Savings goal',{exact:true}).click();
  const savingsId=await createGoal('Goal','QA reserve','100','20');
  await button(detail,'Add savings').click();
  await dialog.locator('[name=amount]').fill('81');
  await button(dialog,'Save').click();
  await dialog.getByRole('alert').filter({hasText:'no greater than the remaining amount'}).waitFor();
  assert.deepEqual(await finance(),state,'over-contribution must not persist');
  await dialog.locator('[name=amount]').fill('30');
  state=await saveTx(state.revision);
  assert.equal(state.goals.find(g=>g.id===savingsId).saved,5000);
  await capture('finance-savings-goal');
  await button(detail,'‹ Financials').click();
  await screen.getByText('Outstanding debt',{exact:true}).click();
  const debtId=await createGoal('Debt','QA debt','120','20');
  await button(detail,'Record repayment').click();
  await dialog.locator('[name=amount]').fill('100');
  state=await saveTx(state.revision);
  assert.equal(state.goals.find(g=>g.id===debtId).saved,12000);
  assert.equal(await button(detail,'Record repayment').isDisabled(),true);
  assert.deepEqual(state.transactions,ledgerBeforeGoals,'manual goal tracking cannot create transactions');
  assert.deepEqual(state.accounts,goalBeforeAccounts,'manual goal tracking cannot alter opening balances');
  await capture('finance-debt-complete');
  await page.reload();
  await button(detail,'Record repayment').waitFor();
  assert.deepEqual(await finance(),state);
  const other=await call('finance',undefined,ownerA);
  assert.equal(other.budget,0);
  assert.equal((other.categoryBudgets??[]).length,0);
  assert.equal(other.recurring.length,0);
  assert.equal(other.goals.length,0);
  await button(detail,'‹ Financials').click();
  await expectSafe(28000);
  await button(screen,'Accounts ›').click();
  await checkBalance('QA Cash',12500);
  await checkBalance('QA Bank',20500);
  // Simulate a second client updating the same disposable document.
  // A stale screen must not silently overwrite its newer revision.
  await button(page,'‹ Financials').click();
  await button(screen,'Set monthly budget').click();
  await dialog.locator('[name=amount]').fill('400');
  const newer=await call('finance',{...state,budget:31000});
  assert.equal(newer.revision,state.revision+1);
  await button(dialog,'Save').click();
  await button(dialog,'Discard draft and reload').waitFor();
  assert.equal(await button(dialog,'Save').isDisabled(),true);
  assert.deepEqual(await finance(),newer,'stale draft cannot replace newer committed document');
  await button(dialog,'Discard draft and reload').click();
  await dialog.waitFor({state:'hidden'});
  await expectSafe(29000);
  assert.deepEqual(await finance(),newer,'reload must preserve the winning revision');
  await capture('finance-conflict-reloaded');
  // Analytics must agree with the ledger; neither transfers nor forecasts are expenses.
  await screen.getByRole('button').filter({hasText:'Spending by category'}).click();
  const insights=page.locator('.finance-insights-screen');
  await insights.waitFor();
  const metric=async (name,cents)=>assert.equal((await insights.getByTestId('insights-'+name).innerText()).replace(/\s/g,''),euros(cents).replace(/\s/g,''));
  await metric('income',5000);
  await metric('spent',2000);
  await metric('remaining',29000);
  await insights.getByRole('img',{name:/Daily recorded spending/}).waitFor();
  await capture('finance-insights');
  const period=insights.getByLabel('Spending period');
  await period.selectOption({index:1});
  await insights.getByText('No recorded expenses in this month.',{exact:true}).waitFor();
  await metric('income',0);
  await metric('spent',0);
  await button(insights,'‹ Financials').click();
  await screen.waitFor();
  // Simulate a committed write whose response is lost. Do not let a retry
  // silently create another entry. Reload the authoritative document first.
  await button(screen,'Add transaction').click();
  await fillTx('Expense',bank,'0.01','QA Recovery','QA lost response');
  dropFinance=true;
  await button(dialog,'Save').click();
  await button(dialog,'Discard draft and reload').waitFor();
  assert.equal(await button(dialog,'Save').isDisabled(),true);
  const committed=await finance();
  assert.equal(committed.revision,newer.revision+1);
  assert.equal(committed.transactions.filter(t=>t.note==='QA lost response').length,1);
  assert.equal(committed.transactions.find(t=>t.note==='QA lost response').amount,1);
  await button(dialog,'Discard draft and reload').click();
  await dialog.waitFor({state:'hidden'});
  await expectSafe(28999);
  assert.deepEqual(await finance(),committed);
  await button(screen,'Accounts ›').click();
  await checkBalance('QA Cash',12500);
  await checkBalance('QA Bank',20499);
  await capture('finance-lost-response-recovered');
  // An ambiguous 400 or schema-valid but wrong revision also cannot confirm a write.
  let recovered=committed;
  for(const [fault,note,bankBalance] of [['ambiguous-400','QA ambiguous 400',20498],['stale-success','QA stale success',20497]]){
    await button(page,'‹ Financials').click();
    await screen.waitFor();
    await button(screen,'Add transaction').click();
    await fillTx('Expense',bank,'0.01','QA Recovery',note);
    financeResponseFault=fault;
    await button(dialog,'Save').click();
    await button(dialog,'Discard draft and reload').waitFor();
    assert.equal(await button(dialog,'Save').isDisabled(),true,fault+' must lock retries');
    const authoritative=await finance();
    assert.equal(authoritative.revision,recovered.revision+1);
    assert.equal(authoritative.transactions.filter(t=>t.note===note).length,1);
    await button(dialog,'Discard draft and reload').click();
    await dialog.waitFor({state:'hidden'});
    await screen.waitFor();
    assert.deepEqual(await finance(),authoritative);
    await button(screen,'Accounts ›').click();
    await checkBalance('QA Cash',12500);
    await checkBalance('QA Bank',bankBalance);
    recovered=authoritative;
  }
  await capture('finance-ambiguous-response-recovered');

  // Agent 03: extend the existing disposable Finance journey, after all
  // original integrity assertions. No new fixture owner, workflow or live data.
  // A reduced CSS viewport approximates keyboard occlusion; it does not open
  // an iOS software keyboard or certify physical Safari behavior.
  const captureFinanceViewport=async(name)=>{
    const viewport=page.viewportSize();
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    const size=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}));
    await page.screenshot({path:output+'/'+name+'-'+viewport.width+'x'+viewport.height+'.png',animations:'disabled'});
    assert(size.width<=viewport.width,name+' document horizontally overflows '+viewport.width+'px: '+size.width);
    results.push({route:name,viewportWidth:viewport.width,viewportHeight:viewport.height,...size});
    console.log('CAPTURE',name,viewport,size);
  };
  const assertContained=async(locator,label)=>{
    const bounds=await locator.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight};});
    assert(bounds.left>=-1&&bounds.top>=-1&&bounds.right<=bounds.w+1&&bounds.bottom<=bounds.h+1,label+' outside viewport: '+JSON.stringify(bounds));
  };
  await button(page,'‹ Financials').click();
  await screen.waitFor();
  for(const width of [320,390,402]){
    await page.setViewportSize({width,height:844});
    const baseline=await finance();
    assert.equal(baseline.accounts.length,2);
    assert(await button(screen,'Add transaction').isEnabled());
    assert(await button(screen,'Transfer').isEnabled());
    await page.evaluate(()=>window.scrollTo(0,0));
    await captureFinanceViewport('finance-funded-overview');
    await button(screen,'Accounts ›').click();
    await checkBalance('QA Cash',12500);
    await checkBalance('QA Bank',20497);
    await captureFinanceViewport('finance-funded-accounts');
    await button(page,'Edit QA Bank').click();
    const accountForm=page.locator('.finance-account-form');
    await accountForm.waitFor();
    await button(accountForm,'Save account').scrollIntoViewIfNeeded();
    await captureFinanceViewport('finance-account-editor');
    await assertContained(button(accountForm,'Save account'),'Account Save');
    await button(accountForm,'Cancel').click();
    await accountForm.waitFor({state:'hidden'});
    assert.deepEqual(await finance(),baseline,'account edit cancel must not write');
    await button(page,'‹ Financials').click();
    await screen.waitFor();

    await button(screen,'Transfer').click();
    await fillTx('Transfer',bank,'1.00','QA responsive','QA transfer draft',cash);
    await captureFinanceViewport('finance-responsive-transfer');
    await assertContained(dialog,'Transfer editor');
    await button(dialog,'Save').scrollIntoViewIfNeeded();
    await assertContained(button(dialog,'Save'),'Transfer Save');
    await button(dialog,'Cancel').click();
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await finance(),baseline,'transfer draft cancel must not write');

    await button(screen,'Add transaction').click();
    const noteText='QA responsive '+width;
    await fillTx('Expense',bank,'0.01','QA responsive',noteText);
    await captureFinanceViewport('finance-transaction-sheet');
    await assertContained(dialog,'Transaction editor');
    const note=dialog.locator('[name=note]');
    await note.click();
    await page.setViewportSize({width,height:500});
    assert(await note.evaluate(el=>document.activeElement===el),'focused note lost focus on viewport resize');
    await note.press('End');
    await page.keyboard.type(' typed');
    const typedNote=noteText+' typed';
    assert.equal(await note.inputValue(),typedNote);
    await captureFinanceViewport('finance-keyboard-simulation');
    await assertContained(dialog,'Reduced-height transaction editor');
    await page.keyboard.press('Tab');
    const save=button(dialog,'Save');
    assert(await save.evaluate(el=>document.activeElement===el),'Tab from note must reach Save');
    await captureFinanceViewport('finance-keyboard-save-focus');
    await assertContained(save,'Keyboard-focused Save');
    await page.keyboard.press('Enter');
    await dialog.waitFor({state:'hidden'});
    const posted=await waitRevision(baseline.revision);
    const entries=posted.transactions.filter(t=>t.note===typedNote);
    assert.equal(entries.length,1,'keyboard submission must create exactly one entry');
    assert.deepEqual([entries[0].accountId,entries[0].amount,entries[0].kind],[bank,1,'Expense']);
    await page.setViewportSize({width,height:844});

    await button(screen,'Ledger ›').click();
    await ledger.waitFor();
    await button(ledger,typedNote).click();
    await button(dialog,'Delete transaction…').click();
    await captureFinanceViewport('finance-delete-confirmation');
    await assertContained(dialog,'Delete confirmation');
    await assertContained(button(dialog,'Delete transaction'),'Delete confirmation action');
    await button(dialog,'Cancel').click();
    await dialog.locator('[name=note]').waitFor();
    assert.deepEqual(await finance(),posted,'cancelled deletion must not write');
    await button(dialog,'Delete transaction…').click();
    await button(dialog,'Delete transaction').click();
    await dialog.waitFor({state:'hidden'});
    const cleaned=await waitRevision(posted.revision);
    for(const field of ['accounts','transactions','budget','categoryBudgets','recurring','goals']){
      assert.deepEqual(cleaned[field],baseline[field],'cleanup must restore '+field);
    }
    await page.reload();
    await ledger.waitFor();
    assert.deepEqual(await finance(),cleaned,'responsive write/delete must survive reload');
    await button(ledger,'‹ Financials').click();
    await button(screen,'Accounts ›').click();
    await checkBalance('QA Cash',12500);
    await checkBalance('QA Bank',20497);
    assert.deepEqual(await call('finance',undefined,ownerA),other,'responsive journey must not modify other owner');
    await button(page,'‹ Financials').click();
    await screen.waitFor();
    console.log('PASS finance responsive funded accounts, account/transfer cancel, keyboard simulation, confirmation and integrity: '+width+'px');
  }
  await page.setViewportSize({width:390,height:844});
  console.log('PASS finance analytics and uncertain-write recovery');
  console.log('PASS finance extended UI: budgets, duplicate category rejection, commitment/posting, pause/resume, monthly rollover, savings/debt progress, isolation and stale-write recovery');

}

async function verifyNutrition(){
  const food={id:'qa-m02a-food',name:'Fixture oats',brand:'QA',unit:'g',servingSize:100,calories:200,protein:10,carbs:30,fat:4,fiber:3,sugar:null,sodium:null,source:'Synthetic fixture',confidence:'User defined'};
  await call('fitness',{action:'save',collection:'foods',value:food});
  await page.reload();
  const openDiary=async()=>{
    await page.getByRole('button',{name:/^Open food diary for /}).click();
    await page.getByRole('heading',{name:'Food diary',exact:true}).waitFor();
  };
  const diaryTotal=async n=>page.waitForFunction(n=>document.querySelector('[aria-label="Daily diary totals"] strong')?.textContent===n+' kcal',n);
  await page.getByRole('button',{name:/^Open food diary for /}).waitFor();
  await capture('m02a-dashboard');
  assert.equal(await page.getByRole('region',{name:'Energy and macros'}).count(),1);
  assert.equal(await page.getByRole('heading',{name:'Macros & Energy Summary'}).count(),0);
  await openDiary();
  await diaryTotal(0);
  const heading=await page.getByRole('heading',{name:'Food diary',exact:true}).boundingBox();
  assert(heading.y>=0&&heading.y+heading.height<844);
  await page.getByRole('button',{name:'Add food to Lunch'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Select ›',exact:true}).click();
  await dialog.getByRole('option',{name:/Fixture oats/}).click();
  const amount=dialog.locator('fieldset input');
  await amount.fill('150');
  await dialog.getByRole('button',{name:/^(Add to diary|Save entry)$/}).click();
  await diaryTotal(300);
  const edit=page.getByRole('button',{name:'Edit Fixture oats'});
  await edit.click();
  await amount.fill('50');
  await dialog.getByRole('combobox',{name:'Meal'}).click();
  await page.getByRole('option',{name:'Dinner'}).click();
  await dialog.getByRole('button',{name:/^(Add to diary|Save entry)$/}).click();
  await diaryTotal(100);
  await page.reload();
  await openDiary();
  await diaryTotal(100);
  await page.locator('#fm-meal-Dinner').getByRole('button',{name:'Edit Fixture oats'}).waitFor();
  const {data}=await call('fitness');
  assert.equal(data.entries.length,1);
  const entry=data.entries[0];
  assert.deepEqual([entry.meal,entry.quantity,entry.calories,entry.protein,entry.carbs,entry.fat],['Dinner',50,100,5,15,2]);
  assert.equal((await call('fitness',undefined,ownerA)).data.entries.length,0);
  await capture('m02a-diary');
  await page.getByRole('button',{name:'Delete Fixture oats'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Remove',exact:true}).click();
  await diaryTotal(0);
  await page.reload();
  await openDiary();
  await diaryTotal(0);
  assert.equal((await call('fitness')).data.entries.length,0);
  await page.getByRole('tabpanel').getByRole('button',{name:'Nutrition',exact:true}).click();
  console.log('PASS food add, edit portion and meal, totals, reload, deletion and owner isolation');
  const openWater=()=>page.getByRole('button',{name:'Add water',exact:true}).click();
  const total=async n=>page.waitForFunction(expected=>document.querySelector('[data-testid=hydration-total]')?.textContent===expected,n.toLocaleString('en-US')+' ml');
  const add=n=>page.getByRole('button',{name:'+ '+n+' ml',exact:true}).click();
  await total(0);await openWater();await capture('hydration-sheet','bottom');
  await add(250);await total(250);await add(500);await total(750);
  dropWater=true;await add(750);
  const retry=page.getByRole('dialog').getByRole('button',{name:'Retry water update'});
  await retry.waitFor();await page.reload();await total(1500);
  const committed=waterWrites.at(-1);
  await openWater();await retry.click();
  await page.waitForFunction(()=>!document.querySelector('[role="dialog"] button:disabled'));
  assert.deepEqual(waterWrites.at(-1),committed);
  await total(1500);
  const confirmed=await call('hydration?date='+day()+'&expectedOwner='+owner);
  assert.equal(confirmed.entries.length,3);assert.equal(confirmed.totalMl,1500);
  await capture('hydration-1500','bottom');
  await page.getByText('Water entries · 3',{exact:true}).click();
  await page.getByRole('button',{name:/Remove water entry .*500 ml/}).click();
  await page.getByRole('button',{name:'Confirm removal'}).click();await total(1000);
  await page.reload();await total(1000);await capture('nutrition-lower','bottom');
  owner=ownerA;await page.reload();await total(0);
  owner=ownerB;await page.reload();await total(1000);
  console.log('PASS real Worker + migrated local D1 browser: 250 + 500 + 750; committed response lost; reload 1500; identical retry 1500 (3 rows); delete 500/reload 1000; fresh hydration account 0; switch back 1000');
}
async function runJourneys(){
  await call('fitness');await call('fitness',undefined,ownerB);
  const event={id:'night',subject:'Control lab',title:'Overnight control lab',date:day(-8),endDate:day(-7),startTime:'23:30',endTime:'01:15',repeat:'weekly',repeatUntil:day(7),kind:'Lab',notes:''};
  await call('fitness',{action:'save',collection:'studyEvents',value:event});
  await call('courses',{subject:event.subject,revision:0,credits:6,weeklyGoalMinutes:120,notes:'',topics:[],resources:[]});
  await route('home');await page.locator('.fm-agenda:visible').getByText('00:00–01:15 · '+event.title).waitFor();await capture('home');
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Calendar'}).click();
  await page.getByRole('button',{name:'Day',exact:true}).filter({visible:true}).first().click();
  const calendarEvent=page.locator('.planner-time-inner button').filter({hasText:event.title}).first();
  await calendarEvent.waitFor();assert.match(await calendarEvent.innerText(),/00:00.*01:15/s);await capture('calendar');
  for(const mode of ['Week','Month']){
    await page.getByRole('button',{name:mode,exact:true}).filter({visible:true}).first().click();
    await capture('calendar-'+mode.toLowerCase());
  }
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Academics'}).click();
  await page.locator('.fm-week').getByRole('button',{name:day(),exact:true}).click();
  await page.getByText('00:00–01:15 · '+event.title,{exact:true}).waitFor();
  console.log('PASS repeated overnight continuation in Home, Calendar Day and Academics');
  await page.locator('.fm-course-row').filter({hasText:event.subject}).click();
  await page.getByRole('button',{name:'Details',exact:true}).click();await page.locator('input[name=goal]').fill('240');
  await page.getByRole('button',{name:'Save course details'}).click();
  await page.getByText('Saved',{exact:true}).first().waitFor();
  // Course detail intentionally has no dock when the editor is clean.
  assert.equal(await page.getByRole('navigation',{name:'Main navigation'}).isVisible(),false);
  await page.getByRole('link',{name:'‹ Courses',exact:true}).click();
  await page.waitForFunction(()=>location.hash==='#academic-courses');
  await page.getByRole('heading',{name:'Courses',exact:true}).waitFor();
  await page.getByRole('button',{name:'‹ Academics',exact:true}).click();
  await page.waitForFunction(()=>location.hash==='#academics');
  await page.locator('.fm-academics:visible').waitFor();
  await page.getByText(/Weekly course goals: 0 \/ 240 minutes/).filter({visible:true}).waitFor();await capture('academics-goal');
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Home',exact:true}).click();
  await page.getByText(/Weekly course goals: 0 \/ 240 minutes/).filter({visible:true}).waitFor();await capture('home-goal');
  assert.equal((await call('courses?subject=Control%20lab')).weeklyGoalMinutes,240);
  console.log('PASS edited weekly course goal 120 → 240 minutes through the form, persisted in both modules');
  await route('course?subject=Control%20lab&setup=1');await page.locator('input[name=goal]').fill('310');
  await page.getByRole('button',{name:'Notes',exact:true}).click();
  await page.getByRole('button',{name:/Original notes/}).click();
  await page.getByLabel('Course notes',{exact:true}).fill('Keep this unsaved draft');
  let prompted=0;
  const keep=async d=>{prompted++;await d.dismiss();};
  page.on('dialog',keep);
  await page.evaluate(()=>history.back());
  await page.waitForFunction(()=>location.hash.startsWith('#course')&&document.querySelector('textarea')?.value.includes('unsaved'));
  await page.getByRole('link',{name:'‹ Courses',exact:true}).click();
  assert.equal(await page.getByLabel('Course notes',{exact:true}).inputValue(),'Keep this unsaved draft');
  assert.equal(prompted,2);
  page.off('dialog',keep);page.once('dialog',d=>d.accept());
  await page.getByRole('link',{name:'‹ Courses',exact:true}).click();
  await page.waitForFunction(()=>location.hash==='#academic-courses');
  await page.getByRole('heading',{name:'Courses',exact:true}).waitFor();
  await page.getByRole('button',{name:'‹ Academics',exact:true}).click();
  await page.locator('.fm-academics:visible').waitFor();
  assert.equal((await call('courses?subject=Control%20lab')).notes,'');
  console.log('PASS dirty note survives rejected history back and course back navigation; confirmed discard releases route');
  await route('my-tasks-analytics');await page.getByRole('heading',{name:'Productivity overview'}).waitFor();await capture('analytics');
  await route('my-tasks-progress');await page.getByText('Your study rhythm',{exact:true}).waitFor();await capture('study-progress');
  console.log('PASS Analytics and legacy study-progress deep links resolved independently');
  await route('course?subject=Control%20lab&setup=1');await page.locator('input[name=goal]').fill('310');
  let release;hold=new Promise(resolve=>release=resolve);
  await page.getByRole('button',{name:'Save course details'}).click();
  await Promise.race([pending,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('pending save was not reached')),10000);t.unref();})]);
  const second=await context.newPage();await second.goto(origin+'/');owner=ownerB;
  await second.evaluate(()=>localStorage.setItem('adp-auth-change','browser-test-switch'));
  await page.waitForLoadState('domcontentloaded');release();hold=null;
  await page.waitForFunction(()=>document.querySelector('input[name=goal]')?.value==='');
  assert.equal((await call('courses?subject=Control%20lab',undefined,ownerA)).weeklyGoalMinutes,310);
  assert.deepEqual((await call('courses',undefined,ownerB)).courses,[]);
  console.log('PASS switched during pending HTTP response: A retained 310 minutes, B had no course or old goal in UI');
  const savedState=await call('fitness');
  const exercise=savedState.data.exercises.find(e=>!/leg|quad|hamstring|glute|calf/i.test(e.muscle))??savedState.data.exercises[0];
  const plan={id:'plan-qa',name:'Upper Body',description:'Synthetic test plan',days:[0,1,2,3,4,5,6],exercises:[{id:'slot-qa',exerciseId:exercise.id,sets:2,reps:10,weight:0,rest:60,notes:'',rpe:null,rir:null}]};
  await call('fitness',{action:'save',collection:'routines',value:plan});
  for(const [hash,selector] of [['financials','.fm-finance'],['training','.fm-training'],['nutrition','.fm-nutrition-dashboard'],['my-tasks','h1'],['settings','.fm-settings'],['notifications','h1']]){
    await route(hash);await page.locator('[data-screen="'+hash+'"] '+selector).first().waitFor({state:'attached'});
    if(hash==='training'){await page.reload();await page.getByRole('button',{name:'Upper Body',exact:true}).waitFor();}
    await capture(hash);
    if(hash==='my-tasks'){
      for(const tab of ['Tasks','Habits']){
        await page.getByRole('group',{name:'Tasks and habits sections'}).getByRole('button',{name:tab,exact:true}).click();
        await capture('tracker-'+tab.toLowerCase());
      }
    }
    if(hash==='training'){
      await call('fitness',{action:'save',collection:'routines',value:{...plan,name:'Lower Body'}});
      await page.reload();await page.locator('[data-figma-node="123:3994"]').waitFor();await capture('training-lower');
    }
    if(hash==='nutrition') await verifyNutrition();
  }
}
try {
  if(process.argv.includes('--training-only')){
    owner=ownerA;
    await call('fitness',undefined,ownerA);
    await call('fitness',undefined,ownerB);
    await verifyTraining({page,call,route,capture,ownerA,ownerB,switchOwner:async id=>{owner=id;await page.reload();await page.locator('[data-screen]').waitFor();}});
    for(const width of [320,402]){
      await page.setViewportSize({width,height:844});
      await verifyTraining({page,call,route,capture:(name,scroll)=>capture('agent02-'+width+'-'+name,scroll),ownerA,ownerB,variant:'-'+width,switchOwner:async id=>{owner=id;await page.reload();await page.locator('[data-screen]').waitFor();}});
    }
    await page.setViewportSize({width:390,height:844});
  } else if(process.argv.includes('--calendar-settings-only')){
    owner=ownerA;
    await call('fitness',undefined,ownerA);
    await call('fitness',undefined,ownerB);
    await verifyCalendarSettingsBrowser({page,route,call,capture,day});
  } else if(process.argv.includes('--finance-only')){
    owner=ownerB;
    await call('fitness',undefined,ownerA);
    await call('fitness');
    await route('financials');
    await verifyFinance();
  } else if(process.argv.includes('--nutrition-only')){
    owner=ownerB;
    await call('fitness',undefined,ownerA);
    await call('fitness');
    await route('nutrition');
    await verifyNutrition();
    await verifyNutritionDetails({page,call,route,capture,day,ownerB});
  } else await runJourneys();
} catch(e) {console.error((await page.locator('body').innerText()).slice(-4500));throw e;}
finally {await writeFile(output+'/capture-index.json',JSON.stringify(results,null,2));await browser.close();await worker.dispose();}
