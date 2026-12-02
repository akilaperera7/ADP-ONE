import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {localWorker} from './local-worker.mjs';

const directory=await mkdtemp(resolve('.chatgpt-draft-tests-'));
let worker;
const transport=globalThis.fetch;
try {
  await writeFile(directory+'/package.json','{"type":"commonjs"}');
  for(const name of ['chatgpt-draft','model','academics','validation','hydration','finance','document-write-version']){
    const source=await readFile('lib/fitness/'+name+'.ts','utf8');
    await writeFile(directory+'/'+name+'.js',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
  }
  const {parseDraft,saveDraft,draftExport}=createRequire(import.meta.url)(directory+'/chatgpt-draft.js');
  worker=await localWorker({accounts:true});
  const owner='fixture-a', other='fixture-b', origin='http://localhost', signal=new AbortController().signal;
  let session=owner;
  globalThis.fetch=async(path,options)=>{
    const outgoing=new Headers(options.headers);
    if(session)outgoing.set('Cookie','adp_access='+session);
    if(options.method==='POST')outgoing.set('Origin',origin);
    return worker.dispatchFetch(origin+path,{...options,headers:outgoing});
  };
  const db=await worker.getD1Database('DB');
  const date='2026-12-01',timezone='Europe/Rome';
  const base=(module,details)=>({version:1,draftId:crypto.randomUUID(),date,timezone,module,details});
  const food={id:'synthetic-food',name:'Synthetic food',brand:'',unit:'g',servingSize:100,calories:100,protein:10,carbs:10,
    fat:2,fiber:1,sugar:null,sodium:null,source:'Synthetic estimate',confidence:'Estimated'};
  const json=async(path,body)=>await fetch(path,{headers:{'Content-Type':'application/json','X-ADP-Document-Version':'2'},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  assert.equal((await json('/api/fitness',{action:'save',collection:'foods',value:food})).status,200);
  assert.equal((await json('/api/finance',{revision:0,currency:'EUR',budget:0,accounts:[{id:'cash',name:'Synthetic Cash',kind:'Cash',opening:0}],
    transactions:[],recurring:[],goals:[]})).status,200);
  const exercise=(await db.prepare('SELECT id FROM exercises WHERE owner_id=? LIMIT 1').bind(owner).first()).id;
  const startedAt=date+'T10:00:00+01:00',finishedAt=date+'T10:30:00+01:00';
  const fixtures={
    nutrition:{meal:'Lunch',foodId:food.id,quantity:125},hydration:{amountMl:250},
    training:{name:'Synthetic training',startedAt,finishedAt,exercises:[{exerciseId:exercise,sets:[{weightKg:20,reps:5}]}]},
    weight:{weightKg:72},financials:{kind:'Expense',amountCents:1250,currency:'EUR',accountId:'cash',category:'Fixture'},
    academics:{subject:'Synthetic course',topic:'Revision',startedAt,finishedAt,seconds:1800},
    calendar:{title:'Synthetic event',subject:'Fixture',startTime:'10:00',endTime:'10:30'},
    tasks:{text:'Synthetic task'},habits:{habitId:'steps',value:1000},
  };
  for (const [module,details] of Object.entries(fixtures)){
    const packet=base(module,details), raw=JSON.stringify(packet);
    const draft=await parseDraft(raw,timezone,owner);
    const first=await saveDraft(draft,owner,signal);
    assert.ok(first.id,module);
    assert.equal(first.date,date,module);
    const duplicate=await saveDraft(draft,owner,signal);
    assert.equal(duplicate.id,first.id,module);
    const exported=await draftExport(module,date,owner,signal);
    assert.equal(exported.records.filter(row=>row.id===first.id).length,1,module);
    session=other;
    assert.equal((await draftExport(module,date,other,signal)).records.some(row=>row.id===first.id),false,module);
    await assert.rejects(draftExport(module,date,owner,signal),undefined,module+' stale read');
    await assert.rejects(saveDraft(draft,owner,signal),undefined,module+' stale write');
    session=owner;
    console.log('PASS '+module+' persisted receipt, retry, selected export, isolation and stale account');
  }
  const race=await parseDraft(JSON.stringify(base('tasks',{text:'Concurrent fixture'})),timezone,owner);
  const pair=await Promise.all([saveDraft(race,owner,signal),saveDraft(race,owner,signal)]);
  assert.equal(pair[0].id,pair[1].id);
  await assert.rejects(saveDraft({...race,value:{...race.value,text:'Different payload'}},owner,signal),/conflicts/);
  const bad=base('financials',{...fixtures.financials,kind:'Transfer'});
  await assert.rejects(parseDraft(JSON.stringify(bad),timezone,owner));
  await assert.rejects(parseDraft(JSON.stringify({...base('tasks',fixtures.tasks),ownerId:other}),timezone,owner));
  await assert.rejects(parseDraft(JSON.stringify({...base('hydration',fixtures.hydration),date:'2026-02-30'}),timezone,owner));
  for (const invalid of ['', 'expired-fixture']) {
    session=invalid;
    await assert.rejects(saveDraft(race,owner,signal));
    await assert.rejects(draftExport('tasks',date,owner,signal));
  }
  console.log('PASS concurrent retries, conflicting replay, malformed drafts, anonymous and invalid-session rejection');
} finally {
  globalThis.fetch=transport;
  await worker?.dispose();
  await rm(directory,{recursive:true,force:true});
}
