import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {localWorker} from './local-worker.mjs';
const w=await localWorker({accounts:true,fileScanner:async request=>{
 const bytes=Buffer.from(await request.arrayBuffer());
 return Response.json({sha256:createHash('sha256').update(bytes).digest('hex'),clean:!bytes.toString().includes('reject-fixture')});
}});
const A='fixture-a',B='fixture-b',origin='http://localhost';
async function call(path,body,owner=A,method=body?'POST':'GET'){
 const multipart=body instanceof FormData?new Request(origin,{method:'POST',body}):null;
 const r=await w.dispatchFetch(origin+'/api/'+path,{method,headers:{cookie:'adp_access='+owner,origin,'X-ADP-Expected-Account':owner,'X-ADP-Document-Version':'2',...(multipart?{'Content-Type':multipart.headers.get('content-type')}:body?{'Content-Type':'application/json'}:{})},...(body?{body:multipart?await multipart.arrayBuffer():JSON.stringify(body)}:{})});
 return {s:r.status,v:r.headers.get('content-type')?.includes('json')?await r.json():await r.text()};
}
try{
 const pp={id:randomUUID(),title:'Solar lab',description:'',status:'active',revision:0,dueDate:null,milestones:[{id:randomUUID(),title:'Housing',position:0,done:false,dueDate:null}],cards:[{id:randomUUID(),title:'Fit sensor',notes:'',status:'todo',position:0,dueDate:null,taskId:null}],links:[]};
 const save=(value,owner=A)=>call('projects',{expectedOwner:owner,action:'save',value},owner);
 const first=await save(pp);assert.equal(first.s,200,JSON.stringify(first));
 const changed={...first.v,cards:[{...pp.cards[0],status:'done'}],milestones:[{...pp.milestones[0],done:true}]};
 const next=await save(changed);assert.equal(next.v.revision,2);
 assert.equal((await save(changed)).s,409);
 assert.deepEqual((await call('projects')).v.projects,[next.v]);
 assert.equal((await call('projects?id='+pp.id,null,B)).s,404);
 await call('recovery',{action:'create'});const point=(await call('recovery')).v.snapshots[0].id;
 await save({...next.v,status:'archived'});assert.equal((await call('recovery',{action:'restore',id:point})).s,200);
 const restored=(await call('projects?id='+pp.id)).v;assert.equal(restored.status,'active');assert.ok(restored.revision>3);
 console.log('PASS project create, milestone completion, Kanban move, stale conflict, owner isolation, archive and revisioned restore.');
 const subject='Control';assert.equal((await call('courses',{subject,revision:0,notes:'',resources:[],topics:[]})).s,200);
 const id=randomUUID(),pdf='%PDF-1.4\nsynthetic sample';
 function form(id,bytes){const f=new FormData();f.set('subject',subject);f.set('id',id);f.set('file',new Blob([bytes],{type:'application/pdf'}),'control.pdf');return f;}
 const uri='course-uploads',dl=uri+'/'+id+'/download';
 const upload=await call(uri,form(id,pdf));assert.equal(upload.s,200,JSON.stringify(upload));assert.equal((await call(uri,form(id,pdf))).s,200);
 assert.equal((await call(uri,form(id,pdf+' changed'))).s,409);
 assert.equal((await call(uri,form(randomUUID(),'other'))).s,415);
 assert.equal((await call(uri,form(randomUUID(),pdf+'reject-fixture'))).s,422);
 const list=(await call(uri+'?subject=Control')).v;assert.equal(list.files.length,1);assert.equal(list.enabled,true);
 assert.equal((await call(dl)).v,pdf);assert.equal((await call(dl,null,B)).s,404);
 const remove={action:'delete',id,revision:1};assert.equal((await call(uri,remove,B)).s,404);
 assert.equal((await call(uri,remove)).s,200);assert.equal((await call(uri,remove)).s,200);assert.equal((await call(dl)).s,404);
 console.log('PASS local D1/R2 with scanner fixture: upload, exact retry, digest conflict, rejected files hidden, private download, owner isolation and idempotent deletion.');
}finally{await w.dispose();}
