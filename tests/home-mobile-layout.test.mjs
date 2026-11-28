import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('app/figma-mobile.css','utf8');
test('Home dynamic widgets retain narrow-screen containment rules',()=>{
 const scoped='.one-root[data-screen="home"] .fm-home ';
 for(const [selector,rule] of [['.fm-weight>span','min-width:0'],['.fm-weight>svg','max-width:42%'],['.fm-micros small','overflow-wrap:anywhere'],['.fm-context>button','flex:none']]){
  const start=css.lastIndexOf(scoped+selector+' {');
  assert.ok(start>=0,selector);
  assert.ok(css.slice(start,css.indexOf('}',start)).includes(rule),selector+' '+rule);
 }
});
