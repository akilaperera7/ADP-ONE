import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const js=ts.transpileModule(readFileSync('lib/fitness/push-support.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {pushSupport,canEnablePush}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const env={secure:true,ios:true,installed:true,serviceWorker:true,pushManager:true,notification:true,permission:'default'};
test('insecure context takes precedence over all other conditions',()=>{
 assert.equal(pushSupport({...env,secure:false,installed:false}),'https-required');
});
test('iOS Safari explains Home Screen installation even without push APIs',()=>{
 assert.equal(pushSupport({...env,installed:false,pushManager:false,notification:false}),'install-required');
});
test('installed app must actually expose each required API',()=>{
 for(const key of ['serviceWorker','pushManager','notification'])assert.equal(pushSupport({...env,[key]:false}),'unsupported');
});
test('permission changes are represented without claiming delivery',()=>{
 assert.deepEqual(['default','denied','granted'].map(permission=>pushSupport({...env,permission})),['default','denied','granted']);
});
test('desktop browsers do not require installation',()=>{
 assert.equal(pushSupport({...env,ios:false,installed:false}),'default');
});
test('only supported permission states with backend and public key allow enabling',()=>{
 for(const status of ['https-required','install-required','unsupported','denied','checking','error'])assert.equal(canEnablePush(status,true,true),false);
 for(const status of ['default','granted']){
  assert.equal(canEnablePush(status,true,true),true);
  assert.equal(canEnablePush(status,false,true),false);
  assert.equal(canEnablePush(status,true,false),false);
 }
});
