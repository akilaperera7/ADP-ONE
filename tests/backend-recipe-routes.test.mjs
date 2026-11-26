// Run after pinned dependency installation. No provider calls or production data.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
import {mkdirSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
const folder='.sites-runtime/backend-recipe-tests';mkdirSync(folder,{recursive:true});writeFileSync(folder+'/package.json','{"type":"commonjs"}');
for(const name of ['model','sample','validation','repository','academics','winter-exams','nutrition-logs'])writeFileSync(folder+'/'+name+'.js',ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
writeFileSync(folder+'/server-auth.js','exports.authConfig=()=>({url:"https://example.invalid",key:"synthetic"})');
const require=createRequire(import.meta.url);const {saveRecord,loadState}=require('../'+folder+'/repository.js');const {saveNutritionLog}=require('../'+folder+'/nutrition-logs.js');
const sql=new DatabaseSync(':memory:');for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
class Statement {constructor(query,values=[]){this.query=query;this.values=values;}bind(...values){return new Statement(this.query,values);}async first(){return sql.prepare(this.query).get(...this.values)||null;}async all(){return {results:sql.prepare(this.query).all(...this.values)};}async run(){const s=sql.prepare(this.query);if(/^SELECT/.test(this.query))return {results:s.all(...this.values),meta:{changes:0}};return {results:[],meta:{changes:Number(s.run(...this.values).changes)}};}}
const db={prepare:s=>new Statement(s),batch:async statements=>{sql.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const a='owner-a',b='owner-b',food={id:'food',name:'Food',brand:'',unit:'g',servingSize:100,source:'fixture',confidence:'Verified',calories:200,protein:10,carbs:20,fat:5,fiber:2,sugar:null,sodium:0};
const recipe={id:'recipe',name:'Recipe',notes:'',portions:2,ingredients:[{id:'i',foodId:food.id,quantity:100}]};
const entry={id:'legacy',date:'2026-11-26',meal:'Lunch',recipeId:recipe.id,foodId:null,quantity:1};const uuid='f846f58c-b1bf-4f99-b700-21495ba5e7a3';
await saveRecord(db,a,'foods',food);await saveRecord(db,a,'recipes',recipe);
const auth={user:{id:a,email:'a@example.invalid'},accessToken:'synthetic',cookies:[]};let remote, writes=0;
globalThis.fetch=async(url,opts)=>{assert.equal(new URL(url).origin,'https://example.invalid');assert.equal(new URL(url).searchParams.get('user_id'),'eq.'+a);if(opts.method==='GET')return new Response(JSON.stringify(remote?[remote]:[]));writes++;const body=JSON.parse(opts.body);remote={...body,id:uuid};return new Response(JSON.stringify([remote]));};
// Persist deliberately corrupt historical recipe rows to test validation at log time, not recipe save time.
for(const corrupt of [()=>sql.prepare('UPDATE recipes SET portions=0 WHERE owner_id=?').run(a),()=>sql.prepare('UPDATE recipe_ingredients SET quantity=-1 WHERE owner_id=?').run(a),()=>{sql.exec('PRAGMA foreign_keys=OFF');sql.prepare('UPDATE recipe_ingredients SET food_id=? WHERE owner_id=?').run('missing',a);},()=>sql.prepare('DELETE FROM recipe_ingredients WHERE owner_id=?').run(a)]){
 corrupt();await assert.rejects(saveRecord(db,a,'entries',entry),e=>e.status===400);await assert.rejects(saveNutritionLog(auth,{...entry,id:uuid},await loadState(db,a)),e=>e.status===400);assert.equal(writes,0);assert.equal((await loadState(db,a)).entries.length,0);await saveRecord(db,a,'recipes',recipe);sql.exec('PRAGMA foreign_keys=ON');
}
await assert.rejects(saveRecord(db,b,'entries',entry),/Recipe not found/);
for(const quantity of [0,-1,NaN,Infinity,10001]){await assert.rejects(saveRecord(db,a,'entries',{...entry,quantity}));await assert.rejects(saveNutritionLog(auth,{...entry,id:uuid,quantity},await loadState(db,a)));}assert.equal(writes,0);
const legacy=await saveRecord(db,a,'entries',entry);const saved=await saveNutritionLog(auth,{...entry,id:uuid},await loadState(db,a));assert.equal(legacy.calories,100);assert.equal(saved.calories,100);
await saveRecord(db,a,'foods',{...food,calories:900});await saveRecord(db,a,'recipes',{...recipe,portions:1});
assert.equal((await loadState(db,a)).entries[0].calories,100);
const scaled=await saveRecord(db,a,'entries',{...entry,quantity:2});assert.equal(scaled.calories,200);
const scaledRemote=await saveNutritionLog(auth,{...entry,id:uuid,quantity:2},await loadState(db,a));assert.equal(scaledRemote.calories,200);
await sql.prepare('DELETE FROM recipes WHERE owner_id=?').run(a); // old snapshots need no current recipe
assert.equal((await saveRecord(db,a,'entries',{...entry,quantity:3})).calories,300);
assert.equal((await saveNutritionLog(auth,{...entry,id:uuid,quantity:3},await loadState(db,a))).calories,300);
sql.close();rmSync(folder,{recursive:true,force:true});console.log('PASS actual D1 saveRecord and mocked Supabase saveNutritionLog: invalid recipe rejection and historical snapshots');
