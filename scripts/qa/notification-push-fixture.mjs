// Run after the Vite build: node scripts/qa/notification-push-fixture.mjs
// The Miniflare outbound service below terminates every simulated push locally.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readdir,readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const root=resolve('dist/server');
const modules=(await readdir(root,{recursive:true})).filter(f=>f.endsWith('.js')&&f!=='index.js');
const fakeApple=[];
let redirectProvider=false;
const deviceKey=await webcrypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const vapidKey=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const b64=b=>Buffer.from(b).toString('base64url');
const pub=async k=>b64(await webcrypto.subtle.exportKey('raw',k.publicKey));
const priv=(await webcrypto.subtle.exportKey('jwk',vapidKey.privateKey)).d;
const cookie='adp_access=fixture-a';
const origin='http://127.0.0.1:8374';
const worker=new Miniflare({
  host:'127.0.0.1',port:0,cf:false,modules:['index.js',...modules].map(file=>({type:'ESModule',path:resolve(root,file)})),modulesRoot:root,
  compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
  d1Databases:['DB'],bindings:{
    APP_ORIGIN:origin,ADP_LOCAL_QA:'1', SUPABASE_URL:'http://127.0.0.1:9009',SUPABASE_PUBLISHABLE_KEY:'test-fixture',
    VAPID_PRIVATE_KEY:priv,VAPID_PUBLIC_KEY:await pub(vapidKey),REMINDER_SECRET:'fixture-only',
  },
  outboundService:async request=>{
    const url=new URL(request.url);
    if(url.origin==='https://web.push.apple.com'){
      fakeApple.push({path:url.pathname,encrypted:request.headers.get('content-encoding')});
      return redirectProvider ? new Response(null,{status:302,headers:{Location:'https://web.push.apple.com/should-not-follow'}}) : new Response(null,{status:201});
    }
    if(url.origin==='http://127.0.0.1:9009'&&url.pathname==='/auth/v1/user'){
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
  await db.prepare('INSERT INTO reminder_preferences(owner_id,value,updated_at) VALUES(?,?,?)').bind(
    'fixture-a',JSON.stringify({enabled:true,schedule:true,deadlines:true,lead:15,quietStart:'22:00',quietEnd:'08:00'}),Date.now()).run();
  const post=path=>worker.dispatchFetch(origin+'/api/notifications',{method:'POST',
    headers:{origin,cookie,'X-ADP-Expected-Account':'fixture-a','Content-Type':'application/json'},
    body:JSON.stringify({action:'test-push',value:'https://web.push.apple.com/'+path})});
  const missing=await post('b');
  assert.equal(missing.status,400,await missing.text());
  assert.equal(fakeApple.length,0);
  const own=await post('a');
  assert.equal(own.status,200,await own.clone().text());
  assert.deepEqual(await own.json(),{ok:true,sent:1});
  assert.deepEqual(fakeApple,[{path:'/a',encrypted:'aes128gcm'}]);
  redirectProvider=true;
  const redirect=await post('a');
  assert.equal(redirect.status,502,await redirect.text());
  assert.deepEqual(fakeApple.map(({path})=>path),['/a','/a']);
  console.log('Built notification route targets one opted-in device with encrypted push, rejects other accounts and never follows provider redirects.');
}finally{await worker.dispose();}
