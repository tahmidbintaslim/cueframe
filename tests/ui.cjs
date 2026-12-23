const launch=require('./browser.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.CUEFRAME_URL || 'http://127.0.0.1:3000';
const out=process.env.QA_DIR || '/tmp/cueframe-ui';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await launch();
 let checks=0;
 const issues=[],errors=[];
 console.log(browser.browserType().name(),browser.version(),'axe',require('axe-core/package.json').version,url);
 try {
 for(const width of [390,1440]){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:mobile?844:960},hasTouch:mobile,isMobile:mobile && browser.browserType().name()==='chromium',reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  const interact=async selector=>mobile?page.tap(selector):page.click(selector);
  const scan=async name=>{
    if(['preview','patch','manual-frame'].includes(name)) {
      await page.waitForFunction(()=>document.querySelector('#shot').getContext('2d').getImageData(10,10,1,1).data[3]===255);
    }
    await page.screenshot({path:out+'/'+name+'-'+width+'.png',fullPage:!(await page.locator('dialog[open]').count())});
    if(!await page.evaluate(()=>!!window.axe)) await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'));
    const data=await page.evaluate(async()=>{
      const a=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
      const overflow=document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll('dialog[open]')].some(el=>el.scrollWidth>el.clientWidth);
      return {overflow,violations:a.violations.map(v=>[v.id,v.impact,v.nodes.map(n=>n.target.join(' ')),v.nodes[0].failureSummary])};
    });
    checks++;
    if(data.violations.length||data.overflow){issues.push({name,width,...data});console.log(name,width,JSON.stringify(data));}
    else console.log(name,width,'OK');
  };
  for(const route of ['features','docs','examples','github','help','privacy','terms','press','no-such-review','']){
    await page.goto(url+'/'+route,{waitUntil:'domcontentloaded'});
    if(!route)await page.waitForSelector('#preview:enabled');
    if(route==='help')await interact('#size summary');
    await scan(route||'workspace');
  }
  if(mobile){
    await interact('#nav-toggle');await scan('menu');await page.keyboard.press('Escape');
    assert(await page.locator('#nav-toggle').evaluate(el=>el===document.activeElement));
  }
  await interact('#record');await scan('recorder');await page.keyboard.press('Escape');
  await interact('#preview');await page.waitForSelector('#mark');
  await scan('preview');
  await interact('#issue');await scan('issue');await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await interact('.edit');await scan('edit');await page.keyboard.press('Escape');
  await page.goto(url+'/?sample=ceramics#preview');
  await page.waitForSelector('#mark');await scan('patch');
  await page.goto(url);
  await page.setInputFiles('#file','dist/ceramics.mp4');
  await page.waitForSelector('#note:enabled');
  await page.fill('#note','Update the button label');
  await interact('#add button');
  await scan('manual-note');
  await interact('#saveReview');await scan('save-review');await page.keyboard.press('Escape');
  await interact('#cards .viewFrame');
  await page.waitForSelector('#studio[open]');
  await scan('manual-frame');
  await page.close();
 }
 }finally{await browser.close();fs.writeFileSync(out+'/scan.json',JSON.stringify({checks,issues,errors},null,2));}
 console.log(checks,'states;',issues.length,'with violations or overflow');
 assert.deepEqual(errors,[]);assert.equal(issues.length,0);
})().catch(e=>{console.error(e);process.exitCode=1});
