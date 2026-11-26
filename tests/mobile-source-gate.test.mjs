import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,copyFileSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';

// Test orchestration with fake tooling, not the application's build or browser.
// Only POSIX fixtures use executable shebangs; Windows uses the real launcher.
for(const failCapture of [false,true])test(`CI gate records ${failCapture?'failed':'successful'} capture and exits`,{skip:process.platform==='win32'},()=>{
 const tmp=mkdtempSync(path.join(tmpdir(),'adp-gate-test-'));
 try{
  const root=path.join(tmp,'source'),bin=path.join(tmp,'bin');
  for(const dir of [root,bin,path.join(root,'scripts'),path.join(root,'tests'),path.join(root,'local-preview')])mkdirSync(dir);
  copyFileSync(new URL('../scripts/mobile-source-gate.mjs',import.meta.url),path.join(root,'scripts/mobile-source-gate.mjs'));
  writeFileSync(path.join(root,'package.json'),JSON.stringify({packageManager:'pnpm@11.25.0'}));
  writeFileSync(path.join(root,'tests/example.test.mjs'),'import assert from "node:assert/strict"; assert.equal(1,1);');
  writeFileSync(path.join(root,'local-preview/screenshots.mjs'),`if(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.DATABASE_URL)process.exit(88); process.exit(${failCapture?9:0});`);
  writeFileSync(path.join(bin,'npx'),'#!/bin/sh\ncase " $* " in *" run dev "*) exec sleep 60;; esac\nexit 0\n',{mode:0o755});
  const result=spawnSync(process.execPath,['scripts/mobile-source-gate.mjs','--ci'],{cwd:root,env:{...process.env,PATH:bin+path.delimiter+process.env.PATH,SUPABASE_URL:'test-sentinel',NEXT_PUBLIC_SUPABASE_URL:'test-sentinel',DATABASE_URL:'test-sentinel'},encoding:'utf8',timeout:15000});
  assert.ifError(result.error);assert.equal(result.status,failCapture?1:0,result.stdout+'\n'+result.stderr);
  const copy=readdirSync(tmp).find(n=>n.startsWith('ADP-One-mobile-source-'));assert.ok(copy);
  const evidence=JSON.parse(readFileSync(path.join(tmp,copy,'mobile-gate-evidence.json'),'utf8'));
  assert.match(evidence.sourceSha256,/^[0-9a-f]{64}$/);
  assert.deepEqual(evidence.viewport,{width:390,height:844});
  assert.equal(evidence.status,failCapture?'failed':'passed');
  assert.deepEqual(evidence.steps.map(s=>s.status),['passed','passed','passed','passed',failCapture?'failed':'passed']);
  assert.ok(evidence.finishedAt);
 }finally{rmSync(tmp,{recursive:true,force:true});}
});
