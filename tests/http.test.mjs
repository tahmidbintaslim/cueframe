import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {handle} from '../server/handler.mjs';
import {analyzeRecording} from '../server/astra.mjs';

const clip=readFileSync('dist/ceramics.mp4');
const sample=JSON.parse(readFileSync('dist/ceramics-analysis.json'));
async function setup(t,run) {
 const server=createServer((req,res)=>handle(req,res,{env:{OPENAI_API_KEY:'fixture'},run}));
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const origin='http://127.0.0.1:'+server.address().port;
 return (body=clip,headers={})=>fetch(origin+'/api/astra/analyze',{method:'POST',body,
   headers:{origin,'content-type':'video/mp4','x-cueframe':'analyze','sec-fetch-site':'same-origin',...headers}});
}

test('HTTP MP4 upload goes through handler and provider adapter, then deletes the provider file',async t=>{
 const calls=[];
 const send=await setup(t,opts=>analyzeRecording({...opts,fetcher:async(url,req)=>{
   calls.push([req.method,new URL(url).pathname]);
   if(url.endsWith('/files')){
     assert.equal(req.body.get('expires_after[seconds]'),'3600');
     assert.deepEqual(Buffer.from(await req.body.get('file').arrayBuffer()),clip);
     return Response.json({id:'file-qa'});
   }
   if(req.method==='DELETE') return Response.json({deleted:true});
   const payload=JSON.parse(req.body);
   assert.equal(payload.store,false);
   assert.equal(payload.input[0].content[0].file_id,'file-qa');
   return Response.json({status:'completed',model:sample.model,output:[
    {type:'video_read_call',status:'completed',modalities:['audio','frames']},
    {content:[{type:'output_text',text:JSON.stringify({cards:[...sample.cards].reverse()})}]}
   ]});
 }}));
 const res=await send();
 assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual(await res.json(),sample);
 assert.deepEqual(calls,[['POST','/v1/files'],['POST','/v1/responses'],['DELETE','/v1/files/file-qa']]);
});
test('HTTP rejects invalid uploads before the provider, then accepts a valid retry',async t=>{
 let calls=0;
 const send=await setup(t,async()=>{calls++;return sample});
 assert.equal((await send(Buffer.from('bad'))).status,422);
 assert.equal((await send(clip,{'content-type':'video/webm'})).status,415);
 assert.equal(calls,0);
 assert.equal((await send()).status,200);assert.equal(calls,1);
});
test('HTTP concurrent analysis returns a busy message and releases the slot',async t=>{
 const started=Promise.withResolvers(),release=Promise.withResolvers();
 const send=await setup(t,async()=>{started.resolve();await release.promise;return sample});
 const first=send();
 await Promise.race([started.promise,first.then(()=>assert.fail('Unexpected early response'))]);
 try{
  const res=await send();
  assert.equal(res.status,429);assert.match((await res.json()).error,/another clip/i);
 }finally{release.resolve()}
 assert.equal((await first).status,200);
 assert.equal((await send()).status,200);
});
test('provider error cleans up the upload and returns a safe HTTP error',async t=>{
 let deleted=false;
 const send=await setup(t,opts=>analyzeRecording({...opts,fetcher:async(url,req)=>{
   if(url.endsWith('/files'))return Response.json({id:'file-qa'});
   if(req.method==='DELETE'){deleted=true;return Response.json({deleted:true});}
   return Response.json({error:{message:'private detail'}},{status:503});
 }}));
 const res=await send();
 assert.equal(res.status,503);assert(deleted);
 const text=await res.text();assert.doesNotMatch(text,/private detail|file-qa/);assert.match(text,/try again in a few minutes/i);
});

test('provider status survives non-standard error codes without exposing details',async t=>{
 const send=await setup(t,opts=>analyzeRecording({...opts,fetcher:async()=>
   Response.json({error:{code:'upstream-503',message:'private'}},{status:503})}));
 const res=await send();
 assert.equal(res.status,503);
 const text=await res.text();
 assert.match(text,/try again/i);
 assert.doesNotMatch(text,/private|upstream|sound/i);
});
