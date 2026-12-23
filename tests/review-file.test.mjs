import test from 'node:test';
import assert from 'node:assert/strict';
import {bundle,unpack} from '../dist/review-file.mjs';
const video=new File([new Uint8Array([0,1,255,3])],'Crème.mp4',{type:'video/mp4'});
const note={manual:true,done:true,label:'Note',title:'Change → Pay',at:0.25,target:'Pay',replacement:'Order'};
test('review preserves Unicode, completion, wording and exact bytes without source data',async()=>{
 const packed=bundle(video,[{...note,path:'private/file',source:'confidential'}]);
 assert(!((await packed.text()).includes('confidential')));
 const {file,cards}=await unpack(packed);
 assert.deepEqual(cards,[note]);
 assert.equal(file.name,video.name);
 assert.deepEqual(await file.bytes(),await video.bytes());
});
test('reject incomplete media, forged headers and bad timestamps',async()=>{
 const packed=bundle(video,[note]);
 await assert.rejects(unpack(packed.slice(0,-1)));
 await assert.rejects(unpack(new Blob(['CUEFRAME',new Uint8Array(4).fill(255),'data'])));
 await assert.rejects(unpack(video));
 assert.throws(()=>bundle(video,[{...note,at:-1}]));
});
