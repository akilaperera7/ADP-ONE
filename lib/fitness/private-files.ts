import {env} from 'cloudflare:workers';
import {authenticate,changedAccount,checkOrigin,jsonResponse} from './server-auth';
import {AppError} from './repository';
const max=10*1024*1024;
type Row={id:string;subject:string;object_key:string;original_name:string;size_bytes:number;sha256:string;state:string;revision:number};
type Scanner={fetch:(input:Request)=>Promise<Response>};
const scanner=()=>(env as unknown as {CUSTOMER_HTTP_COURSE_SCANNER?:Scanner}).CUSTOMER_HTTP_COURSE_SCANNER;
const validId=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
async function boundedForm(req:Request){
 const limit=max+32768;
 if(Number(req.headers.get('content-length'))>limit)throw new AppError('Maximum PDF size is 10 MiB.',413);
 const reader=req.body?.getReader();if(!reader)throw new AppError('Select a PDF.');
 let size=0;const chunks:Uint8Array<ArrayBuffer>[]=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw new AppError('Maximum PDF size is 10 MiB.',413);}chunks.push(new Uint8Array(value));}
 return new Response(new Blob(chunks),{headers:{'Content-Type':req.headers.get('content-type')??''}}).formData();
}
export async function files(req:Request,download?:string){
 let cookies:string[]=[];
 try{
  const auth=await authenticate(req);cookies=auth.cookies;if(!auth.user)return jsonResponse({error:'Sign in to access course files.'},401,auth.cookies);
  const mismatch=changedAccount(req,auth);if(mismatch)return mismatch;
  const owner=auth.user.id,db=env.DB,bucket=env.BUCKET;
  const reply=(v:unknown,status=200)=>jsonResponse(v,status,auth.cookies);
  // Staging is explicitly PDF-free, even when old ready metadata exists.
  if((env as typeof env & {ADP_STAGING_INVITE_ONLY?:string}).ADP_STAGING_INVITE_ONLY==='1'){
   if(download!==undefined)return reply({error:'File not found.'},404);
   if(req.method==='GET')return reply({enabled:false,files:[]});
   return reply({error:'Private file storage is unavailable.'},503);
  }
  if(!db)return reply({error:'File records unavailable.'},503);
  const lookup=(id:string)=>db.prepare('SELECT * FROM course_uploads WHERE owner_id=? AND id=?').bind(owner,id).first<Row>();
  if(download!==undefined){
   const row=validId(download)?await lookup(download):null;
   if(row?.state!=='ready')return reply({error:'File not found.'},404);
   const obj=await bucket?.get(row.object_key);if(!obj)return reply({error:'File unavailable.'},503);
   const h=new Headers({'Content-Type':'application/pdf','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(row.original_name),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});auth.cookies.forEach(c=>h.append('Set-Cookie',c));return new Response(obj.body,{headers:h});
  }
  if(req.method==='GET'){
   const subject=new URL(req.url).searchParams.get('subject');
   const rows=await db.prepare("SELECT id,original_name,size_bytes,revision FROM course_uploads WHERE owner_id=? AND subject=? AND state='ready' ORDER BY created_at,id").bind(owner,subject??'').all();
   return reply({enabled:!!bucket&&!!scanner(),files:rows.results});
  }
  if(!bucket)return reply({error:'Private file storage is unavailable.'},503);
  if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Invalid origin.'},403);
  if(req.headers.get('X-ADP-Expected-Account')!==owner)return reply({error:'Account changed.'},409);
  if(req.headers.get('content-type')?.startsWith('application/json')){
   checkOrigin(req);const body=await req.json() as {id:string,action:string,revision:number};
   if(body.action!=='delete'||!validId(body.id))return reply({error:'Invalid removal.'},400);
   const row=await lookup(body.id);if(!row)return reply({error:'File not found.'},404);
   if(row.state==='deleted')return reply({ok:true});
   if(row.revision!==body.revision)return reply({error:'File changed.'},409);
   const lock=await db.prepare("UPDATE course_uploads SET state='deleting' WHERE owner_id=? AND id=? AND revision=? AND state IN ('ready','deleting')").bind(owner,row.id,body.revision).run();
   if(!lock.meta.changes)return reply({error:'File changed.'},409);
   await bucket.delete(row.object_key);
   await db.prepare("UPDATE course_uploads SET state='deleted',revision=revision+1 WHERE owner_id=? AND id=? AND state='deleting'").bind(owner,row.id).run();
   return reply({ok:true});
  }
  const scan=scanner();if(!scan)return reply({error:'Private PDF scanning is unavailable.'},503);
  if(!req.headers.get('content-type')?.startsWith('multipart/form-data'))return reply({error:'Choose a PDF.'},415);
  const form=await boundedForm(req),id=form.get('id'),subject=form.get('subject'),file=form.get('file');
  if(!validId(id)||typeof subject!=='string'||!(file instanceof File))return reply({error:'Missing upload fields.'},400);
  if(file.size>max)return reply({error:'Maximum PDF size is 10 MiB.'},413);
  const name=file.name.split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f]/g,'').slice(-180);
  if(!/\.pdf$/i.test(name)||file.type!=='application/pdf'||await file.slice(0,5).text()!=='%PDF-')return reply({error:'Choose a valid PDF.'},415);
  if(!await db.prepare('SELECT subject FROM course_documents WHERE owner_id=? AND subject=?').bind(owner,subject).first())return reply({error:'Save the course first.'},404);
  const bytes=await file.arrayBuffer();const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const key='course-files/'+encodeURIComponent(owner)+'/'+id;
  await db.prepare("INSERT INTO course_uploads(owner_id,id,subject,object_key,original_name,content_type,size_bytes,sha256,state,created_at,revision) VALUES(?,?,?,?,?,'application/pdf',?,?,'pending',?,1) ON CONFLICT DO NOTHING").bind(owner,id,subject,key,name,file.size,sha,Date.now()).run();
  const row=await lookup(id);if(!row||row.sha256!==sha||row.subject!==subject||row.original_name!==name||!['ready','pending'].includes(row.state))return reply({error:'Upload identity already used.'},409);
  if(row.state==='ready')return reply({id});
  const result=await scan.fetch(new Request('https://scanner/scan',{method:'POST',headers:{'Content-Type':'application/pdf'},body:bytes,signal:AbortSignal.timeout(30000)}));
  if(!result.ok)return reply({error:'Scan unavailable. Retry this file.'},503);
  const verdict=await result.json() as {clean:boolean;sha256:string};
  if(verdict.sha256!==sha||verdict.clean!==true)return reply({error:'File did not pass scanning.'},422);
  await bucket.put(key,bytes,{sha256:sha,httpMetadata:{contentType:'application/pdf'}});
  await db.prepare("UPDATE course_uploads SET state='ready' WHERE owner_id=? AND id=? AND state='pending'").bind(owner,id).run();
  if((await lookup(id))?.state!=='ready'){await bucket.delete(key);return reply({error:'File was removed.'},409);}
  return reply({id});
 }catch(e){return jsonResponse({error:e instanceof AppError?e.message:'File operation failed. Retry when connected.'},e instanceof AppError?e.status:503,cookies);}
}
