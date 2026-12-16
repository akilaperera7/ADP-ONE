import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const load=async file=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {financeInsights,financeInsightMonths}=await load('components/fitness/finance-insights-model.ts');
const {upsertTransaction}=await load('lib/fitness/finance-workflows.ts');
const tx=(id,kind,date,amount,category='Food')=>({id,kind,date,amount,category,accountId:'a',toAccountId:kind==='Transfer'?'b':'',note:id,recurringId:''});
const f={revision:2,currency:'EUR',budget:70000,accounts:[{id:'a',name:'Bank',kind:'Card',opening:0},{id:'b',name:'Cash',kind:'Cash',opening:0}],transactions:[tx('income','Income','2026-11-01',85000),tx('food','Expense','2026-11-02',18000,' food '),tx('bus','Expense','2026-11-08',5500,'Transport'),tx('other','Expense','2026-11-29',22500,'Other'),tx('move','Transfer','2026-11-10',100000),tx('old','Expense','2026-10-01',2000)],recurring:[{id:'forecast',amount:100000,active:true,nextDate:'2026-11-26'}],goals:[],categoryBudgets:[{id:'b1',category:'Food',limit:25000,alertPercent:80},{id:'b2',category:'Transport',limit:10000,alertPercent:80},{id:'b3',category:'Other',limit:35000,alertPercent:80}]};
test('period reconciles integer-cent ledger, excludes transfer and forecast, includes all recorded dated entries',()=>{const before=JSON.stringify(f);const v=financeInsights(f,'2026-11','2026-11-23');assert.equal(v.income,85000);assert.equal(v.spent,46000);assert.equal(v.remaining,24000);assert.deepEqual(v.budgets.map(x=>x.used),[18000,5500,22500]);assert.equal(v.daily.length,29);assert.equal(v.daily.reduce((n,d)=>n+d.amount,0),v.spent);assert.equal(JSON.stringify(f),before);});
test('previous month filter, leap days and unset goals',()=>{const v=financeInsights(f,'2026-10','2026-11-23');assert.equal(v.daily.length,31);assert.equal(v.spent,2000);assert.equal(v.income,0);assert.equal(financeInsights({...f,budget:0,categoryBudgets:undefined},'2028-02','2028-03-01').daily.length,29);assert.equal(financeInsights({...f,budget:0},'2026-11','2026-11-23').remaining,null);assert.equal(financeInsightMonths('2026-01-01')[1],'2025-12');});
test('transaction editor preserves ID and recomputes insights after edit and delete',()=>{const changed=upsertTransaction(f,{...f.transactions[1],id:'ignored',amount:18123},'food');assert.equal(changed.transactions[1].id,'food');assert.equal(changed.revision,2);assert.equal(financeInsights(changed,'2026-11','2026-11-23').spent,46123);const removed={...changed,transactions:changed.transactions.filter(t=>t.id!=='food')};assert.equal(financeInsights(removed,'2026-11','2026-11-23').budgets[0].used,0);});

const {spendingWeek,unpaidBills}=await load('components/fitness/finance-insights-model.ts');
test('seven profile days cross month, year and leap boundaries without counting transfers, income, tomorrow or forecasts',()=>{
 const rows=[tx('before','Expense','2026-12-25',999),tx('a','Expense','2026-12-26',1),tx('b','Expense','2027-01-01',15),tx('c','Expense','2027-01-01',5),tx('i','Income','2027-01-01',5000),tx('t','Transfer','2026-12-31',820),tx('future','Expense','2027-01-02',999)];
 const result=spendingWeek({...f,transactions:rows},'2027-01-01');
 assert.deepEqual(result.days.map(d=>d.amount),[1,0,0,0,0,0,20]);
 assert.equal(result.spent,21);
 assert.equal(spendingWeek(f,'2028-03-01').days[5].date,'2028-02-29');
 assert.equal(spendingWeek(f,'2028-03-01').spent,0);
});
test('bill list skips paused and posted occurrences only, including after a prior month payment',()=>{
 const bill=(id,nextDate,active=true)=>({id,nextDate,active,amount:1500});
 const recurring=[bill('post','2027-02-01'),bill('renew','2027-02-04'),bill('paused','2026-12-31',false),bill('late','2026-12-30')];
 const transactions=[{...tx('bill','Expense','2027-02-01',1500),recurringId:'post'},{...tx('old','Expense','2027-01-04',1500),recurringId:'renew'}];
 assert.deepEqual(unpaidBills({...f,recurring,transactions}).map(r=>r.id),['late','renew']);
 assert.equal(recurring[0].id,'post');
});
test('category breakdown reconciles normalized expense labels and preserves cents',()=>{
 const v=financeInsights({...f,transactions:[tx('a','Expense','2026-11-02',5,'Food'),tx('b','Expense','2026-11-03',8,' food '),tx('c','Expense','2026-11-02',12,'Train'),tx('d','Transfer','2026-11-02',900,'Other')]},'2026-11','2026-11-08');
 assert.deepEqual(v.categories,[{name:'Food',amount:13},{name:'Train',amount:12}]);
 assert.equal(v.categories.reduce((n,row)=>n+row.amount,0),v.spent);
});
