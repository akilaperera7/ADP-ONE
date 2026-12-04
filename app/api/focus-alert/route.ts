import {z} from 'zod';
import {authenticate,changedAccount,checkOrigin,jsonResponse,readBody,withStagingAccount} from '@/lib/fitness/server-auth';
import {config,endpoint,endpointId,optedInDevice,sessionId} from '@/lib/fitness/focus-alert-server';

const common={sessionId,endpoint,revision:z.number().int().safe().positive()};
const body=z.discriminatedUnion('action',[
 z.object({...common,action:z.literal('schedule'),deadline:z.number().int().safe().positive()}),
 z.object({...common,action:z.literal('cancel')}),
]);
const revisionWindow=5*60_000;
const maxDuration=120*60_000;

export async function POST(request:Request){
 return withStagingAccount(request,async()=>{
  try{
   checkOrigin(request);
   const auth=await authenticate(request);
   const mismatch=changedAccount(request,auth);
   if(mismatch)return mismatch;
   if(!auth.user)return jsonResponse({error:'Sign in to schedule alerts.'},401,auth.cookies);
   const c=config();
   if(!c)return jsonResponse({error:'Lock-screen timer alerts are not available yet.'},503,auth.cookies);
   const input=body.parse(await readBody(request));
   const now=Date.now();
   if(Math.abs(input.revision-now)>revisionWindow ||
    (input.action==='schedule'&&(input.deadline<=now||input.deadline-now>maxDuration+revisionWindow))){
    return jsonResponse({error:'Timer changed or device clock is out of sync.'},400,auth.cookies);
   }
   const owner=auth.user.id;
   const device=await endpointId(input.endpoint);
   if(!await optedInDevice(c.db,owner,device)){
    return jsonResponse({error:'Enable notifications on this device before scheduling a timer alert.'},409,auth.cookies);
   }
   const stub=c.binding.get(c.binding.idFromName(JSON.stringify([owner,device])));
   const command={
    owner,device,sessionId:input.sessionId,revision:input.revision,
    ...(input.action==='schedule'?{deadline:input.deadline}:{}),
   };
   const alarm=stub as DurableObjectStub&{transition(value:typeof command):Promise<{armed:boolean}>};
   const result=await alarm.transition(command);
   return jsonResponse({ok:true,armed:result.armed},200,auth.cookies);
  }catch(e){
   if(e instanceof z.ZodError)return jsonResponse({error:'Check the timer request.'},400);
   const status=(e as {status?:number})?.status;
   if(status===403||status===415)return jsonResponse({error:'Timer request not allowed.'},status);
   return jsonResponse({error:'Could not update the lock-screen alert. Try again.'},503);
  }
 });
}
