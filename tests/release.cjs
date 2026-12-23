// Exercise the real public sample and download path. Never send a recording.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('./browser.cjs');
const site=process.env.CUEFRAME_URL||'https://cueframe.tahmid.space';
const origin=new URL(site).origin;

async function check(browser,width){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<600});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const req=route.request();
    const url=new URL(req.url());
    if(['GET','HEAD'].includes(req.method()) && url.origin===origin && url.pathname!=='/api/astra/analyze')return route.continue();
    errors.push(req.method()+' '+url.pathname);
    return route.abort();
  });
  try {
    const [response]=await Promise.all([page.waitForResponse('**/api/astra/status'),page.goto(site)]);
    assert.equal(response.status(),200);
    const state=await response.json();
    if(process.env.EXPECT_LOCAL_ONLY==='1')assert.equal(state.localOnly,true);
    if(state.localOnly)assert.equal(state.available,false);
    if(await page.locator('#consent-bar').count())await page.click('[data-v=no]');
    await page.waitForSelector('#preview:enabled');
    await page.setInputFiles('#file','docs/cedar-and-clay.cueframe');
    await page.waitForSelector('#myClip:visible');
    await page.waitForSelector('#cards .seek:enabled');
    if(state.localOnly)assert(await page.isHidden('#analyze'));
    assert.equal(await page.innerText('#count'),'1 of 3 done');
    await page.locator('#cards .seek').last().click();
    await page.waitForFunction(()=>document.querySelector('#video').currentTime>15.5);
    await page.locator('#cards .done').last().click();
    await page.click('#saveReview');
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#exportReview')]);
    const buffer=await fs.readFile(await download.path());
    await page.reload();
    await page.waitForSelector('#preview:enabled');
    await page.setInputFiles('#file',{name:'saved.cueframe',mimeType:'application/octet-stream',buffer});
    await page.waitForSelector('#myClip:visible');
    await page.waitForSelector('#cards .viewFrame:enabled');
    assert.equal(await page.innerText('#count'),'2 of 3 done');
    await page.locator('#cards .viewFrame').last().click();
    await page.setInputFiles('#files','dist/ceramics.html');
    await page.waitForSelector('#savePatch:enabled');
    assert.equal(await page.inputValue('#replacement'),'Review order');
    assert.deepEqual(errors,[]);
    console.log('PASS',origin,width+'px','replay, change, save, restore, patch and no uploads. Local only:',state.localOnly);
  } finally {await page.close()}
}
(async()=>{
 const browser=await chromium();
 try {for(const width of [390,1440])await check(browser,width)}
 finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
