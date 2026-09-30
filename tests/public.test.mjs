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
