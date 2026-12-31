import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {Temporal} from '@js-temporal/polyfill';
import {APP_CONFIG} from '../worker/config.js';
const root=new URL('../',import.meta.url);
const source=(await readFile(new URL('worker/index.ar.js',root),'utf8')).replace(/^import .*;$/gm,'').replace('export default {','globalThis.worker = {');
function harness(){
 const sql=new DatabaseSync(':memory:');
 return readFile(new URL('schema.sql',root),'utf8').then(schema=>{
 sql.exec(schema);const messages=[],store=new Map();
 const db = { async batch(stmts){const rows=[]; for(const stmt of stmts) rows.push(await stmt.run()); return rows}, prepare(q) { return { bind(...args) { return {
 first: async () => sql.prepare(q).get(...args),
 all: async () => ({results:sql.prepare(q).all(...args)}),
 run: async () => { const r=sql.prepare(q).run(...args); return {meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}; }
 }; } }; } };

 const kv={get:async(k,type)=>store.has(k)?type==='json'?JSON.parse(store.get(k)):store.get(k):null,put:async(k,v)=>store.set(k,v),delete:async k=>store.delete(k)};
 const ctx=vm.createContext({console,Request,Response,URL,TextEncoder,crypto,Date,Temporal,APP_CONFIG,capture:async(_token,_chat,text)=>{messages.push(text);return {ok:true}}});
 vm.runInContext(source,ctx);vm.runInContext('tgSend=capture; tgTyping=async()=>{};todayStr=()=>"2026-01-15";timeStr=()=>"12:30"',ctx);
 const env={HEALTH_DB:db,HEALTH_KV:kv,TELEGRAM_BOT_TOKEN:'synthetic',TELEGRAM_CHAT_ID:'1234',TG_WEBHOOK_SECRET:'synthetic'};
 async function send(text,owner=1234){const result=await ctx.handleTelegramWebhook(new Request('https://example.test/telegram-webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'synthetic'},body:JSON.stringify({message:{message_id:1,chat:{id:owner,type:'private'},from:{id:owner},text}})}),env);await result.task;return messages.at(-1);}
 return {sql,db,kv,store,ctx,env,messages,send};});
}
test('Arabic/Persian digits, month ranges, leap days and invalid dates',async()=>{
 const h=await harness();try{
 for(const text of ['من ٣ إلى ٦ أبريل ٢٠٢٤','۳-۶ أبريل ۲۰۲۴','2024-04-03 to 2024-04-06']) assert.deepEqual(JSON.parse(JSON.stringify(h.ctx.parseVacationPeriod(text))),{start:'2024-04-03',end:'2024-04-06'});
 assert.equal(h.ctx.parseVacationPeriod('٣٠ فبراير ٢٠٢٦ إلى ٣ مارس ٢٠٢٦'),null);
 assert.equal(h.ctx.parseVacationPeriod('٦ إلى ٣ سبتمبر ٢٠٢٦'),null);
 assert.equal(h.ctx.resolveWorkoutSplit('أرجل'),'Legs');
 assert.equal(h.ctx.arabicCommandInput('نص ١٢ عربي'),'نص ١٢ عربي');
 }finally{h.sql.close();}
});
test('Arabic command flows preserve records, vacation exclusions and fasting calculations',async()=>{
 const h=await harness();try{
 h.store.set('tg_saved_1234',JSON.stringify({'غداء':{description:'دجاج وأرز — English محفوظ',calories:600,protein_g:45,carbs_g:65,fat_g:18}}));
 assert.match(await h.send('/help'),/ملخص اليوم/);
 assert.match(await h.send('/meal غداء'),/سُجّلت/);
 assert.equal(h.sql.prepare('SELECT description FROM meals').get().description,'دجاج وأرز — English محفوظ');
 assert.match(await h.send('كرياتين'),/تم تسجيل تناوله/);
 assert.equal(h.sql.prepare('SELECT taken FROM supplements WHERE name=?').get('Creatine').taken,1);
 assert.match(await h.send('/workout أرجل'),/أرجل/);assert.equal(h.sql.prepare('SELECT split FROM workout_tags').get().split,'Legs');
 h.sql.prepare('INSERT INTO meals(date,time,description,calories) VALUES(?,?,?,?)').run('2026-01-14','21:10','عشاء افتراضي',500);
 assert.match(await h.send('/vacation'),/ما فترة الإجازة/);
 assert.match(await h.send('١٥ إلى ١٦ يناير ٢٠٢٦'),/سُجّلت الإجازة/);
 const day=await h.send('/today');assert.match(day,/دجاج وأرز — English محفوظ/);assert.match(day,/15 ساعة و20 دقيقة/);assert.match(day,/إجازة/);
 assert.match(day,/600/);assert.equal((await h.ctx.weeklyReview(h.db,h.env,'2026-01-15')).vacation_days,1);
 assert.equal(h.sql.prepare('SELECT COUNT(*) n FROM meals').get().n,2);
 const before=h.messages.length;await h.send('/today',9999);assert.equal(h.messages.length,before);
 assert.match(await h.send('/delete ١'),/حُذفت/);assert.equal(h.sql.prepare('SELECT COUNT(*) n FROM meals WHERE date=?').get('2026-01-15').n,0);
 assert.match(await h.send('/undo'),/تمت الاستعادة/);assert.equal(h.sql.prepare('SELECT COUNT(*) n FROM meals').get().n,2);
 }finally{h.sql.close();}
});
test('Arabic product confirmation supports yes and no without changing product fields',async()=>{
 const h=await harness();try{
 await h.ctx.kvSetPending(h.kv,1234,{type:'product',nameKey:'test',display_name:'منتج افتراضي',base_qty:100,base_unit:'g',calories:120,protein_g:2,carbs_g:28,fat_g:0});
 assert.equal(await h.ctx.botConfirmPending('synthetic',1234,1,h.db,h.kv,'لا'),true);
 assert.match(h.messages.at(-1),/أُلغي/);
 await h.ctx.kvSetPending(h.kv,1234,{type:'product',name_key:'test',display_name:'منتج افتراضي',base_qty:100,base_unit:'g',calories:120,protein_g:2,carbs_g:28,fat_g:0,package_qty:null});
 assert.equal(await h.ctx.botConfirmPending('synthetic',1234,1,h.db,h.kv,'نعم'),true);
 const row=h.sql.prepare('SELECT * FROM products WHERE name_key=?').get('test');
 assert.equal(row.base_unit,'g');assert.equal(row.calories,120);assert.equal(row.display_name,'منتج افتراضي');
 }finally{h.sql.close();}
});
test('Arabic pages are RTL, JS parses and source has no bidi control characters',async()=>{
 for(const file of ['public/ar/dashboard.html','public/ar/manage.html','public/ar/login.html']){
 const html=await readFile(new URL(file,root),'utf8');assert.match(html,/<html lang="ar" dir="rtl"/);
 assert.doesNotMatch(html,/[\u202A-\u202E\u2066-\u2069\uFB50-\uFDFF\uFE70-\uFEFF]/);
 for(const [,script] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(script);
 }
});

test('Arabic generation preserves every SQL statement and fragment',async()=>{
 const {parse}=await import('acorn');
 const extract=source=>{
 const result=[];
 function walk(node){
  if(!node||typeof node!=='object')return;
  const text=node.type==='Literal'&&typeof node.value==='string'?node.value:node.type==='TemplateElement'?node.value.cooked:null;
  if(text && /^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|WHERE|GROUP BY|ORDER BY|ON CONFLICT|VALUES|NOT EXISTS)\b/.test(text)) result.push(text);
  for(const value of Object.values(node))if(Array.isArray(value))value.forEach(walk);else if(value&&typeof value==='object')walk(value);
 }
 walk(parse(source,{ecmaVersion:'latest',sourceType:'module'}));return result;
 };
 const original=await readFile(new URL('worker/index.js',root),'utf8');
 assert.deepEqual(extract(source),extract(original));
});
