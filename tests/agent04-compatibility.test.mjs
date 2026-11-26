import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {parseCourseDocument,setTopicProgress,upsertCourseNote}=await load('lib/fitness/preview-documents.ts');
const {upsertTransaction,applyGoalContribution,markRecurringPaid}=await load('lib/fitness/finance-workflows.ts');
const {hasUnsavedNotes,allowCourseLeave,createCourseNavigationGuard,registerCourseNavigationGuard,guardCourseHashChange,guardCourseNavigation}=await load('lib/fitness/course-navigation.ts');
const {weeklyCourseGoals}=await load('lib/fitness/weekly-course-goals.ts');
const {DOCUMENT_WRITE_HEADERS,supportsDocumentWrite,documentVersionError}=await load('lib/fitness/document-write-version.ts');
const {COURSE_INSERT_SQL,COURSE_UPDATE_SQL,FINANCE_INSERT_SQL,FINANCE_UPDATE_SQL}=await load('lib/fitness/document-write-sql.ts');
const finance=()=>JSON.parse(readFileSync('tests/fixtures/agent04/legacy-finance.json','utf8'));
const course=()=>JSON.parse(readFileSync('tests/fixtures/agent04/legacy-course.json','utf8'));
const modernFinance=()=>{const f=finance();return {...f,categoryBudgets:[{id:'budget-new',category:'Rent',limit:35000,alertPercent:90}],recurring:f.recurring.map(r=>({...r,anchorDay:31})),goals:f.goals.map(g=>g.kind==='Goal'?{...g,targetDate:'2027-06-01',linkedAccountId:'reserve-legacy'}:{...g,scheduledPayment:5000})};};
const modernCourse=()=>{const c=course();return {...setTopicProgress(c,'topic-legacy-b',45),credits:6,weeklyGoalMinutes:180,titledNotes:[{id:'note-new',title:'Practice',body:'New notes'}],resources:c.resources.map(r=>({...r,category:'Lecture material'}))};};
test('legacy finance: adding budget/goal/anchor fields and editing a transaction preserves all unrelated records and optional fields',()=>{
 const legacy=finance(),next=modernFinance();assert.deepEqual(next.accounts,legacy.accounts);assert.deepEqual(next.transactions,legacy.transactions);assert.deepEqual(next.goals.map(g=>g.id),legacy.goals.map(g=>g.id));assert.deepEqual(next.recurring.map(r=>r.id),legacy.recurring.map(r=>r.id));
 const tx=upsertTransaction(next,{...next.transactions[1],amount:16000},'transfer-legacy');assert.deepEqual(tx.transactions[0],legacy.transactions[0]);assert.deepEqual(tx.transactions[2],legacy.transactions[2]);assert.equal(tx.transactions[1].id,'transfer-legacy');assert.deepEqual(tx.categoryBudgets,next.categoryBudgets);assert.deepEqual(tx.accounts,next.accounts);assert.deepEqual(tx.recurring,next.recurring);assert.deepEqual(tx.goals,next.goals);
 const goal=applyGoalContribution(tx,'goal-legacy',500);assert.equal(goal.goals[0].linkedAccountId,'reserve-legacy');assert.equal(goal.goals[0].targetDate,'2027-06-01');assert.equal(goal.goals[1].scheduledPayment,5000);assert.deepEqual(goal.transactions,tx.transactions);
 const posted=markRecurringPaid(goal,'rent-legacy','2026-11-30','2026-11-30');assert.equal(posted.recurring[0].anchorDay,31);assert.equal(posted.recurring[0].nextDate,'2026-12-31');assert.deepEqual(posted.transactions.slice(0,3),tx.transactions);
});
test('legacy course: adding/editing new fields preserves original notes, topic IDs, link IDs and optional metadata',()=>{
 const original=course();assert.deepEqual(parseCourseDocument(original,original.subject),original);
 const next=modernCourse();assert.deepEqual(parseCourseDocument(next,next.subject),next);const edited=upsertCourseNote(next,{id:'replacement',title:'Practice 2',body:'Edited'},'note-new');assert.equal(edited.titledNotes[0].id,'note-new');assert.equal(edited.notes,original.notes);assert.deepEqual(edited.topics,next.topics);assert.deepEqual(edited.resources,next.resources);assert.equal(edited.credits,6);assert.equal(edited.weeklyGoalMinutes,180);assert.equal(edited.resources[0].id,original.resources[0].id);assert.deepEqual(parseCourseDocument(JSON.parse(JSON.stringify(edited)),original.subject),edited);
 const cleared={...edited,weeklyGoalMinutes:undefined};assert.equal(parseCourseDocument(JSON.parse(JSON.stringify(cleared)),original.subject).weeklyGoalMinutes,undefined);assert.equal(cleared.notes,original.notes);
});
// Actual existing SQL, using a synthetic obsolete-client payload (old known fields only).
// This isolates SQL behaviour, not old/new Zod or live HTTP middleware.
test('pre-merge route SQL rejects stale obsolete saves, but accepts current-revision obsolete payloads and loses new fields',()=>{
 const db=new DatabaseSync(':memory:');try{for(const m of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+m,'utf8'));const f=db.prepare('INSERT INTO finance_documents(owner_id,value,revision,updated_at) VALUES(?,?,?,?) ON CONFLICT(owner_id) DO UPDATE SET value=excluded.value,revision=excluded.revision,updated_at=excluded.updated_at WHERE finance_documents.revision=?'),c=db.prepare('INSERT INTO course_documents(owner_id,subject,value,revision) VALUES(?,?,?,?) ON CONFLICT(owner_id,subject) DO UPDATE SET value=excluded.value,revision=excluded.revision WHERE course_documents.revision=?');
 const newerF={...modernFinance(),revision:8},newerC={...modernCourse(),revision:6};f.run('owner',JSON.stringify(newerF),8,0,0);c.run('owner',newerC.subject,JSON.stringify(newerC),6,0);
 assert.equal(f.run('owner',JSON.stringify({...finance(),revision:8}),8,1,7).changes,0);assert.equal(c.run('owner',newerC.subject,JSON.stringify({...course(),revision:6}),6,5).changes,0);
 const beforeF=()=>JSON.parse(db.prepare('SELECT value FROM finance_documents WHERE owner_id=?').get('owner').value);const beforeC=()=>JSON.parse(db.prepare('SELECT value FROM course_documents WHERE owner_id=? AND subject=?').get('owner',newerC.subject).value);assert.deepEqual(beforeF(),newerF);assert.deepEqual(beforeC(),newerC);
 assert.equal(f.run('owner',JSON.stringify({...finance(),revision:9,budget:76000}),9,2,8).changes,1);assert.equal(c.run('owner',newerC.subject,JSON.stringify({...course(),revision:7,notes:'Edited by old client'}),7,6).changes,1);
 assert.equal(beforeF().categoryBudgets,undefined);assert.equal(beforeF().recurring[0].anchorDay,undefined);assert.equal(beforeC().titledNotes,undefined);assert.equal(beforeC().weeklyGoalMinutes,undefined);assert.equal(beforeC().topics[1].progress,undefined);
 }finally{db.close();}
});
test('version precondition rejects missing, obsolete and unknown future versions; current UI sends explicit v2',()=>{
 for(const headers of [{},{'X-ADP-Document-Version':'1'},{'X-ADP-Document-Version':'3'}])assert.equal(supportsDocumentWrite(new Headers(headers)),false);assert.equal(supportsDocumentWrite(new Headers(DOCUMENT_WRITE_HEADERS)),true);assert.equal(documentVersionError.requiredVersion,'2');
 for(const file of ['components/fitness/course-v2.tsx','components/fitness/finance-v2.tsx'])assert.match(readFileSync(file,'utf8'),/headers:\{\.\.\.DOCUMENT_WRITE_HEADERS/);
});
test('proposed merged course revision-zero create and revisioned update SQL: no missing-row insert, no stale write, preserve fields',()=>{
 const db=new DatabaseSync(':memory:');try{for(const m of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+m,'utf8'));
 const insert=db.prepare(COURSE_INSERT_SQL);const update=db.prepare(COURSE_UPDATE_SQL);
 const doc=modernCourse();const save=(owner,body,headers)=>{if(!supportsDocumentWrite(headers))return 428;const next={...body,revision:body.revision+1};const checked=parseCourseDocument(body,body.subject);if(!checked)return 400;const result=body.revision===0?insert.run(owner,body.subject,JSON.stringify(next)):update.run(JSON.stringify(next),next.revision,owner,body.subject,body.revision);return result.changes?200:409;};
 const current=new Headers(DOCUMENT_WRITE_HEADERS);assert.equal(save('owner',doc,current),409);assert.equal(save('owner',{...doc,revision:0},current),200);assert.equal(save('owner',{...doc,revision:0},current),409);assert.equal(save('owner',{...course(),revision:1},new Headers()),428);assert.equal(save('owner',{...doc,revision:1,weeklyGoalMinutes:240},current),200);assert.equal(save('owner',{...doc,revision:1},current),409);assert.equal(save('other',{...doc,revision:1},current),409);
 const saved=JSON.parse(db.prepare('SELECT value FROM course_documents WHERE owner_id=? AND subject=?').get('owner',doc.subject).value);assert.deepEqual(saved,{...doc,revision:2,weeklyGoalMinutes:240});
 }finally{db.close();}
});
test('note dirty detection, cancel, discard, save-in-flight and hash navigation',()=>{
 const note={id:'n',title:'Original',body:'Body'};assert.equal(hasUnsavedNotes('same','same',note,[note]),false);assert.equal(hasUnsavedNotes('changed','same',null),true);assert.equal(hasUnsavedNotes('same','same',{...note,body:'changed'},[note]),true);assert.equal(hasUnsavedNotes('same','same',{id:'new',title:'',body:''},[note]),false);
 let dirty=true,saving=false,accept=false,prompts=0,discards=0;const allow=()=>allowCourseLeave({dirty,saving},()=>{prompts++;return accept;},()=>{dirty=false;discards++;});const guard=createCourseNavigationGuard('#course?subject=A',allow);assert.equal(guard.check('#course?subject=A'),true);assert.equal(prompts,0);assert.equal(guard.check('#academics'),false);assert.equal(guard.acceptedHash,'#course?subject=A');assert.equal(discards,0);saving=true;assert.equal(guard.check('#academics'),false);assert.equal(prompts,1);saving=false;accept=true;assert.equal(guard.check('#academics'),true);assert.equal(discards,1);assert.equal(guard.check('#academics'),true);assert.equal(prompts,2);
 const previous=globalThis.window;const location={hash:'#home',pathname:'/app',search:''};globalThis.window={location,history:{state:null,replaceState:(_s,_t,url)=>{location.hash=url.slice(url.indexOf('#'));}}};const unregister=registerCourseNavigationGuard('#course?subject=A',()=>false);try{assert.equal(guardCourseNavigation('training'),false);assert.equal(guardCourseHashChange(),false);assert.equal(location.hash,'#course?subject=A');assert.equal(guardCourseHashChange(),true);}finally{unregister();if(previous===undefined)delete globalThis.window;else globalThis.window=previous;}
});
test('same weekly aggregate for Home/desktop/mobile: per-course caps, no goal, no cross-week credit',()=>{
 const docs=[{...course(),weeklyGoalMinutes:60},{...course(),subject:'B',weeklyGoalMinutes:120},{...course(),subject:'C',weeklyGoalMinutes:0}];const sessions=[{subject:docs[0].subject,date:'2026-11-23',seconds:7200},{subject:'B',date:'2026-11-26',seconds:1800},{subject:'C',date:'2026-11-24',seconds:3600},{subject:'B',date:'2026-11-22',seconds:7200},{subject:'B',date:'2026-11-27',seconds:3600}];assert.deepEqual(weeklyCourseGoals(docs,sessions,'2026-11-23','2026-11-26'),{actualSeconds:12600,targetSeconds:10800,creditedSeconds:5400,ratio:0.5});assert.equal(weeklyCourseGoals([],sessions,'2026-11-23','2026-11-26').ratio,0);
});

