import {env} from 'cloudflare:workers';
import {authenticate,changedAccount,checkOrigin,readBody,jsonResponse,withStagingAccount} from '@/lib/fitness/server-auth';
import {projectSchema} from '@/lib/fitness/project-document';
import {AppError} from '@/lib/fitness/repository';
export const dynamic='force-dynamic';
async function handle(req:Request){
 try{
  const auth=await authenticate(req),owner=auth.user?.id,db=env.DB;
  const reply=(v:unknown,status=200)=>jsonResponse(v,status,auth.cookies);
  if(!owner)return reply({error:'Sign in to open Projects.'},401);
  const mismatch=changedAccount(req,auth);if(mismatch)return mismatch;
  if(!db)return reply({error:'Projects storage unavailable.'},503);
  if(req.method==='GET'){
   const id=new URL(req.url).searchParams.get('id');
   if(id){const row=await db.prepare('SELECT value,revision FROM project_documents WHERE owner_id=? AND id=?').bind(owner,id).first<{value:string,revision:number}>();return row?reply({...JSON.parse(row.value),revision:row.revision}):reply({error:'Project not found.'},404);}
   const rows=await db.prepare('SELECT value,revision FROM project_documents WHERE owner_id=? ORDER BY archived,id').bind(owner).all<{value:string,revision:number}>();
   return reply({projects:rows.results.map(r=>({...JSON.parse(r.value),revision:r.revision}))});
  }
  checkOrigin(req);const body=await readBody(req);
  if(body.expectedOwner!==owner)return reply({error:'Account changed.'},409);
  const parsed=projectSchema.safeParse(body.value);
  if(body.action!=='save'||!parsed.success)return reply({error:'Check project fields, dates and item limits.'},400);
  const p=parsed.data;
  for(const task of new Set(p.cards.map(c=>c.taskId).filter(Boolean))){
   if(!await db.prepare('SELECT id FROM academic_tasks WHERE owner_id=? AND id=?').bind(owner,task).first())return reply({error:'Linked task is unavailable.'},400);
  }
  const next={...p,revision:p.revision+1};
  const query=p.revision===0?db.prepare('INSERT INTO project_documents(value,revision,archived,owner_id,id) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING'):db.prepare('UPDATE project_documents SET value=?, revision=?, archived=? WHERE owner_id=? AND id=? AND revision=?');
  const args=[JSON.stringify(next),next.revision,Number(p.status==='archived'),owner,p.id];
  const result=await query.bind(...args,...(p.revision?[p.revision]:[])).run();
  return result.meta.changes?reply(next):reply({error:'Project changed. Your edits are still here. Reopen the saved version to compare.'},409);
 }catch(e){return jsonResponse({error:e instanceof AppError?e.message:'Projects could not be loaded or saved.'},e instanceof AppError?e.status:503);}
}
export const GET=(request:Request)=>withStagingAccount(request,()=>handle(request)), POST=GET;
