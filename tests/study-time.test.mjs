import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const folder=mkdtempSync(join(tmpdir(),'adp-study-time-'));
try{
 writeFileSync(join(folder,'package.json'),' {"type":"commonjs"}');
 for(const name of ['model','academics','winter-exams','reminders','study-time'])writeFileSync(join(folder,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
 const require=createRequire(join(folder,'test.cjs'));
 const {studyWallTime,resolveStudySession}=require('./study-time.js');
 const now=Date.parse('2026-11-24T19:00:00Z');
 assert.equal(studyWallTime(now,'Europe/Rome'),'2026-11-24T20:00');
 assert.equal(studyWallTime(now,'America/New_York'),'2026-11-24T14:00');
 const valid=resolveStudySession('2026-11-24T19:00',25,'Europe/Rome',now);
 assert.deepEqual(valid,{ok:true,startedAt:Date.parse('2026-11-24T18:00Z'),finishedAt:Date.parse('2026-11-24T18:25Z'),seconds:1500,date:'2026-11-24'});
 assert.equal(resolveStudySession('2026-03-29T02:30',25,'Europe/Rome',now).ok,false);
 assert.equal(resolveStudySession('2026-02-30T09:00',25,'Europe/Rome',now).ok,false);
 assert.equal(resolveStudySession('2026-10-25T02:30',25,'Europe/Rome',now).startedAt,Date.parse('2026-10-25T00:30Z'));
 for(const m of [0,-1,1.5,721,NaN])assert.equal(resolveStudySession('2026-11-24T19:00',m,'Europe/Rome',now).ok,false);
 assert.equal(resolveStudySession('2026-11-24T19:50',25,'Europe/Rome',now).ok,false);
 assert.equal(resolveStudySession('2026-11-24T19:00',25,'Invalid/Zone',now).ok,false);
 console.log('PASS study session timezone, DST, invalid dates, duration and future-time validation');
}finally{rmSync(folder,{recursive:true,force:true});}
