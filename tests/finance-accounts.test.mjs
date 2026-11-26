import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {test} from 'node:test';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {accountSummary,includesSpending,upsertAccount}=await load('lib/fitness/finance-accounts.ts');
const {previewDocumentKey,readPreviewDocument,writePreviewDocument}=await load('lib/fitness/preview-documents.ts');
const initial=()=>({revision:0,currency:'EUR',budget:50000,accounts:[],transactions:[],recurring:[],goals:[]});
const bank={id:'bank',name:'Bank',kind:'Card',opening:20000};
const savings={id:'savings',name:'Savings',kind:'Savings',opening:30000};
test('empty and signed account balances use actual cent values',()=>{
 assert.deepEqual(accountSummary([],{}),{assets:0,spending:0});
 assert.deepEqual(accountSummary([bank,savings],{bank:-1000,savings:30000}),{assets:29000,spending:-1000});
 assert.equal(includesSpending(bank),true);assert.equal(includesSpending(savings),false);
 assert.deepEqual(accountSummary([{...bank,includeInSpendingBalance:false},{...savings,includeInSpendingBalance:true}],{bank:20000,savings:30000}),{assets:50000,spending:30000});
});
test('create and edit preserve IDs, finance revision, ledger and recurring references',()=>{
 const f={...initial(),revision:7,transactions:[{accountId:'bank',amount:500}],recurring:[{accountId:'bank'}]};
 const added=upsertAccount(f,bank,'');assert.equal(f.accounts.length,0);assert.equal(added.accounts.length,1);
 const edited=upsertAccount(added,{...bank,id:'wrong',opening:25000,includeInSpendingBalance:false},'bank');
 assert.equal(edited.accounts.length,1);assert.equal(edited.accounts[0].id,'bank');assert.equal(edited.accounts[0].opening,25000);
 assert.equal(edited.revision,7);assert.equal(edited.transactions,f.transactions);assert.equal(edited.recurring,f.recurring);
 assert.equal(added.accounts[0].opening,20000);assert.throws(()=>upsertAccount(edited,bank,'missing'),/no longer exists/);
});
test('discarded edit is not persisted; preview document round trip keeps account preference',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};const key=previewDocumentKey('finance');
 const saved=upsertAccount(initial(),{...bank,includeInSpendingBalance:false},'');assert.equal(writePreviewDocument(storage,key,saved),true);
 const draft=upsertAccount(saved,{...bank,opening:99999},'bank');assert.equal(draft.accounts[0].opening,99999);
 const reloaded=readPreviewDocument(storage,key,v=>v);assert.deepEqual(reloaded,saved);assert.equal(reloaded.accounts[0].includeInSpendingBalance,false);
});