test('proposed merged finance version and revision gates preserve newer document and reject obsolete or stale writers',()=>{
 const db=new DatabaseSync(':memory:');try{for(const m of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+m,'utf8'));
 const insert=db.prepare(FINANCE_INSERT_SQL),update=db.prepare(FINANCE_UPDATE_SQL),current=new Headers(DOCUMENT_WRITE_HEADERS);const doc=modernFinance();
 const save=(owner,body,headers)=>{if(!supportsDocumentWrite(headers))return 428;const next={...body,revision:body.revision+1};const result=body.revision===0?insert.run(owner,JSON.stringify(next),0):update.run(JSON.stringify(next),next.revision,0,owner,body.revision);return result.changes?200:409;};
 assert.equal(save('owner',doc,current),409);assert.equal(save('owner',{...doc,revision:0},current),200);assert.equal(save('owner',{...finance(),revision:1},new Headers()),428);assert.equal(save('owner',{...doc,revision:1,budget:76000},current),200);assert.equal(save('owner',{...doc,revision:1},current),409);assert.equal(save('other',{...doc,revision:1},current),409);
 assert.deepEqual(JSON.parse(db.prepare('SELECT value FROM finance_documents WHERE owner_id=?').get('owner').value),{...doc,revision:2,budget:76000});
 }finally{db.close();}
});
