// Notes from speech, autosave and the standalone page. The speech worker is replaced
// with fixed words, so no model is downloaded. REAL_VOICE=1 runs the real one.
const launch=require('./browser.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=process.env.CUEFRAME_URL||'http://127.0.0.1:3000';
const out=process.env.QA_DIR||'/tmp/cueframe-ui';
fs.mkdirSync(out,{recursive:true});
const real=process.env.REAL_VOICE==='1';
const say=text=>text.split(' ').map((word,i)=>({text:' '+word,start:i*.3,end:i*.3+.2}));
const spoken=[...say('This label is vague. Change it to review order.'),...say('Put this <b>line</b> in bold.').map(w=>({...w,start:w.start+9,end:w.end+9}))];
const worker=`onmessage=async({data})=>{
 if(!(data instanceof Float32Array)||data.length<16000)throw Error('no audio');
 postMessage({loaded:30e6,total:77e6});await new Promise(r=>setTimeout(r,300));
 postMessage({heard:.5});await new Promise(r=>setTimeout(r,300));
 postMessage(WORDS)}`;
(async()=>{
 const browser=real && process.env.HTTPS_PROXY?await launch.chromium(['--proxy-server='+process.env.HTTPS_PROXY]):await launch();
 let failed=0;
 async function check(name,run,reply={words:spoken}){
  const context=await browser.newContext({viewport:{width:1280,height:860},acceptDownloads:true});
  const page=await context.newPage();
  const errors=[],outside=[];
  page.setDefaultTimeout(real?180000:15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Content Security Policy/.test(m.text()))errors.push(m.text())});
  if(real)page.on('requestfailed',r=>console.log(r.url().slice(0,120),r.failure().errorText));
  page.on('request',r=>{if(r.method()==='POST'||!real&&/^http/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)outside.push(r.url())});
  await page.route('**/api/astra/status',r=>r.fulfill({json:{available:false,localOnly:true}}));
  if(!real)await page.route('**/transcribe.js',r=>r.fulfill({contentType:'text/javascript',body:worker.replace('WORDS',JSON.stringify(reply))}));
  try{
   await page.goto(url);await page.waitForSelector('#preview:enabled');
   await run(page,context);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS',name);
  }catch(e){failed++;console.log('FAIL',name,e.message.slice(0,400),errors);await page.screenshot({path:out+'/failed-voice.png'}).catch(()=>{})}
  finally{await context.close()}
 }
 const open=async p=>{await p.setInputFiles('#file','dist/ceramics.mp4');await p.waitForSelector('#note:enabled')};
 const titles=p=>p.locator('#cards h3').allInnerTexts();
 try{
  await check('speech becomes notes and the saved page plays them without Cueframe',async(p,context)=>{
   await open(p);
   await p.waitForFunction(()=>document.querySelectorAll('#wave i').length>100);
   await p.fill('#note','My own note');await p.click('#add button');
   await p.click('#voiceStart');
   await p.waitForSelector('#voiceProgress:visible');
   await p.screenshot({path:out+'/voice-progress.png'});
   await p.waitForSelector('#voiceTitle:text("from your voice")');
   await p.screenshot({path:out+'/voice-notes.png'});
   const list=await titles(p);
   console.log(list);
   assert(list.includes('My own note'));
   assert(await p.isHidden('#voiceStart'),'a second run would duplicate the notes');
   if(!real)assert.deepEqual(list.sort(),['Change it to review order','My own note','Put this <b>line</b> in bold']);
   await p.click('#cards .done');
   await p.click('#saveReview');
   await p.screenshot({path:out+'/save-dialog.png'});
   const [download]=await Promise.all([p.waitForEvent('download'),p.click('#exportPage')]);
   assert.equal(download.suggestedFilename(),'cueframe-review.html');
   const file=path.join(out,'cueframe-review.html');
   await download.saveAs(file);
   const shared=await context.newPage();
   const problems=[];
   shared.on('pageerror',e=>problems.push(e.message));
   await shared.goto(pathToFileURL(file).href);
   await shared.waitForFunction(()=>document.querySelector('video').readyState>=2);
   assert.match(await shared.innerText('#count'),new RegExp('1 of '+list.length+' done'));
   assert.equal(await shared.locator('#notes b b').count(),0,'note text must not become markup');
   await shared.locator('#notes button').last().click();
   await shared.waitForFunction(()=>document.querySelector('video').currentTime>5);
   await shared.screenshot({path:out+'/shared-page.png'});
   await shared.setViewportSize({width:390,height:844});
   assert(await shared.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await shared.screenshot({path:out+'/shared-page-390.png'});
   assert.deepEqual(problems,[]);
  });
  if(!real){
   await check('a refresh keeps the recording, notes and progress',async p=>{
    await open(p);await p.fill('#note','Keep this');await p.click('#add button');await p.click('#cards .done');
    await p.waitForSelector('#source:text("if you refresh")');
    p.on('dialog',d=>d.accept());
    await p.reload();await p.waitForSelector('#resume:visible');
    await p.screenshot({path:out+'/resume.png'});
    assert.match(await p.innerText('#resumeInfo'),/ceramics\.mp4 · 1 note$/);
    await p.click('#resumeReview');await p.waitForSelector('#note:enabled');
    assert.deepEqual(await titles(p),['Keep this']);
    assert.equal(await p.getAttribute('#cards .done','aria-pressed'),'true');
    await p.click('#reset');await p.waitForSelector('#preview:enabled');
    assert(await p.isHidden('#resume'),'discarded review came back');
   });
   await check('stopping keeps typed notes and allows another try',async p=>{
    await open(p);await p.click('#voiceStart');await p.click('#voiceStop');
    await p.waitForSelector('#voiceStart:visible');
    assert.equal(await p.locator('#cards li').count(),0);
    await p.click('#voiceStart');await p.waitForSelector('#cards li:nth-child(2)');
   });
   await check('a failed model download can be retried',async p=>{
    await open(p);await p.click('#voiceStart');
    await p.waitForSelector('#voiceInfo:text("could not be downloaded")');
    assert(await p.isVisible('#voiceStart'));
   },{failed:'model'});
   await check('silence is reported instead of invented notes',async p=>{
    await open(p);await p.click('#voiceStart');
    await p.waitForSelector('#voiceInfo:text("No speech was found")');
   },{words:[]});
  }
 }finally{await browser.close()}
 process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
