// Build/test in a fresh sibling directory; never replace the portable preview.
import {cpSync, mkdirSync, existsSync, appendFileSync, readFileSync, readdirSync, lstatSync, writeFileSync} from 'node:fs';
import {spawn, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(path.dirname(root),'ADP-One-mobile-source-'+new Date().toISOString().replace(/[:.]/g,'-'));
const log=path.join(root,'Mobile-Source-Verification.log');
const ci=process.argv.includes('--ci');
const capture=ci||process.argv.includes('--capture');
const write=(s)=>{process.stdout.write(s);appendFileSync(log,s);};
const excluded=new Set(['dist','runtime','node_modules','.sites-runtime','.wrangler','.git','.next','.vinext','screenshots','outputs','coverage','Mobile-Source-Verification.log','mobile-gate-evidence.json']);
const unsafeEnvFile=n=>/^\.env(?!\.example$)/.test(n)||/^\.dev\.vars(?:\.|$)/.test(n);
if(readdirSync(root).some(unsafeEnvFile))throw Error('Use a clean extracted package without .env or .dev.vars files. Do not use production credentials.');
mkdirSync(target,{recursive:false});
cpSync(root,target,{recursive:true,filter:(source)=>{const rel=path.relative(root,source);return !rel||(!rel.split(path.sep).some(n=>excluded.has(n)||unsafeEnvFile(n)||/\.(pem|key)$/i.test(n))&&!rel.endsWith('.tsbuildinfo')&&!lstatSync(source).isSymbolicLink());}});
const env={...process.env};for(const name of Object.keys(env)){if(/^(?:(?:NEXT_PUBLIC_|VITE_|PUBLIC_)?(?:SUPABASE_|CLOUDFLARE_|CF_|WRANGLER_|VAPID_|WEB_PUSH_|PUSH_|SITES_)|APP_ORIGIN$|DATABASE_URL$|DIRECT_URL$|PG(?:HOST|PORT|USER|PASSWORD|DATABASE|SERVICE|PASSFILE|SSLMODE)$)/i.test(name))delete env[name];}
Object.assign(env,{CLOUDFLARE_CF_FETCH_ENABLED:'false',WRANGLER_SEND_METRICS:'false',WRANGLER_WRITE_LOGS:'false',APP_ORIGIN:'http://127.0.0.1:5173',ADP_PREVIEW_PORT:'5173'});
if(!env.ADP_BROWSER&&process.platform==='linux')env.ADP_BROWSER=['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/opt/google/chrome/chrome'].find(existsSync)||'';
const pinned=JSON.parse(readFileSync(path.join(target,'package.json'),'utf8')).packageManager;
// Hash the exact copied inputs, not just HEAD: uncommitted patches must be identifiable.
const digest=createHash('sha256');
function hashDirectory(dir){for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){const full=path.join(dir,entry.name);if(entry.isDirectory())hashDirectory(full);else if(entry.isFile()){digest.update(path.relative(target,full).split(path.sep).join('/')+'\0');digest.update(createHash('sha256').update(readFileSync(full)).digest());}}}
hashDirectory(target);
const revision=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'});
const dirty=spawnSync('git',['status','--porcelain','--untracked-files=normal'],{cwd:root,encoding:'utf8'});
const evidence={gitHead:revision.status===0?revision.stdout.trim():null,gitDirty:dirty.status===0?!!dirty.stdout.trim():null,sourceSha256:digest.digest('hex'),sourceCopy:target,packageManager:pinned,viewport:{width:390,height:844},startedAt:new Date().toISOString(),steps:[],status:'running'};
const saveEvidence=()=>writeFileSync(path.join(target,'mobile-gate-evidence.json'),JSON.stringify(evidence,null,2)+'\n');
saveEvidence();
function launch(cmd,args){
 write('\n> '+cmd+' '+args.join(' ')+'\n');
 const child=spawn(cmd,args,{cwd:target,env,shell:process.platform==='win32'&&cmd==='npx',detached:ci&&process.platform!=='win32',stdio:['inherit','pipe','pipe']});
 for(const stream of [child.stdout,child.stderr])stream.on('data',b=>write(b.toString()));
 const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',(code,signal)=>code===0?resolve():reject(Error(`Step failed: ${cmd} ${args.join(' ')} (${code??signal})`)));});
 return {child,done};
}
function terminate(child,force=false){if(!child.pid)return;try{if(process.platform==='win32'){spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'});}else if(ci)process.kill(-child.pid,force?'SIGKILL':'SIGTERM');else child.kill(force?'SIGKILL':'SIGTERM');}catch{/* already exited */}}
async function stop(job){if(!job)return;terminate(job.child);let timer;try{await Promise.race([job.done.catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,3000);})]);}finally{clearTimeout(timer);if(job.child.exitCode===null||ci)terminate(job.child,true);}}
async function runStep(name,cmd,args,timeoutMs){
 const step={name,status:'running',startedAt:new Date().toISOString()};evidence.steps.push(step);saveEvidence();
 const job=launch(cmd,args);let timer;
 try{await Promise.race([job.done,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(`${name} timed out after ${timeoutMs/1000}s`)),timeoutMs);})]);step.status='passed';}
 catch(error){step.status='failed';step.error=error.message;await stop(job);throw error;}
 finally{clearTimeout(timer);step.finishedAt=new Date().toISOString();saveEvidence();}
}
let server;
let stoppingServer=false;
try{
 write('\n=== ADP Mobile source verification ===\nSource copy: '+target+'\nSource SHA-256: '+evidence.sourceSha256+'\n');
 const pnpm=(name,args,timeout)=>runStep(name,'npx',['--yes',pinned,...args],timeout);
 await pnpm('locked install',['install','--frozen-lockfile'],600000);
 await pnpm('TypeScript',['exec','tsc','--noEmit'],180000);
 const tests=readdirSync(path.join(target,'tests')).filter(n=>n.endsWith('.test.mjs')).sort().map(n=>'tests/'+n);
 await runStep('regressions',process.execPath,['--test','--test-concurrency=1',...tests],300000);
 await pnpm('build',['run','build'],600000);
 write('\nPASS: locked install, type check, regression tests and build.\nThe following dev server uses only the local configuration.\n');
 const checkPort=createServer();await new Promise((resolve,reject)=>{checkPort.once('error',()=>reject(Error('Port 5173 is already in use. Close the previous ADP server first.')));checkPort.listen(5173,'127.0.0.1',()=>checkPort.close(resolve));});
 server=launch('npx',['--yes',pinned,'run','dev','--host','127.0.0.1']);
 // Attach a handler immediately; a failed server must not cause an unhandled rejection.
 server.done.catch(e=>{if(!stoppingServer)write('\nServer stopped: '+e.message+'\n');});
 if(capture){
   await runStep('mobile browser capture',process.execPath,['local-preview/screenshots.mjs','--source'],900000);
   if(existsSync(path.join(target,'local-preview/cardio-acceptance.mjs')))await runStep('cardio browser acceptance',process.execPath,['local-preview/cardio-acceptance.mjs'],420000);
   evidence.status='passed';saveEvidence();
   write('\nPASS: mobile capture and interaction suite. Review screenshots in '+target+'\n');
 }else {evidence.status='build-passed-browser-not-run';saveEvidence();}
 if(!ci)await server.done;
}catch(error){evidence.status='failed';evidence.error=error.message;write('\nBLOCKED: '+error.message+'\nNo deployment attempted. See '+log+'\n');process.exitCode=1;}
finally{stoppingServer=true;await stop(server);evidence.finishedAt=new Date().toISOString();saveEvidence();}
