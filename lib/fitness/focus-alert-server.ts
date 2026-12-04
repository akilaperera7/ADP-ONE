import {env} from 'cloudflare:workers';
import {z} from 'zod';

export const sessionId=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const subscriptionId=z.string().regex(/^[0-9a-f]{64}$/);
export const endpoint=z.string().url().max(4096);
export const storedSubscription=z.object({
 endpoint:endpoint.refine(value=>{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(
   url.hostname==='web.push.apple.com'||url.hostname.endsWith('.push.apple.com')||
   url.hostname==='fcm.googleapis.com'||url.hostname==='updates.push.services.mozilla.com'||
   url.hostname.endsWith('.notify.windows.com')
  );
 }),
 expirationTime:z.number().nullable().optional(),
 keys:z.object({p256dh:z.string().regex(/^[\w-]{87}$/),auth:z.string().regex(/^[\w-]{22}$/)}),
});

export function config(){
 const settings=env as unknown as {
  FOCUS_TIMER_ALARM?:DurableObjectNamespace;
  FOCUS_ALERTS_ENABLED?:string;
  APP_ORIGIN?:string;
  VAPID_PRIVATE_KEY?:string;
  VAPID_PUBLIC_KEY?:string;
  REMINDER_SECRET?:string;
  DB?:D1Database;
 };
 return settings.FOCUS_ALERTS_ENABLED==='1'&&settings.FOCUS_TIMER_ALARM&&settings.DB&&
  settings.APP_ORIGIN?.startsWith('https://')&&settings.VAPID_PRIVATE_KEY&&settings.VAPID_PUBLIC_KEY&&settings.REMINDER_SECRET?{
   ...settings,binding:settings.FOCUS_TIMER_ALARM,db:settings.DB,origin:settings.APP_ORIGIN,
   vapid:{subject:settings.APP_ORIGIN,privateKey:settings.VAPID_PRIVATE_KEY,publicKey:settings.VAPID_PUBLIC_KEY},
   secret:settings.REMINDER_SECRET,
  }:null;
}

export async function endpointId(value:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

export async function optedInDevice(db:D1Database,owner:string,id:string){
 const row=await db.prepare(
  'SELECT s.subscription,p.value FROM push_subscriptions s JOIN reminder_preferences p ON p.owner_id=s.owner_id WHERE s.owner_id=? AND s.id=?',
 ).bind(owner,id).first<{subscription:string;value:string}>();
 if(!row)return null;
 try{
  const preferences=JSON.parse(row.value);
  if(preferences.enabled!==true)return null;
  const subscription=storedSubscription.parse(JSON.parse(row.subscription));
  if(subscription.expirationTime!=null&&subscription.expirationTime<=Date.now())return null;
  return {subscription:{...subscription,expirationTime:subscription.expirationTime??null},silent:preferences.sound===false};
 }catch{return null;}
}
