import {stageAccess,stagingProfiles} from '@/lib/fitness/iphone-staging';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Content-Type':'text/html; charset=utf-8'};
export async function GET(request:Request){
  if(!stageAccess(request))return new Response('Private staging sign-in required',{status:401});
  return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>ADP One staging</title><style>body{color:#edf4fb;background:#10121b;font:16px system-ui;margin: max(36px,env(safe-area-inset-top)) 24px}main{max-width:28rem;margin:auto}button{padding:14px 18px;margin:6px 0;width:100%;border:0;border-radius:14px;background:#86dfe5;color:#152035;font:600 17px system-ui}</style><main><h1>ADP One staging</h1><p>Choose a test account. Each keeps its own staging records.</p><form method="post"><button name="profile" value="akila-test">Akila test</button><button name="profile" value="chiara-test">Chiara test</button></form></main>',{headers});
}
export async function POST(request:Request){
  const url=new URL(request.url);
  if(!stageAccess(request)||request.headers.get('origin')!==url.origin)return new Response(null,{status:403});
  const profile=(await request.formData()).get('profile');
  if(!stagingProfiles.some(id=>id===profile))return new Response(null,{status:400});
  return new Response('<script>localStorage.setItem("adp-auth-change",crypto.randomUUID());location.replace("/#home")</script><a href="/">Open ADP One</a>',{headers:{...headers,'Set-Cookie':'adp_stage_profile='+profile+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800'}});
}
