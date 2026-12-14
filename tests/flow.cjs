const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
 const url=process.env.CUEFRAME_URL||'http://localhost:3088';
 const errors=[];
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(8500);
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
   await click('analyze');
   const pending=page.waitForResponse(r=>r.url().includes('/api/astra/analyze'),{timeout:155000});
   await click('sendClip');
   const res=await pending;
   console.log('Production analysis HTTP',res.status());
   await page.waitForFunction(()=>!document.querySelector('#analyze').disabled,null,{timeout:155000});
   console.log(await $('progress').textContent());
   assert.equal(res.status(),200);
   assert.match(await $('source').textContent(),/check the request against the recording/);
   await page.locator('.viewFrame').last().click();
   await $('mark').waitFor({state:'visible'});
   await $('files').setInputFiles('dist/ceramics.html');
   await page.waitForFunction(()=>!document.querySelector('#savePatch').disabled);
   await snap('live');
 }
 assert.deepEqual(errors,[]);
 console.log('Preview, totals, opt-out, patch downloads, issue draft and mobile checks passed');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
