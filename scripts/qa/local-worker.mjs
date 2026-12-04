import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readdir,readFile} from 'node:fs/promises';
import {localNutritionProvider} from './local-nutrition.mjs';

// Resolve Miniflare from its pinned consumer, without adding a second version.
const require = createRequire(import.meta.url);
// The offline archive carries the same resolved Miniflare runtime used by Wrangler.
let miniflarePath;
try { miniflarePath=require.resolve('../../runtime/node_modules/miniflare'); }
catch { miniflarePath=createRequire(require.resolve('wrangler/package.json')).resolve('miniflare'); }
const {Miniflare}=require(miniflarePath);
export async function localWorker({accounts=false,fileScanner,providerFixture,staging=false}={}) {
  const root=resolve('dist/server');
  const files=(await readdir(root,{recursive:true})).filter(f=>f.endsWith('.js')&&f!=='index.js');
  const modules=['index.js',...files].map(file=>({type:'ESModule',path:resolve(root,file)}));
  const nutritionLogs=localNutritionProvider();
  const worker=new Miniflare({
    host:'127.0.0.1',port:0, cf:false, modules, modulesRoot:root,
    compatibilityDate:'2026-05-15', compatibilityFlags:['nodejs_compat'],
    d1Databases:['DB'],
    ...(fileScanner?{r2Buckets:['BUCKET'],serviceBindings:{CUSTOMER_HTTP_COURSE_SCANNER:fileScanner}}:{}),
    bindings: accounts ? {ADP_LOCAL_QA:'1',SUPABASE_URL:'http://127.0.0.1:9009',SUPABASE_PUBLISHABLE_KEY:'test-fixture',...(staging?{ADP_STAGING_INVITE_ONLY:'1',STAGING_INGRESS:'application'}:{})} : {},
    outboundService:async request=>{
      const url=new URL(request.url);
      if(!accounts||url.origin!=='http://127.0.0.1:9009') return new Response(null,{status:403});
      const owner=request.headers.get('authorization')?.replace('Bearer ','');
      if(!['fixture-a','fixture-b'].includes(owner))return new Response(null,{status:401});
      // Optional per-instance fixture; only reached for the two disposable identities.
      if(providerFixture){const reply=await providerFixture(request,owner);if(reply!==undefined)return reply;}
      if(url.pathname==='/auth/v1/user')return Response.json({id:owner,email:owner+'@example.test'});
      if(url.pathname==='/rest/v1/nutrition_logs')return nutritionLogs(request,owner);
      if(url.pathname==='/rest/v1/training_plan_imports')return Response.json([]);
      return new Response(null,{status:404});
    },
  });
  try {
    await worker.ready;
    if(accounts){
      const db=await worker.getD1Database('DB');
      for(const file of (await readdir('drizzle')).filter(n=>n.endsWith('.sql')).sort()){
        const statements=(await readFile('drizzle/'+file,'utf8')).replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean).map(sql=>db.prepare(sql));
        if(statements.length) await db.batch(statements);
      }
    }
    return worker;
  } catch(e){await worker.dispose();throw e;}
}
