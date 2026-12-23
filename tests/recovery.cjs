const assert=require('node:assert/strict');
const fs=require('node:fs');
const launch=require('./browser.cjs');
const url=process.env.CUEFRAME_URL||'http://127.0.0.1:3000';
const clip='dist/ceramics.mp4';
const data=JSON.parse(fs.readFileSync('dist/ceramics-analysis.json','utf8'));
(async()=>{
 const browser=await launch();
 let failures=0;
 async function check(name,run){
   const page=await browser.newPage({viewport:{width:390,height:810}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(7000);
   await page.route('**/api/astra/status',r=>r.fulfill({json:{available:true}}));
   // No recovery scenario can call the provider, even on a public host.
   await page.route('**/api/astra/analyze',r=>r.fulfill({json:data}));
   try{await run(page);assert.deepEqual(errors,[]);console.log('PASS',name)}
   catch(e){failures++;console.log('FAIL',name,e.message.slice(0,195),errors)}
   finally{await page.close()}
 }
 async function ready(p){await p.goto(url);await p.waitForSelector('#preview:enabled')}
 async function upload(p){
   await ready(p);await p.setInputFiles('#file',clip);
   await p.waitForSelector('#analyze:enabled');
 }
 async function analyze(p){await p.click('#analyze');await p.click('#sendClip')}
 const visible=(p,selector)=>p.waitForSelector(selector,{timeout:2400});
 try{
   await check('local review to frame, draft issue and patch without sending video',async p=>{
     await p.route('**/api/astra/status',r=>r.fulfill({json:{available:false,localOnly:true}}));
     const posts=[];
     p.on('request',r=>{if(r.method()==='POST')posts.push(r.url())});
     await ready(p);
     await p.click('#record');
     assert(await p.isHidden('#recordAI'));
     assert(await p.isHidden('#retryRecorder'));
     await p.click('#dismissRecord');
     await p.setInputFiles('#file',clip);
     await visible(p,'#note:enabled');
     assert(await p.isHidden('#analyze'));
     assert(await p.isHidden('#retryStatus'));
     await p.fill('#note','Change the checkout button');await p.click('#add button');
     await p.click('#cards .viewFrame');
     await visible(p,'#studio[open]');
     assert(await p.isHidden('#mark'));
     await p.setInputFiles('#files','dist/ceramics.html');
     await p.fill('#target','Continue to payment');await p.fill('#replacement','Review order');
     await visible(p,'#savePatch:enabled');
     await p.click('#exit');
     await p.click('#cards .viewFrame');
     assert.equal(await p.inputValue('#replacement'),'Review order');
     await visible(p,'#savePatch:enabled');
     await p.click('#issue');
     assert.match(await p.inputValue('#issueBody'),/Proposed text — Review order/);
     assert.equal(await p.inputValue('#issueTitle'),'Change the checkout button');
     assert.match(await p.inputValue('#issueBody'),/Recording 00:00/);
     assert.deepEqual(posts,[]);
   });
   await check('unsaved note guard clears after Markdown export',async p=>{
     await ready(p);
     const guarded=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
     assert.equal(await guarded(),false);
     await p.fill('#note','Move this up');
     assert.equal(await guarded(),true);
     await p.click('#add button');
     assert.equal(await guarded(),true);
     const file=p.waitForEvent('download');
     await p.click('#download');await file;
     assert.equal(await guarded(),false);
   });
   await check('checklist exports preserve patch warnings until the patch is saved',async p=>{
     await upload(p);
     const guarded=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
     await p.fill('#note','Update CTA');await p.click('#add button');
     await p.click('#cards .viewFrame');
     await p.setInputFiles('#files','dist/ceramics.html');
     await p.fill('#target','Continue to payment');await p.fill('#replacement','Review order');
     await visible(p,'#savePatch:enabled');await p.click('#exit');
     await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}}));
     await p.click('#copy');
     assert.match(await p.evaluate(()=>window.copied),/Update CTA/);
     assert(await guarded(),'copy cleared the patch warning');
     await Promise.all([p.waitForEvent('download'),p.click('#download')]);
     assert(await guarded(),'download cleared the patch warning');
     let warning;
     p.once('dialog',async d=>{warning=d.message();await d.dismiss()});
     await p.click('#reset');assert.match(warning,/patch/i);
     await p.click('#cards .viewFrame');
     assert.equal(await p.inputValue('#replacement'),'Review order');
     await Promise.all([p.waitForEvent('download'),p.click('#savePatch')]);
     assert.equal(await guarded(),false);
     await p.fill('#replacement','Confirm order');
     assert(await guarded(),'editing a saved patch must restore the warning');
     await p.fill('#replacement','Review order');assert.equal(await guarded(),false);
   });
   for(const mode of ['offline','unavailable'])await check(mode+' shows the local recording limit',async p=>{
     await p.addInitScript(()=>{
       Object.defineProperty(navigator,'mediaDevices',{value:{getDisplayMedia(){},getUserMedia(){}}});
       window.MediaRecorder={isTypeSupported:()=>true};
     });
     await p.route('**/api/astra/status',r=>mode==='offline'?r.abort():r.fulfill({json:{available:false}}));
     await ready(p);await p.click('#record');
     await visible(p,'#retryRecorder');await visible(p,'#recordLocal:enabled');
     assert(await p.isHidden('#recordAI'));assert(await p.isHidden('#recLimits'));
     assert(await p.isVisible('#localInfo'),'local limit missing');
     assert.match(await p.innerText('#localInfo'),/55 seconds/);
     await p.route('**/api/astra/status',r=>r.fulfill({json:{available:true}}));
     await p.click('#retryRecorder');await visible(p,'#recLimits');
     assert(await p.isHidden('#localInfo'));
   });
   await check('save, reopen and replay a portable review without uploading',async p=>{
     const posts=[];
     p.on('request',r=>{if(r.method()==='POST')posts.push(r.url())});
     await upload(p);
     await p.fill('#note','Update the button');await p.click('#saveReview');
     assert(await p.isHidden('#reviewExport'));
     await p.click('#add button');await p.click('#cards .done');
     await p.click('#cards .viewFrame');
     await p.fill('#target','Continue');await p.fill('#replacement','Review order');
     await p.click('#exit');await p.click('#saveReview');
     assert.match(await p.innerText('#reviewSummary'),/1 done/);
     const [download]=await Promise.all([p.waitForEvent('download'),p.click('#exportReview')]);
     assert.equal(download.suggestedFilename(),'review.cueframe');
     const buffer=fs.readFileSync(await download.path());
     assert(await p.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))));
     await p.reload();await visible(p,'#openReview');
     const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.click('#openReview')]);
     await picker.setFiles({name:'review.cueframe',mimeType:'application/octet-stream',buffer});
     await p.waitForSelector('#myClip:visible');
     await p.waitForSelector('#cards .viewFrame:enabled');
     assert.equal(await p.innerText('#cards h3'),'Update the button');
     assert.equal(await p.getAttribute('#cards .done','aria-pressed'),'true');
     await p.click('#cards .seek');await p.waitForFunction(()=>document.querySelector('#video').currentTime>0);
     await p.click('#cards .viewFrame');assert.equal(await p.inputValue('#replacement'),'Review order');
     await p.click('#exit');
     await p.setInputFiles('#file',{name:'bad.cueframe',mimeType:'application/octet-stream',buffer:buffer.subarray(0,30)});
     await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Cannot open'));
     assert.equal(await p.innerText('#cards h3'),'Update the button');
     assert.deepEqual(posts,[]);
   });
   await check('same-page demo link',async p=>{
     await ready(p);await p.goto(url+'/#demo');await visible(p,'#film[open]');
     await p.keyboard.press('Escape');await p.waitForSelector('#film',{state:'hidden'});
     // The close event runs in a later task than the dialog becoming hidden.
     await p.waitForFunction(()=>location.hash!=='#demo');
     await p.goto(url+'/#demo');await visible(p,'#film[open]');
   });
   await check('same-page preview link',async p=>{
     await ready(p);await p.goto(url+'/#preview');await visible(p,'#studio[open]');
     await p.click('#exit');await p.waitForFunction(()=>location.hash!=='#preview');
   });
   await check('a missing summary cannot erase a new note',async p=>{
     let complete;
     const blocker=new Promise(done=>complete=done);
     await p.route('**/astra-result.json',async r=>{await blocker;await r.fulfill({status:503,body:''})});
     await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForSelector('#note:enabled');
     await p.fill('#note','Keep this note');await p.click('#add button');complete();
     await visible(p,'#cards li:nth-child(4)');assert.match(await p.innerText('#cards'),/Keep this note/);
   });
   await check('temporary status outage can recover without losing notes',async p=>{
     let attempts=0;
     await p.route('**/api/astra/status',r=>++attempts===1?r.abort():r.fulfill({json:{available:true}}));
     await ready(p);await p.setInputFiles('#file',clip);await p.waitForSelector('#note:enabled');
     await p.fill('#note','Offline');await p.click('#add button');
     await visible(p,'#retryStatus');await p.click('#retryStatus');
     await visible(p,'#analyze:enabled');assert.match(await p.innerText('#cards'),/Offline/);
   });
   await check('cancel pending analysis, keep notes and retry',async p=>{
     let finish;
     const hold=new Promise(resolve=>finish=resolve);
     await p.route('**/api/astra/analyze',async r=>{await hold;await r.fulfill({json:data}).catch(()=>{})},{times:1});
     try{
       await upload(p);const pending=p.waitForRequest('**/api/astra/analyze');await analyze(p);await pending;
       await p.fill('#note','Keep local');await p.click('#add button');
       await visible(p,'#cancelAnalysis');await p.click('#cancelAnalysis');
       await visible(p,'#analyze:enabled');assert(await p.isEnabled('#record'));
       finish();await analyze(p);await visible(p,'#cards li:nth-child(4)');
       assert.match(await p.innerText('#cards'),/Keep local/);
     } finally {finish()}
   });
   await check('repeat analysis protects existing revisions while manual notes stay editable',async p=>{
     await upload(p);await analyze(p);await visible(p,'#reviewRequests');
     let finish;
     const hold=new Promise(resolve=>finish=resolve);
     await p.route('**/api/astra/analyze',async r=>{await hold;await r.fulfill({json:data}).catch(()=>{})});
     try {
       p.once('dialog',d=>d.accept());await analyze(p);await visible(p,'#cancelAnalysis');
       for(const id of ['.edit','.done','.viewFrame'])assert(await p.locator('#cards '+id).first().isDisabled(),id);
       assert(await p.isDisabled('#reviewRequests'));
       await p.fill('#note','Keep me');await p.click('#add button');
       assert(await p.locator('#cards li').filter({hasText:'Keep me'}).locator('.edit').isEnabled());
       await p.click('#cancelAnalysis');await visible(p,'#reviewRequests:enabled');
       assert(await p.locator('#cards .edit:enabled').count()===4);
     } finally {finish()}
   });
   await check('invalid analysis cannot replace an existing review',async p=>{
     await upload(p);await analyze(p);await visible(p,'#reviewRequests');
     await p.route('**/api/astra/analyze',r=>r.fulfill({json:{cards:[{at:2}]}}));
     p.once('dialog',d=>d.accept());await analyze(p);await visible(p,'#progress[data-error]');
     assert.equal(await p.locator('#cards li').count(),3);
     await p.click('#reviewRequests');await visible(p,'#studio[open]');
   });
   await check('sample preview failure still allows the frame to be reviewed',async p=>{
     await p.route('**/checkout.json',r=>r.fulfill({status:503,body:'Unavailable'}));
     await ready(p);await p.locator('.viewFrame').first().click();
     await visible(p,'#mark');assert(await p.isVisible('#listen'));assert(await p.isDisabled('#savePatch'));
   });
   await check('editing source text preserves repository path across requests',async p=>{
     await p.goto(url+'/?sample=ceramics#preview');await p.waitForSelector('#savePatch:enabled');
     await p.fill('#path','src/components/cart.html');
     await p.fill('#target','');await p.fill('#target','Continue to payment');
     assert.equal(await p.inputValue('#path'),'src/components/cart.html');
     await p.click('#prev');await p.click('#next');
     assert.equal(await p.inputValue('#path'),'src/components/cart.html');
   });
   await check('repeated target across overlapping matches blocks a wrong patch',async p=>{
     await p.goto(url+'/?sample=ceramics#preview');await p.waitForSelector('#savePatch:enabled');
     await p.setInputFiles('#files',{name:'a.html',mimeType:'text/html',buffer:Buffer.from('<b>AAA</b>')});
     await p.waitForSelector('#found:text("No exact match")');
     await p.fill('#target','AA');await p.fill('#replacement','B');
     assert(await p.isDisabled('#savePatch'));
   });
   await check('sample media failure does not leave playback actions enabled',async p=>{
     await p.route('**/checkout-review.mp4',r=>r.fulfill({status:404,body:'missing'}));
     await p.goto(url);await p.waitForFunction(()=>!!document.getElementById('video').error);
     await p.waitForSelector('#cards li:nth-child(3)',{state:'attached'});
     assert(await p.isDisabled('#preview'));assert(await p.isDisabled('#play'));
     assert.match(await p.innerText('#source'),/could not be played|unavailable/i);
   });
 } finally {await browser.close()}
 process.exitCode=failures?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
