// Reproducible public media. All records are synthetic; no network/provider calls.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Temporal } from '@js-temporal/polyfill';
import { chromium } from 'playwright';
import { APP_CONFIG } from '../worker/config.js';
const arabic=process.argv.includes('--ar');
const translations=JSON.parse(await readFile(new URL('../locales/ar.json',import.meta.url),'utf8'));
const t=value=>arabic?(translations.media[value] || value):value;
const root = new URL('../', import.meta.url);
const out = new URL(arabic?'docs/screenshots/ar/':'docs/screenshots/', root);
await mkdir(out, { recursive: true });
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(await readFile(new URL('schema.sql', root), 'utf8'));
const db = { async batch(stmts){const rows=[]; for(const stmt of stmts) rows.push(await stmt.run()); return rows}, prepare(sql) { return { bind(...args) { return {
  first: async () => sqlite.prepare(sql).get(...args),
  all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  run: async () => { const r = sqlite.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
}; } }; } };
const store = new Map();
const savedName=arabic?'غداء':'lunch';
store.set('tg_saved_1234', JSON.stringify({[savedName]:{description:arabic?'دجاج وأرز وخضراوات':'Chicken, rice and vegetables',calories:600,protein_g:45,carbs_g:65,fat_g:18}}));
const kv = { get: async (key, type) => { const value = store.get(key); return value == null ? null : type === 'json' ? JSON.parse(value) : value; }, put: async (key,value) => store.set(key,value), delete: async key => store.delete(key) };
let messages = [];
const context = vm.createContext({ console, Request, Response, URL, TextEncoder, crypto, Date, Temporal, APP_CONFIG:arabic?{...APP_CONFIG,supplements:["فيتامين د","كرياتين"],supplementAliases:{creatine:"كرياتين","vit d":"فيتامين د"}}:APP_CONFIG,
  capture: async (_token,_chat,text) => { messages.push({role:'bot',text}); return {ok:true}; },
});
const source = (await readFile(new URL(arabic?'worker/index.ar.js':'worker/index.js',root),'utf8')).replace(/^import .*;$/gm,'').replace('export default {','globalThis.worker = {');
vm.runInContext(source,context);
vm.runInContext('tgSend = capture; tgTyping = async () => {}; todayStr = () => "2026-01-15"; timeStr = () => "12:30";',context);
const env = {HEALTH_DB:db, HEALTH_KV:kv, TELEGRAM_BOT_TOKEN:'synthetic', TELEGRAM_CHAT_ID:'1234', TG_WEBHOOK_SECRET:'synthetic'};
let mid=0;
async function send(text) {
  messages.push({role:'user',text});
  const r=await context.handleTelegramWebhook(new Request('https://example.test/telegram-webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'synthetic'},body:JSON.stringify({message:{message_id:++mid,chat:{id:1234,type:'private'},from:{id:1234},text}})}),env);
  await r.task;
  assert.equal(messages.at(-1).role,'bot');
  assert.doesNotMatch(messages.at(-1).text,/❌|Error|could not/);
}
const scenes=[];
await send('/meal '+savedName);
await send(arabic?'كرياتين':'creatine');
assert.equal(sqlite.prepare('SELECT calories FROM meals').get().calories,600);
scenes.push({file:'telegram-logging',title:t("Log a saved meal. Update your checklist."),note:t("A saved lunch is preloaded for this example. Nutrition values are synthetic."),messages});
messages=[];
await send('/vacation');
await send(arabic?'٣ إلى ٦ فبراير ٢٠٢٦':'2026-02-03 to 2026-02-06');
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM vacation_periods').get().n,1);
scenes.push({file:'telegram-vacation',title:t("Register a vacation in two messages."),note:t("Daily records remain visible. Vacation days are excluded from weekly totals."),messages});
messages=[];
sqlite.prepare('INSERT INTO meals(date,time,description,calories) VALUES (?,?,?,?)').run('2026-01-14','21:10','Synthetic previous dinner',500);
await send('/today');
assert.match(messages.at(-1).text,arabic?/15 ساعة و20 دقيقة/:/15h 20m/);
scenes.push({file:'telegram-today',title:t("Check your day from Telegram."),note:t("Fasting is estimated from logged intake times. No tracker is connected in this example."),messages});
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=s=>escape(s).replace(/\/[a-z]+(?:@\w+)?|\d{4}-\d{2}-\d{2}/g,m=>`<bdi dir="ltr">${m}</bdi>`).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*([^*]+)\*/g,'<strong>$1</strong>').replace(/_([^_]+)_/g,'<em>$1</em>');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined,headless:true});
try {
  const page=await browser.newPage({viewport:{width:880,height:1000},deviceScaleFactor:1});
  await page.route('**/*',r=>r.abort());
  for(const scene of scenes){
    await page.setContent(`<!doctype html><html lang="${arabic?'ar':'en'}" dir="${arabic?'rtl':'ltr'}"><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;padding:40px;background:#f0f5f7;color:#17313a;font-family:Arial,sans-serif}.badge{font-size:13px;letter-spacing:1.5px;color:#336c7e;font-weight:bold}h1{font-size:30px;line-height:1.15;margin:16px 0 12px}.note{font-size:16px;line-height:1.5;color:#506873;margin-bottom:26px}.chat{border:1px solid #d4e0e6;border-radius:20px;overflow:hidden;background:#e4edf2}.top{background:#fff;padding:18px 24px;border-bottom:1px solid #d4e0e6;font-size:19px;font-weight:bold}.sub{display:block;font-size:12px;color:#607d8b;font-weight:normal;margin-top:5px}.thread{padding:24px;display:flex;flex-direction:column;gap:14px}.bubble{max-width:92%;padding:16px 20px;font-size:18px;line-height:1.5;border-radius:15px;white-space:pre-wrap;overflow-wrap:anywhere}.bot{align-self:flex-start;background:white;border-bottom-left-radius:4px}.user{align-self:flex-end;background:#d7edcc;border-bottom-right-radius:4px}.who{display:block;font-size:11px;font-weight:bold;color:#526d79;margin-bottom:7px;letter-spacing:.8px}code{font:inherit;color:#145c79;direction:ltr;unicode-bidi:isolate}footer{font-size:13px;line-height:1.5;margin-top:20px;color:#506873}</style></head><body><div class="badge">${t("TELEGRAM HEALTH DASHBOARD \u00b7 EXAMPLE")}</div><h1>${escape(scene.title)}</h1><div class="note">${escape(scene.note)}</div><div class="chat"><div class="top">${t("Health Bot")}<span class="sub">${t("Illustrated Telegram conversation")}</span></div><div class="thread">${scene.messages.map(m=>`<div class="bubble ${m.role}"><span class="who">${t(m.role==='user'?'YOU':'HEALTH BOT')}</span>${format(m.text)}</div>`).join('')}</div></div><footer>${t("Synthetic data \u00b7 Actual command-handler responses in a local test.")}<br>${t("Illustrated chat layout, not a screenshot from Telegram. No live messages sent.")}</footer></body></html>`);
    assert.equal(await page.locator('.bubble').count(),scene.messages.length);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('body').screenshot({path:new URL(scene.file+'.png',out).pathname});
  }
  // Real dashboard rendering with synthetic fixtures and no external traffic.
  await page.unroute('**/*');
  const fixture=JSON.parse(await readFile(new URL(arabic?'demo/data.ar.json':'demo/data.json',root),'utf8'));
  await page.route('http://media.test/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/data') return route.fulfill({json:fixture});
    if(path==='/vendor/chart.umd.js') return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('public/vendor/chart.umd.js',root),'utf8')});
    if(path!=='/') return route.abort();
    return route.fulfill({contentType:'text/html',body:(await readFile(new URL(arabic?'public/ar/dashboard.html':'public/dashboard.html',root),'utf8')).replace('<body>','<body><p style="padding:12px;border:1px solid currentColor">عرض تجريبي — بيانات افتراضية / SYNTHETIC DEMO</p>')});
  });
  await page.setViewportSize({width:1280,height:1000});
  await page.goto('http://media.test/');
  await page.waitForFunction(()=>document.querySelector('#wsStatus').textContent===(document.documentElement.lang==='ar'?'متصل':'live'));
  if(await page.locator('html').getAttribute('data-theme')!=='light') await page.locator('#themeToggle').click();
  for(const view of ['today','progress','records']){
    await page.locator(`[data-view="${view}"]`).click();
    await page.waitForTimeout(700);
    await page.screenshot({path:new URL(view+'-light.png',out).pathname,fullPage:true});
  }
  await page.locator('[data-view="today"]').click();
  await page.locator('#themeToggle').click();
  await page.waitForTimeout(700);
  await page.screenshot({path:new URL('today-dark.png',out).pathname,fullPage:true});
  await page.locator('#themeToggle').click();
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(700);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:new URL('today-mobile.png',out).pathname,fullPage:true});
} finally {await browser.close(); sqlite.close();}
await writeFile(new URL(arabic?'docs/TELEGRAM-EXAMPLES.ar.md':'docs/TELEGRAM-EXAMPLES.md',root),(arabic?'# أمثلة محادثات تيليجرام\n\nبيانات افتراضية وردود من معالجات الأوامر الفعلية في اختبار محلي. الصور مرسومة للتوضيح، وليست من تطبيق تيليجرام. لا توجد طلبات خارجية.\n\n':'# Telegram chat examples\n\nSynthetic scenarios, generated from the actual command handlers in an in-memory database. No live Telegram or AI requests. The PNGs use an illustrated chat layout, not the Telegram app.\n\n')+scenes.map(s=>`## ${s.title}\n\n${s.note}\n\n![${s.title}](screenshots/${arabic?'ar/':''}${s.file}.png)\n\n`+s.messages.map(m=>`**${m.role==='user'?(arabic?'أنت':'You'):(arabic?'البوت':'Bot')}**\n\n`+m.text.split('\n').map(line=>line ? '> '+line : '>').join('\n')).join('\n\n')).join('\n\n')+'\n');
console.log('PASS: generated 5 dashboard screenshots and 3 illustrated Telegram examples from verified synthetic command flows.');
