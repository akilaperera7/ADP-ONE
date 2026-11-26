import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const folder=mkdtempSync(join(tmpdir(),'adp-calendar-'));
writeFileSync(join(folder,'package.json'),' {"type":"commonjs"}');
for(const name of ['model','sample','academics','winter-exams','reminders','calendar'])writeFileSync(join(folder,name+'.js'),ts.transpileModule(readFileSync('lib/fitness/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const require=createRequire(join(folder,'test.cjs'));
const {calendarDraftError,changeEventDate,overlappingEvents,moveCalendarEvent,layoutDay,calendarEventOnDate}=require('./calendar.js');
const {occurrenceBounds,reminderCandidates,defaultReminderPreferences,applyReceipts}=require('./reminders.js');
const {emptyState}=require('./sample.js');
rmSync(folder,{recursive:true,force:true});
const event={id:'a',title:'Lab',subject:'Control',date:'2026-11-26',startTime:'09:00',endTime:'10:00',repeat:'weekly',repeatUntil:'2026-12-10',kind:'Lab',notes:''};
test('valid weekly series and shifted end date',()=>{assert.equal(calendarDraftError(event,'Europe/Rome'),null);const moved=changeEventDate(event,'2026-11-27');assert.equal(moved.repeatUntil,'2026-12-11');assert.equal(moved.endDate,'2026-11-27');assert.equal(moveCalendarEvent(event,'2026-12-03','2026-12-04').repeatUntil,'2026-12-11');});
test('invalid dates, empty titles and self-overlapping series',()=>{for(const patch of [{date:'2026-02-30'},{title:' '},{endDate:'2026-12-03'},{repeatUntil:'2026-11-25'},{startTime:'24:00'}])assert.ok(calendarDraftError({...event,...patch},'Europe/Rome'));});
test('DST gap and midnight',()=>{assert.ok(calendarDraftError({...event,date:'2027-03-28',repeat:'none',startTime:'02:30',endTime:'04:00'},'Europe/Rome'));assert.equal(calendarDraftError({...event,endTime:'24:00'},'Europe/Rome'),null);});
test('weekly collisions respect final date and touching endpoints',()=>{const other={...event,id:'b',repeat:'none',date:'2026-12-10'};assert.equal(overlappingEvents(event,[other]).length,1);assert.equal(overlappingEvents(event,[{...other,date:'2026-12-17'}]).length,0);assert.equal(overlappingEvents(event,[{...other,startTime:'10:00',endTime:'11:00'}]).length,0);});

const zone='Europe/Rome';
const weekly={...event,date:'2027-03-21',startTime:'02:30',endTime:'03:30',repeatUntil:''};
test('indefinite weekly recurrence skips future nonexistent endpoints and resumes',()=>{
 assert.equal(calendarDraftError(weekly,zone),null);
 for(const date of ['2027-03-28','2028-03-26']){assert.equal(occurrenceBounds(weekly,date,zone),null);assert.equal(calendarEventOnDate(weekly,date,zone),false);assert.deepEqual(layoutDay([weekly],date,zone),[]);}
 assert.equal(calendarEventOnDate(weekly,'2027-04-04',zone),true);
 assert.equal(occurrenceBounds(weekly,'2027-04-04',zone).start,Date.parse('2027-04-04T00:30:00Z'));
 const state=emptyState();state.targets.timezone=zone;state.studyEvents=[weekly];assert.equal(reminderCandidates(state,defaultReminderPreferences,Date.parse('2027-03-28T00:00:00Z')).some(n=>n.id.includes('2027-03-28')),false);
});
test('autumn ambiguity uses earlier instant; recurrence retains local time',()=>{
 const bounds=occurrenceBounds(weekly,'2027-10-31',zone);assert.equal(bounds.start,Date.parse('2027-10-31T00:30:00Z'));assert.equal(bounds.end,Date.parse('2027-10-31T02:30:00Z'));
 assert.equal(occurrenceBounds(weekly,'2027-11-07',zone).start,Date.parse('2027-11-07T01:30:00Z'));
 assert.equal(calendarEventOnDate({...weekly,repeatUntil:'2027-10-24'},'2027-10-31',zone),false);
});
test('cross-midnight occurrence skipped if end is in DST gap; valid night uses correct day segments',()=>{
 const night={...weekly,date:'2027-03-20',endDate:'2027-03-21',startTime:'23:00',endTime:'02:30'};
 assert.equal(calendarEventOnDate(night,'2027-03-27',zone),false);assert.equal(calendarEventOnDate(night,'2027-03-28',zone),false);
 const state=emptyState();state.targets.timezone=zone;state.studyEvents=[night];assert.equal(reminderCandidates(state,defaultReminderPreferences,Date.parse('2027-03-27T12:00:00Z')).some(n=>n.id.includes('2027-03-27')),false);
 assert.equal(layoutDay([night],'2027-04-03',zone)[0].event.endTime,'24:00');assert.equal(layoutDay([night],'2027-04-04',zone)[0].event.startTime,'00:00');
});
test('snoozed occurrence reappears with action ID and expires without reappearance',()=>{
 const n={id:'event:test',source:'test',title:'Synthetic',body:'',url:'/#calendar',at:100,expires:2000,category:'Schedule'};
 const receipt={id:n.id,read:0,dismissed:0,snoozed_until:1000};assert.equal(applyReceipts([n],[receipt],999).length,0);const active=applyReceipts([n],[receipt],1000)[0];assert.equal(active.receiptId,n.id);assert.equal(active.id,'event:test:snooze:1000');assert.equal(applyReceipts([n],[{...receipt,snoozed_until:2000}],2000).length,0);
});
