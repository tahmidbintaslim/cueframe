const launch=require('./browser.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.CUEFRAME_URL || 'http://127.0.0.1:3000';
const out=process.env.QA_DIR || '/tmp/cueframe-ui';
fs.mkdirSync(out,{recursive:true});
const data=JSON.parse(fs.readFileSync('dist/ceramics-analysis.json'));
const file=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
(async()=>{
 const browser=await launch();
 console.log(browser.browserType().name(),browser.version(),url);
 let failed=0;
 async function journey(name,run,width=390){
  const p=await browser.newPage({viewport:{width,height:width===390?844:720},hasTouch:width<=390,isMobile:width<=390 && browser.browserType().name()==='chromium'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(15000);
  const shot=label=>p.screenshot({path:out+'/'+label+'.png'});
  try{await run(p,shot);assert.deepEqual(errors,[]);console.log('PASS',name);}
  catch(e){failed++;console.log('FAIL',name,e.message.slice(0,320),errors);await shot('failed-'+name);}
  finally{await p.close();}
 }
 try {
 await journey('invalid-source',async(p,shot)=>{
  await p.goto(url+'/?sample=ceramics#preview');await p.waitForSelector('#savePatch:enabled');
  await p.setInputFiles('#files',file('bad.txt','unrelated'));
  await p.locator('#found').scrollIntoViewIfNeeded();
  await shot('invalid-source');
  assert.match(await p.innerText('#found'),/30 text source files/);
  assert(await p.isDisabled('#savePatch'),'previous patch still downloadable');
  assert(await p.isHidden('#diffPane'));
  await p.setInputFiles('#files',file('checkout.tsx','Continue to payment Continue to payment'));
  await p.waitForSelector('#found:text("Multiple matches")');
  assert(await p.isDisabled('#savePatch'));
  await p.setInputFiles('#files','dist/ceramics.html');
  await p.waitForSelector('#savePatch:enabled');
  await p.fill('#path','../bad.html');assert(await p.isDisabled('#savePatch'));
  await p.fill('#path','src/checkout.html');await p.tap('#diffPane summary');
  assert.match(await p.innerText('#diff'),/src\/checkout.html/);
 });
 await journey('partial-sample',async p=>{
  await p.route('**/astra-result.json',r=>r.fulfill({status:503,body:''}));
  await p.goto(url);await p.waitForSelector('#seek:enabled');
  await p.waitForSelector('#cards li:nth-child(3)',{state:'attached'});
  assert.equal(await p.locator('#cards li').count(),3,'saved summary missing should recover from the raw review');
  await p.tap('#preview');await p.waitForSelector('#mark');assert.equal(await p.innerText('#total'),'$261.00');
 });
 await journey('sample-decoder-retry',async p=>{
  let corrupted=0;
  await p.route('**/checkout-review.mp4',r=>{
   // Exercise the fallback for static hosts without byte-range support.
   if(r.request().method()==='HEAD')return r.fulfill({status:200,body:''});
   if(r.request().resourceType()==='fetch'){
    corrupted++;
    return r.fulfill({contentType:'video/mp4',body:'invalid media'});
   }
   return r.continue();
  });
  await p.goto(url);await p.waitForSelector('#preview:enabled');
  assert.equal(corrupted,1);
  assert.equal(await p.locator('#video').evaluate(v=>new URL(v.src).pathname),'/checkout-review.mp4');
  await p.tap('#play');await p.waitForFunction(()=>document.querySelector('#video').currentTime>0.1);
 });
 await journey('keyboard',async p=>{
  await p.goto(url);await p.waitForSelector('#preview:enabled');
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.className),'skip');
  await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'review');
  await p.focus('#speed');await p.keyboard.press('Space');
  assert.equal(await p.locator('#video').evaluate(v=>v.playbackRate),1.25);
  assert.match(await p.getAttribute('#speed','aria-label'),/1.25×/);
  await p.focus('#preview');await p.keyboard.press('Enter');await p.waitForSelector('#studio[open]');
  await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'preview');
 },1280);
 await journey('offline-status',async p=>{
  await p.route('**/api/astra/status',r=>r.abort());
  await p.goto(url);await p.waitForSelector('#preview:enabled');
  await p.setInputFiles('#file','dist/ceramics.mp4');await p.waitForSelector('#note:enabled');
  assert(await p.isDisabled('#analyze'));await p.fill('#note','Local only');await p.tap('#add button');
  assert.match(await p.innerText('#cards'),/Local only/);
 });
 await journey('analysis-retry',async(p,shot)=>{
  let sent=0;
  await p.route('**/api/astra/status',r=>r.fulfill({json:{available:true}}));
  await p.route('**/api/astra/analyze',r=>{
    sent++;
    return sent===1?r.fulfill({status:429,json:{error:'Daily analysis limit reached. Try again after midnight UTC.'}}):r.fulfill({json:data});
  });
  await p.goto(url);await p.waitForSelector('#preview:enabled');
  await p.setInputFiles('#file','dist/ceramics.mp4');await p.waitForSelector('#analyze:enabled');
  await p.fill('#note','Manual note');await p.tap('#add button');
  await p.tap('#analyze');await shot('consent');await p.tap('#keepLocal');assert.equal(sent,0);
  await p.tap('#analyze');await p.tap('#sendClip');await p.waitForSelector('#progress:text("midnight UTC")');
  assert.equal(sent,1);assert.match(await p.innerText('#cards'),/Manual note/);
  assert(await p.locator('#progress').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'quota message below viewport');
  await shot('quota');
  await p.tap('#analyze');await p.tap('#sendClip');await p.waitForSelector('#cards li:nth-child(4)');
  assert.equal(sent,2);assert.match(await p.innerText('#cards'),/Manual note/);
  await p.locator('.viewFrame').last().tap();await p.waitForSelector('#mark');
  assert.match(await p.innerText('#moment'),/3 of 3/,'manual notes must stay out of generated frame navigation');
  await p.tap('#exit');
  p.once('dialog',d=>d.dismiss());
  await p.tap('#reset');assert.equal(await p.locator('#cards li').count(),4);
 });
 await journey('bad-media',async(p,shot)=>{
  await p.goto(url);await p.waitForSelector('#preview:enabled');
  const transfers=[];
  p.on('request',r=>{if(r.method()==='POST'||r.url().endsWith('/checkout-review.mp4'))transfers.push(r.url())});
  await p.setInputFiles('#file',{name:'broken.mp4',mimeType:'video/mp4',buffer:Buffer.from('not playable')});
  await p.waitForSelector('#source:text("could not be played")');
  assert.deepEqual(transfers,[]);
  await shot('bad-media');assert(await p.isDisabled('#play'),'play active on broken video');
  assert(await p.isDisabled('#analyze'));assert(await p.isDisabled('#add button'));
  await p.setInputFiles('#file','dist/ceramics.mp4');await p.waitForSelector('#play:enabled');
  await p.tap('#play');await p.waitForFunction(()=>document.querySelector('#video').currentTime>0.1);
 });
 await journey('sample-to-export',async(p,shot)=>{
  await p.goto(url+'/examples');await p.tap('a[href="/#preview"]');await p.waitForSelector('#mark');
  await p.tap('#before');assert.equal(await p.innerText('#total'),'At payment');
  await p.tap('#after');await p.tap('#standard');assert.equal(await p.innerText('#total'),'$249.00');
  await p.tap('#express');assert.equal(await p.innerText('#total'),'$261.00');
  await shot('express');await p.tap('#listen');
  await p.waitForFunction(()=>document.querySelector('#video').currentTime>10 && !document.querySelector('#video').paused);
  await p.tap('#play');await p.fill('#note','Double check total');await p.tap('#add button');
  const wait=p.waitForEvent('download');await p.tap('#download');
  const md=fs.readFileSync(await (await wait).path(),'utf8');
  assert.match(md,/Double check total/);
  assert.equal(md.match(/^- \[/gm).length,4);
 });
 } finally {await browser.close();}
 process.exitCode=failed?1:0;
})();
