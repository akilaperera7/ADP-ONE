import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {readFileSync,writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const dir=mkdtempSync(join(tmpdir(),'adp-hydration-'));after(()=>rmSync(dir,{recursive:true,force:true}));
const modulePath=join(dir,'hydration.mjs');writeFileSync(modulePath,ts.transpileModule(readFileSync('lib/fitness/hydration-client.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {HydrationClient}=await import(pathToFileURL(modulePath));
const date='2026-11-26',otherDay='2026-11-25',a='fixture-owner-A',b='fixture-owner-B';
const journal=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
const eventually=async(fn)=>{for(let i=0;i<500;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}assert.fail('state did not settle');};
const ready=async(c)=>{c.activate();await eventually(()=>!c.getSnapshot().busy);assert.ok(c.getSnapshot().day);};
const total=c=>c.getSnapshot().day?.totalMl;
test('HTTP contract fixture: lost custom response, reload, same UUID retry, delete, account and date isolation',async()=>{
 const records=new Map(),posts=[],queries=[];let lose=true;let signedIn=a;
 const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost');const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj));};assert.equal(u.pathname,'/api/hydration');
  if(req.method==='GET'){const owner=u.searchParams.get('expectedOwner'),d=u.searchParams.get('date');queries.push({owner,d});if(owner!==signedIn)return send(409,{});const entries=[...records.values()].filter(e=>e.owner===owner&&e.date===d).map(({owner,...e})=>e);return send(200,{date:d,entries,totalMl:entries.reduce((n,e)=>n+e.amountMl,0)});}
  assert.equal(req.method,'POST');let raw='';for await(const chunk of req)raw+=chunk;const body=JSON.parse(raw);posts.push(body);const {action,expectedOwner,value}=body;if(expectedOwner!==signedIn)return send(409,{});const key=expectedOwner+':'+value.id;
  if(action==='save'){const old=records.get(key);if(old)assert.deepEqual(old,{...value,owner:expectedOwner});records.set(key,{...value,owner:expectedOwner});if(value.amountMl===333&&lose){lose=false;req.socket.destroy();return;}}
  else if(action==='delete'){assert.equal(records.get(key)?.date,value.date);records.delete(key);}else assert.fail('unexpected action');send(200,{ok:true});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));try{
 const request=(path,init)=>fetch(`http://127.0.0.1:${server.address().port}${path}`,init),j=journal();let ids=0;
 const client=(owner,d)=>new HydrationClient(owner,d,request,j,()=>{ids++;return randomUUID();});
 let c=client(a,date);await ready(c);assert.equal(total(c),0);
 await c.add(250);assert.equal(total(c),250);await c.add(500);assert.equal(total(c),750);
 assert.equal(c.add(0),undefined);assert.equal(c.add(5001),undefined);assert.equal(c.add(12.5),undefined);
 await c.add(333);assert.ok(c.getSnapshot().pending);assert.match(c.getSnapshot().error,/not confirmed/);
 assert.equal(ids,3);assert.equal(total(c),750);assert.equal(j.map.size,1);
 const first=posts.at(-1);c.deactivate();
 signedIn=b;const second=client(b,date);await ready(second);assert.equal(total(second),0);
 assert.equal(second.getSnapshot().pending,null);assert.equal(posts.length,3);second.deactivate();
 signedIn=a;const yesterday=client(a,otherDay);await ready(yesterday);assert.equal(total(yesterday),0);
 assert.equal(yesterday.getSnapshot().pending,null);assert.equal(posts.length,3);yesterday.deactivate();
 c=client(a,date);await ready(c);assert.equal(total(c),1083);assert.deepEqual(c.getSnapshot().pending,first);
 await c.retry();assert.equal(total(c),1083);assert.deepEqual(posts.at(-1),first);
 assert.equal(posts.length,4);assert.equal(ids,3);assert.equal(records.size,3);assert.equal(j.map.size,0);
 const five=c.getSnapshot().day.entries.find(e=>e.amountMl===500);await c.remove(five.id);
 assert.equal(total(c),583);assert.deepEqual(posts.at(-1),{action:'delete',expectedOwner:a,value:{id:five.id,date}});
 c.deactivate();c=client(a,date);await ready(c);assert.equal(total(c),583);c.deactivate();
 assert.ok(queries.some(q=>q.owner===b&&q.d===date));
 }finally{await new Promise(resolve=>server.close(resolve));}
});
const dayResponse=(d,totalMl)=>new Response(JSON.stringify({date:d,entries:[],totalMl}),{status:200});
test('late GET from old selection cannot update its disposed client or fresh account/day',async()=>{
 let release;const old=new HydrationClient(a,date,()=>new Promise(r=>{release=r;}));old.activate();assert.equal(total(old),undefined);old.deactivate();const fresh=new HydrationClient(b,otherDay,async()=>dayResponse(otherDay,0));await ready(fresh);release(dayResponse(date,1500));await new Promise(r=>setTimeout(r,0));assert.equal(total(old),undefined);assert.equal(total(fresh),0);fresh.deactivate();
});
test('synchronous double tap cannot generate a second UUID or request',async()=>{
 let release,posts=0,ids=0;const c=new HydrationClient(a,date,async(path,init)=>{if(init.method==='POST'){posts++;return new Promise(r=>release=r);}return dayResponse(date,0);},undefined,()=>{ids++;return randomUUID();});await ready(c);const p=c.add(250);assert.equal(c.add(250),undefined);assert.equal(posts,1);assert.equal(ids,1);release(new Response('{}'));await p;assert.equal(c.getSnapshot().pending,null);c.deactivate();
});
test('late POST response cannot trigger old-account GET or clear its retry journal',async()=>{
 let release,gets=0;const j=journal();const c=new HydrationClient(a,date,async(path,init)=>{if(init.method==='POST')return new Promise(r=>release=r);gets++;return dayResponse(date,0);},j);await ready(c);const p=c.add(250);c.deactivate();release(new Response('{}'));await p;assert.equal(gets,1);assert.equal(j.map.size,1);const fresh=new HydrationClient(b,date,async()=>dayResponse(date,0),j);await ready(fresh);assert.equal(fresh.getSnapshot().pending,null);assert.equal(total(fresh),0);fresh.deactivate();
});
test('GET failure does not show fabricated zero and can be retried',async()=>{let fail=true;const c=new HydrationClient(a,date,async()=>fail?new Response('{}',{status:503}):dayResponse(date,0));c.activate();await eventually(()=>!c.getSnapshot().busy);assert.equal(total(c),undefined);assert.match(c.getSnapshot().error,/load/);assert.equal(c.add(250),undefined);fail=false;await c.load();assert.equal(total(c),0);c.deactivate();});
test('Strict Mode effect reactivation rejects stale result',async()=>{const replies=[];const c=new HydrationClient(a,date,()=>new Promise(r=>replies.push(r)));c.activate();c.deactivate();c.activate();replies[1](dayResponse(date,0));await eventually(()=>!c.getSnapshot().busy);replies[0](dayResponse(date,1500));await new Promise(r=>setTimeout(r,0));assert.equal(total(c),0);c.deactivate();});
test('POST success with failed follow-up GET retains retry; server total is authoritative',async()=>{let committed=false,failRead=true,posts=[];const c=new HydrationClient(a,date,async(path,init)=>{if(init.method==='POST'){posts.push(JSON.parse(init.body));committed=true;return new Response('{}');}if(committed&&failRead)return new Response('{}',{status:503});return dayResponse(date,committed?1234:0);});await ready(c);await c.add(250);assert.ok(c.getSnapshot().pending);assert.equal(total(c),0);failRead=false;await c.retry();assert.deepEqual(posts[0],posts[1]);assert.equal(total(c),1234);assert.equal(c.getSnapshot().pending,null);c.deactivate();});
