// Capture only real disconnected-sample application screens and produce a versioned Markdown gallery.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function git(...args){
 const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});
 if(r.status!==0)throw Error('git '+args.join(' ')+': '+(r.stderr||r.error?.message||'failed'));
 return r.stdout.trim();
}
const branch=git('branch','--show-current');
if(branch!=='fix/settings-refinement')throw Error('Switch to fix/settings-refinement before capturing.');
const head=git('rev-parse','HEAD');
if(git('status','--porcelain','--untracked-files=no'))throw Error('Commit or review tracked local changes before capturing.');
const log=readFileSync(path.join(root,'Mobile-Source-Verification.log'),'utf8');
const copies=[...log.matchAll(/^Source copy: (.+)$/gm)];
if(!copies.length)throw Error('Run Verify-And-Start-Mobile.cmd first.');
const sourceCopy=path.resolve(copies.at(-1)[1].trim());
if(path.dirname(sourceCopy)!==path.dirname(root)||!path.basename(sourceCopy).startsWith('ADP-One-mobile-source-'))throw Error('Unexpected source-copy location.');
const evidence=JSON.parse(readFileSync(path.join(sourceCopy,'mobile-gate-evidence.json'),'utf8'));
const revision=evidence.gitHead;
if(!/^[0-9a-f]{40}$/.test(revision||'')||! /^[0-9a-f]{64}$/.test(evidence.sourceSha256||''))throw Error('Missing source revision/hash.');
if(!['build-passed-browser-not-run','passed'].includes(evidence.status)||!['locked install','TypeScript','regressions','build'].every(name=>evidence.steps?.some(s=>s.name===name&&s.status==='passed')))throw Error('The most recent source verification did not pass. Start the verified preview first.');
if(evidence.finishedAt)throw Error('The verified preview has stopped. Start Verify-And-Start-Mobile.cmd and keep it running.');
if(revision!==head){
 const changed=git('diff','--name-only',revision,head).split('\n').filter(Boolean);
 const documentationOnly=p=>p==='README.md'||p==='AGENT-MINUTES.md'||p==='.gitignore'||p==='local-preview/screenshots.mjs'||p==='scripts/capture-mobile-gallery.mjs'||p==='Capture-Mobile-Gallery.cmd'||p.startsWith('docs/recovery/');
 if(changed.some(p=>!documentationOnly(p)))throw Error('Running source is older than the current application. Restart the verified preview from the latest checkout.');
}
const screenshotRoot=path.join(root,'screenshots');mkdirSync(screenshotRoot,{recursive:true});
const previous=new Set(readdirSync(screenshotRoot));
const capture=spawnSync(process.execPath,['local-preview/screenshots.mjs','--source','--gallery'],{cwd:root,env:{...process.env,ADP_PREVIEW_PORT:'5173'},stdio:'inherit'});
const folders=readdirSync(screenshotRoot).filter(f=>!previous.has(f)&&existsSync(path.join(screenshotRoot,f,'capture-report.json')));
if(folders.length!==1)throw Error('No unique fresh capture report. No gallery was updated.');
const folder=path.join(screenshotRoot,folders[0]);
const results=JSON.parse(readFileSync(path.join(folder,'capture-report.json'),'utf8'));
const order=['home','academics','financials','training','calendar-Day','calendar-Week','calendar-Month','nutrition','my-tasks','settings','notifications','progress','settings-preferences','settings-layout','settings-app-layout','settings-training','settings-nutrition','settings-targets','settings-integrations','settings-units','settings-account','settings-data','settings-privacy','settings-quote','settings-notification-timing','academic-courses','course-overview','course-topics','course-notes','course-resources','academic-exams','academic-study','academic-tasks','finance-budgets','finance-recurring','finance-savings-section','finance-debt-section','finance-ledger','finance-insights','nutrition-diary','nutrition-library','nutrition-recipes','nutrition-micronutrients','body-weight','cardio','my-tasks-habit-details','my-tasks-analytics'];
const images=order.flatMap(route=>{const item=results.find(r=>r.route===route&&r.status==='captured'&&r.width===390&&r.height===844);return item?[item]:[];});
if(!images.length)throw Error('No actual 390×844 screenshots captured.');
const versionDir='evidence/mobile/'+revision.slice(0,12)+'-'+evidence.sourceSha256.slice(0,8);
const docs=path.join(root,'docs','recovery'),target=path.join(docs,versionDir);
mkdirSync(target,{recursive:true});
const report=[];
for(const item of images){
 const name=item.filename;
 if(typeof name!=='string'||!/^390x844-[a-z0-9-]+\.png$/i.test(name))throw Error('Unexpected screenshot filename.');
 const image=readFileSync(path.join(folder,name));
 if(image.length<24||image.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||image.readUInt32BE(16)!==390||image.readUInt32BE(20)!==844)throw Error('Screenshot is not a valid 390×844 PNG: '+name);
 copyFileSync(path.join(folder,name),path.join(target,name));
 report.push({route:item.route,filename:name,metrics:item.metrics||null});
}
const failed=results.filter(r=>r.status==='failed');
const metadata={revision,sourceSha256:evidence.sourceSha256,sourceCheckoutDirty:evidence.gitDirty,captureToolRevision:head,capturedAt:new Date().toISOString(),viewport:{width:390,height:844},sampleWorkspace:true,captureExitCode:capture.status,failed:failed.map(r=>({route:r.route,width:r.width,error:r.error})),images:report};
writeFileSync(path.join(target,'capture-metadata.json'),JSON.stringify(metadata,null,2)+'\n');
const names={home:'Home',academics:'Academics',financials:'Financials',training:'Training','calendar-Day':'Calendar · Day','calendar-Week':'Calendar · Week','calendar-Month':'Calendar · Month',nutrition:'Nutrition','my-tasks':'Tasks & habits',settings:'Settings',notifications:'Notifications',progress:'Training progress','settings-preferences':'Appearance','settings-targets':'Goals & units'};
const lines=['# ADP One — Actual mobile screenshots','','Actual running application, disconnected sample workspace. Not Figma mockups or production user records.','','- Application checkout: ['+revision.slice(0,12)+'](https://github.com/akilaperera7/ADP-ONE/commit/'+revision+')','- Source snapshot SHA-256: '+evidence.sourceSha256,'- Checkout reported dirty: '+String(evidence.gitDirty)+(evidence.gitDirty===true?' (not certified as a pristine commit; snapshot hash identifies the copied source)':''),'- Captured: '+metadata.capturedAt,'- Viewport: 390 × 844 CSS pixels (desktop Chromium emulation; not physical iPhone Safari)','- Captures: '+images.length+'; reported capture failures: '+failed.length,'- Capture status: '+(capture.status===0?'completed':'partial / failed checks — see metadata'),'- [Capture metadata]('+versionDir+'/capture-metadata.json)','','These captures do not imply Figma acceptance or full interaction-test success.',''];
for(let i=0;i<report.length;i+=3){
 const row=report.slice(i,i+3);
 lines.push('| '+row.map(r=>names[r.route]||r.route).join(' | ')+' |','| '+row.map(()=>':---:').join(' | ')+' |','| '+row.map(r=>'<img src="'+versionDir+'/'+r.filename+'" width="220" alt="'+(names[r.route]||r.route)+'">').join(' | ')+' |','');
}
writeFileSync(path.join(docs,'MOBILE-SCREENSHOTS.md'),lines.join('\n')+'\n');
console.log('Gallery written: docs/recovery/MOBILE-SCREENSHOTS.md');
console.log('Versioned captures: docs/recovery/'+versionDir);
console.log('Review the images before committing. No Git commit or push was performed.');
if(capture.status!==0)process.exitCode=1;
