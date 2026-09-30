# Optional tracker connections

The core needs no tracker. Meals, supplements, workouts, vacations and fasting work through Telegram and the dashboard. Choose a connection based on accessible data, authorization and maintenance needs, not the device logo.

| Source | Practical connection | Included here |
|---|---|---|
| Any device | Manually enter daily measurements in Manage / History | Yes |
| Any API/export with a custom adapter | Convert to the daily JSON contract below and POST to Cloudflare | Import endpoint only; adapter required |
| Garmin | Experimental direct login, optional Cloudflare cron | Yes, unofficial; MFA/vendor changes can break it |
| Garmin official API | Approved Garmin Connect Developer Program integration | No; approval and adapter required |
| Fitbit / WHOOP | Authorized vendor API with OAuth and refresh-token handling | No; hosted adapter required |
| Oura or another cloud tracker | Confirm current API/export access and account requirements first | No native connector |
| Apple Health / Android Health Connect | Permissioned app/phone bridge that exports normalized data | No bridge included; not a server-side pull from a watch |

References: [Garmin developer program](https://developer.garmin.com/gc-developer-program/overview/), [Fitbit Web API](https://dev.fitbit.com/build/reference/web-api/), [WHOOP developer platform](https://developer.whoop.com/docs/introduction/), [HealthKit](https://developer.apple.com/documentation/healthkit), [Health Connect](https://developer.android.com/health-and-fitness/health-connect). Vendor subscriptions, API eligibility and export permissions are separate from the free bot.

## Daily import contract

Keep `trackerProvider: "manual"` in `worker/config.js`. A hosted adapter may use a dedicated secret set with `npx wrangler secret put TRACKER_IMPORT_TOKEN`. Generate a long random value; store it only in secret stores or ignored env files. Never put the token in a URL. A signed-in dashboard session also authorizes imports under the existing same-origin rules.

Send `POST /api/tracker/import`, `Content-Type: application/json`, and `Authorization: Bearer <your import secret>` from your adapter:

```json
{
  "date": "2026-01-15",
  "source": "example-tracker",
  "steps": 7200,
  "active_calories": 350,
  "sleep_hours": 7.5,
  "resting_hr": 60
}
```

The date must be a real non-future calendar date in the configured timezone. Map vendor timestamps into that timezone before importing. Source is 1–40 lowercase letters/digits/underscores/hyphens, starting with a letter or digit. Send one day per request, maximum 8 KB, with at least one numeric measurement. Unknown fields are rejected.

| Optional field | Unit and accepted range |
|---|---|
| steps | Integer count, 0–200,000 |
| active_calories | kcal, 0–20,000 |
| total_calories | kcal, 0–30,000 |
| sleep_hours | Hours, 0–24 |
| resting_hr | bpm, 20–250 |
| hrv | ms, 0–1,000; preserve the vendor's definition |
| sleep_score, stress_avg | Vendor score, 0–100; only map compatible definitions |
| body_battery_end | Garmin Body Battery, 0–100; do not substitute another recovery score |

Ranges are input validation bounds, not clinical reference ranges. Missing values must be omitted or null, never fabricated as zero. Measurements are not interchangeable between vendors; source stays attached to the day. HRV measurement methods can differ. Unsupported vendor scores stay unavailable.

A successful request returns `{ "ok": true, "date": "...", "source": "..." }`. It **replaces the entire day's snapshot**, including source; omitted measurements become null. Repeating a request updates the same day rather than adding another row. Choose one authoritative provider per day. The endpoint is disabled while the Garmin connector is selected, preventing competing automatic writes. Manual dashboard edits can still change records; the next full import replaces them.

This version imports daily summaries only, not workout sessions or raw sensor samples. Use `/workout` for manual training tags. The internal table/API key is still called `garmin_daily`/`summary.garmin` for compatibility; that name does not restrict the source.

The token is write-only for this endpoint: it cannot read records, access the dashboard, delete rows or modify meals. Failed auth returns 401, invalid fields 400, oversized payload 413, conflicting Garmin mode 409. Rotate the secret to revoke an adapter. Run an adapter in a Worker or another hosted service for unattended sync; a desktop script is not necessary. No universal OAuth connector is implemented yet.
