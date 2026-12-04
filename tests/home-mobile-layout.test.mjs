import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('components/fitness/home-dashboard.module.css','utf8');
test('Home keeps flexible content tracks beside the fixed nutrient and chart controls',()=>{
 assert.match(css,/\.nutrition\s*\{[^}]*grid-template-columns:\s*minmax\(0,1fr\) 72px 88px/);
 assert.match(css,/@media \(max-width: 360px\)[\s\S]*?\.nutrition\s*\{[^}]*grid-template-columns:\s*minmax\(0,1fr\) 66px 72px/);
 assert.match(css,/\.weightChart\s*\{[^}]*min-width:\s*0/);
 assert.match(css,/\.habitStrip\s*\{[^}]*overflow-x:\s*auto/);
});

