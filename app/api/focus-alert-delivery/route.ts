import {buildPushPayload} from '@block65/webcrypto-web-push';
import {z} from 'zod';
import {config,optedInDevice,subscriptionId} from '@/lib/fitness/focus-alert-server';
import {jsonResponse,readBody} from '@/lib/fitness/server-auth';

const body=z.object({owner:z.string().min(1).max(128),device:subscriptionId,deadline:z.number().int().safe().positive()});

export async function POST(request:Request){
 const c=config();
 if(!c||new URL(request.url).origin!==c.origin||request.headers.get('authorization')!=='Bearer '+c.secret){
  return jsonResponse({error:'Not found'},404);
 }
 try{
  const {owner,device,deadline}=body.parse(await readBody(request));
  const now=Date.now();
  if(deadline>now||deadline<now-120_000)return new Response(null,{status:204});
  const target=await optedInDevice(c.db,owner,device);
  if(!target)return new Response(null,{status:204});
  const {subscription,silent}=target;
  const payload=await buildPushPayload({
   data:JSON.stringify({title:'ADP One',body:'Your focus timer is done.',url:'/#academics',tag:'adp-focus-timer',silent}),
   options:{ttl:60},
  },subscription,c.vapid);
  const response=await fetch(subscription.endpoint,{...payload,body:new Uint8Array(payload.body).buffer,redirect:'manual',signal:AbortSignal.timeout(6000)});
  if(response.status===404||response.status===410){
   await c.db.prepare('DELETE FROM push_subscriptions WHERE owner_id=? AND id=?').bind(owner,device).run();
   return new Response(null,{status:204});
  }
  if(!response.ok)return jsonResponse({error:'Push provider did not accept the alert.'},502);
  return new Response(null,{status:204});
 }catch{return jsonResponse({error:'Could not deliver the timer alert.'},503);}
}
