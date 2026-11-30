// Second Node test reporter: durable exact per-file and per-test inventory.
// Keep TAP as the human-readable primary reporter; no tests are filtered.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const fileName=file=>file?relative(process.cwd(),resolve(file)):null;

export default async function* inventory(source){
 for await(const {type,data} of source){
  if(type==='test:pass'||type==='test:fail'){
   const {name,nesting,testNumber,details,file,line,column,skip,todo}=data;
   yield JSON.stringify({type,name,nesting,testNumber,kind:details?.type??'test',file:fileName(file),line,column,skip:!!skip,todo:!!todo})+'\n';
  }else if(type==='test:summary'){
   yield JSON.stringify({type,file:fileName(data.file),success:data.success,counts:data.counts})+'\n';
  }
 }
}

export function verifyInventory(events,files,minimum,requiredNames=[]){
 const summaries=events.filter(e=>e.type==='test:summary'),global=summaries.filter(e=>e.file===null);
 assert.equal(global.length,1,'one global Node test summary');
 const named=events.filter(e=>e.type==='test:pass'||e.type==='test:fail');
 const fileSummaries=summaries.filter(e=>e.file!==null);
 const summarizedFiles=new Set(fileSummaries.map(e=>e.file));
 for(const file of files){
  if(summarizedFiles.has(file))continue;
  const results=named.filter(e=>e.file===file);
  assert.equal(results.length,1,'one standalone test result for '+file);
  const [result]=results;
  assert.ok(result.type==='test:pass'&&result.name===file&&result.nesting===0&&
   result.kind==='test'&&result.line===1&&result.column===1&&!result.skip&&!result.todo,
   'successful standalone test-file result for '+file);
  fileSummaries.push({type:'test:summary',file,success:true,
   counts:{tests:1,passed:1,failed:0,cancelled:0,skipped:0,todo:0},
   source:'standalone-file-result'});
 }
 assert.deepEqual(fileSummaries.map(e=>e.file).sort(),[...files].sort(),'every expected test file executed exactly once');
 for(const summary of [...fileSummaries,...global]){
  assert.equal(summary.success,true,summary.file??'global');
  for(const key of ['failed','cancelled','skipped','todo'])assert.equal(summary.counts[key],0,(summary.file??'global')+' '+key);
  assert.equal(summary.counts.passed,summary.counts.tests,summary.file??'global');
 }
 assert.ok(named.every(e=>e.type==='test:pass'&&!e.skip&&!e.todo),'all named results passed');
 const tests=named.filter(e=>e.kind!=='suite');
 assert.equal(tests.length,global[0].counts.tests,'named test inventory matches global count');
 assert.equal(fileSummaries.reduce((sum,e)=>sum+e.counts.tests,0),tests.length,'per-file counts match named inventory');
 assert.ok(tests.length>=minimum,'minimum reviewed regression count');
 for(const name of requiredNames)assert.ok(tests.some(e=>e.name===name),'missing required named test: '+name);
 return {files:[...files].sort(),counts:global[0].counts,fileSummaries,named};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,output]=process.argv.slice(2);
 assert.ok(input&&output,'Usage: node scripts/qa/regression-inventory.mjs EVENTS.jsonl REPORT.json');
 const files=readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
 assert.equal(files.length,42,'reviewed test file inventory');
 const events=readFileSync(input,'utf8').trim().split('\n').map(line=>JSON.parse(line));
 const result=verifyInventory(events,files,174,[
  'cold launch locked; only valid marked online auth response opens; challenge is not parsed',
  'application authorization error is not an ingress challenge; denial locks and aborts in-flight response',
  'offline and foreground generation discard pending auth; reconnect needs fresh proof',
  'accepted session loss and successful auth mutation discard prior state',
  'staging journal cleanup leaves unrelated preferences and removes every old owner journal',
  'staging SW never writes cache or caches API; production SW is separate',
  'foreground probe deadline locks even if transport ignores abort',
  'generation-local preview documents are revocable and cannot restore on remount',
  'cookie identity changes without storage notifications reject private adoption and revalidate stable IDs',
  'wrong or missing response proof and unexpected anonymous 401 never expose response',
  'late body completion is rejected after generation withdrawal even when transport ignores abort',
  'native fetch caller cancellation and generation withdrawal cancel response bodies and close the connection',
  'old form owner assertion cannot be rebound to a different validated account',
  'staging stable account assertion is checked against provider before owner work, production unchanged',
  'staging proof retains refreshed cookie headers and does not echo the asserted owner',
 ]);
 writeFileSync(output,JSON.stringify(result,null,2)+'\n');
 console.log('PASS exact named regression inventory: '+result.counts.tests+' tests in '+files.length+' files, zero failed/cancelled/skipped/todo');
}
