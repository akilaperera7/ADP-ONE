import {env} from 'cloudflare:workers';
import {authenticate,checkOrigin,readBody,jsonResponse,withStagingAccount} from '@/lib/fitness/server-auth';
import {AppError} from '@/lib/fitness/repository';
import {HydrationError,assertHydrationOwner,loadHydrationDay,saveHydration,deleteHydration} from '@/lib/fitness/hydration';
export const dynamic='force-dynamic';
async function handle(request:Request,write:boolean){
 let cookies:string[]=[];
 try {
  if(write)checkOrigin(request);
  const auth=await authenticate(request);cookies=auth.cookies;
  if(!auth.user)return jsonResponse({error:'Sign in to access hydration.'},401,cookies);
  if(!env.DB)throw new HydrationError('Hydration storage is unavailable. Please retry.',503);
  const owner=auth.user.id;
  if(!write){const query=new URL(request.url).searchParams;assertHydrationOwner(owner,query.get('expectedOwner'));if(query.get('scope')==='export'){const rows=await env.DB.prepare('SELECT id,date,amount_ml AS amountMl,deleted FROM hydration_entries WHERE owner_id=? ORDER BY date,id').bind(owner).all();return jsonResponse({entries:rows.results},200,cookies);}return jsonResponse(await loadHydrationDay(env.DB,owner,query.get('date')),200,cookies);}
  const body=await readBody(request);assertHydrationOwner(owner,body?.expectedOwner);
  if(body.action==='save')return jsonResponse(await saveHydration(env.DB,owner,body.value),200,cookies);
  if(body.action==='delete')return jsonResponse(await deleteHydration(env.DB,owner,body.value),200,cookies);
  throw new HydrationError('Invalid hydration action.');
 }catch(error){if(error instanceof HydrationError||error instanceof AppError)return jsonResponse({error:error.message},error.status,cookies);return jsonResponse({error:'Hydration could not be synced. Please retry.'},503,cookies);}
}
export const GET=(request:Request)=>withStagingAccount(request,()=>handle(request,false));
export const POST=(request:Request)=>withStagingAccount(request,()=>handle(request,true));
