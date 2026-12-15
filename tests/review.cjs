'use strict';
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const url = process.env.CUEFRAME_URL || 'http://localhost:3088';
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const errors = [];
    const uploads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {if (request.method() === 'POST') uploads.push(request.url());});
    await page.goto(url);
    await page.getByRole('heading',{name:'Checkout walkthrough',level:1}).waitFor();
    await page.waitForFunction(() => document.querySelector('#video').readyState >= 1);
    await page.getByText('Sample · 26s',{exact:true}).waitFor();
    await page.waitForFunction(()=>document.querySelectorAll('#cards li').length===3);
    assert.doesNotMatch(await page.locator('body').textContent(),/gpt-?6|astra/i);
    await page.locator('#jump').click();
    assert.ok(await page.locator('#video').evaluate(v=>{v.pause();return v.currentTime>=10 && v.currentTime<11;}));
    await page.locator('#video').evaluate(v=>v.currentTime=0);
    const price = page.locator('#cards li').nth(1);
    await price.locator('summary').click();
    assert.match(await price.innerText(), /At payment.*261[.]00/);
    await price.locator('summary').click();
    await page.screenshot({path:'/tmp/cueframe-review-desktop.png',fullPage:true});
    assert.equal(await page.locator('#duration').textContent(),'00:26');
    for (const [type, at, phrase] of [
      ['delivery dates',3.4,'when they’ll arrive'],
      ['order total',10.7,'add the $12'],
      ['button copy',19.8,'Continue to payment']
    ]) {
      await page.getByRole('button',{name:new RegExp('Play '+type+' feedback at')}).click();
      const current = await page.locator('#video').evaluate(v => {v.pause();return v.currentTime;});
      assert.ok(Math.abs(current-at)<0.6, type+' did not seek to '+at+': '+current);
      await page.locator('#captions').filter({hasText:phrase}).waitFor({timeout:3000});
    }
    await page.getByRole('button',{name:'Complete Update the total immediately when Express is selected'}).click();
    await page.getByRole('button',{name:'Done',exact:true}).click();
    assert.equal(await page.locator('#cards li').count(),1);
    await page.getByRole('button',{name:'Edit Update the total immediately when Express is selected'}).click();
    await page.getByLabel('Title',{exact:true}).fill('Include Express shipping in the total');
    await page.getByLabel(/Details/).fill('Show the full amount before the payment step.');
    await page.getByRole('button',{name:'Save',exact:true}).click();
    assert.equal(await page.locator('#cards h3').textContent(),'Include Express shipping in the total');
    await page.waitForFunction(()=>document.activeElement.getAttribute('aria-label')==='Edit Include Express shipping in the total');

    const pending = page.waitForEvent('download');
    await page.getByRole('button',{name:'Download full checklist as Markdown'}).click();
    const file = await pending;
    assert.equal(file.suggestedFilename(),'cueframe-revisions.md');
    const md = await readFile(await file.path(),'utf8');
    assert.match(md, /\[x\] 00:10 Include Express shipping in the total/);
    assert.match(md, /\[ \] 00:19 Rename the button to “Continue to payment”/);
    await page.getByRole('button',{name:'Edit Include Express shipping in the total'}).click();
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'Delete revision'}).click();
    assert.equal(await page.locator('#empty').textContent(),'No completed revisions yet.');
    await page.getByRole('textbox',{name:'New revision'}).fill('Check mobile spacing');
    await page.getByRole('button',{name:'Add revision'}).click();
    assert.equal(await page.getByRole('button',{name:'To do'}).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#cards h3').filter({hasText:'Check mobile spacing'}).count(),1);
    page.once('dialog',d=>d.accept());
    await page.locator('#file').setInputFiles('dist/checkout-review.mp4');
    await page.waitForFunction(() => !document.querySelector('#note').disabled && document.querySelector('#video').src.startsWith('blob:'));
    assert.equal(await page.locator('#cards li').count(),0);
    await page.getByRole('textbox',{name:'New revision'}).fill('Local recording note');
    await page.getByRole('button',{name:'Add revision'}).click();
    assert.equal(await page.locator('#cards h3').textContent(),'Local recording note');
    assert.equal(uploads.length,0);

    for (const width of [320,390,768]) {
      const mobile = await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});
      mobile.on('pageerror', error => errors.push(error.message));
      await mobile.goto(url);
      assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'horizontal overflow at '+width);
      await mobile.getByRole('button',{name:'How it works'}).click();
      assert.ok(await mobile.getByRole('dialog').isVisible());
      await mobile.keyboard.press('Escape');
      await mobile.getByRole('button',{name:'Record screen'}).click();
      assert.ok(await mobile.getByRole('button',{name:'Open an existing recording'}).isVisible());
      assert.ok(await mobile.locator('#recorder').evaluate(e=>e.scrollWidth<=e.clientWidth));
      await mobile.keyboard.press('Escape');
      if(width===390) await mobile.screenshot({path:'/tmp/cueframe-review-mobile.png',fullPage:true});
      await mobile.close();
    }
    assert.deepEqual(errors,[]);
    console.log('Passed: sample seeks, edit and focus, completion filtering, Markdown export, deletion, local recording with no upload, and 320/390/768 px layouts.');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
