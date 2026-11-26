import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const dir=mkdtempSync(join(tmpdir(),'adp-nutrition-period-'));
try{
 writeFileSync(join(dir,'package.json'),' {"type":"commonjs"}');
 for(const name of ['model','nutrition-period'])writeFileSync(join(dir,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
 const {nutritionPeriod,summarizeNutritionPeriod,recordedNutrient}=createRequire(join(dir,'test.cjs'))('./nutrition-period.js');
 assert.deepEqual(nutritionPeriod('2026-11-24',7,''),{start:'2026-11-18',end:'2026-11-24',days:7});
 assert.equal(nutritionPeriod('2026-03-30','custom','2026-03-28').days,3);
 assert.equal(nutritionPeriod('2026-11-24','custom','2024-01-01').days,366);
 assert.equal(nutritionPeriod('2026-11-24','custom','2026-12-01').days,1);
 assert.equal(nutritionPeriod('2026-11-24','custom','2026-02-30').days,1);
 const base={calories:100,protein:10,carbs:10,fat:2,fiber:2,sugar:3,sodium:20,micronutrients:{iron:2}};
 const entries=[{...base,date:'2026-11-18'},{...base,date:'2026-11-24',sugar:null,fiberUnknown:true},{...base,date:'2026-11-25'},{...base,date:'2026-11-17'}];
 const s=summarizeNutritionPeriod(entries,nutritionPeriod('2026-11-24',7,''));
 assert.equal(s.total.calories,200);assert.equal(s.loggedDays,2);assert.equal(s.hasUnknownFiber,true);
 assert.deepEqual(recordedNutrient(s.entries,'sugar'),{value:3,partial:true});
 assert.deepEqual(recordedNutrient(s.entries,'sodium'),{value:40,partial:false});
 assert.deepEqual(recordedNutrient(s.entries,'iron'),{value:4,partial:false});
 assert.deepEqual(recordedNutrient(s.entries,'potassium'),{value:null,partial:false});
 assert.equal(summarizeNutritionPeriod(entries,nutritionPeriod('2026-11-24',1,'')).total.calories,100);
 console.log('PASS inclusive periods, date bounds, DST, coverage and partial nutrients');
}finally{rmSync(dir,{recursive:true,force:true});}
