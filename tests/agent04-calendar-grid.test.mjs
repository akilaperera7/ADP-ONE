import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {default:ts}=await import(process.env.ADP_TYPESCRIPT_PATH?pathToFileURL(process.env.ADP_TYPESCRIPT_PATH).href:'typescript');
const source=readFileSync('lib/fitness/calendar-grid.ts','utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {calendarTargets,calendarBlockGeometry,calendarInitialScroll}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
for(const hourHeight of [37,60]){
 test('short adjacent events do not overlap at '+hourHeight+'px/hour',()=>{
  const a=calendarBlockGeometry(540,555,hourHeight),b=calendarBlockGeometry(555,570,hourHeight);
  assert.ok(Math.abs(a.top+a.height-b.top)<1e-8);
  assert.equal(a.height,hourHeight/4);
 });
 test('midnight boundary and move/resize previews at '+hourHeight+'px/hour',()=>{
  const full=calendarBlockGeometry(0,1440,hourHeight);
  assert.equal(full.top,0);assert.equal(full.height,24*hourHeight);
  const end=calendarBlockGeometry(1425,1440,hourHeight);
  assert.ok(Math.abs(end.top+end.height-24*hourHeight)<1e-8);
  const moved=calendarBlockGeometry(540,600,hourHeight,600);
  assert.equal(moved.top,10*hourHeight);assert.equal(moved.height,hourHeight);
  const resized=calendarBlockGeometry(540,600,hourHeight,undefined,570);
  assert.equal(resized.height,hourHeight/2);
 });
}
test('Calendar uses compact geometry and preserves the deep-link route',()=>{
 const source=readFileSync('components/fitness/career.tsx','utf8');
 const css=readFileSync('app/career-calendar.css','utf8');
 assert.ok(source.includes('...calendarBlockGeometry('));
 assert.ok(source.includes('compact-timed-event'));
 assert.ok(source.includes("location.hash.split('?')[0]"));
 assert.ok(css.includes('height:calc(24 * var(--planner-hour,37px))'));
 assert.ok(css.includes('padding:0 !important; gap:0; min-height:0 !important; border-width:0 !important;'));
});

for(const [hourHeight,allDayHeight,labelHeight] of [[37,16,12.1],[37,35,7],[60,32,10]]){
 test(`initial scroll leaves 06:00 fully below sticky header (${hourHeight}/${allDayHeight}/${labelHeight})`,()=>{
  const scroll=calendarInitialScroll(hourHeight,allDayHeight,labelHeight);
  const clearance=6*hourHeight+allDayHeight-scroll-labelHeight/2;
  assert.ok(clearance>=8 && clearance<9);
 });
}
test('Calendar uses measured label clearance for initial mobile scroll',()=>{
 const source=readFileSync('components/fitness/career.tsx','utf8');
 assert.ok(source.includes('mobile?calendarInitialScroll(hourHeight,allDayHeight,labelHeight)'));
 assert.ok(source.includes('.planner-hour-labels > span:nth-child(7)'));
});

test('Mobile 24-hour timeline overrides the legacy Day minimum height',()=>{
 const css=readFileSync('app/career-calendar.css','utf8');
 assert.match(css,/\.career-planner\.mobile-planner \.planner-time-body\s*\{[^}]*min-height:0 !important;/);
});

test('short, overlapping and midnight events share reachable non-overlapping targets without distorting blocks',()=>{
 const blocks=[{top:0,height:10},{top:10,height:10},{top:80,height:44},{top:124,height:44},{top:239,height:1}];
 const groups=calendarTargets(blocks,240);
 assert.deepEqual(groups.map(g=>[g.top,g.height,g.items.length]),[[0,44,2],[80,44,1],[124,44,1],[196,44,1]]);
 assert.equal(groups[0].items[0].height,10);
 assert.equal(groups.at(-1).items[0].top,239);
});
