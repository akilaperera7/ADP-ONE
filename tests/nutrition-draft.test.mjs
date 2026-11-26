import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchesNutritionSearch,recipeDraftError} from '../lib/fitness/nutrition-draft.ts';
test('search ignores accents, whitespace and token order',()=>{assert.equal(matchesNutritionSearch(['Crème','Brand'],' brand creme '),true);assert.equal(matchesNutritionSearch(['Rice'],'rice chicken'),false);assert.equal(matchesNutritionSearch(['Rice'],'  '),true);});
const recipe={name:'Soup',portions:2,ingredients:[{foodId:'a',quantity:100}]};
test('recipe validates referenced foods and amounts',()=>{assert.equal(recipeDraftError(recipe,[{id:'a'}]),null);assert.match(recipeDraftError(recipe,[]),/unavailable/);assert.match(recipeDraftError({...recipe,ingredients:[{foodId:'a',quantity:NaN}]},[{id:'a'}]),/amount/);});
test('recipe rejects invalid portions and empty ingredients',()=>{assert.match(recipeDraftError({...recipe,portions:0},[]),/portions/);assert.match(recipeDraftError({...recipe,ingredients:[]},[]),/ingredient/);});

const {logDraftError,NutritionSaveGate}=await import('../lib/fitness/nutrition-draft.ts');
test('new logs reject missing recipe ingredients, but preserve legacy diary snapshot editing',()=>{
 assert.match(logDraftError(1,false,undefined,recipe,[]),/unavailable/);
 assert.equal(logDraftError(1,true,undefined,undefined,[]),null);
 assert.equal(logDraftError(1,false,undefined,recipe,[{id:'a'}]),null);
 for(const quantity of [null,NaN,Infinity,0,.01,10001])assert.match(logDraftError(quantity,true,undefined,undefined,[]),/amount/);
});
test('duplicate saves are blocked synchronously; failed save can retry with same entry ID',async()=>{
 const gate=new NutritionSaveGate();let release;const ids=[];const id='synthetic-entry';
 const first=gate.run(()=>{ids.push(id);return new Promise(resolve=>{release=resolve});});
 assert.equal(gate.pending,true);assert.equal(await gate.run(async()=>{ids.push('duplicate');return true;}),'busy');
 release(false);assert.equal(await first,'failed');assert.equal(gate.pending,false);
 assert.equal(await gate.run(async()=>{ids.push(id);return true;}),'saved');assert.deepEqual(ids,[id,id]);
 assert.equal(await gate.run(async()=>{throw Error('offline')}),'failed');assert.equal(gate.pending,false);
});

test('lost response freezes first attempted diary request even when source or portion changes',async()=>{
 const {NutritionEntryAttempt}=await import('../lib/fitness/nutrition-draft.ts');
 const attempt=new NutritionEntryAttempt(),gate=new NutritionSaveGate();
 const original={id:'entry-a',recipeId:'recipe-a',foodId:null,quantity:1,meal:'Lunch',calories:200,micronutrients:{iron:2}};
 const server=new Map();let first=true;const requests=[];
 const send=async record=>{requests.push(structuredClone(record));server.set(record.id,structuredClone(record));if(first){first=false;throw Error('response lost after save');}return true;};
 assert.equal(await gate.run(()=>send(attempt.capture(original))),'failed');assert.equal(attempt.pending,true);
 original.micronutrients.iron=999;
 assert.equal(await gate.run(()=>send(attempt.capture({...original,id:'entry-b',recipeId:null,foodId:'food-b',quantity:9}))), 'saved');
 assert.deepEqual(requests[0],requests[1]);assert.equal(server.size,1);assert.equal(server.get('entry-a').micronutrients.iron,2);
 attempt.clear();assert.equal(attempt.pending,false);assert.equal(attempt.capture({...original,id:'entry-c'}).id,'entry-c');
});
