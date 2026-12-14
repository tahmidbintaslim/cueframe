#!/usr/bin/env node
// Run from the repository root. By default this only validates and displays the patch.
// --publish requires a second, interactive confirmation before any changes are made.
import {execFileSync} from 'node:child_process';
import {readFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {randomUUID} from 'node:crypto';

function run(cmd,args,cwd=process.cwd(),input) {
  return execFileSync(cmd,args,{cwd,input,encoding:'utf8',stdio:['pipe','pipe','inherit']}).trim();
}
const git=(...args)=>run('git',args);
async function main(){
  const args=process.argv.slice(2);
  if(!args.length || args.length>2 || args.length===2 && args[1]!=='--publish') {
    throw Error('Usage: node cueframe-pr.mjs cueframe.patch [--publish]');
  }
  const patch=readFileSync(args[0],'utf8');
  const path=patch.split('\n')[0].match(/^diff --git a\/([\w][\w./-]*) b\/\1$/)?.[1];
  if(!path || path.includes('..') || path.includes('/.') || !/\.(tsx?|jsx?|vue|html|svelte|json|astro)$/.test(path) ||
    patch.length>1000000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(patch)) {
    throw Error('Choose a single Cueframe text patch with a valid source path.');
  }
  if(git('rev-parse','--show-prefix')) throw Error('Run this command in the repository root.');
  if(!git('ls-files','--stage','--',path).startsWith('100')) throw Error('Choose an existing tracked source file.');
  const stat=run('git',['apply','--numstat','-'],undefined,patch);
  if(stat.split('\n').length!==1 || stat.split('\t')[2]!==path) throw Error('Unexpected patch contents.');
  run('git',['apply','--check','--index','-'],undefined,patch);
  const base=git('branch','--show-current'),head=git('rev-parse','HEAD');
  console.log('Patch checked against '+base+' at '+head.slice(0,8)+'\n\n'+patch);
  if(args[1]!=='--publish')return console.log('Dry run complete. No changes made.');
  if(!process.stdin.isTTY)throw Error('Publishing needs an interactive terminal.');
  const repo=git('remote','get-url','--push','origin').match(/^(?:git@github\.com:|https:\/\/github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?$/)?.[1];
  if(!repo || !base || git('status','--porcelain','--untracked-files=no'))throw Error('Start on a clean branch with a GitHub origin.');
  if(git('ls-remote','origin','refs/heads/'+base).split('\t')[0]!==head)throw Error('Sync the current branch with origin first.');
  run('gh',['auth','status','--hostname','github.com']);
  const branch='cueframe/review-'+randomUUID().slice(0,8);
  console.log('This will commit the displayed patch on '+branch+', push it to '+repo+' and open a pull request against '+base+'. GitHub checks and notifications may run.');
  const rl=createInterface({input:process.stdin,output:process.stdout});
  let answer;
  try {answer=await rl.question('Type '+repo+' to publish, or press Enter to cancel. ');} finally {rl.close();}
  if(answer!==repo)return console.log('Canceled.');
  const folder=mkdtempSync(join(tmpdir(),'cueframe-'));
  git('worktree','add','-b',branch,folder,head);
  console.log('Review branch created in '+folder);
  run('git',['apply','--index','-'],folder,patch);
  run('git',['diff','--cached','--check'],folder);
  const title='Update '+path+' from design review';
  run('git',['commit','-m',title],folder);
  run('git',['push','origin','HEAD:refs/heads/'+branch],folder);
  console.log(run('gh',['pr','create','--repo',repo,'--base',base,'--head',branch,'--title',title,
    '--body','Review the proposed text or checkout changes in '+path+'. Check the rendered result before merging.'],folder));
  git('worktree','remove',folder);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
