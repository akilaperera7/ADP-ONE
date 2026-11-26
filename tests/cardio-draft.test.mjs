import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const js=ts.transpileModule(readFileSync('lib/fitness/cardio-draft.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {freshCardioDraft,editCardioDraft,cardioDraftRecord}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const today='2026-11-25';
test('new cardio log requires actual duration and does not invent optional metrics',()=>{
 const draft=freshCardioDraft('new',today);assert.ok(cardioDraftRecord(draft,today).error);
 assert.deepEqual(cardioDraftRecord({...draft,minutes:'30'},today).record,{id:'new',date:today,minutes:30,speed:null,incline:null,distance:null,calories:null});
});
test('reject impossible dates, future dates, invalid or out-of-range metrics',()=>{
 const draft={...freshCardioDraft('new',today),minutes:'30'};
 for(const change of [{date:'2026-02-30'},{date:'2026-11-26'},{minutes:'0'},{minutes:'1441'},{speed:'Infinity'},{incline:'101'},{distance:'-1'},{calories:'abc'}])assert.ok(cardioDraftRecord({...draft,...change},today).error,JSON.stringify(change));
});
test('edit preserves session identity and distinguishes zero from blank; discard does not mutate saved record',()=>{
 const saved={id:'old',date:'2026-11-24',minutes:20,speed:4.5,incline:0,distance:null,calories:100};
 const draft=editCardioDraft(saved);assert.equal(draft.incline,'0');assert.equal(draft.distance,'');
 const edited=cardioDraftRecord({...draft,minutes:'25',calories:''},today).record;
 assert.deepEqual(edited,{...saved,minutes:25,calories:null});assert.equal(saved.minutes,20);assert.equal(saved.calories,100);
 assert.deepEqual(cardioDraftRecord(editCardioDraft(saved),today).record,saved);
});
