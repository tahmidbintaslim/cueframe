// Real Chromium tab capture. A test microphone reads only the public narration.
// LIVE_RECORD=1 explicitly opts into one analysis of the sample HTML.
const launchChromium=require('./browser.cjs').chromium;
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=process.env.CUEFRAME_URL||'http://127.0.0.1:3000';
const dir=path.resolve(process.env.RECORD_DIR||'/tmp/cue-capture');
const live=process.env.LIVE_RECORD==='1';
fs.mkdirSync(dir,{recursive:true});
const voice=path.join(dir,'voice.wav');
execFileSync('ffmpeg',['-y','-loglevel','error','-i','dist/ceramics.mp4','-ar','48000','-ac','1',voice]);
(async()=>{
 const browser=await launchChromium([
  '--auto-select-tab-capture-source-by-title=Cueframe Test Source',
  '--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+voice+'%noloop',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding']);
 try{
  const ctx=await browser.newContext({viewport:{width:1280,height:800}});
  await ctx.grantPermissions(['microphone']);
  const source=await ctx.newPage();
  await source.setContent(fs.readFileSync('dist/ceramics.html','utf8').replace(/<title>.*?<\/title>/,'<title>Cueframe Test Source</title>'));
  await source.addStyleTag({content:`
    html {background:#f4f2ec;color:#273b32;font:24px system-ui}
    body {background:white;width:650px;padding:42px 60px;margin:50px auto;border-radius:20px}
    body:before{content:"CEDAR & CLAY";letter-spacing:4px;font-size:17px}
    h1{font: bold 48px Georgia} h2{font-size:26px} p{color:#66594e}
    p,button{padding:12px;border-radius:8px} button{color:white;background:#214437;border:0;font:inherit;width:100%;margin-top:14px}
    [data-focus]{outline:5px solid #714adb;outline-offset:5px}
  `});
  if(!live){
    const denied=await ctx.newPage();
    const transfers=[];
    denied.on('request',r=>{if(r.method()==='POST')transfers.push(r.url())});
    await denied.goto(url);
    await denied.evaluate(()=>{
      navigator.mediaDevices.getDisplayMedia=async()=>{throw new DOMException('Canceled','NotAllowedError')};
    });
    await denied.click('#record');await denied.click('#recordLocal');
    await denied.waitForSelector('#recordError:text("Screen sharing")');
    await denied.evaluate(()=>{
      navigator.mediaDevices.getDisplayMedia=async()=>{
        const canvas=document.createElement('canvas');
        const stream=canvas.captureStream();
        window.testScreen=stream.getVideoTracks()[0];
        return stream;
      };
      navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('No mic','NotAllowedError')};
    });
    await denied.click('#recordLocal');await denied.waitForSelector('#recordError:text("microphone permission")');
    assert.equal(await denied.evaluate(()=>window.testScreen.readyState),'ended');
    await denied.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{window.allowMic=resolve});
    });
    await denied.click('#recordLocal');
    await denied.waitForFunction(()=>!!window.allowMic);
    await denied.evaluate(()=>{
      window.testScreen.stop();
      window.testScreen.dispatchEvent(new Event('ended'));
    });
    await denied.waitForSelector('#recordError:text("sharing ended")');
    await denied.evaluate(()=>{
      const stream=document.createElement('canvas').captureStream();
      window.lateTrack=stream.getVideoTracks()[0];
      window.allowMic(stream);
    });
    await denied.waitForFunction(()=>window.lateTrack.readyState==='ended');
    console.log('PASS stop sharing during microphone prompt releases late permission stream');
    assert.deepEqual(transfers,[]);
    await denied.close();
    console.log('PASS denied screen or mic access stops capture and sends nothing');
  }
  const page=await ctx.newPage();
  const errors=[],posts=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname)});
  if(!live){
    await page.route('**/api/astra/status',r=>r.fulfill({json:{available:true}}));
    const fixture=JSON.parse(fs.readFileSync('dist/ceramics-analysis.json'));
    if(process.env.FULL_CAPTURE!=='1'){
      // Align the simulated timestamps to the short test recording.
      fixture.cards.forEach((card,i)=>{card.at=card.frameAt=[.3,.8,1.5][i]});
    }
    await page.route('**/api/astra/analyze',r=>r.fulfill({json:fixture}));
  }
  page.setDefaultTimeout(15000);
  await page.goto(url);await page.waitForSelector('#preview:enabled');
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const start=async id=>{
    await page.click('#record');await page.waitForSelector('#recordAI:enabled');
    await shot('setup');await page.click('#'+id);
    await page.waitForSelector('#capturing:visible,#recordError:visible');
    assert(await page.isVisible('#capturing'),await page.innerText('#recordError'));
    assert.equal(await page.locator('#monitor').evaluate(v=>v.srcObject.getVideoTracks()[0].getSettings().displaySurface),'browser');
  };
  if(!live){
    await start('recordAI');await page.waitForTimeout(800);await page.click('#discard');
    assert.equal(await page.locator('#monitor').evaluate(v=>v.srcObject),null);
    await page.evaluate(()=>{
      const getMic=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async opts=>{
        const stream=await getMic(opts);
        window.testMic=stream.getAudioTracks()[0];
        return stream;
      };
    });
    await start('recordAI');await page.waitForTimeout(1300);
    await page.evaluate(()=>{window.testMic.stop();window.testMic.dispatchEvent(new Event('ended'))});
    await page.waitForSelector('#recordError:visible');
    assert(await page.isVisible('#rawClip'),'interrupted recording must be recoverable');
    const [partial]=await Promise.all([page.waitForEvent('download'),page.click('#rawClip')]);
    assert(fs.statSync(await partial.path()).size>0);
    assert.deepEqual(posts,[]);await page.click('#dismissRecord');
    console.log('PASS interrupted capture offers a local partial download without analysis');
    await start('recordLocal');await page.waitForTimeout(2200);await page.click('#finishRecord');
    await page.waitForSelector('#saveClip:visible');assert.equal(posts.length,0);
    const prompt=page.waitForEvent('dialog').then(async dialog=>{
      assert.match(dialog.message(),/Discard the video/);
      await dialog.dismiss();
    });
    await page.click('#reset');await prompt;
    assert(await page.isVisible('#saveClip'));
    const saved=page.waitForEvent('download');await page.click('#saveClip');
    assert((await (await saved).path()));
    console.log('PASS discard and local-only capture sent zero requests, unsaved recording protected');
  }
  await page.evaluate(()=>{
    const send=fetch;
    window.fetch=async(...args)=>{
      const r=await send(...args);
      if(new URL(r.url).pathname==='/api/astra/analyze')window.observed=r.clone().json();
      return r;
    };
  });
  await start('recordAI');
  const startTime=Date.now();
  const full=live||process.env.FULL_CAPTURE==='1';
  const focus=async(selector,when)=>{
    await page.waitForTimeout(Math.max(0,when-(Date.now()-startTime)));
    await source.evaluate(sel=>{document.querySelector('[data-focus]')?.removeAttribute('data-focus');document.querySelector(sel).setAttribute('data-focus','')},selector);
    await source.hover(selector);
  };
  await focus('p:first-of-type',full?2700:200);
  await focus('p:last-of-type',full?8700:600);
  await focus('button',full?14600:1100);
  await page.waitForTimeout(full?2000:700);await shot('recording');
  await page.waitForTimeout(full?3400:500);
  assert.equal(posts.length,0);
  const response=page.waitForResponse(r=>r.url().includes('/api/astra/analyze'),{timeout:155000});
  const end=Date.now();await page.click('#finishRecord');
  await page.waitForSelector('#saveClip:visible');
  const download=page.waitForEvent('download');await page.click('#saveClip');
  const file=path.join(dir,'browser-capture.mp4');await (await download).saveAs(file);
  const {inspectClip}=await import('../server/handler.mjs');
  const data=fs.readFileSync(file);
  const duration=inspectClip(data);
  console.log('Captured tab',data.length,'bytes, duration',duration);
  assert(duration>1&&duration<=60 && data.length<4000000);
  assert.equal(await page.locator('#monitor').evaluate(v=>v.srcObject),null);
  const res=await response;
  await page.waitForFunction(()=>!document.getElementById('analyze').disabled,null,{timeout:155000});
  const result=await page.evaluate(()=>window.observed);
  console.log(live?'Live':'Simulated',res.status(),Date.now()-end,'ms',JSON.stringify(result));
  assert.equal(res.status(),200);
  assert.deepEqual(posts,['/api/astra/analyze']);
  assert(result.videoReads>0);assert.match(result.model,/^gpt-6\.3-astra/);
  await shot('review');
  const index=result.cards.findIndex(c=>c.target==='Continue to payment'&&/review order/i.test(c.replacement));
  assert(index>=0);
  await page.locator('.viewFrame').nth(index).click();await page.waitForSelector('#mark');
  await page.setInputFiles('#files','dist/ceramics.html');await page.waitForSelector('#savePatch:enabled');
  await page.fill('#path','dist/ceramics.html');await page.click('#diffPane summary');await shot('patch');
  const patch=page.waitForEvent('download');await page.click('#savePatch');
  const diff=path.join(dir,'review.patch');await (await patch).saveAs(diff);
  execFileSync('git',['apply','--check',diff]);
  assert.match(fs.readFileSync(diff,'utf8'),/^\+.*Review order/im);
  assert.deepEqual(errors,[]);
  console.log('PASS screen + microphone to automatic review and applicable patch');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
