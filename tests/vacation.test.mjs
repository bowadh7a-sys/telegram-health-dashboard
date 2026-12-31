import { Temporal } from '@js-temporal/polyfill';
import { APP_CONFIG as defaults } from '../worker/config.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
// Synthetic labels and a non-UTC timezone exercise configuration, not a personal regimen.
// Synthetic vacation fixture, inserted only into the in-memory test database.
sqlite.exec("INSERT INTO vacation_periods(start_date,end_date,note) VALUES ('2015-09-03','2015-09-06','Test vacation')");
const db = {
  prepare(sql) {
    return {
      bind(...args) {
        return {
          first: async () => sqlite.prepare(sql).get(...args),
          all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
          run: async () => {
            const result = sqlite.prepare(sql).run(...args);
            return { meta: { last_row_id: Number(result.lastInsertRowid), changes: Number(result.changes) } };
          },
        };
      },
    };
  },
};
const source=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8').replace(/^import .*;$/gm,'');
const context=vm.createContext({console,Request,Response,URL,TextEncoder,crypto,Date,Temporal,APP_CONFIG:{...defaults, aiRecordContextEnabled:true,timezone:'Africa/Nairobi',calories:1950,protein:125,fat:68,supplements:['Sample A','Sample B','Sample C','Sample-D','Sample E'],supplementAliases:{'a':'Sample A','b':'Sample B','c':'Sample C','sample d':'Sample-D','sample e':'Sample E'}}});
vm.runInContext(source.replace('export default {','globalThis.worker = {'),context);
const review=vm.runInContext('weeklyReview',context),vacation=vm.runInContext('vacationForDate',context),handle=vm.runInContext('handleVacations',context);
for(let n=1;n<=7;n++) {
 const date=`2015-09-0${n}`;
 sqlite.prepare('INSERT INTO meals (date,time,description,calories,protein_g) VALUES (?,?,?,?,?)').run(date,'12:00','Test',1950,125);
 sqlite.prepare('INSERT INTO activities (date,name,duration_min) VALUES (?,?,?)').run(date,'Test',30);
 sqlite.prepare('INSERT INTO garmin_daily (date,steps,sleep_hours) VALUES (?,?,?)').run(date,7000,8);
 sqlite.prepare('INSERT INTO workout_tags (date,split) VALUES (?,?)').run(date,'Push');
}
assert.equal(await vacation(db,'2015-09-02'),undefined);
assert.ok(await vacation(db,'2015-09-03')); assert.ok(await vacation(db,'2015-09-06'));
assert.equal(await vacation(db,'2015-09-07'),undefined);
const r=await review(db,{},'2015-09-07');
assert.equal(r.eligible_days,3);assert.equal(r.vacation_days,4);assert.equal(r.logged_days,3);
assert.equal(r.workouts,3);assert.equal(r.workout_minutes,90);assert.equal(r.avg_calories,1950);assert.equal(r.avg_steps,7000);assert.equal(r.avg_sleep,8);assert.equal(r.splits[0].n,3);
assert.equal(r.period_start,'2015-09-01');
const request=body=>new Request('https://test/api/vacations',{method:'POST',body:JSON.stringify(body)});
for(const body of [{start_date:'2015-02-30',end_date:'2015-03-01'},{start_date:'2015-09-07',end_date:'2015-09-02'},{action:'remove',id:'bad'}]) assert.equal((await handle(request(body),db)).status,400);
assert.equal((await handle(request({start_date:'2015-09-01',end_date:'2015-09-07',note:'Full week'}),db)).status,200);
let full=await review(db,{},'2015-09-07');assert.equal(full.eligible_days,0);assert.equal(full.vacation_days,7);assert.equal(full.status,'Vacation');assert.equal(full.workouts,0);
await handle(request({start_date:'2015-09-01',end_date:'2015-09-07',note:'Updated'}),db);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM vacation_periods').get().n,2);
const id=sqlite.prepare("SELECT id FROM vacation_periods WHERE start_date='2015-09-01'").get().id;
await handle(request({action:'remove',id}),db);
assert.equal((await review(db,{},'2015-09-07')).eligible_days,3);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM meals').get().n,7);
const response=await context.worker.fetch(new Request('https://test/api/vacations'),{SESSION_SECRET:'test',DASHBOARD_TOKEN:'test'},{});
assert.equal(response.status,401);
const day = await vm.runInContext('getDayPayload',context)(db,'2015-09-03');
assert.equal(day.vacation.note,'Test vacation'); assert.equal(day.meals.length,1);
vm.runInContext('todayStr = () => "2015-09-07"',context);
const dashboard = await vm.runInContext('getDashboardData',context)(db,{HEALTH_KV:{get:async()=>null}});
assert.equal(dashboard.vacation,false);
assert.equal(dashboard.activities.length,3);
assert.equal(dashboard.workout_tags.length,3);
// Scheduled reminders must skip a vacation without sending a message.
vm.runInContext('datePartsInTz = () => ({date: "2015-09-06", time: "22:00"})',context);
const reminderEnv={HEALTH_DB:db,HEALTH_KV:{get:async()=>null},TELEGRAM_BOT_TOKEN:'test',TELEGRAM_CHAT_ID:'test'};
assert.equal((await vm.runInContext('sendDailyTelegramReminder',context)(reminderEnv)).skipped,'vacation');
assert.equal((await vm.runInContext('sendWeeklyTelegramReview',context)(reminderEnv)).skipped,'vacation');
for(const file of ['dashboard','manage']){
 const html=readFileSync(new URL('../public/'+file+'.html',import.meta.url),'utf8');
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
}
console.log('PASS: inclusive dates, adjacent dates, averages, workouts, overlaps, all-vacation week, historical end date, validation, upsert, removal, preserved records, auth, browser script syntax');

