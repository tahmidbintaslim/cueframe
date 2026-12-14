import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {patch} from '../dist/patch.mjs';
import {configured,inspectClip} from '../server/handler.mjs';
import {propose} from '../dist/checkout.mjs';

test('configuration requires a private counter for production analysis',()=>{
 assert(!configured({}));assert(configured({OPENAI_API_KEY:'stub'}));
 assert(!configured({OPENAI_API_KEY:'stub',VERCEL:'1'}));
 assert(configured({OPENAI_API_KEY:'stub',VERCEL:'1',BLOB_READ_WRITE_TOKEN:'stub'}));
});
test('MP4 metadata reports the expected durations and rejects truncated headers',()=>{
 assert.equal(inspectClip(readFileSync('dist/checkout-review.mp4')),26);
 assert(Math.abs(inspectClip(readFileSync('dist/ceramics.mp4'))-20.021333)<0.001);
 assert.equal(inspectClip(Buffer.from('short')),undefined);
});
test('proposing a single label change preserves independent edits and original settings',()=>{
 const base=Object.freeze(JSON.parse(readFileSync('dist/checkout.json')));
 const next=propose(base,[{target:'Continue',replacement:'Review order'}]);
 assert.deepEqual(next,{...base,button:'Review order'});assert.equal(base.button,'Continue');
 assert.throws(()=>patch('same.js','same','same'),/no change/);
});
test('Git applies Unicode patches with LF, CRLF and no final newline exactly',t=>{
 const dir=mkdtempSync(join(tmpdir(),'cueframe-git-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 for(const eol of ['\n','\r\n','']){
   const before='Header\n<button>Continue</button>'+eol;
   const after=before.replace('Continue','Réviser →');
   const file=join(dir,'test.html');
   writeFileSync(file,before);
   const input=patch('test.html',before,after);
   execFileSync('git',['apply','--check','-'],{cwd:dir,input});
   execFileSync('git',['apply','-'],{cwd:dir,input});
   assert.equal(readFileSync(file,'utf8'),after);
 }
});
