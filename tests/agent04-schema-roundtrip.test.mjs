/** Requires pinned dependencies. Extracts the actual Zod declarations from the
 * source, rather than substituting a model of Zod or importing Cloudflare. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const {z}=await import('zod');
const extract=(path,names,result)=>{const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true);const declarations=source.statements.filter(n=>ts.isVariableStatement(n)&&n.declarationList.declarations.some(d=>names.includes(d.name.getText(source)))).map(n=>n.getText(source).replace(/^export /,''));assert.equal(declarations.length,2);const js=ts.transpileModule(declarations.join('\n'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;return new Function('z',js+'\nreturn '+result+';')(z);};
const financeSchema=extract('lib/fitness/finance.ts',['id','money','date','financeSchema'],'financeSchema');
const courseSchema=extract('app/api/courses/route.ts',['subjectSchema','schema'],'schema');
const fixture=name=>JSON.parse(readFileSync('tests/fixtures/agent04/'+name+'.json','utf8'));
test('actual finance Zod schema preserves legacy and new optional fields across save roundtrip',()=>{const f=fixture('legacy-finance');assert.deepEqual(financeSchema.parse(f),f);const next={...f,revision:8,categoryBudgets:[{id:'b',category:'Rent',limit:35000,alertPercent:90}],recurring:f.recurring.map(r=>({...r,anchorDay:31})),goals:f.goals.map(g=>g.kind==='Goal'?{...g,targetDate:'2027-06-01',linkedAccountId:'reserve-legacy'}:{...g,scheduledPayment:5000})};assert.deepEqual(financeSchema.parse(JSON.parse(JSON.stringify(next))),next);const edited={...next,budget:76000};assert.deepEqual(financeSchema.parse(edited),edited);assert.equal(financeSchema.safeParse({...next,goals:[{...next.goals[0],linkedAccountId:'foreign'}]}).success,false);});
test('actual course route Zod schema preserves all legacy/new fields and explicit goal clear',()=>{const c=fixture('legacy-course');assert.deepEqual(courseSchema.parse(c),c);const next={...c,revision:6,topics:c.topics.map((t,i)=>i===1?{...t,progress:45}:t),resources:c.resources.map(r=>({...r,category:'Lecture material'})),titledNotes:[{id:'n',title:'Practice',body:'New'}],credits:6,weeklyGoalMinutes:180};assert.deepEqual(courseSchema.parse(JSON.parse(JSON.stringify(next))),next);const cleared={...next};delete cleared.weeklyGoalMinutes;assert.deepEqual(courseSchema.parse(cleared),cleared);});