// Exercise the real webhook dispatcher with SQLite and mock Telegram/KV.
const messages=[];
context.captureMessage=async (_token,_chat,_midText,_reply)=>{messages.push(_midText); return {ok:true};};
vm.runInContext('tgSend = captureMessage',context);
const state=new Map();
const kv={get:async key=>state.get(key) || null,put:async(key,value)=>state.set(key,JSON.parse(value)),delete:async key=>state.delete(key)};
const webhook=vm.runInContext('handleTelegramWebhook',context);
const botEnv={HEALTH_DB:db,HEALTH_KV:kv,TELEGRAM_BOT_TOKEN:'test',TELEGRAM_CHAT_ID:'1234',TG_WEBHOOK_SECRET:'test-secret'};
let messageId=1;
async function send(text,extra={}) {
 const req=new Request('https://test/telegram-webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'test-secret'},body:JSON.stringify({message:{message_id:messageId++,chat:{id:1234},text,...extra}})});
 const result=await webhook(req,botEnv); await result.task;
}
const parse=vm.runInContext('parseVacationPeriod',context);
for (const value of ['3-6 September 2015','3 sept to 6 sept 2015','from 2015-09-03 to 2015-09-06','3–6 September']) {
 assert.equal(parse(value,2015).start,'2015-09-03'); assert.equal(parse(value,2015).end,'2015-09-06');
}
for (const value of ['31 February to 2 March 2015','6-3 September 2015','03/04 to 06/04','3 se to 6 se','2015-09-01 to 2015-09-03 extra']) assert.equal(parse(value,2015),null);
assert.equal(parse('30 December 2015 to 3 January 2016').end,'2016-01-03');
await send('/vacation'); assert.match(messages.at(-1),/What is the vacation period/);
await send('not dates'); assert.match(messages.at(-1),/could not read/); assert.ok(state.has('tg_vacation_period_1234'));
await send('3-6 September 2015'); assert.match(messages.at(-1),/2015-09-03 to 2015-09-06/);
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM vacation_periods WHERE start_date='2015-09-03'").get().n,1);
assert.equal(sqlite.prepare("SELECT note FROM vacation_periods WHERE start_date='2015-09-03'").get().note,'Test vacation');
assert.equal(state.has('tg_vacation_period_1234'),false);
await send('/vacation@HEALTHHealthBot'); await send('12-15 October 2015');
assert.equal(sqlite.prepare("SELECT end_date FROM vacation_periods WHERE start_date='2015-10-12'").get().end_date,'2015-10-15');
await send('/vacation'); await send('/cancel'); assert.match(messages.at(-1),/cancelled/);
await send('/vacation'); await send('/help'); assert.match(messages.at(-1),/HEALTH Health Bot/);assert.equal(state.has('tg_vacation_period_1234'),false);
await send('/vacation'); await send('',{photo:[{file_id:'fake'}]});assert.match(messages.at(-1),/What is the vacation period/);
state.set('tg_vacation_period_1234',{expires_at:0});await send('1-2 December 2015');assert.match(messages.at(-1),/expired/);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM meals').get().n,7);
console.log('PASS: Telegram command/reply flow, aliases, validation, duplicate preservation, registration, cancellation, other commands, attachments, expiry, no meal writes');

const trialEnv={CALORIE_TARGET:'1950',PROTEIN_TARGET:'125',NUTRITION_TRIAL_START:'2015-09-12',NUTRITION_TRIAL_END:'2015-10-09',NUTRITION_TRIAL_CALORIES:'2200',NUTRITION_TRIAL_PROTEIN:'145',NUTRITION_TRIAL_FAT_MAX:'80'};
const targets=vm.runInContext('nutritionTargets',context);
for (const date of ['2015-09-12','2015-10-09']) {
 assert.equal(targets(trialEnv,date).calories,2200);assert.equal(targets(trialEnv,date).protein_min_g,145);assert.equal(targets(trialEnv,date).trial,true);
}
for (const date of ['2015-09-11','2015-10-10']) {
 assert.equal(targets(trialEnv,date).calories,1950);assert.equal(targets(trialEnv,date).protein_min_g,125);assert.equal(targets(trialEnv,date).trial,false);
}
// 1700 kcal meets the old range but not the trial range; protein 125 likewise.
for (let day=8;day<=14;day++) sqlite.prepare('INSERT INTO meals (date,time,description,calories,protein_g) VALUES (?,?,?,?,?)').run(`2015-09-${String(day).padStart(2,'0')}`,'12:00','Mixed-target fixture',1700,125);
const mixed=await review(db,trialEnv,'2015-09-14');
assert.equal(mixed.cal_on_target_days,4);assert.equal(mixed.protein_days,4);
vm.runInContext('todayStr = () => "2015-09-12"',context);
const trialDashboard=await vm.runInContext('getDashboardData',context)(db,{...trialEnv,HEALTH_KV:{get:async()=>null}});
assert.equal(trialDashboard.targets.calories,2200);assert.equal(trialDashboard.snapshot.cal_target,2200);assert.equal(trialDashboard.snapshot.protein_target,145);
console.log('PASS: trial start/end, automatic baseline return, historical per-day adherence, dashboard targets');

assert.equal(targets(trialEnv,'2015-09-12').fat_max_g,80);
assert.equal(targets(trialEnv,'2015-10-09').fat_max_g,80);
assert.equal(targets(trialEnv,'2015-09-11').fat_max_g,68);
assert.equal(targets(trialEnv,'2015-10-10').fat_max_g,68);
assert.equal(trialDashboard.targets.fat_max_g,80);
console.log('PASS: trial fat ceiling and baseline restoration');

vm.runInContext('tgTyping = async () => ({ok:true})',context);
const modelCalls=[];
botEnv.GEMINI_API_KEY="test";
context.mockMessages=async(env,input)=>{
 if (env.testPlan) return {response:env.testPlan};
 if (input.max_tokens===180) return {response:'{"intent":"unsupported"}'};
 modelCalls.push(input.messages);
 return {response:'Your trial targets are 2,200 kcal, 145 g protein and a 80 g fat ceiling. What would you like to discuss?'};
};
vm.runInContext('geminiMessages = (...args) => mockMessages(...args)',context);
Object.assign(botEnv,trialEnv);
const mealCount=sqlite.prepare('SELECT COUNT(*) n FROM meals').get().n;
await send('Hello');assert.match(messages.at(-1),/trial targets/);
assert.equal(modelCalls.length,1);
assert.match(modelCalls[0][0].content,/"fat_max_g":80/);
await send('What about dinner?');assert.equal(modelCalls[1][1].content,'Hello');
assert.equal(modelCalls[1].at(-1).content,'What about dinner?');
await send('I ate chicken and rice');assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM meals').get().n,mealCount);
await send('today I feel tired');assert.equal(modelCalls.at(-1).at(-1).content,'today I feel tired');
await send('/ask can we discuss my progress?');assert.match(messages.at(-1),/trial targets/);
// Replaying a successful Telegram update must not call the model or send again.
const countBefore=modelCalls.length, deliveredBefore=messages.length;
messageId--;await send('/ask can we discuss my progress?');assert.equal(modelCalls.length,countBefore);assert.equal(messages.length,deliveredBefore);
await send('/newchat');assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM health_chat_turns').get().n,0);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM meals').get().n,mealCount);
await send('مرحبا');assert.equal(modelCalls.at(-1).length,2);
await send('x'.repeat(2001));assert.match(messages.at(-1),/2,000/);
const runModel=context.mockMessages;
context.mockMessages=async()=>{throw new Error('simulated offline');};
await send('How am I doing?');assert.match(messages.at(-1),/could not complete/);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM meals').get().n,mealCount);
context.mockMessages=runModel;
context.recordMeal=async()=>{context.mealCommandCalled=true;};
vm.runInContext('botMeal = recordMeal',context);
await send('/meal chicken 200g');assert.equal(context.mealCommandCalled,true);
console.log('PASS: chat dispatch, follow-up memory, current targets, chat/meal separation, command preservation, replay deduplication, reset, Arabic routing, length limits, AI failure');
const historicContext=await vm.runInContext('chatContext',context)(db,{...trialEnv,GEMINI_API_KEY:"test",testPlan:'{"intent":"intake","start_date":"2015-09-01","end_date":"2015-09-07"}'},'Food logging September 1-7?',[]);
assert.equal(historicContext.intake.logged_days,3);
assert.equal(historicContext.training.sessions,3);
assert.equal(historicContext.range.start,'2015-09-01');
console.log('PASS: conversational historical context respects explicit dates and vacation exclusions');
const objectPlan=await vm.runInContext('assistantDataPlan',context)({GEMINI_API_KEY:'test',testPlan:{intent:'intake',start_date:'2015-07-01',end_date:'2015-07-31'}},'July food logging');
assert.equal(objectPlan.start,'2015-07-01');assert.equal(objectPlan.end,'2015-07-31');
console.log('PASS: native structured model response parsing');

