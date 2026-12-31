import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const arabic=process.argv.includes("--ar");

test("fresh Worker: login, protected assets, empty data, manual write and history", async () => {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      name: "health-test",
      modules: true,
      scriptPath: fileURLToPath(new URL(arabic?"../dist-ar/index.ar.js":"../dist/index.js", import.meta.url)),
      compatibilityDate: "2024-09-23",
      compatibilityFlags: ["nodejs_compat"],
      d1Databases: ["HEALTH_DB"],
      kvNamespaces: ["HEALTH_KV"],
      bindings: {
        TRACKER_IMPORT_TOKEN: "synthetic-import-only",
        DASHBOARD_TOKEN: "synthetic-password",
        SESSION_SECRET: "synthetic-signing-key-for-local-test-only",
      },
      serviceBindings: {
        ASSETS: async (request) => {
          const name = new URL(request.url).pathname;
          const files = {
            "/health-2027.html":"health-2027.html",
            "/ar/health-2027.html":"ar/health-2027.html",
            "/login.html": "login.html",
            "/ar/login.html":"ar/login.html",
            "/ar/dashboard.html":"ar/dashboard.html",
            "/ar/manage.html":"ar/manage.html",
            "/dashboard.html": "dashboard.html",
            "/manage.html": "manage.html",
            "/vendor/chart.umd.js": "vendor/chart.umd.js",
          };
          if (!files[name]) return new Response("Not found", { status: 404 });
          return new Response(
            await readFile(
              new URL("../public/" + files[name], import.meta.url),
            ),
            {
              headers: {
                "Content-Type": name.endsWith(".js")
                  ? "text/javascript"
                  : "text/html",
              },
            },
          );
        },
      },
    }),
  );
  try {
    const db = await mf.getD1Database("HEALTH_DB");
    const schema = (
      await readFile(new URL("../schema.sql", import.meta.url), "utf8")
    ).replace(/^--.*$/gm, "");
    for (const statement of schema.split(";").filter((s) => s.trim()))
      await db.prepare(statement).run();
    assert.equal(
      (await mf.dispatchFetch("https://local/api/data")).status,
      401,
    );
    assert.equal(
      (
        await mf.dispatchFetch("https://local/dashboard.html", {
          redirect: "manual",
        })
      ).status,
      302,
    );
    assert.equal((await mf.dispatchFetch("https://local/health")).status, 200);
    const login = await mf.dispatchFetch("https://local/login", {
      method: "POST",
      body: new URLSearchParams({ password: "synthetic-password" }),
      redirect: "manual",
    });
    assert.equal(login.status, 302);
    const cookie = login.headers.get("Set-Cookie").split(";")[0];
    const headers = { Cookie: cookie };
    assert.match(await (await mf.dispatchFetch("https://local/",{headers})).text(),/id="brand"/);
    for (const path of ["overview","overview?section=records","review?period=7","preferences"]) {
      const url="https://local/api/"+path;
      assert.equal((await mf.dispatchFetch(url)).status,401);
      const response=await mf.dispatchFetch(url,{headers});
      assert.equal(response.status,200,path+" "+await response.clone().text());
      if(path==="overview") assert.deepEqual((await response.json()).ib,[]);
    }
    assert.match(
      await (await mf.dispatchFetch("https://local/classic", { headers })).text(),
      arabic?/تغذية اليوم/:/Today’s nutrition/,
    );
    assert.equal(
      (await mf.dispatchFetch("https://local/vendor/chart.umd.js", { headers }))
        .status,
      200,
    );
    const data = await (
      await mf.dispatchFetch("https://local/api/data", { headers })
    ).json();
    assert.equal(data.timezone, "UTC");
    assert.equal(data.summary.meals.length, 0);
    assert.equal(data.targets.calories, 2000);
    const scan = await mf.dispatchFetch("https://local/api/add", {
      method:"POST", headers:{...headers,"Content-Type":"application/json"},
      body:JSON.stringify({table:"inbody",fields:{date:data.today,weight_kg:80,fat_pct:25,fat_mass_kg:20,smm_kg:31}})
    });
    assert.equal(scan.status,200);
    const overview=await (await mf.dispatchFetch("https://local/api/overview",{headers})).json();
    assert.equal(overview.ib[0].fat_mass_kg,20);
    assert.equal(overview.ib[0].smm_kg,31);
    const add = await mf.dispatchFetch("https://local/api/add", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        table: "meals",
        fields: {
          date: data.today,
          time: "12:00",
          description: "Synthetic meal",
          calories: 500,
          protein_g: 30,
          carbs_g: 60,
          fat_g: 15,
        },
      }),
    });
    assert.equal(add.status, 200);
    const day = await (
      await mf.dispatchFetch("https://local/api/day", { headers })
    ).json();
    assert.equal(day.meals.length, 1);
    assert.equal(day.meal_totals.calories, 500);
    assert.equal(day.timezone, "UTC");
    assert(day.dates.includes(data.today));
    const importRow={date:data.today,source:'example-tracker',steps:7000,sleep_hours:7.5};
    const importHeaders={Authorization:'Bearer synthetic-import-only','Content-Type':'application/json'};
    const ingest=(row, h=importHeaders)=>mf.dispatchFetch('https://local/api/tracker/import',{method:'POST',headers:h,body:JSON.stringify(row)});
    assert.equal((await ingest(importRow,{})).status,401);
    assert.equal((await ingest(importRow,{Authorization:'Bearer wrong'})).status,401);
    assert.equal((await ingest(importRow)).status,200);
    assert.equal((await ingest({...importRow,steps:8000,sleep_hours:null})).status,200);
    let tracker=await db.prepare('SELECT * FROM garmin_daily WHERE date=?').bind(data.today).first();
    assert.equal(tracker.steps,8000);
    assert.equal(tracker.sleep_hours,null,'Replacement must not keep stale metrics');
    assert.equal(tracker.source,'example-tracker');
    assert.equal((await db.prepare('SELECT COUNT(*) n FROM garmin_daily').first()).n,1);
    for (const bad of [{...importRow,steps:-1},{...importRow,steps:'12'},{...importRow,steps:12.5},{...importRow,sleep_hours:25},{...importRow,unknown:1},{...importRow,date:'2027-02-30'},{...importRow,date:'2099-01-01'},{...importRow,source:'<img>'},{date:data.today,source:'empty'}]) {
      assert.equal((await ingest(bad)).status,400);
    }
    assert.equal((await mf.dispatchFetch('https://local/api/data',{headers:importHeaders})).status,401,'Import token is write-only');
    assert.equal((await mf.dispatchFetch('https://local/api/garmin-sync',{method:'POST',headers})).status,409);
    assert.equal((await ingest(importRow,{...headers,Origin:'https://other.example'})).status,403);
    assert.equal((await ingest(importRow,headers)).status,200,'Owner session can import');
    const updated=await (await mf.dispatchFetch('https://local/api/data',{headers})).json();
    assert.equal(updated.summary.garmin.steps,7000);
    assert.equal(updated.tracker.garmin_sync_enabled,false);
    const evil = await mf.dispatchFetch("https://local/api/add", {
      method: "POST",
      headers: { ...headers, Origin: "https://other.example" },
      body: "{}",
    });
    assert.equal(evil.status, 403);
  } finally {
    await mf.dispose();
  }
});
