import {env} from 'cloudflare:workers';
import {authenticate,changedAccount,checkOrigin,readBody,jsonResponse,withStagingAccount} from '@/lib/fitness/server-auth';
import {AppError} from '@/lib/fitness/repository';
import {recoveryList,restoreSnapshot,takeSnapshot} from '@/lib/fitness/recovery';

async function handle(request:Request,write:boolean) {
  let cookies:string[]=[];
  try {
    if(write)checkOrigin(request);
    const session=await authenticate(request);
    cookies=session.cookies;
    if(!session.user)return jsonResponse({error:'Sign in to access recovery.'},401,cookies);
    const mismatch=changedAccount(request,session);
    if(mismatch)return mismatch;
    const owner=session.user.id,db=env.DB;
    if(!db)throw new AppError('Recovery storage is unavailable.',503);
    if(write){
      const body=await readBody(request);
      switch(body.action){
        case 'create':await takeSnapshot(db,owner);break;
        case 'daily':await takeSnapshot(db,owner,true);return jsonResponse({ok:true},200,cookies);
        case 'schedule':
          if(typeof body.enabled!=='boolean')throw new AppError('Invalid backup preference.');
          await db.prepare('INSERT INTO recovery_settings(owner_id,automatic) VALUES(?,?) ON CONFLICT(owner_id) DO UPDATE SET automatic=excluded.automatic').bind(owner,Number(body.enabled)).run();break;
        case 'restore':
          if(typeof body.id!=='string'||body.id.length>80)throw new AppError('Select a recovery point.');
          await restoreSnapshot(db,owner,body.id);break;
        default:throw new AppError('Invalid recovery action.');
      }
    }
    return jsonResponse(await recoveryList(db,owner),200,cookies);
  } catch(error) {
    return error instanceof AppError?jsonResponse({error:error.message},error.status,cookies):jsonResponse({error:'Recovery could not complete. Check storage availability and retry.'},503,cookies);
  }
}
export const GET=(request:Request)=>withStagingAccount(request,()=>handle(request,false));
export const POST=(request:Request)=>withStagingAccount(request,()=>handle(request,true));
