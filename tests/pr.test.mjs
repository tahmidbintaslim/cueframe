import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {patch} from '../dist/patch.mjs';

test('CLI checks patches in a disposable repository and cannot publish non-interactively',()=>{
  const cwd=mkdtempSync(join(tmpdir(),'cue-test-'));
  const run=(cmd,args)=>execFileSync(cmd,args,{cwd,encoding:'utf8',stdio:'pipe'});
  const cli=[process.cwd()+'/dist/cueframe-pr.mjs','test.patch'];
  const file=join(cwd,'page.html');
  writeFileSync(file,'<button>Continue</button>\n');
  run('git',['init','-q']);
  run('git',['add','page.html']);
  run('git',['-c','user.name=Test','-c','user.email=test@example.org','commit','-qm','Fixture']);
  const source=readFileSync(file,'utf8');
  writeFileSync(join(cwd,'test.patch'),patch('page.html',source,source.replace('Continue','Review order')));
  assert.match(run('node',cli),/Dry run complete/);
  assert.throws(()=>run('node',[...cli,'--publish']),/interactive terminal/);
  assert.equal(readFileSync(file,'utf8'),source);
});