// Preserve exact supplement shortcuts without turning supplement discussion into writes.
const aliases=vm.runInContext('Object.entries(SUPP_ALIASES)',context);
for (const [alias,name] of aliases) {
 sqlite.prepare("DELETE FROM supplements WHERE date='2015-09-12'").run();
 const calls=modelCalls.length;
 await send(alias);
 assert.equal(sqlite.prepare("SELECT taken FROM supplements WHERE date='2015-09-12' AND name=?").get(name).taken,1);
 assert.equal(modelCalls.length,calls);
}
sqlite.prepare("INSERT INTO supplements(date,name,taken) VALUES ('2015-09-12','Sample E',1) ON CONFLICT(date,name) DO UPDATE SET taken=1").run();
await send('  SAMPLE E  ');
assert.equal(sqlite.prepare("SELECT taken FROM supplements WHERE date='2015-09-12' AND name='Sample E'").get().taken,0);
await send('/supp sample e');
assert.equal(sqlite.prepare("SELECT taken FROM supplements WHERE date='2015-09-12' AND name='Sample E'").get().taken,1);
for(const question of ['Should I take sample b?','What does sample e do?','I did not take sample c','constructor','__proto__']) {
 const before=JSON.stringify(sqlite.prepare('SELECT * FROM supplements ORDER BY id').all());
 const calls=modelCalls.length; await send(question);
 assert.equal(modelCalls.length,calls+1);
 assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM supplements ORDER BY id').all()),before);
}
sqlite.prepare("DELETE FROM supplements WHERE date='2015-09-12' AND name='Sample-D'").run();
await send('Sample-D');
assert.equal(sqlite.prepare("SELECT taken FROM supplements WHERE date='2015-09-12' AND name='Sample-D'").get().taken,1);
console.log('PASS: all bare supplement aliases, case/whitespace/hyphens, slash fallback, reverse toggle, discussion isolation');

