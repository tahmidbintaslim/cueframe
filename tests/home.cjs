// The scroll scene and the comparison on the home page.
const launch=require('./browser.cjs');
const assert=require('node:assert/strict');
const url=process.env.CUEFRAME_URL||'http://127.0.0.1:3000';
(async()=>{
 const browser=await launch();
 const open=async options=>{const p=await browser.newPage(options);await p.goto(url);return p};
 const go=async(p,part)=>{
  await p.evaluate(f=>{const s=document.querySelector('#story');scrollTo({top:s.offsetTop+(s.offsetHeight-innerHeight)*f,behavior:'instant'})},part);
 };
 try{
  let p=await open({viewport:{width:1280,height:800}});
  await p.waitForSelector('#story.pinned');
  assert.equal(await p.locator('#story .story-file li.in').count(),0);
  await go(p,.45);
  await p.waitForFunction(()=>document.querySelectorAll('#story .story-file li.in').length===2);
  await go(p,.96);
  await p.waitForFunction(()=>document.querySelectorAll('#story .story-file li.in').length===3&&+getComputedStyle(document.querySelector('#story')).getPropertyValue('--wrap')===1);
  await p.waitForFunction(()=>document.querySelector('#story video').currentTime>25);
  await go(p,0);
  await p.waitForFunction(()=>!document.querySelector('#story .story-file li.in'));
  assert.equal(await p.locator('#compare thead th:visible').count(),4);
  await p.setInputFiles('#file','dist/ceramics.mp4');
  await p.waitForSelector('#note:enabled');
  assert(await p.isHidden('#story'),'the scene must not sit above your own review');

  p=await open({viewport:{width:390,height:664}});
  assert.deepEqual(await p.locator('#compare thead th:visible').allInnerTexts(),['Cueframe','Loom']);
  await p.getByText('Marker.io',{exact:true}).first().click();
  assert.deepEqual(await p.locator('#compare thead th:visible').allInnerTexts(),['Cueframe','Marker.io']);

  for(const options of [{reducedMotion:'reduce'},{javaScriptEnabled:false},{viewport:{width:900,height:420}}]){
   p=await open(options);
   assert.equal(await p.locator('#story.pinned').count(),0);
   assert.equal(await p.locator('#story .story-file li:visible').count(),3);
   assert(await p.locator('#story').evaluate(s=>[...s.querySelectorAll('.story-file li')].every(l=>getComputedStyle(l).opacity==='1')));
  }
  console.log('PASS home page');
 }catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
})();
