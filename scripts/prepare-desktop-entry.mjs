// Offline only. Produces extra modules to combine with the unmodified serving
// Worker, retaining its original assets. No Cloudflare credentials or requests.
import {createRequire} from 'node:module';
import {resolve,join,extname} from 'node:path';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const [revision,output]=process.argv.slice(2);
assert.match(revision,/^[0-9a-f]{40}$/);
const base=resolve('dist/server'),client=resolve('dist/client');
const config=JSON.parse(await readFile(join(base,'wrangler.staging.json'),'utf8'));
assert.equal(config.vars.STAGING_INGRESS,'application');
assert.equal(config.vars.ADP_STAGING_INVITE_ONLY,'1');
assert.equal(config.name,'adp-one-staging');
assert.ok(config.assets.run_worker_first);
const main='adp-staging-worker.mjs';
const names=(await readdir(base,{recursive:true})).filter(f=>/\.m?js$/.test(f)&&f!==main);
const worker=new Miniflare({
  host:'127.0.0.1',port:0,cf:false,modulesRoot:base,
  modules:[main,...names].map(name=>({type:'ESModule',path:join(base,name)})),
  compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags,
  bindings:{...config.vars,SUPABASE_PUBLISHABLE_KEY:'test-fixture'},
  d1Databases:['DB'],serviceBindings:{ASSETS:()=>new Response(null,{status:404})},
  outboundService:()=>new Response(null,{status:403})
});
const namespace='adp-desktop-'+revision.slice(0,12)+'/';
const scope=s=>s.replaceAll('_next/static/',namespace+'_next/static/').replaceAll('/assets/home/alpine.webp','/'+namespace+'alpine.webp');
let html;
try{
  const response=await worker.dispatchFetch(config.vars.APP_ORIGIN+'/?desktop=1');
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-adp-staging-ingress'),'accepted');
  assert.equal(response.headers.get('set-cookie'),null);
  html=scope(await response.text());
  assert.match(html,/data-adp-staging-lock="true"/);
  assert.doesNotMatch(html,/data-screen=|test-fixture|fixture-a|127\.0\.0\.1/);
  assert.ok(html.includes('index-')&&html.includes(namespace));
}finally{await worker.dispose();}
await mkdir(output,{recursive:false});
let imports='',entries='';
const files=[];
async function add(path,mime,body,bin=false){
  const filename='adp-pc-'+files.length+(bin?'.bin':'.txt');
  const index=files.length;
  await writeFile(join(output,filename),body);
  imports+='import asset'+index+' from "./'+filename+'";\n';
  entries+='  ['+JSON.stringify(path)+',['+JSON.stringify(mime)+',asset'+index+']],\n';
  files.push({path,filename,mime,sha256:createHash('sha256').update(body).digest('hex')});
}
await add('desktop','text/html; charset=utf-8',html);
await add('/desktop-revision.txt','text/plain; charset=utf-8',revision+'\n');
for(const f of (await readdir(join(client,'_next/static'),{recursive:true})).sort()){
  if(!/\.(js|css)$/.test(f))continue;
  const mime=extname(f)==='.js'?'text/javascript':'text/css';
  await add('/'+namespace+'_next/static/'+f,mime+'; charset=utf-8',scope(await readFile(join(client,'_next/static',f),'utf8')));
}
await add('/'+namespace+'alpine.webp','image/webp',await readFile(join(client,'assets/home/alpine.webp')),true);
await writeFile(join(output,'adp-desktop-assets.mjs'),imports+'export const revision='+JSON.stringify(revision)+';\nexport const assets=new Map([\n'+entries+']);\n');
await writeFile(join(output,'adp-desktop-entry.mjs'),await readFile(new URL('../infra/cloudflare/desktop-entry.mjs',import.meta.url)));
await writeFile(join(output,'files.json'),JSON.stringify(files,null,2));
console.log('Prepared private desktop overlay for',revision,files.length,'resources');