const fast=vm.runInContext('fastingFromMeals',context);
const times=(...items)=>items.map(time=>({time}));
let fastResult=fast('2015-09-10',times('12:00','20:30','18:00'),times('13:00','10:15'));
assert.equal(fastResult.duration_minutes,825);assert.equal(fastResult.duration_label,'13h 45m');
assert.equal(fastResult.start,'2015-09-09T20:30:00+03:00');assert.equal(fastResult.end,'2015-09-10T10:15:00+03:00');
assert.equal(fast('2015-01-01',times('23:30'),times('00:15')).duration_minutes,45);
assert.equal(fast('2015-03-01',times('20:00'),times('8:00')).duration_minutes,720);
assert.equal(fast('2024-03-01',times('23:00'),times('09:00')).duration_minutes,600);
assert.equal(fast('2015-09-10',[],times('10:00')).hours,null);
assert.equal(fast('2015-09-10',times('20:00'),[]).hours,null);
assert.equal(fast('2015-09-10',times('20:00'),times('10:00'),true).duration_minutes,840);
for(const bad of [null,'','25:00','10:88','noon']) assert.equal(fast('2015-09-10',times('20:00',bad),times('10:00')).hours,null);
assert.equal(fast('2015-09-10',times('20:00'),times('10:00'),false,Date.parse('2015-09-10T09:00:00+03:00')).hours,null);
const getFast=vm.runInContext('fastingForDates',context);
sqlite.prepare('INSERT INTO meals(date,time,description) VALUES (?,?,?)').run('2015-08-30','22:00','Late meal');
sqlite.prepare('INSERT INTO meals(date,time,description) VALUES (?,?,?)').run('2015-08-31','10:00','First meal');
assert.equal((await getFast(db,['2015-08-31']))['2015-08-31'].duration_minutes,720);
sqlite.prepare("UPDATE meals SET time='21:00' WHERE date='2015-08-30'").run();
assert.equal((await getFast(db,['2015-08-31']))['2015-08-31'].duration_minutes,780);
sqlite.prepare("DELETE FROM meals WHERE date='2015-08-30'").run();
assert.equal((await getFast(db,['2015-08-31']))['2015-08-31'].hours,null);
assert.equal((await getFast(db,['2015-09-07']))['2015-09-07'].status,'estimated');
const dailyWithFast=await vm.runInContext('getDayPayload',context)(db,'2015-09-10');
assert.equal(dailyWithFast.fasting.duration_minutes,1440);
// Use the real daily-summary handler but capture Telegram delivery in memory.
await vm.runInContext('botDaySummary',context)('test',1234,999,db,trialEnv,'2015-09-10','Test');
assert.match(messages.at(-1),/Estimated overnight fast/);
console.log('PASS: fasting chronology, midnight/year/month/leap boundaries, missing/invalid/future times, vacation boundaries, edits/deletes, daily API and Telegram summary');

