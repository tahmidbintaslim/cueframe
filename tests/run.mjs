// A dedicated loopback origin prevents accidental use of a stale development server.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const suites={
  e2e:['review','flow','site','home','journeys','recovery','voice'],
  ui:['ui','device'],
  release:['release'],
  record:['record']
};
const groups=process.argv.slice(2);
if(!groups.length||groups.some(g=>!Object.hasOwn(suites,g)))throw Error('Choose e2e, ui or record');
let server;
if(!process.env.CUEFRAME_URL) {
  process.env.PORT='0';
  ({server}=await import('../server/preview.mjs'));
  if(!server.listening)await once(server,'listening');
  process.env.CUEFRAME_URL='http://127.0.0.1:'+server.address().port;
}
process.env.CUEFRAME_URL=process.env.CUEFRAME_URL.replace(/\/+$/,'');
process.env.QA_DIR||=mkdtempSync(join(tmpdir(),'cueframe-qa-'));
process.env.RECORD_DIR||=join(process.env.QA_DIR,'recording');
console.log('Testing',process.env.CUEFRAME_URL,'evidence',process.env.QA_DIR);
try {
  for(const suite of groups.flatMap(g=>suites[g])){
    console.log('Running',suite);
    const child=spawn(process.execPath,['tests/'+suite+'.cjs'],{stdio:'inherit'});
    const [code]=await once(child,'exit');
    if(code!==0){console.error('Failed suite',suite);process.exitCode=1}
  }
}finally{server?.close()}
