import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { Temporal } from "@js-temporal/polyfill";
import { APP_CONFIG } from "../worker/config.js";
const source = readFileSync(
  new URL("../worker/index.js", import.meta.url),
  "utf8",
)
  .replace(/^import .*;$/gm, "")
  .replace("export default {", "globalThis.worker = {");
function instance(settings = {}) {
  const c = vm.createContext({
    console,
    Request,
    Response,
    URL,
    TextEncoder,
    crypto,
    Date,
    atob,
    btoa,
    Temporal,
    APP_CONFIG: { ...APP_CONFIG, ...settings },
  });
  vm.runInContext(source, c);
  return { c, run: (expression) => vm.runInContext(expression, c) };
}
const meals = (time) => [{ time }];
test("empty installation contains no personal records", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  for (const { name } of db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    )
    .all())
    assert.equal(
      db.prepare(`SELECT COUNT(*) n FROM "${name}"`).get().n,
      0,
      name,
    );
  db.close();
});
test("timezone changes calendar day and midnight is 00", () => {
  const { run } = instance({ timezone: "America/New_York" });
  assert.equal(run("todayStr(new Date('2027-01-02T01:00:00Z'))"), "2027-01-01");
  assert.equal(run("timeStr(new Date('2027-01-02T05:00:00Z'))"), "00:00");
  assert.throws(() => instance({ timezone: "not/a/timezone" }));
});
test("fasting accounts for daylight-saving transitions and rejects ambiguous times", () => {
  const fast = instance({ timezone: "America/New_York" }).run(
    "fastingFromMeals",
  );
  const now = Date.parse("2028-01-01");
  assert.equal(
    fast("2027-03-14", meals("20:00"), meals("08:00"), false, now).hours,
    11,
  );
  assert.equal(
    fast("2027-11-07", meals("20:00"), meals("08:00"), false, now).hours,
    13,
  );
  assert.equal(
    fast("2027-03-14", meals("20:00"), meals("02:30"), false, now).status,
    "unavailable",
  );
  assert.equal(
    fast("2027-11-07", meals("20:00"), meals("01:30"), false, now).status,
    "unavailable",
  );
  const utc = instance().run("fastingFromMeals")(
    "2027-01-02",
    meals("20:00"),
    meals("08:00"),
    true,
    now,
  );
  assert.equal(utc.hours, 12);
  assert.equal(utc.timezone, "UTC");
  assert.match(utc.start, /\+00:00$/);
});
test("configuration supplies baseline targets and only configured supplements", () => {
  const { run } = instance({
    calories: 2300,
    protein: 130,
    fat: 80,
    supplements: ["Custom"],
    supplementAliases: { custom: "Custom", zinc: "Zinc" },
  });
  const target = run("nutritionTargets({})");
  assert.equal(target.calories, 2300);
  assert.equal(target.protein_min_g, 130);
  assert.equal(target.fat_max_g, 80);
  assert.deepEqual(JSON.parse(run("JSON.stringify(SUPP_ALIASES)")), {
    custom: "Custom",
  });
});
test("authorization fails closed without webhook secret or for an unknown owner", async () => {
  const { run } = instance();
  const webhook = run("handleTelegramWebhook");
  assert.equal(
    (
      await webhook(
        new Request("https://local/telegram-webhook", {
          method: "POST",
          body: "{}",
        }),
        {},
      )
    ).status,
    401,
  );
  const ignored = await webhook(
    new Request("https://local/telegram-webhook", {
      method: "POST",
      headers: { "X-Telegram-Bot-Api-Secret-Token": "synthetic-secret" },
      body: JSON.stringify({
        message: {
          chat: { id: 999, type: "private" },
          from: { id: 999 },
          text: "/today",
        },
      }),
    }),
    { TG_WEBHOOK_SECRET: "synthetic-secret", TELEGRAM_CHAT_ID: "1234" },
  );
  assert.equal(ignored.response.status, 200);
  await ignored.task;
});
test("sessions expire, reject future dates, and block cross-origin writes", async () => {
  const { c, run } = instance();
  const token = await run("makeSessionToken")("test-only-signing-key");
  assert.equal(
    await run("verifySessionToken")(token, "test-only-signing-key"),
    true,
  );
  assert.equal(await run("verifySessionToken")(token, "wrong-key"), false);
  const env = {
    DASHBOARD_TOKEN: "test",
    SESSION_SECRET: "test-only-signing-key",
  };
  const response = await c.worker.fetch(
    new Request("https://local/api/add", {
      method: "POST",
      headers: {
        Cookie: `health_session=${token}`,
        Origin: "https://evil.example",
      },
    }),
    env,
    {},
  );
  assert.equal(response.status, 403);
  const t = Number(token.split(".")[0]);
  const realNow = c.Date.now;
  try {
    c.Date.now = () => t - 60000;
    assert.equal(
      await run("verifySessionToken")(token, env.SESSION_SECRET),
      false,
    );
    c.Date.now = () => t + 31 * 86400000;
    assert.equal(
      await run("verifySessionToken")(token, env.SESSION_SECRET),
      false,
    );
  } finally {
    c.Date.now = realNow;
  }
});

