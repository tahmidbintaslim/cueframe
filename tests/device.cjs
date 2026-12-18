// Exercise the same-origin device page and the embedded sample. No microphone permission needed.
const assert=require('node:assert/strict');
const launch=require('./browser.cjs');
(async()=>{
 const browser=await launch();
 try {
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   const posts=[],errors=[],analytics=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{
     if(r.method()==='POST')posts.push(new URL(r.url()).pathname);
     if(new URL(r.url()).hostname.endsWith('.clarity.ms'))analytics.push(r.url());
   });
   await page.addInitScript(()=>localStorage.setItem('cf-analytics','yes'));
   await page.goto((process.env.CUEFRAME_URL||'http://127.0.0.1:3000')+'/device',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#still:visible');
   assert.match(await page.innerText('#visual'),/frame and highlight detected/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(posts,[]);assert.deepEqual(analytics,[]);assert.deepEqual(errors,[]);
   console.log('PASS device check rendered real sample pixels without tracking or uploading');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
