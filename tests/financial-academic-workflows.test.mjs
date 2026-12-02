import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {cents,upsertTransaction,destinationChoices,markRecurringPaid,recurringEligible,applyGoalContribution,goalProgress,monthlyCategoryUsage,spendingTrend,upsertReceivable,receiveRepayment,receivedFor,outstandingReceivables}=await load('lib/fitness/finance-workflows.ts');
const {emptyCourse,parseCourseDocument,courseProgress,setTopicProgress,upsertCourseNote,discoverPreviewCourses,previewDocumentKey,writePreviewDocument}=await load('lib/fitness/preview-documents.ts');
const make=()=>({revision:4,currency:'EUR',budget:10000,accounts:[{id:'a',opening:10000,kind:'Cash',name:'Cash'},{id:'b',opening:3000,kind:'Card',name:'Bank'}],transactions:[],recurring:[],goals:[]});
const tx={id:'tx',kind:'Transfer',accountId:'a',toAccountId:'b',amount:1250,date:'2026-11-20',category:'Other',note:'',recurringId:''};
test('positive exact cents, invalid inputs and transfer identity/choice validation',()=>{
 assert.equal(cents('12,30'),1230);assert.equal(cents('0',true),0);for(const v of ['', '0','1e4','1.001','-1','Infinity','1000000001'])assert.throws(()=>cents(v));
 const f=make();assert.deepEqual(destinationChoices(f,'a').map(x=>x.id),['b']);assert.throws(()=>upsertTransaction(f,{...tx,toAccountId:'a'}));assert.throws(()=>upsertTransaction(f,{...tx,accountId:'foreign'}));
 const added=upsertTransaction(f,tx);const edited=upsertTransaction(added,{...tx,id:'different',amount:700},'tx');assert.equal(edited.transactions.length,1);assert.equal(edited.transactions[0].id,'tx');assert.equal(edited.transactions[0].amount,700);assert.equal(edited.revision,4);assert.equal(f.transactions.length,0);assert.throws(()=>upsertTransaction(f,tx,'missing'));
 const income=upsertTransaction(edited,{...tx,kind:'Income'},'tx');assert.equal(income.transactions[0].toAccountId,'');
});
test('monthly posting expected date, due/paused guard, duplicates, month-end anchor, no mutation',()=>{
 const f={...make(),recurring:[{id:'rent',title:'Rent',amount:1000,accountId:'b',category:'Rent',nextDate:'2028-01-31',active:true}]};
 assert.equal(recurringEligible(f,'rent','2028-01-31','2028-01-30'),false);assert.throws(()=>markRecurringPaid({...f,recurring:[{...f.recurring[0],active:false}]},'rent','2028-01-31','2028-01-31'));
 const january=markRecurringPaid(f,'rent','2028-01-31','2028-01-31');assert.equal(january.transactions.length,1);assert.equal(january.recurring[0].nextDate,'2028-02-29');assert.throws(()=>markRecurringPaid(january,'rent','2028-01-31','2028-03-01'));
 const february=markRecurringPaid(january,'rent','2028-02-29','2028-02-29');assert.equal(february.recurring[0].nextDate,'2028-03-31');assert.equal(f.transactions.length,0);
 assert.equal(recurringEligible({...f,transactions:[{...tx,recurringId:'rent',date:'2028-01-31'}]},'rent','2028-01-31','2028-01-31'),false);assert.throws(()=>upsertTransaction(january,{...january.transactions[0],date:'2028-02-01'},january.transactions[0].id));
});
test('manual contribution and repayment do not alter ledger or balances; aggregate caps each goal',()=>{
 const f={...make(),goals:[{id:'g',kind:'Goal',title:'G',target:1000,saved:900},{id:'d',kind:'Debt',title:'D',target:1000,saved:100},{id:'legacy',kind:'Goal',title:'Old',target:100,saved:200}]};
 assert.deepEqual(goalProgress(f.goals.filter(g=>g.kind==='Goal')),{target:1100,saved:1000,remaining:100});const saved=applyGoalContribution(f,'g',100),repaid=applyGoalContribution(saved,'d',300);assert.equal(repaid.goals[1].saved,400);assert.equal(repaid.transactions,f.transactions);assert.equal(repaid.accounts,f.accounts);assert.throws(()=>applyGoalContribution(saved,'g',1));assert.throws(()=>applyGoalContribution(f,'d',901));
});
test('case-insensitive category usage and cumulative trend exclude transfers and future dates',()=>{
 const f={...make(),transactions:[tx,{...tx,id:'e1',kind:'Expense',category:' FOOD ',amount:500,date:'2026-11-01'},{...tx,id:'e2',kind:'Expense',category:'food',amount:100,date:'2026-11-30'},{...tx,id:'e3',kind:'Expense',category:'food',amount:900,date:'2026-10-01'}]};
 assert.equal(monthlyCategoryUsage(f,'2026-11-20','Food'),600);assert.equal(spendingTrend(f,'2026-11-20').at(-1).cumulative,500);
});
test('legacy course roundtrip, fractional completion, titled note edit, categorized links and limits',()=>{
 const doc={...emptyCourse('Controls'),notes:'Legacy',topics:[{id:'a',title:'A',done:true},{id:'b',title:'B',done:false}],resources:[{id:'x',title:'Old',url:'https://example.com'}]};assert.deepEqual(parseCourseDocument(doc,'Controls'),doc);assert.equal(courseProgress(doc.topics),50);
 const updated=setTopicProgress(doc,'b',50);assert.equal(courseProgress(updated.topics),75);assert.equal(updated.topics[1].done,false);assert.equal(setTopicProgress(updated,'b',100).topics[1].done,true);assert.throws(()=>setTopicProgress(doc,'b',101));
 const n=upsertCourseNote(updated,{id:'n',title:'New',body:'Text'});const edited=upsertCourseNote(n,{id:'changed',title:'Newer',body:'Text 2'},'n');assert.equal(edited.titledNotes[0].id,'n');assert.equal(edited.notes,'Legacy');assert.deepEqual(edited.resources,doc.resources);assert.equal(n.titledNotes[0].body,'Text');assert.equal(parseCourseDocument({...edited,weeklyGoalMinutes:300,credits:6,resources:[{...doc.resources[0],category:'Past exams'}]},'Controls').credits,6);
 for(const invalid of [{...edited,weeklyGoalMinutes:-1},{...edited,topics:[{...doc.topics[0],progress:50}]},{...edited,resources:[{...doc.resources[0],category:'Invalid'}]},{...edited,titledNotes:[...edited.titledNotes,...edited.titledNotes]}])assert.equal(parseCourseDocument(invalid,'Controls'),undefined);
});
test('preview course discovery includes only valid course documents, including no activity',()=>{
 const map=new Map(),store={get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};writePreviewDocument(store,previewDocumentKey('course','New course'),{...emptyCourse('New course'),revision:1,weeklyGoalMinutes:120});writePreviewDocument(store,previewDocumentKey('finance'),make());store.setItem(previewDocumentKey('course','Broken'),'{}');assert.deepEqual(discoverPreviewCourses(store).map(x=>x.subject),['New course']);
});
test('frozen b16 finance/course CAS SQL in isolated SQLite: two-device stale update and owner separation',()=>{
 const db=new DatabaseSync(':memory:');try{for(const m of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+m,'utf8'));const f=db.prepare('INSERT INTO finance_documents(owner_id,value,revision,updated_at) VALUES(?,?,?,?) ON CONFLICT(owner_id) DO UPDATE SET value=excluded.value,revision=excluded.revision,updated_at=excluded.updated_at WHERE finance_documents.revision=?'),c=db.prepare('INSERT INTO course_documents(owner_id,subject,value,revision) VALUES(?,?,?,?) ON CONFLICT(owner_id,subject) DO UPDATE SET value=excluded.value,revision=excluded.revision WHERE course_documents.revision=?');
 assert.equal(f.run('device-owner','initial',1,0,0).changes,1);assert.equal(f.run('device-owner','first',2,1,1).changes,1);assert.equal(f.run('device-owner','stale',2,1,1).changes,0);assert.equal(f.run('other-owner','other',1,0,0).changes,1);assert.equal(db.prepare('SELECT value FROM finance_documents WHERE owner_id=?').get('device-owner').value,'first');
 assert.equal(c.run('device-owner','C','initial',1,0).changes,1);assert.equal(c.run('device-owner','C','first',2,1).changes,1);assert.equal(c.run('device-owner','C','stale',2,1).changes,0);assert.equal(c.run('other-owner','C','other',1,0).changes,1);assert.equal(db.prepare('SELECT value FROM course_documents WHERE owner_id=? AND subject=?').get('device-owner','C').value,'first');
 }finally{db.close();}
});
test('actual financeTotals implementation conserves transfers and adjusts balances on edit/delete',async()=>{
 const source=ts.createSourceFile('finance.ts',readFileSync('lib/fitness/finance.ts','utf8'),ts.ScriptTarget.Latest,true);const declaration=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='financeTotals');assert.ok(declaration);
 const js=ts.transpileModule(declaration.getText(source),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;const {financeTotals}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
 const initial=make(),added=upsertTransaction(initial,tx);const a=financeTotals(added,'2026-11-20');assert.equal(a.spent,0);assert.deepEqual(a.balances,{a:8750,b:4250});const edited=upsertTransaction(added,{...tx,amount:500},'tx');assert.deepEqual(financeTotals(edited,'2026-11-20').balances,{a:9500,b:3500});
 const withIncome=upsertTransaction(edited,{...tx,id:'income',kind:'Income',amount:1000});const withExpense=upsertTransaction(withIncome,{...tx,id:'expense',kind:'Expense',amount:200});const t=financeTotals(withExpense,'2026-11-20');assert.equal(t.income,1000);assert.equal(t.spent,200);assert.deepEqual(t.balances,{a:10300,b:3500});assert.deepEqual(financeTotals({...withExpense,transactions:withExpense.transactions.filter(t=>t.id!=='tx')},'2026-11-20').balances,{a:10800,b:3000});
});

