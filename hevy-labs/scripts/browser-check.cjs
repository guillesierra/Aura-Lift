/* Local isolated UI regression. Not part of npm test: optional Chromium/Playwright dev tools. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const {createServer}=await import('../src/server.mjs');
 const server=createServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try {
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
  const base='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+"/insights");await page.locator('#recommendations .card').first().waitFor();
  assert.equal(await page.locator('#recommendations .card').count(),3);
  assert.match(await page.locator('#recommendations').innerText(),/Stable estimate, more work/);
  assert.match(await page.locator('#recommendations').innerText(),/Performance dip/);
  assert.equal(await page.locator('#comparable').textContent(),'3');
  await page.screenshot({path:'artifacts/desktop-demo.png',fullPage:true});
  await page.locator('#language').click();assert.match(await page.locator('#priority-title').textContent(),/Tus próximos pasos/);
  await page.locator('#session').selectOption('demo-3');await page.waitForFunction(()=>document.querySelector('#session').value==='demo-3'&&document.querySelector('#session').options.length===5&&document.querySelector('#recommendations').innerText.includes('previas'));
  await page.locator('#connection').click();assert.match(await page.locator('#error').textContent(),/aún no está configurada/);
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true});
  mobile.on('pageerror',e=>errors.push(e.message));await mobile.goto(base+"/insights");await mobile.locator('#recommendations .card').first().waitFor();
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'no mobile horizontal overflow');
  await mobile.screenshot({path:'artifacts/mobile-demo.png',fullPage:true});
  await mobile.goto(base+'/coach');
  await mobile.locator('#manual').click();assert.equal(await mobile.locator('#source').innerText(),'SIN SENSOR');
  await mobile.locator('#sim').click();const [download]=await Promise.all([mobile.waitForEvent('download'),mobile.locator('#export-plan').click()]);
  assert.equal(download.suggestedFilename(),'aura-lift-routine.json');const plan=JSON.parse(require('fs').readFileSync(await download.path(),'utf8'));assert.equal(plan.exercises.length,2);assert.equal(Object.hasOwn(plan,'id'),false);await mobile.locator('#sim').click();
  await mobile.locator('#speed').click();await mobile.locator('#primary').click();assert.match(await mobile.locator('#phase').innerText(),/SERIE EN CURSO/);
  await mobile.waitForFunction(()=>document.querySelector('#cue').textContent.includes('técnica'),{},{timeout:20000});
  await mobile.evaluate(()=>window.scrollTo(0,0));assert.ok(await mobile.evaluate(()=>{const r=document.querySelector('.controls').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),'active controls visible');
  await mobile.screenshot({path:'artifacts/mobile-coach-working.png'});
  await mobile.locator('#speed').click();await mobile.locator('#primary').click();assert.match(await mobile.locator('#timer').innerText(),/^01:(29|30)$/);
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'no Coach mobile horizontal overflow');
  await mobile.screenshot({path:'artifacts/mobile-coach.png'});
  assert.deepEqual(errors,[]);
  console.log('Browser UI: desktop/mobile, language, session picker, OAuth-disabled state, no JS exceptions — passed.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
