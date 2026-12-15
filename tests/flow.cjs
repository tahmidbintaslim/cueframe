const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
 const url=process.env.CUEFRAME_URL||'http://localhost:3088';
 const errors=[];
 const uploads=[];
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on('request',r=>{if(r.method()==='POST')uploads.push(new URL(r.url()).pathname)});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 const $=id=>page.locator('#'+id);
 const click=async id=>$(id).click();
 const snap=async name=>page.screenshot({path:'/tmp/cf-'+name+'.png'});
 async function open() {
   await click('preview');
   await $('mark').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('canvas').getContext('2d').getImageData(10,10,1,1).data[3]===255);
 }
 async function download(name) {
   const wait=page.waitForEvent('download');
   await click('savePatch');
   const file=await wait;
   await file.saveAs('/tmp/'+name+'.patch');
 }
 await page.goto(url);
 await open();
 assert.equal(await $('total').textContent(),'$261.00');
 await snap('after');
 await click('before');
 assert.equal(await $('total').textContent(),'At payment');
 await snap('before');
 await click('after');
 await click('standard');
 assert.equal(await $('total').textContent(),'$249.00');
 await click('express');
 await click('include');
 assert.equal(await $('total').textContent(),'At payment');
 await click('include');
 await download('checkout');
 await click('next');
 await page.waitForTimeout(300);
 assert.equal(await $('pay').textContent(),'Continue to payment');
 await click('issue');
 await $('repo').fill('example/review');
 assert(await $('repo').evaluate(input=>input.checkValidity()));
 assert.match(await $('issueBody').inputValue(),/Continue/);
 await click('dismiss');
 await click('exit');
 await page.goto(url+'/?sample=ceramics');
 await open();
 await page.waitForTimeout(300);
 assert.equal(await $('target').inputValue(),'Continue to payment');
 await snap('ceramics');
 await download('ceramics');
 for(const width of [320,390,768]){
   await page.setViewportSize({width,height:844});
   assert(await $('studio').evaluate(e=>e.scrollWidth<=e.clientWidth), 'Overflow '+width);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await click('exit');
 await page.goto(url);
 await open();
 assert(await $('studio').evaluate(e=>e.scrollWidth<=e.clientWidth));
 await click('exit');
 await page.setViewportSize({width:1440,height:1000});
 await $('file').setInputFiles('dist/ceramics.mp4');
 if(process.env.LIVE==='1'){
   await click('analyze');
   await click('keepLocal');
   assert.equal(await page.locator('#cards li').count(),0);
   assert.deepEqual(uploads,[]);
   await click('analyze');
   // The inspector can evict a POST body during media playback. Observe a
   // clone of the real response without replacing the request or its result.
   await page.evaluate(()=>{
     const send=window.fetch.bind(window);
     window.fetch=async (...args)=>{
       const response=await send(...args);
       if(new URL(response.url).pathname==='/api/astra/analyze' && response.ok){
         window.liveAnalysis=response.clone().json();
       }
       return response;
     };
   });
   const start=Date.now();
   const pending=page.waitForResponse(r=>r.url().includes('/api/astra/analyze'),{timeout:155000});
   await click('sendClip');
   const res=await pending;
   console.log('Production analysis HTTP',res.status(),Date.now()-start,'ms');
   await page.waitForFunction(()=>!document.querySelector('#analyze').disabled,null,{timeout:155000});
   console.log(await $('progress').textContent());
   assert.equal(res.status(),200);
   const result=await page.evaluate(()=>window.liveAnalysis);
   console.log(result.model,result.videoReads,'video reads',result.cards.length,'requests');
   assert.match(result.model,/^gpt-6[.]3-astra/);
   assert(result.videoReads>=1);
   const index=result.cards.findIndex(c=>c.target==='Continue to payment' && /review order/i.test(c.replacement));
   if(index>=0)console.log('Observed change',JSON.stringify(result.cards[index]));
   assert(index>=0,'Expected a button label change linked to spoken feedback');
   assert.match(await $('source').textContent(),/check the request against the recording/);
   await page.locator('.viewFrame').nth(index).click();
   await $('mark').waitFor({state:'visible'});
   await $('files').setInputFiles('dist/ceramics.html');
   await page.waitForFunction(()=>!document.querySelector('#savePatch').disabled);
   await page.fill('#path','dist/ceramics.html');
   await page.click('#diffPane summary');
   await snap('live');
   await download('live-ceramics');
   assert.match(fs.readFileSync('/tmp/live-ceramics.patch','utf8'),/^[+].*review order/im);
   assert.deepEqual(uploads,['/api/astra/analyze']);
   console.log('Consent declined with zero uploads, then one confirmed upload. Live patch verified.');
 }
 assert.deepEqual(errors,[]);
 console.log('Preview, totals, patch downloads, issue draft and mobile checks passed');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
