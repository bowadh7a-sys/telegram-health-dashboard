import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const root=new URL('../',import.meta.url);
test('Arabic dashboard, management and login render RTL and preserve numeric writes',async()=>{
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined,headless:true});
 try{
 const page=await browser.newPage(),errors=[],writes=[];
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 const data=JSON.parse(await readFile(new URL('demo/data.ar.json',root),'utf8'));
 const day={date:data.today,is_today:true,timezone:'UTC',vacation:true,fasting:data.summary.fasting,meals:[{id:1,...data.summary.meals[0]}],meal_totals:data.summary.meal_totals,supplements:[],labs:[],reports:[],activities:[],garmin:data.summary.garmin,inbody:null};
 await page.route('**/*',async route=>{
 const url=new URL(route.request().url()),path=url.pathname;
 if(url.hostname!=='arabic.test')return route.abort();
 if(path==='/api/data')return route.fulfill({json:data});
 if(path==='/api/day')return route.fulfill({json:day});
 if(path==='/api/vacations')return route.fulfill({json:{periods:[]}});
 if(path==='/api/edit'){writes.push(route.request().postDataJSON());return route.fulfill({json:{ok:true}});}
 if(path==='/api/supplement')return route.fulfill({json:{ok:true}});
 const file=path==='/vendor/chart.umd.js'?'public/vendor/chart.umd.js':path==='/manage'?'public/ar/manage.html':path==='/login'?'public/ar/login.html':'public/ar/dashboard.html';
 return route.fulfill({contentType:file.endsWith('.js')?'text/javascript':'text/html',body:await readFile(new URL(file,root),'utf8')});
 });
 await page.goto('http://arabic.test/');await page.waitForFunction(()=>document.querySelector('#wsStatus').textContent==='متصل');
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
 assert.equal(await page.locator('#calsIn').innerText(),'1450');
 assert.match(await page.locator('#hudFastingValue').innerText(),/15 ساعة و20 دقيقة/);
 assert.match(await page.locator('#todayWorkout').innerText(),/دفع/);
 assert.ok(await page.locator('#vacationNote').isVisible());
 await page.locator('.supp-btn').first().click();await page.waitForFunction(()=>document.querySelector('.supp-btn').classList.contains('taken'));
 await mkdir(new URL('artifacts',root),{recursive:true});
 let visible='';
 for(const width of [1280,768,390,360]){
 await page.setViewportSize({width,height:900});
 for(const view of ['today','progress','records']){
 await page.locator(`[data-view="${view}"]`).click();
 const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nodes:[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,id:e.id,cls:e.className,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right})).filter(e=>e.right>innerWidth+1||e.left< -1).slice(0,12)}));
 assert.ok(overflow.scroll<=width,`${width} ${view} overflows: ${JSON.stringify(overflow)}`);
 visible+=await page.locator('body').innerText();
 }
 }
 await writeFile(new URL('artifacts/arabic-visible-text.txt',root),visible);
 await page.goto('http://arabic.test/manage');await page.waitForSelector('section');
 assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
 const meal=page.locator('section').filter({has:page.locator('input[data-k="calories"]')}).first();
 await meal.locator('input[data-k="calories"]').first().fill('٧٢٠٫٥');
 await meal.locator('button.btn-save').first().click();
 await page.waitForFunction(()=>document.querySelector('#toast').textContent==='تم الحفظ');
 assert.equal(writes[0].fields.calories,720.5);
 assert.equal(writes[0].fields.description,day.meals[0].description);
 assert.match(await page.evaluate(()=>nowHM()),/^\d{2}:\d{2}$/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'manage overflows');
 await page.goto('http://arabic.test/login');
 assert.equal(await page.locator('button').innerText(),'تسجيل الدخول');assert.equal(await page.locator('form').getAttribute('action'),'/login');
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
