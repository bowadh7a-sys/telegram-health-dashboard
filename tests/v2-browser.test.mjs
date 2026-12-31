import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sample,review} from '../demo/v2.mjs';

const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined});
try {
 for(const ar of [false,true]){
  const prefix=ar?'ar/':'';
  const page=await browser.newPage({viewport:{width:1280,height:920}});
  page.setDefaultTimeout(3500);
  const errors=[];
  page.on('pageerror',err=>{console.error(err.message);errors.push(err)});
  const html=await readFile('public/'+prefix+'health-2027.html','utf8');
  const data=sample(ar);
  await page.route('**/*',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/')return route.fulfill({contentType:'text/html',body:html});
   return route.fulfill({json:path==='/api/review'?review:data});
  });
  await page.goto('https://example.test/');
  await page.waitForSelector('#metric0');
  assert.equal(await page.locator('html').getAttribute('lang'),ar?'ar':'en');
  assert.match(await page.locator('#metric4').textContent(),ar?/الدهون المفقودة/:/Fat lost/);
  const capture=async name=>{
    if(process.env.MEDIA==='1')await page.screenshot({path:'docs/screenshots/'+prefix+name+'-v2.png',fullPage:true});
  };
  assert.equal(await page.locator('path[d="undefined"]').count(),0);
  if(ar)assert.doesNotMatch(await page.locator('main').innerText(),/[A-Za-z]{3,}/);
  await capture('overview');
  await page.selectOption('#primary','4');
  assert.match(await page.locator('.trends .big').textContent(),/^4 /);
  await page.click('#metric1');
  await page.click('#metric2');
  await page.click('#metric1');
  assert.equal(await page.locator('.plot').count(),2);
  await page.click('#metric1');
  await page.reload();
  await page.waitForSelector('.plot');
  assert.equal(await page.locator('.plot').count(),3);
  await page.click('nav button:nth-child(2)');
  await page.click('#metric0');
  await capture('progress');
  await page.click('details:first-of-type summary');
  await page.waitForSelector('.comparison table');
  assert.match(await page.locator('.comparison table').innerText(),/7.5/);
  if(ar)assert.doesNotMatch(await page.locator('main').innerText(),/[A-Za-z]{3,}/);
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:850});
    for(const i of [1,2,3,4]){
      await page.locator('nav button').nth(i-1).click();
      if(i===4)await page.waitForSelector('#results .row');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),prefix+width+' tab '+i);
    }
  }
  data.ib.at(-1).fat_mass_kg=25;
  await page.reload();
  await page.selectOption('#primary','4');
  assert.match(await page.locator('.trends .big').textContent(),/^-2 /);
  data.ib=data.ib.slice(-1);
  await page.reload();
  await page.waitForSelector('#metric4');
  assert.equal(await page.locator('.plot').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS 2027',ar?'Arabic':'English');
 }
} finally { await browser.close(); }
