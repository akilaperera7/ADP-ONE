import {env} from 'cloudflare:workers';
import {authConfig,authenticate,changedAccount,checkOrigin,readBody,jsonResponse,withStagingAccount} from '@/lib/fitness/server-auth';
import {AppError,initialize,loadState,saveRecord,deleteRecord} from '@/lib/fitness/repository';
import {z} from 'zod';
import {isNutritionUuid,nutritionWriteTarget} from '@/lib/fitness/nutrition-storage';
import {loadNutritionLogs,saveNutritionLog,deleteNutritionLog,nutritionRequest} from '@/lib/fitness/nutrition-logs';
import {syncTrainingImports} from '@/lib/fitness/training-imports';
import {accountProfile,syncProfileImport} from '@/lib/fitness/profile-imports';
export const dynamic='force-dynamic';
const additiveCollections=new Set(['entries','workouts','measurements','studySessions','studyEvents','todos','habitLogs']);
function database(){if(!env.DB)throw new AppError('Cloud storage is unavailable. Please retry later.',503);return env.DB;}
function failure(error:unknown){if(error instanceof AppError)return jsonResponse({error:error.message},error.status);if(error instanceof z.ZodError)return jsonResponse({error:'Check these fields: '+error.issues.map(i=>i.path.join('.')||i.message).slice(0,5).join(', ')},400);console.error('fitness operation failed',error instanceof Error?error.name:'Unknown');return jsonResponse({error:'Unable to save or load records. Your form is still here; please retry.'},503);}
export async function GET(request:Request){return withStagingAccount(request,async()=>{
 let cookies:string[]=[];
 try{
  const auth=await authenticate(request);cookies=auth.cookies;
  const mismatch=changedAccount(request,auth);if(mismatch)return mismatch;
  if(!auth.user)return jsonResponse({configured:!!authConfig(request),user:null},authConfig(request)?401:200,cookies);
  const db=database();await initialize(db,auth.user.id,auth.user.email);
  await syncProfileImport(db,auth.user);
  await syncTrainingImports(db,auth);
  const [data,logs]=await Promise.all([loadState(db,auth.user.id),loadNutritionLogs(auth)]);
  const logIds=new Set(logs.map(e=>e.id));
  data.entries=[...data.entries.filter(e=>!logIds.has(e.id)),...logs];
  return jsonResponse({configured:true,user:accountProfile(auth.user),data},200,cookies);
 }catch(e){const response=failure(e);cookies.forEach(c=>response.headers.append('Set-Cookie',c));return response;}
});}
export async function POST(request:Request){return withStagingAccount(request,async()=>{
 let cookies:string[]=[];
 try{
  checkOrigin(request);const auth=await authenticate(request);cookies=auth.cookies;
  const mismatch=changedAccount(request,auth);if(mismatch)return mismatch;if(!auth.user)return jsonResponse({error:authConfig(request)?'Sign in again to save your records.':'Email accounts are not connected yet.'},authConfig(request)?401:503,cookies);
  const body=await readBody(request);
  if(typeof body?.collection!=='string'||!['save','delete'].includes(body?.action))throw new AppError('Invalid action.');
  const createOnly=body.createOnly===true;
  if(createOnly&&(body.action!=='save'||!additiveCollections.has(body.collection)))throw new AppError('Unsupported draft action.');
  if(createOnly&&request.headers.get('X-ADP-Expected-Account')!==auth.user.id)throw new AppError('Verify the account before saving this draft.',409);
  const db=database();await initialize(db,auth.user.id,auth.user.email);
  if(body.collection==='entries'){
   const data=await loadState(db,auth.user.id);
   const id=body.action==='delete'?body.id:body.value?.id;
   // Align writes with the merged read precedence. Never resurrect a hidden
   // legacy record by deleting its Supabase counterpart. Reconcile duplicates
   // only after both databases have verified backups.
   const legacy=data.entries.some(e=>e.id===id);
   if(createOnly&&legacy)throw new AppError('An existing nutrition entry conflicts with this draft.',409);
   const remote=legacy&&isNutritionUuid(id)?(await nutritionRequest(auth,new URLSearchParams({id:'eq.'+id,select:'id',limit:'1'}))).length>0:false;
   const target=nutritionWriteTarget(legacy,remote,body.action);
   if(target==='duplicate-conflict')throw new AppError('This entry exists in both storage systems. Deletion is blocked until the duplicate can be safely reconciled.',409);
   if(body.action==='delete'){
    if(target==='d1')await deleteRecord(db,auth.user.id,'entries',id);else await deleteNutritionLog(auth,id);
    return jsonResponse({ok:true},200,cookies);
   }
   const value=target==='d1'?await saveRecord(db,auth.user.id,'entries',body.value):await saveNutritionLog(auth,body.value,data,createOnly);
   return jsonResponse({value},200,cookies);
  }
  if(body.action==='delete'){await deleteRecord(db,auth.user.id,body.collection,body.id);return jsonResponse({ok:true},200,cookies);}
  const value=await saveRecord(db,auth.user.id,body.collection,body.value,createOnly);
  return jsonResponse({value},200,cookies);
 }catch(e){const response=failure(e);cookies.forEach(c=>response.headers.append('Set-Cookie',c));return response;}
});}
