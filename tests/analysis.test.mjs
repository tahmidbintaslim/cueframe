import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {readFileSync} from 'node:fs';
import {handle} from '../server/handler.mjs';
import {reserve,DAILY_TOTAL,DAILY_PER_VISITOR} from '../server/limits.mjs';
import {analyzeRecording} from '../server/astra.mjs';

const clip=readFileSync('dist/checkout-review.mp4');
const env={VERCEL:'1',OPENAI_API_KEY:'test-only',BLOB_READ_WRITE_TOKEN:'test-only'};
async function send({body=clip,headers={},options={}}={}) {
  const req=Readable.from([body]);
  req.method='POST';
  req.headers={'content-type':'video/mp4','content-length':String(body.length),origin:'https://cueframe.tahmid.space',
    'x-cueframe':'analyze','sec-fetch-site':'same-origin','x-vercel-forwarded-for':'192.0.2.1',...headers};
  const res={writeHead(code){this.code=code;},end(text){this.payload=JSON.parse(text);}};
  await handle(req,res,{env,quota:async()=>true,run:async({duration})=>({duration}),...options});
  return res;
}
test('reject cross-origin, oversized, malformed, unsupported and unconfigured requests',async()=>{
  assert.equal((await send({headers:{origin:'https://example.org'}})).code,403);
  assert.equal((await send({headers:{'content-length':'4000001'}})).code,413);
  assert.equal((await send({body:Buffer.from('not a movie')})).code,422);
  assert.equal((await send({headers:{'content-type':'video/webm'}})).code,415);
  assert.equal((await send({options:{env:{VERCEL:'1'}}})).code,503);
});
test('inspect MP4 tracks, block quota outages and sanitize errors',async()=>{
  assert.equal((await send()).payload.duration,26);
  assert.equal((await send({options:{quota:async()=>false}})).code,429);
  assert.equal((await send({options:{quota:async()=>{throw Error()}}})).code,503);
  const failure=await send({options:{run:async()=>{throw Error('private')}}});
  assert.equal(failure.code,502);
  assert(!failure.payload.error.includes('private'));
});
test('per-visitor and shared daily limits with conditional writes, no raw address',async()=>{
  let value;
  const store={get:async()=>value?{stream:value,blob:{etag:'test'}}:null,
    put:async(p,v,o)=>{assert.equal(o.access,'private');assert.equal(o.ifMatch,value?'test':undefined);value=v;}};
  let accepted=0;
  for(let i=0;accepted<DAILY_TOTAL;i++){
    const ip='192.0.2.'+i;
    for(let j=0;j<=DAILY_PER_VISITOR;j++){
      const expected=j<DAILY_PER_VISITOR && accepted<DAILY_TOTAL;
      assert.equal(await reserve(ip,'secret',store),expected);
      if(expected) accepted++;
    }
  }
  assert.equal(accepted,DAILY_TOTAL);
  assert.equal(await reserve('a','secret',store),false);
  assert(!value.includes('192.0.2.'));
});
test('video call must cover both modalities, always delete file, reject invalid times', async()=>{
  let deletes=0;
  async function run(modalities,at=1) {
    return analyzeRecording({key:'test',recording:clip,duration:26,fetcher:async(url,opts)=>{
      if (opts.method==='DELETE') { deletes++;return Response.json({deleted:true}); }
      if(url.endsWith('/files'))return Response.json({id:'file-test'});
      assert.equal(JSON.parse(opts.body).store,false);
      const cards=[{at,frameAt:1,title:'Move',label:'Layout',detail:'Move this row',quote:'Move here'}];
      return Response.json({status:'completed',model:'gpt-6.3-astra',output:[
        {type:'video_read_call',status:'completed',modalities},
        {content:[{type:'output_text',text:JSON.stringify({cards})}]}]});
    }});
  }
  await assert.rejects(run(['frames']),/both/);
  await assert.rejects(run([],1),/both/);
  await assert.rejects(run(['frames','audio'],52),/invalid/);
  assert.equal((await run(['frames','audio'])).cards.length,1);
  assert.equal(deletes,4);
});
test('a rejected or out-of-quota key takes analysis offline for that key only, without blaming the clip',async()=>{
  const reject=(status,code)=>async()=>{throw Error(`OpenAI /files returned HTTP ${status} (${code}).`)};
  for (const [status,code] of [[401,'expired_secret_key'],[403,'unsupported_country_region_territory'],[429,'insufficient_quota']]) {
    const keyEnv={...env,OPENAI_API_KEY:'offline-'+status};
    const failure=await send({options:{env:keyEnv,run:reject(status,code)}});
    assert.equal(failure.code,503);
    assert.match(failure.payload.error,/offline/i);
    assert.doesNotMatch(failure.payload.error,/sound|clip/i);
    let used=0;
    const again=await send({options:{env:keyEnv,quota:async()=>{used++;return true},run:async()=>{used++;return {}}}});
    assert.equal(again.code,503);
    assert.equal(used,0,'no quota or provider call while the key is known to be rejected');
  }
  assert.equal((await send({options:{env:{...env,OPENAI_API_KEY:'replaced-key'}}})).payload.duration,26);
});
test('provider rate limits and outages ask for a retry and keep analysis online',async()=>{
  for (const [status,code] of [[429,'rate_limit_exceeded'],[500,'server_error']]) {
    const keyEnv={...env,OPENAI_API_KEY:'busy-'+status};
    const failure=await send({options:{env:keyEnv,run:async()=>{throw Error(`OpenAI /responses returned HTTP ${status} (${code}).`)}}});
    assert.equal(failure.code,503);
    assert.match(failure.payload.error,/try again/i);
    assert.equal((await send({options:{env:keyEnv}})).payload.duration,26);
  }
});

test('local-only releases reject uploads before quota or processing',async()=>{
  let calls=0;
  const failure=await send({options:{env:{...env,CUEFRAME_LOCAL_ONLY:'1'},quota:async()=>{calls++;return true},run:async()=>{calls++}}});
  assert.equal(failure.code,503);
  assert.equal(calls,0);
});
