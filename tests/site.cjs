const launchChromium=require('./browser.cjs').chromium;
const assert=require('node:assert/strict');
const site=process.env.CUEFRAME_URL||'http://127.0.0.1:3000';
(async()=>{
 const browser=await launchChromium();
 try {
 const errors=[];
 const page=await browser.newPage();
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 const links=new Set();
 for(const name of ['','docs','features','examples','help','github','privacy','terms','press','no-such-review']){
  const route=site+'/'+name;
  await page.setViewportSize({width:1440,height:960});
  const r=await page.goto(route,{waitUntil:'domcontentloaded'});
  assert.equal(r.status(), name==='no-such-review'?404:200,route);
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('footer').count(),1);
  assert.equal(await page.locator('.brand img[src="/cueframe-reverse.svg"]').count(),2);
  if(!name){
   await page.waitForSelector('#feedbackClip');
   await page.evaluate(()=>document.fonts.ready);
   for(const selector of ['#welcome h1', '#welcome h1 span', '#record']){
    const styles=await page.locator(selector).evaluate(el=>[getComputedStyle(el).fontFamily,getComputedStyle(el).fontStyle]);
    assert.match(styles[0],/^Inter/);
    assert.equal(styles[1],'normal');
   }
   assert.match(await page.locator('.clip-deck>span:not(.voice-track)').evaluate(el=>getComputedStyle(el).fontFamily),/IBM Plex Mono/);
   assert.equal(await page.locator('#record').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(81, 56, 207)');
  }
  assert.doesNotMatch(await page.locator('body').innerText(),/gpt-6|astra/i);
  for(const url of await page.locator('a[href]').evaluateAll(list=>list.map(a=>a.href))) if(url.startsWith(site))links.add(url);
  for(const width of [1440,1120,910,768,390,320]){
   await page.setViewportSize({width,height:width>900?960:844});
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(await page.locator('#nav-toggle').evaluate(el=>!el.offsetWidth || el.getBoundingClientRect().right<=el.parentElement.getBoundingClientRect().right),'Menu outside header at '+width);
   assert(overflow<=0,name+' '+width+' scrolls '+overflow);
   if(!name){
    assert(await page.locator('#feedbackClip').evaluate(el=>el.getBoundingClientRect().top<innerHeight),'Homepage video below the fold at '+width);
    assert(await page.locator('#watch').isVisible(),'Demo button hidden at '+width);
   }
   if(width===1440 || width===390) await page.screenshot({path:'/tmp/cs-'+(name||'app')+'-'+width+'.png',fullPage:true});
  }
  await page.locator('#nav-toggle').click();
  assert(await page.locator('#pages').isVisible());
  await page.keyboard.press('Escape');
  assert(await page.locator('#pages').isHidden());
 }
 // Visitors can hear the request, scrub to the result, then open the editor.
 await page.goto(site+'/');
 await page.locator('.clip-play').click();
 await page.waitForFunction(()=>document.querySelector('#feedbackClip').currentTime>0.1);
 await page.locator('.clip-play').click();
 await page.getByRole('button',{name:'Mute example'}).click();
 assert(await page.locator('#feedbackClip').evaluate(el=>el.muted && el.paused));
 await page.getByRole('slider',{name:'Seek button review'}).press('End');
 await page.locator('.clip-task.applied').waitFor();
 // Changing the example stops the previous clip, keeps mute and resets the result.
 for(const [name,request] of [['Typography review','selected finish'],['Layout review','above the heading']]){
  const previous=await page.locator('#feedbackClip').elementHandle();
  const thumbnail=page.getByRole('button',{name,exact:true});
  await thumbnail.click();
  assert.equal(await thumbnail.getAttribute('aria-pressed'),'true');
  assert(await previous.evaluate(el=>el.paused));
  assert(await page.locator('#feedbackClip').evaluate(v=>v.paused && v.muted && v.currentTime===0));
  assert.equal(await page.locator('.clip-task.applied').count(),0);
  await page.locator('.clip-task').click();
  await page.locator('.clip-captions').filter({hasText:request}).waitFor();
 }
 await page.locator('#trySample').click();
 assert(await page.locator('#feedbackClip').evaluate(el=>el.paused));
 assert(await page.locator('#video').evaluate(el=>el.getBoundingClientRect().top<innerHeight));
 // Export examples stay out of the initial view and remain shareable by URL.
 await page.goto(site+'/');
 assert(await page.locator('#p-md').isHidden());
 await page.goto(site+'/#outputs');
 await page.locator('#c1').check();
 assert.match(await page.innerText('#hmd'),/^- \[x\]/);
 await page.locator('#t-md').focus();
 for(const panel of ['#p-is','#p-pa','#p-pr','#p-md']){
  await page.keyboard.press('ArrowRight');
  assert(await page.locator(panel).isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow in '+panel);
 }
 await page.goto(site+'/examples');
 const file=page.waitForEvent('download');
 await page.getByText('Download HTML').click();
 const download=await file;
 assert.equal(download.suggestedFilename(),'ceramics.html');
 assert.match(await require('node:fs/promises').readFile(await download.path(),'utf8'),/<button>Continue to payment<\/button>/);
 await page.goto(site+'/help#size');
 assert(await page.locator('#size').evaluate(el=>el.open));
 await page.fill('#query','unique nonsense');
 assert.equal(await page.locator('.answers details:visible').count(),0);
 await page.fill('#query','patch');
 assert(await page.locator('#patch').isVisible());
 await page.setViewportSize({width:1440,height:940});
 await page.goto(site+'/docs');
 await page.getByRole('link',{name:'File and usage limits'}).click();
 assert(page.url().endsWith('#limits'));
 await page.goto(site+'/');
 await page.fill('#note','Check text');
 const popup=page.waitForEvent('popup');
 await page.locator('#pages a[href="/docs"]').click();
 const tab=await popup;
 await tab.close();
 assert.equal(await page.inputValue('#note'),'Check text');
 for(const url of links){
  const u=new URL(url);
  if(u.hash && !['#demo','#preview'].includes(u.hash)){
    await page.goto(url,{waitUntil:'domcontentloaded'});
    assert.equal(await page.locator(u.hash).count(),1,url);
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Passed route status, responsive layout, menu, help search, notes, anchors and page errors.',links.size,'internal URLs');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
