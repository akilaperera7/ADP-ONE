// Run after a revision-stamped build prepared with the local --focus-alerts option.
// All auth and push-provider requests stay within this disposable fixture.
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const require=createRequire(import.meta.url);
const {Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const root=resolve('dist/server');
const modules=(await readdir(root,{recursive:true})).filter(f=>/\.(?:m?js)$/.test(f)&&f!=='adp-staging-worker.mjs');
const received=[];
const deviceKey=await webcrypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const vapidKey=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const b64=b=>Buffer.from(b).toString('base64url');
const pub=async k=>b64(await webcrypto.subtle.exportKey('raw',k.publicKey));
const origin='https://adp-one-staging.fixture.workers.dev',provider='https://zixwcuzqwgekdhsgrqpx.supabase.co';
const worker=new Miniflare({
  host:'127.0.0.1',port:0,cf:false,modules:['adp-staging-worker.mjs',...modules].map(file=>({type:'ESModule',path:resolve(root,file)})),modulesRoot:root,
  compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
  d1Databases:['DB'],durableObjects:{FOCUS_TIMER_ALARM:{className:'FocusTimerAlarm',useSQLite:true}},
  serviceBindings:{ASSETS:()=>new Response(null,{status:404})},
  bindings:{
    APP_ORIGIN:origin,ADP_STAGING_INVITE_ONLY:'1',STAGING_INGRESS:'application',
    SUPABASE_URL:provider,SUPABASE_PUBLISHABLE_KEY:'test-fixture',
    VAPID_PRIVATE_KEY:(await webcrypto.subtle.exportKey('jwk',vapidKey.privateKey)).d,
    VAPID_PUBLIC_KEY:await pub(vapidKey),REMINDER_SECRET:'fixture-only',FOCUS_ALERTS_ENABLED:'1',
  },
  outboundService:async request=>{
    const url=new URL(request.url);
    if(url.origin==='https://web.push.apple.com'){
      received.push({path:url.pathname,encrypted:request.headers.get('content-encoding')});
      return new Response(null,{status:201});
    }
    if(url.origin===provider&&url.pathname==='/auth/v1/user'){
      const id=request.headers.get('authorization')?.replace('Bearer ','');
      if(['fixture-a','fixture-b'].includes(id))return Response.json({id,email:id+'@example.test'});
    }
    return new Response(null,{status:403});
  },
});
try {
  const db=await worker.getD1Database('DB');
  for(const name of (await readdir('drizzle')).filter(n=>n.endsWith('.sql')).sort()){
    const statements=(await readFile('drizzle/'+name,'utf8')).replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean).map(sql=>db.prepare(sql));
    if(statements.length)await db.batch(statements);
  }
  for(const [owner,id] of [['fixture-a','a'],['fixture-a','another'],['fixture-b','b']]){
    const endpoint='https://web.push.apple.com/'+id;
    const subscription={endpoint,expirationTime:null,keys:{auth:b64(new Uint8Array(16)),p256dh:await pub(deviceKey)}};
    await db.prepare('INSERT INTO push_subscriptions(id,owner_id,subscription,created_at) VALUES(?,?,?,?)')
      .bind(createHash('sha256').update(endpoint).digest('hex'),owner,JSON.stringify(subscription),Date.now()).run();
  }
  const prefs=enabled=>db.prepare('INSERT INTO reminder_preferences(owner_id,value,updated_at) VALUES(?,?,?) ON CONFLICT(owner_id) DO UPDATE SET value=excluded.value').bind(
    'fixture-a',JSON.stringify({enabled,sound:true}),Date.now()).run();
  await prefs(true);
  const post=({action='schedule',path='a',owner='fixture-a',sessionId='timer1',deadline=Date.now()+1500,revision=Date.now()}={})=>worker.dispatchFetch(origin+'/api/focus-alert',{method:'POST',
    headers:{origin,...(owner?{cookie:'adp_access='+owner,'X-ADP-Expected-Account':owner}:{}),'Content-Type':'application/json'},
    body:JSON.stringify({action,sessionId,deadline,revision,endpoint:'https://web.push.apple.com/'+path})});
  const direct=await worker.dispatchFetch(origin+'/api/focus-alert-delivery',{method:'POST',headers:{Authorization:'Bearer fixture-only','Content-Type':'application/json'},body:'{}'});
  assert.equal(direct.status,404);
  assert.equal((await post({owner:null})).status,401);
  assert.equal((await post({path:'b'})).status,409);
  const revision=Date.now(),deadline=revision+1500;
  let result=await post({revision,deadline});
  assert.equal(result.status,200,await result.clone().text());
  assert.deepEqual(await result.json(),{ok:true,armed:true});
  result=await post({action:'cancel',revision:revision+1});
  assert.deepEqual(await result.json(),{ok:true,armed:false});
  assert.deepEqual(await (await post({revision,deadline})).json(),{ok:true,armed:false});
  await delay(1650);
  assert.equal(received.length,0);

  assert.deepEqual(await (await post()).json(),{ok:true,armed:true});
  for(let tries=0;!received.length&&tries<5;tries++)await delay(600);
  assert.deepEqual(received,[{path:'/a',encrypted:'aes128gcm'}]);

  assert.deepEqual(await (await post({sessionId:'timer2'})).json(),{ok:true,armed:true});
  await prefs(false);
  await delay(1800);
  assert.equal(received.length,1);
  assert.equal((await post()).status,409);
  console.log('Workerd SQLite alarm dispatches only once to the authenticated opted-in device; cancel, stale transition and opt-out prevent sends.');
}finally{await worker.dispose();}
