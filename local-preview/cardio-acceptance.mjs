// Real browser acceptance for the isolated cardio workflow (no production sign-in).
import {spawn} from 'node:child_process';
import {access, mkdir, mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
const port=Number(process.env.ADP_PREVIEW_PORT||5173);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid ADP_PREVIEW_PORT');
const origin=`http://127.0.0.1:${port}`;
const health=await fetch(origin+'/api/fitness',{signal:AbortSignal.timeout(10000)}).then(r=>{if(!r.ok)throw Error('Health check failed');return r.json();});
if(health.configured!==false||health.user!==null)throw Error('Use a disconnected sample workspace only');
let browser=process.env.ADP_BROWSER;
if(!browser){for(const dir of [process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean)){for(const suffix of ['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe']){const candidate=path.join(dir,suffix);if(await access(candidate).then(()=>true,()=>false)){browser=candidate;break;}}if(browser)break;}}
if(!browser&&process.platform==='linux'){for(const candidate of ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'])if(await access(candidate).then(()=>true,()=>false)){browser=candidate;break;}}
if(!browser)throw Error('Set ADP_BROWSER to Chrome or Chromium');
const profile=await mkdtemp(path.join(tmpdir(),'adp-cardio-'));
const output=path.resolve('screenshots','cardio-'+new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(output,{recursive:true});
const report={figma:'19:1606',viewport:{width:390,height:844},checks:[],status:'running'};
const child=spawn(browser,['--headless','--disable-extensions','--no-first-run','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let startupError,ws;child.on('error',e=>{startupError=e;});
try{
 let debugPort;for(let i=0;i<150&&!debugPort;i++){if(startupError)throw startupError;if(child.exitCode!==null)throw Error('Browser exited before CDP startup');try{debugPort=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{await delay(100);}}
 if(!debugPort)throw Error('CDP startup timed out');
 const targets=await fetch(`http://127.0.0.1:${debugPort}/json/list`,{signal:AbortSignal.timeout(5000)}).then(r=>r.json());ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('CDP connection timeout')),10000);ws.onopen=()=>{clearTimeout(timer);resolve();};ws.onerror=()=>{clearTimeout(timer);reject(Error('CDP connection failed'));};});
 let serial=0;const pending=new Map();ws.onmessage=({data})=>{const response=JSON.parse(data);pending.get(response.id)?.(response);};
 async function command(method,params={}){return new Promise((resolve,reject)=>{const id=++serial;const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'));},30000);pending.set(id,m=>{clearTimeout(timer);pending.delete(id);m.error?reject(Error(m.error.message)):resolve(m.result);});ws.send(JSON.stringify({id,method,params}));});}
 async function evaluate(expression){const result=await command('Runtime.evaluate',{expression,returnByValue:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.text);return result.result.value;}
 async function wait(expression){const deadline=Date.now()+60000;while(Date.now()<deadline){if(await evaluate(expression))return;await delay(200);}throw Error('Condition not met: '+expression);}
 const main='document.querySelector(\'main[data-figma-node="19:1606"]\')';
 const ready=()=>wait(`!!${main}&&!!document.querySelector('.one-preview-banner')`);
 async function click(label,root=main){await wait(`(()=>{const b=[...(${root}?.querySelectorAll('button')||[])].find(e=>!e.disabled&&e.getClientRects().length&&e.textContent.trim()===${JSON.stringify(label)});if(!b)return false;b.click();return true})()`);}
 async function setField(label,value){await wait(`(()=>{const e=${main}?.querySelector('[aria-label='+JSON.stringify(${JSON.stringify(label)})+']');if(!e)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value===${JSON.stringify(value)}})()`);}
 async function capture(name){await evaluate('window.scrollTo(0,0);true');await delay(250);const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(output,name+'.png'),Buffer.from(shot.data,'base64'));}
 async function step(name,fn){try{await fn();report.checks.push({name,status:'passed'});}catch(e){report.checks.push({name,status:'failed',error:e.message});throw e;}}
 const historyCount=()=>evaluate(`(${main}?.querySelectorAll('section:last-child button')||[]).length`);
 async function editRow(minutes){await wait(`(()=>{const b=[...(${main}?.querySelectorAll('section:last-child button')||[])].find(e=>e.textContent.includes(${JSON.stringify(minutes+' min')}));if(!b)return false;b.click();return true})()`);await wait(`${main}?.querySelector('h1')?.textContent==='Edit cardio session'`);}
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
 await command('Page.navigate',{url:origin+'/#training'});
 await step('Open cardio through the visible Training control',async()=>{await wait(`!!document.querySelector('[data-screen="training"] .fm-training')`);await wait(`(()=>{const b=[...document.querySelectorAll('.fm-training button')].find(e=>e.textContent.includes('Cardio')&&e.getClientRects().length);if(!b)return false;b.click();return true})()`);await ready();assert.equal(await evaluate('innerWidth'),390);assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));await capture('cardio-empty-draft');});
 const baseline=await historyCount();
 await step('Reject missing duration and preserve the empty draft',async()=>{await click('Save cardio session');await wait(`${main}?.querySelector('[role=alert]')?.textContent.includes('Duration')`);assert.equal(await historyCount(),baseline);});
 await step('Create a cardio session',async()=>{await setField('Duration','37');await setField('Speed','4.25');await click('Save cardio session');await wait(`${main}?.querySelector('[role=status]')?.textContent==='Cardio session saved'`);assert.equal(await historyCount(),baseline+1);await capture('cardio-saved');});
 await step('Cancel edit without persisting it',async()=>{await editRow(37);await setField('Duration','38');await click('Cancel');await wait(`${main}?.querySelector('h1')?.textContent==='Treadmill cardio'`);await editRow(37);assert.equal(await evaluate(`${main}?.querySelector('[aria-label=Duration]')?.value`),'37');});
 await step('Update the same record without duplication',async()=>{await setField('Duration','39');await click('Save changes');await wait(`${main}?.querySelector('[role=status]')?.textContent==='Cardio session updated'`);assert.equal(await historyCount(),baseline+1);});
 await step('Reload and verify the updated session remains',async()=>{await command('Page.reload');await ready();assert.equal(await historyCount(),baseline+1);await editRow(39);assert.equal(await evaluate(`${main}?.querySelector('[aria-label=Duration]')?.value`),'39');await capture('cardio-edit-reloaded');});
 report.status='passed';
}catch(e){report.status='failed';report.error=e.message;process.exitCode=1;console.error(e.message);}
finally{await writeFile(path.join(output,'cardio-acceptance.json'),JSON.stringify(report,null,2)+'\n');ws?.close();child.kill();await new Promise(resolve=>{if(child.exitCode!==null||startupError)resolve();else{child.once('exit',resolve);setTimeout(resolve,2000);}});await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});console.log('Cardio acceptance evidence: '+output);}
