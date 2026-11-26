import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
const port=18374;
const origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['local-preview/serve.mjs'],{env:{...process.env,ADP_PREVIEW_PORT:String(port)},stdio:'pipe'});
try {
 let health;
 for(let i=0;i<50;i++){try{health=await fetch(origin+'/api/fitness');break;}catch{await delay(100);}}
 assert(health,'Loopback server must start');assert.deepEqual(await health.json(),{configured:false,user:null});
 console.log('PASS isolated preview startup and disconnected account fixture');
 const page=await fetch(origin);assert.equal(page.status,200);assert(page.headers.get('content-security-policy').includes("connect-src 'self'"));
 const html=await page.text();const assets=[...html.matchAll(/(?:href|src)="(\/[^"#?]+\.(?:js|css|svg|png|webmanifest))"/g)].map(m=>m[1]);
 for(const a of new Set(assets)){const r=await fetch(origin+a);assert.equal(r.status,200,a);assert((await r.arrayBuffer()).byteLength>0,a);}
 console.log('PASS all '+new Set(assets).size+' entry assets including new polish stylesheet');
 assert.equal(await (await fetch(origin+'/preview-polish.css')).text(),await readFile('app/staging-polish.css','utf8'));
 console.log('PASS editable CSS and preview CSS identical');
 for(const route of ['/api/auth','/api/courses','/api/finance','/api/notifications','/api/reminders'])assert.equal((await fetch(origin+route)).status,401,route);
 assert.equal((await fetch(origin+'/api/fitness',{method:'POST'})).status,401);assert.equal((await fetch(origin+'/sw.js')).status,404);
 assert.equal((await fetch(origin+'/missing-file')).status,404);assert.equal((await fetch(origin+'/%2e%2e%2f.env.example')).status,404);
 console.log('PASS account API/write isolation, blocked service worker and path traversal');
}finally{server.kill();}
