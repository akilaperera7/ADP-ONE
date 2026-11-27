import {stagingUser,stagingHost} from './iphone-staging';
import {env} from 'cloudflare:workers';
import {AppError} from './repository';
export type AuthSession={user:{id:string;email:string;metadata?:unknown;createdAt?:string}|null;cookies:string[];accessToken?:string};
export function authConfig() {
  const values = env as unknown as Record<string, string | undefined>;
  const url = values.SUPABASE_URL?.replace(/\/$/, '');
  const key = values.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const hosted = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url);
  const local = values.ADP_LOCAL_QA === '1' && /^http:\/\/127\.0\.0\.1:[0-9]{1,5}$/.test(url);
  return hosted || local ? {url, key} : null;
}
// An old tab can retain a form after another tab switches the shared cookie.
export function changedAccount(request: Request, session: AuthSession) {
  const expected = request.headers.get('X-ADP-Expected-Account');
  if (expected && session.user?.id !== expected) {
    return jsonResponse({error: 'Your account changed. Reopen the form in the correct account.'}, 409, session.cookies);
  }
}
export function checkOrigin(request:Request){const origin=request.headers.get('origin');const allowed=new Set([new URL(request.url).origin]);const configured=(env as any).APP_ORIGIN;if(configured)allowed.add(configured);if(!origin||!allowed.has(origin))throw new AppError('Request origin is not allowed.',403);if(!request.headers.get('content-type')?.startsWith('application/json'))throw new AppError('Use a JSON request.',415);}
export async function readBody(request:Request){if(Number(request.headers.get('content-length')||0)>220000)throw new AppError('Request too large.',413);const text=await request.text();if(new TextEncoder().encode(text).length>220000)throw new AppError('Request too large.',413);try{return JSON.parse(text);}catch{throw new AppError('Invalid JSON.');}}
const cookieValues=(req:Request)=>Object.fromEntries((req.headers.get('cookie')||'').split(';').map(p=>p.trim().split(/=(.*)/)).filter(p=>p[0]).map(([k,v])=>[k,v||'']));
export function tokenCookies(session:any):string[]{return [`adp_access=${encodeURIComponent(session.access_token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.min(3600,session.expires_in||3600)}`,`adp_refresh=${encodeURIComponent(session.refresh_token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`];}
export const clearCookies=()=>['adp_access=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0','adp_refresh=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'];
export async function provider(path:string,options:{method?:string;body?:any;token?:string}={}){const config=authConfig();if(!config)throw new AppError('Email accounts are not connected yet.',503);const response=await fetch(config.url+'/auth/v1/'+path,{method:options.method||'GET',headers:{apikey:config.key,'Content-Type':'application/json',...(options.token?{Authorization:'Bearer '+options.token}:{})},...(options.body?{body:JSON.stringify(options.body)}:{}),signal:AbortSignal.timeout(10000)});const text=await response.text();let data:any={};try{data=text?JSON.parse(text):{};}catch{}return {ok:response.ok,status:response.status,data};}
// Rate limits, concurrent refresh conflicts and provider outages do not prove
// that a session is invalid. Preserve cookies and fail closed until retry.
function retryableAuthFailure(result:{ok:boolean;status:number}) {
  return result.ok || [408,409,425,429].includes(result.status) || result.status>=500;
}
export async function authenticate(request:Request):Promise<AuthSession>{if(new URL(request.url).hostname===stagingHost)return {user:stagingUser(request),cookies:[]};if(!authConfig())return {user:null,cookies:[]};const c=cookieValues(request);let access:string|undefined,refresh:string|undefined;try{access=c.adp_access?decodeURIComponent(c.adp_access):undefined;refresh=c.adp_refresh?decodeURIComponent(c.adp_refresh):undefined;}catch{return {user:null,cookies:clearCookies()};}if(access&&access.length<12000){const result=await provider('user',{token:access});if(result.ok&&result.data.id&&result.data.email)return {user:{id:result.data.id,email:result.data.email,metadata:result.data.user_metadata,createdAt:result.data.created_at},cookies:[],accessToken:access};if(retryableAuthFailure(result))throw new AppError('Account service is temporarily unavailable. Please retry.',503);}if(refresh&&refresh.length<12000){const result=await provider('token?grant_type=refresh_token',{method:'POST',body:{refresh_token:refresh}});if(result.ok&&result.data.access_token&&result.data.refresh_token&&result.data.user?.id&&result.data.user?.email)return {user:{id:result.data.user.id,email:result.data.user.email,metadata:result.data.user.user_metadata,createdAt:result.data.user.created_at},cookies:tokenCookies(result.data),accessToken:result.data.access_token};if(retryableAuthFailure(result))throw new AppError('Account service is temporarily unavailable. Please retry.',503);}return {user:null,cookies:access||refresh?clearCookies():[]};}
export function jsonResponse(body:unknown,status=200,cookies:string[]=[]){const headers=new Headers({'Content-Type':'application/json','Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','X-Content-Type-Options':'nosniff'});cookies.forEach(c=>headers.append('Set-Cookie',c));return new Response(JSON.stringify(body),{status,headers});}
