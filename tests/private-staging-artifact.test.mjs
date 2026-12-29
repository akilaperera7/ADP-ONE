import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/prepare-private-staging.mjs', import.meta.url));
const mockBuild = `import { mkdirSync, writeFileSync } from 'node:fs';
for (const dir of ['dist/server', 'dist/.openai', 'dist/client']) mkdirSync(dir, {recursive:true});
if (process.env.MOCK_MODE === 'failure') process.exit(2);
const put = (name, value) => writeFileSync('dist/client/' + name, value);
writeFileSync('dist/server/wrangler.json','{}');
writeFileSync('dist/.openai/hosting.json','{}');
put('manifest.webmanifest', JSON.stringify({id:'/', scope:'/', start_url:'/', display:'standalone', icons:[192,512].map(n=>({src:'/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))}));
for (const n of [180,192,512]) {
  // Header-only fixture. These are not decoded images or production assets.
  const b=Buffer.alloc(33); Buffer.from('89504e470d0a1a0a','hex').copy(b); b.writeUInt32BE(13,8); b.write('IHDR',12); b.writeUInt32BE(n,16); b.writeUInt32BE(process.env.MOCK_MODE==='bad-icon' && n===512 ? 1 : n,20);
  put('icon-'+n+'.png',b);
}
for (const name of ['sw.js','offline.html','favicon.svg']) if (!(process.env.MOCK_MODE==='missing-offline' && name==='offline.html')) put(name,'fixture');
put('staging-revision.txt','historical');
`;

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'adp-staging-test-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  mkdirSync(join(root,'scripts')); mkdirSync(join(root,'bin'));
  cpSync(script,join(root,'scripts','prepare-private-staging.mjs'));
  writeFileSync(join(root,'.gitignore'),'dist/\n');
  writeFileSync(join(root,'mock-build.mjs'),mockBuild);
  writeFileSync(join(root,'bin','pnpm'),'#!/bin/sh\nexec "$ADP_TEST_NODE" mock-build.mjs\n',{mode:0o755});
  const env = {...process.env, ADP_TEST_NODE:process.execPath, PATH:join(root,'bin')+delimiter+process.env.PATH};
  function git(...args) {
    const result=spawnSync('git',args,{cwd:root,env,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr); return result.stdout.trim();
  }
  git('init','-q'); git('add','.'); git('-c','user.name=Fixture','-c','user.email=fixture@example.test','commit','-qm','fixture');
  const sha=git('rev-parse','HEAD');
  function prepare(value=sha, mode='ok') {
    return spawnSync(process.execPath,[join(root,'scripts','prepare-private-staging.mjs'),value],{cwd:root,env:{...env,MOCK_MODE:mode},encoding:'utf8'});
  }
  return {root,sha,prepare,marker:join(root,'dist/client/staging-revision.txt')};
}

const posix = {skip:process.platform==='win32'?'POSIX mock pnpm launcher; canonical Linux CI covers this suite':false};
test('private staging: exact clean revision stamps built assets',posix,t=>{
  const f=fixture(t); const r=f.prepare(); assert.equal(r.status,0,r.stderr); assert.equal(readFileSync(f.marker,'utf8').trim(),f.sha);
});
test('private staging: rejects malformed and mismatched SHAs before building',posix,t=>{
  const f=fixture(t); assert.notEqual(f.prepare('bad').status,0); assert.notEqual(f.prepare('0'.repeat(40)).status,0); assert.equal(existsSync(join(f.root,'dist')),false);
});
test('private staging: rejects dirty checkout and preexisting dist',posix,t=>{
  const f=fixture(t); writeFileSync(join(f.root,'dirty'),'dirty'); assert.match(f.prepare().stderr,/clean dedicated checkout/); rmSync(join(f.root,'dirty')); mkdirSync(join(f.root,'dist')); assert.match(f.prepare().stderr,/fresh checkout/);
});
for (const mode of ['failure','bad-icon','missing-offline']) test('private staging: refuses to stamp '+mode,posix,t=>{
  const f=fixture(t); const r=f.prepare(f.sha,mode); assert.notEqual(r.status,0); assert.equal(existsSync(f.marker) && readFileSync(f.marker,'utf8').trim()===f.sha,false);
});