// Cheat-meal markers break a fast even when no macros were recorded.
sqlite.prepare("INSERT INTO cheat_meals(date,time) VALUES (?,?)").run('2015-09-09','20:13');
sqlite.prepare("UPDATE meals SET time='16:06' WHERE date='2015-09-10'").run();
assert.equal((await getFast(db,['2015-09-10']))['2015-09-10'].duration_label,'19h 53m');
sqlite.prepare("INSERT INTO cheat_meals(date,time) VALUES (?,?)").run('2015-09-10','09:00');
assert.equal((await getFast(db,['2015-09-10']))['2015-09-10'].duration_minutes,767);
sqlite.prepare("DELETE FROM meals WHERE date IN ('2015-09-09','2015-09-10')").run();
assert.equal((await getFast(db,['2015-09-10']))['2015-09-10'].duration_minutes,767);
console.log('PASS: last and first cheat-meal markers, including days with cheat markers only');

// Vacation excludes scoring, never access to recorded facts.
vm.runInContext('todayStr = () => "2015-09-03"; tgTyping = async () => {}', context);
sqlite.prepare("INSERT INTO supplements (date,name,taken) VALUES (?,?,?)").run('2015-09-03','Sample B',1);
sqlite.prepare("INSERT INTO cheat_meals (date,time,note) VALUES (?,?,?)").run('2015-09-03','20:00','Dinner marker');
await send('/today');
const vacationMessage = messages.at(-1);
for (const text of ['2015-09-03','Test','Sample B','Dinner marker','Push','🏋️']) assert.ok(vacationMessage.includes(text), text);
assert.match(vacationMessage,/excluded from weekly calculations and workout totals/);
assert.doesNotMatch(vacationMessage,/null|❌ Error/);
const vacationDashboard = await vm.runInContext('getDashboardData', context)(db, {HEALTH_KV:kv});
assert.equal(vacationDashboard.vacation,true);
assert.equal(vacationDashboard.summary.meals.length,1);
assert.equal(vacationDashboard.summary.activities.length,1);
assert.equal(vacationDashboard.summary.workout_tags.length,1);
assert.ok(vacationDashboard.activities.every(a => a.date !== '2015-09-03'));
assert.ok(vacationDashboard.workout_tags.every(a => a.date !== '2015-09-03'));
sqlite.prepare("INSERT INTO vacation_periods (start_date,end_date,note) VALUES (?,?,?)").run('2015-12-30','2015-12-30','Empty day');
await vm.runInContext('botDaySummary',context)('test','1234',1,db,{},'2015-12-30',null);
assert.match(messages.at(-1),/No meals recorded for this day/);
assert.doesNotMatch(messages.at(-1),/❌ Error/);
// Exercise the master renderer after its normal record renderers have run.
const dashboardHtml=readFileSync(new URL('../public/dashboard.html',import.meta.url),'utf8');
const elements=new Map();
const ui=vm.createContext({Date, el: id => {
 if (!elements.has(id)) elements.set(id,{textContent:'record retained',style:{},className:''});
 return elements.get(id);
}});
for (const name of ['updateFasting','updateSnapshot','updateHud','updateWeeklyControl','updateOverview','updateGarmin','updateInbody','updateTrendChart','updateSupplements','updateMeals','updateLabs','updateReports']) ui[name]=()=>{};
vm.runInContext(dashboardHtml.match(/function updateAll\(data\) \{[\s\S]*?\n\}/)[0],ui);
vm.runInContext('updateAll',ui)(vacationDashboard);
for (const id of ['mealsLog','suppGrid','todayWorkout','gSteps']) assert.equal(ui.el(id).textContent,'record retained');
for (const id of ['calsIn','calsTarget','calsPct','proteinVal','fatVal','snapGrid','hudFuelValue','hudEnergyValue']) assert.equal(ui.el(id).textContent,'record retained');
assert.match(ui.el('vacationNote').textContent,/excluded from weekly calculations/);
assert.equal(ui.el('vacationNote').hidden,false);
vm.runInContext('updateAll',ui)({...vacationDashboard,vacation:false});
assert.equal(ui.el('vacationNote').hidden,true);
assert.equal(ui.el('vacationNote').textContent,'');
assert.match(vacationMessage,/Calories:\* 1950/);
assert.match(vacationMessage,/target ≥125g/);
assert.equal(vacationDashboard.day_summaries[0].meal_kcal,1950);
assert.equal(vacationDashboard.day_summaries[0].workouts,1);
console.log('PASS: vacation bot records, empty day, raw dashboard records, filtered workout history, usual daily totals and bars, vacation note and unchanged weekly exclusions');