test('receivables are separate from cash, partial receipts use one linked ledger entry, overpayments and duplicate IDs rejected',()=>{const f=make(),r=upsertReceivable(f,{id:'claim',person:'Student',reason:'Shared costs',amount:2500});assert.equal(outstandingReceivables(r),2500);assert.equal(r.transactions.length,0);const p=receiveRepayment(r,'claim','a',1000,'2026-12-03','receipt-1');assert.equal(receivedFor(p,'claim'),1000);assert.equal(outstandingReceivables(p),1500);assert.equal(p.transactions[0].kind,'Income');assert.equal(p.transactions[0].accountId,'a');assert.throws(()=>receiveRepayment(p,'claim','a',1501,'2026-12-03','receipt-2'));assert.throws(()=>receiveRepayment(p,'claim','a',1000,'2026-12-03','receipt-1'));assert.throws(()=>receiveRepayment(p,'claim','foreign',1000,'2026-12-03','receipt-2'));assert.throws(()=>upsertReceivable(p,{...p.receivables[0],amount:999},'claim'));assert.equal(outstandingReceivables({...p,transactions:[]}),2500);const done=receiveRepayment(p,'claim','a',1500,'2026-12-04','receipt-2');assert.equal(outstandingReceivables(done),0);assert.equal(r.transactions.length,0);});
