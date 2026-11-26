import {env} from 'cloudflare:workers';
// This module is present only in the isolated iPhone staging checkout.
export const stagingHost = 'adp-one-iphone-staging.chatackhiieng.chatgpt.site';
export const stagingProfiles = ['akila-test', 'chiara-test'] as const;
export function stagingTestClient(request:Request){
 const key=(env as unknown as {ADP_IPHONE_QA_KEY?:string}).ADP_IPHONE_QA_KEY;
 return !!key && request.headers.get('X-ADP-Staging-Test')===key;
}
export function stageAccess(request:Request){
 return new URL(request.url).hostname===stagingHost && (!!request.headers.get('oai-authenticated-user-id')||stagingTestClient(request));
}
export function stagingUser(request: Request) {
  if (!stageAccess(request)) return null;
  const cookies = request.headers.get('cookie')?.split(';').map(v => v.trim()) ?? [];
  const profile = stagingProfiles.find(value => cookies.includes('adp_stage_profile=' + value));
  const id=profile&&(stagingTestClient(request)?'verification-'+profile:profile);
  return id ? {id, email: id+'@example.test', metadata:{full_name:profile==='akila-test'?'Akila test':'Chiara test'}} : null;
}