// Vacation fasting uses real intake times, with the same missing/invalid-log rules.
const vacationFast = (await getFast(db,['2015-09-03']))['2015-09-03'];
assert.equal(vacationFast.status,'estimated');
assert.equal(vacationFast.vacation,true);
assert.equal(vacationFast.duration_minutes,1440);
assert.equal(fast('2015-09-10',[],times('10:00'),true).hours,null);
assert.equal(fast('2015-09-10',times('bad'),times('10:00'),true).hours,null);
assert.match(vacationMessage,/Estimated overnight fast/);
ui.CALS_TARGET=1950; ui.PROTEIN_MIN=125;
ui.fmt=(value,d=1)=>value==null?'—':Number(value).toFixed(d);
ui.esc=value=>String(value ?? '');
for (const name of ['updateHud','updateSnapshot','updateFasting']) {
 const fn=dashboardHtml.match(new RegExp('function '+name+'\\(data\\) \\{[\\s\\S]*?\\n\\}'))[0];
 vm.runInContext(fn,ui);
}
const fastingData={...vacationDashboard,summary:{...vacationDashboard.summary,fasting:vacationFast}};
for (const name of ['updateHud','updateSnapshot','updateFasting']) vm.runInContext(name,ui)(fastingData);
assert.equal(ui.el('hudFastingValue').textContent,'24h 0m');
assert.equal(ui.el('hudFastingBar').style.width,'100%');
assert.match(ui.el('snapGrid').innerHTML,/24h 0m/);
assert.match(ui.el('fastingSummary').textContent,/24h 0m/);
fastingData.summary.fasting=fast('2015-09-03',[],times('12:00'),true);
vm.runInContext('updateHud',ui)(fastingData);
assert.equal(ui.el('hudFastingBar').style.width,'0%');
assert.match(ui.el('hudFastingValue').textContent,/no meal logged/);
console.log('PASS: vacation fasting duration, Telegram, dashboard bar and snapshot, missing-log reset');
