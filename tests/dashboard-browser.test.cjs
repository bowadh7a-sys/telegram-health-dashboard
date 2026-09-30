const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    headless: true,
  });
  const page = await browser.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  fs.mkdirSync(require("node:path").join(__dirname, "../artifacts"), {
    recursive: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const fixture = JSON.parse(
    fs.readFileSync(
      require("node:path").join(__dirname, "../demo/data.json"),
      "utf8",
    ),
  );
  await page.route("http://health.test/**", (route) => {
    if (route.request().url().endsWith("/vendor/chart.umd.js"))
      return route.fulfill({
        contentType: "text/javascript",
        body: fs.readFileSync(
          require("node:path").join(__dirname, "../public/vendor/chart.umd.js"),
          "utf8",
        ),
      });
    if (route.request().url().endsWith("/api/data"))
      return route.fulfill({ json: fixture });
    if (route.request().url().endsWith("/api/supplement"))
      return route.fulfill({ json: { ok: true } });
    return route.fulfill({
      contentType: "text/html",
      body: fs
        .readFileSync(
          require("node:path").join(__dirname, "../public/dashboard.html"),
          "utf8",
        )
        .replace(
          "<body>",
          '<body><p style="padding:12px;border:1px solid currentColor;margin-bottom:16px">DEMO — synthetic example data</p>',
        ),
    });
  });
  await page.goto("http://health.test/");
  await page.waitForFunction(
    () => document.querySelector("#wsStatus").textContent === "live",
  );
  assert.equal(
    await page.locator("#proteinVal").getAttribute("class"),
    "macro-value",
  );
  assert.equal(await page.locator("#calsIn").innerText(), "1450");
  assert.equal(
    await page.locator("#caloriesRemaining").innerText(),
    "650 kcal remaining",
  );
  assert.equal(await page.locator("#proteinVal").innerText(), "112g / 175g");
  assert.equal(await page.locator("#fastingValue").innerText(), "15h 20m");
  assert.equal(await page.locator("#vacationNote").isVisible(), true);
  assert.equal(await page.locator("#view-today .hud-card").isVisible(), true);
  assert.equal(await page.locator("#hudFastingValue").innerText(), "15h 20m");
  assert.equal(await page.locator("#view-progress .hud-card").count(), 0);
  assert.equal(await page.locator("#mealsLog").isVisible(), true);
  assert.equal(await page.locator("#weeklyControl").isVisible(), false);
  await page.locator(".supp-btn").first().click();
  await page.waitForFunction(
    () => document.querySelector(".supp-btn").dataset.taken === "1",
  );
  assert.equal(
    await page.locator(".supp-btn").first().getAttribute("data-taken"),
    "1",
  );
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const view of ["today", "progress", "records"]) {
      await page.locator('[data-view="' + view + '"]').click();
      await page.waitForTimeout(150);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + width + " " + view,
      );
      assert.equal(await page.locator(".view-panel:visible").count(), 1);
    }
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.locator('[data-view="today"]').click();
  await page.waitForTimeout(700);
  assert.equal(await page.locator('#garminSyncBtn').isVisible(), false);
  assert.match(await page.locator('#garminSyncStatus').textContent(), /Source: example-tracker/);
  await page.screenshot({
    path: require("node:path").join(__dirname, "../artifacts/today-dark.png"),
    fullPage: true,
  });
  await page.locator("#themeToggle").click();
  await page.reload();
  await page.waitForFunction(
    () => document.querySelector("#wsStatus").textContent === "live",
  );
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.waitForTimeout(700);
  await page.screenshot({
    path: require("node:path").join(__dirname, "../artifacts/today-light.png"),
    fullPage: true,
  });
  await page.locator('[data-view="progress"]').click();
  await page.waitForTimeout(700);
  await page.screenshot({
    path: require("node:path").join(
      __dirname,
      "../artifacts/progress-light.png",
    ),
    fullPage: true,
  });
  await page.locator('[data-view="today"]').click();
  await page.evaluate(() =>
    updateOverview({
      summary: {
        meal_totals: { calories: 2500, protein_g: 180, fat_g: 85 },
        meals: [{}],
      },
      targets: { calories: 2100, protein_min_g: 175, fat_max_g: 75 },
    }),
  );
  assert.match(await page.locator("#proteinVal").getAttribute("class"), /ok/);
  assert.match(await page.locator("#fatBar").getAttribute("class"), /over/);
  assert.match(await page.locator("#calsBar").getAttribute("class"), /over/);
  await page.evaluate(() =>
    updateAll({
      today: "2026-09-30",
      summary: {},
      targets: {},
      vacation: false,
    }),
  );
  assert.equal(await page.locator("#vacationNote").isVisible(), false);
  assert.match(await page.locator("#calsStatus").innerText(), /No meals/);
  assert.equal(
    await page.locator("#fastingValue").innerText(),
    "Waiting for logs",
  );
  await page.route("http://health.test/api/data", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.evaluate(() => loadData());
  assert.equal(await page.locator("#loadNotice").isVisible(), true);
  await page.evaluate(() => {
    const payload = '<img src=x onerror="window.injected=true">';
    updateLabs({
      labs: [
        {
          test_name: "Example",
          date: "2027-01-29",
          value_text: payload,
          unit: payload,
          ref_text: payload,
          category: "Example",
        },
      ],
    });
    updateReports({
      reports: [
        {
          report_type: payload,
          date: payload,
          title: payload,
          raw_text: payload,
        },
      ],
    });
  });
  assert.equal(
    await page.locator("#labsContainer img,#reportsContainer img").count(),
    0,
  );
  assert.equal(await page.evaluate(() => Boolean(window.injected)), false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: browser render, daily totals, vacation, fasting, supplements, three views at four widths, theme persistence, empty and failure states; no page errors.",
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