test("CSV export neutralizes spreadsheet formulas in free text", () => {
  const csv = instance().run("csvCell");
  assert.equal(csv("=1+1"), "'=1+1");
  assert.equal(csv("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csv(-2), "-2");
  assert.equal(csv("Chicken"), "Chicken");
});

test('calendar history shifts dates rather than fixed 24-hour instants', () => {
 const { run } = instance({ timezone: 'America/New_York' });
 assert.equal(run("shiftCalendarDate('2027-03-15', -1)"), '2027-03-14');
 assert.equal(run("shiftCalendarDate('2027-11-08', -1)"), '2027-11-07');
 assert.equal(run("shiftCalendarDate('2028-03-01', -1)"), '2028-02-29');
});

test('Gemini uses one configured model, keeps keys out of URLs and maps chat roles', async () => {
  const { c, run } = instance();
  c.AbortSignal = AbortSignal;
  let call;
  c.fetch = async (url, options) => {
    call = { url, ...options, body: JSON.parse(options.body) };
    return Response.json({candidates:[{content:{parts:[{text:'hidden',thought:true},{text:'Hello '},{text:'there'}]}}]});
  };
  const result = await run('geminiMessages')({GEMINI_API_KEY:'synthetic-key', GEMINI_MODEL:'example-model'}, {
    messages:[{role:'system',content:'rules'},{role:'user',content:'first'},{role:'assistant',content:'reply'},{role:'user',content:'next'}],max_tokens:500,
  });
  assert.equal(result.response,'Hello there');
  assert.equal(call.url,'https://generativelanguage.googleapis.com/v1beta/models/example-model:generateContent');
  assert.equal(call.headers['x-goog-api-key'],'synthetic-key');
  assert.equal(call.body.systemInstruction.parts[0].text,'rules');
  assert.deepEqual(call.body.contents.map(m=>m.role),['user','model','user']);
  assert.equal(call.body.generationConfig.maxOutputTokens,500);
  let calls=0;
  c.fetch = async () => { calls++; return Response.json({error:{message:'provider detail'}},{status:429}); };
  await assert.rejects(run('geminiCall')('synthetic-key','example-model',{}), /quota reached/);
  assert.equal(calls,1,'No quota retry or paid fallback');
  c.fetch = async () => Response.json({error:{message:'private provider detail'}},{status:403});
  await assert.rejects(run('geminiCall')('synthetic-key','example-model',{}), /failed \(403\)/);
});

test('free starter chat withholds stored records and history', async () => {
  const { c, run } = instance();
  c.AbortSignal=AbortSignal;
  let payload;
  c.fetch=async (_, options)=>{
    payload=JSON.parse(options.body);
    return Response.json({candidates:[{content:{parts:[{text:'General answer'}]}}]});
  };
  const db={prepare(){throw new Error('Must not access personal records');}};
  const result=await run('generateChatReply')(db,{GEMINI_API_KEY:'synthetic-key'},'Hello',[{user_text:'PRIVATE_OLD_TEXT',assistant_text:'PRIVATE_OLD_REPLY'}]);
  assert.equal(result,'General answer');
  assert.equal(payload.contents.length,1);
  assert.equal(payload.contents[0].parts[0].text,'Hello');
  assert.doesNotMatch(JSON.stringify(payload),/PRIVATE_OLD/);
});

test('medical uploads are rejected before downloading or calling AI by default', async () => {
  const {c,run}=instance();
  const sent=[];
  c.capture=async (...args)=>{sent.push(args[2]); return {ok:true};};
  run('tgSend = capture');
  const env={TG_WEBHOOK_SECRET:'test-secret',TELEGRAM_CHAT_ID:'123',TELEGRAM_BOT_TOKEN:'test',HEALTH_DB:{},HEALTH_KV:{get:async()=>null}};
  const request=new Request('https://local/telegram-webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'test-secret'},body:JSON.stringify({message:{message_id:1,chat:{id:123,type:'private'},from:{id:123},caption:'/report',photo:[{file_id:'synthetic'}]}})});
  const result=await run('handleTelegramWebhook')(request,env);
  await result.task;
  assert.match(sent.at(-1),/Medical-document AI is disabled/);
});

function sampleDB() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  const db = {
    prepare(sql) {
      return {bind(...args) {
        const statement=sqlite.prepare(sql);
        return {
          first:async()=>statement.get(...args),
          all:async()=>({results:statement.all(...args)}),
          run:async()=>{
            const r=statement.run(...args);
            return {meta:{changes:r.changes,last_row_id:r.lastInsertRowid}};
          }
        };
      }};
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const result=[];
        for(const statement of statements)result.push(await statement.run());
        sqlite.exec('COMMIT');
        return result;
      } catch(e) { sqlite.exec('ROLLBACK'); throw e; }
    }
  };
  return {db,sqlite};
}

test('v2 migration keeps existing activities without assigning a device',()=>{
  const sql=new DatabaseSync(':memory:');
  sql.exec("CREATE TABLE activities(id INTEGER PRIMARY KEY, date TEXT, name TEXT, type TEXT, duration_min REAL, calories REAL, avg_hr REAL, max_hr REAL); INSERT INTO activities(id,name) VALUES (1,'Walk')");
  sql.exec(readFileSync(new URL('../migrations/002-v2.sql',import.meta.url),'utf8'));
  assert.equal(sql.prepare("SELECT source FROM activities WHERE name='Walk'").get().source,'Unknown');
  sql.close();
});

test('v2 rejects malformed estimates, retries, then saves once per Telegram message',async()=>{
  const {c}=instance(),{db,sqlite}=sampleDB();
  let attempts=0;
  c.estimateMealOnce=async()=>++attempts<3?{}:{
    description:'Test oats',parseable:true,confidence:'high',items:[{food:'Oats',grams:50,calories:190,protein_g:7,carbs_g:33,fat_g:3}],
    total_calories:190,total_protein_g:7,total_carbs_g:33,total_fat_g:3
  };
  const result=await c.geminiNutrition({},'50 g oats');
  assert.equal(attempts,3);
  const fields=['2024-01-01','12:30',result.description,190,7,33,3,'50 g oats','high'];
  assert.ok(await c.insertTelegramMeal(db,42,1,fields));
  assert.equal(await c.insertTelegramMeal(db,42,1,fields),null);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM meals').get().n,1);
  sqlite.close();
});

test('v2 screenshot preview, private callback, duplicate save, cancel, expiry, context and weekly fallback',async()=>{
  const {c}=instance(),{db,sqlite}=sampleDB();
  const env={HEALTH_DB:db,TELEGRAM_CHAT_ID:'42'};
  const date=c.todayStr();
  const workout={parseable:true,date,name:'Test walk',start_time:null,duration_min:20,
    calories:null,active_calories:90,avg_hr:null,max_hr:null,distance_km:null};
  const sent=[];
  c.tgSend=async(...args)=>sent.push(args);
  c.tgApi=async()=>({});
  c.visionExtract=async()=>JSON.stringify(workout);
  const count=()=>sqlite.prepare('SELECT count(*) n FROM activities').get().n;
  await c.botAppleWorkoutPhoto('test',42,1,env,'walk','YWJj','image/png');
  const data=sent[0][4].inline_keyboard[0][0].callback_data;
  const query={data,message:{chat:{type:'private',id:42}},from:{id:7}};
  await c.handleHealthCallback(query,env);
  assert.equal(count(),0);
  query.from.id=42;
  await c.handleHealthCallback(query,env);
  await c.handleHealthCallback(query,env);
  assert.equal(count(),1);
  await c.botAppleWorkoutPhoto('test',42,2,env,'walk','YWJj','image/png');
  assert.match(sent.at(-1)[2],/already recorded/);
  c.workersAI=async()=>({response:{type:'workout',split:'Legs',date}});
  assert.equal(await c.prepareChatAction(env,42,3,'Should I log legs?'),null);
  const pending=await c.prepareChatAction(env,42,4,'I trained legs');
  await c.resolveChatAction(db,42,pending.id,'cancel');
  await c.resolveChatAction(db,42,pending.id,'save');
  const expired=await c.prepareChatAction(env,42,5,'I trained legs');
  sqlite.exec('UPDATE health_pending_actions SET expires_at=0');
  await c.resolveChatAction(db,42,expired.id,'save');
  assert.equal(sqlite.prepare('SELECT count(*) n FROM workout_tags').get().n,0);
  assert.equal((await c.weeklyCoach(db,env)).ai,false);
  const history=await c.historicalEvidence(db,env,'compare last 7 days',date,date);
  assert.equal(history.current.sessions,1);
  assert.equal(history.previous.sessions,0);
  sqlite.close();
});
