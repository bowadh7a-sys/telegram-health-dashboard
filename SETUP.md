# Set up a private instance

## Upgrade from 2.0

Keep your existing bindings, secrets and local settings. Update the source, run `npm ci`, then `npm run deploy`. No database migration or webhook changes are needed for 2.0 users.

## Upgrade from 0.1

**New installations** skip this section and use `schema.sql` only.

Back up D1 first. Keep your existing database, KV bindings, secrets and settings. Merge your non-secret overrides into the new config locally. Run the following once from the updated checkout, using your own database name if different.

```sh
npm ci
npx wrangler d1 execute personal-health --remote --file=migrations/002-v2.sql
npm run deploy
npm run webhook
```

The last step uses your ignored `.env` and enables button callbacks. Verify login, the old records at `/classic`, and `/today`. Cancel a test preview and check that no session was added. If you need to roll back, restore the earlier Worker and keep the additive database fields.

## Using 2.1

In Overview or Progress, choose **Show → Weight + fat + muscle**. The lines share one timeline. Each has its own color and line pattern. Tap the chart or use the slider and arrow keys to inspect a scan. Select **Change** to compare gains and losses from each metric’s first available reading. Kilograms use the left axis. Optional body fat uses the right axis in percent, or percentage points in Change view.

Choose **Show** for one measurement or tap metric buttons to compare charts. This browser remembers your choices. Overview shows up to 12 scans. Progress includes the last scan before the selected period when available. Fat lost is baseline fat mass minus measured fat mass, in kg. Negative means gain. Two fat mass readings are required. Body fat percentage changes use percentage points.

Send a single Apple Fitness summary with `/legs` or `/workout`. Include the date in the caption if missing. Check the OCR, then Save or Cancel within 15 minutes. A text-only split is still a tag. A different screenshot of the same workout may evade duplicate detection. Check the log before resending a new message.

In `worker/config.js`, keep these options off until you have reviewed [privacy](PRIVACY.md).

- `actionPreviewsEnabled` lets the model propose meals, supplements, workout tags, vacations, preferences and dated nutrition targets. Explicit commands and exact supplement aliases keep their existing behavior. For overlapping target plans, the latest approved plan wins on matching days.
- `aiRecordContextEnabled` includes history and saved chat preferences in answers. It lets the weekly coach choose from computed review prompts. Set goal and language under Tools. A goal alone never changes targets.
- `workersAIEnabled` uses the optional Cloudflare AI binding named `AI` and `chatModel` for conversation and previews. Add an `[ai]` section with `binding = "AI"` to the selected Wrangler configuration if using it. Keep Gemini configured for extraction and planning.
- `geminiFallbackModel` is an optional second model. Leave it null to avoid switching providers’ model tiers. Check cost and quota first.


These instructions install the **fully online edition**. The alternative **local AI-managed approach** runs the Telegram service and database on your computer, using your chosen cloud AI provider or an on-device model. The computer must remain awake and online. The existing separate Mac prototype uses Claude Code; other AI systems require adapters. See [the two options](README.md#two-ways-to-run-it) before choosing.

Use a **new Telegram bot and new Cloudflare resources**. Do not reuse another person's deployment, database or bot.

You need Telegram, a Gemini API key and a Cloudflare account. A computer is needed to deploy/manage the source, but it can be switched off afterward. The runtime is hosted. Read [free-tier constraints](docs/FREE-TIER.md) first.

## 1. Install and configure

```sh
npm ci
npm run assets
npx wrangler login
```

Edit `worker/config.js`:

- `timezone`: an IANA zone such as `UTC`, `Asia/Kuwait`, `Europe/London` or `America/New_York`. This controls logging dates, fasting and reminder times. Choose it before recording data; no automatic timezone migration exists.
- `calories`, `protein`, `fat`: your chosen daily target/limit, in kcal and grams. Examples are not dietary advice.
- `weightKg`, `muscleKg`: optional goals; leave `null` to show none.
- `supplements`: names you actually track; an empty array is allowed. Only aliases pointing to configured names are enabled. This list is not a supplement prescription.
- `remindersEnabled`, `weeklyReviewEnabled`: leave false during onboarding.

In `wrangler.toml`, change the Worker and database names if desired. No original account ID or domain is included.

## 2. Create storage

```sh
npx wrangler d1 create personal-health
npx wrangler kv namespace create HEALTH_KV
```

Replace the D1 and KV placeholders in `wrangler.toml` with the IDs printed by those commands. Preserve the binding names `HEALTH_DB` and `HEALTH_KV`.

```sh
npx wrangler d1 execute personal-health --remote --file=schema.sql
```

This schema creates **empty tables**. It contains no demo/personal records or pre-registered vacation. It is for a fresh installation; do not apply it as an upgrade migration to an existing database.

## 3. Create a bot and identify the owner

Create a bot using Telegram's official **@BotFather**. Copy its token privately. Send `/start` to your new bot.

For a brand-new bot without a webhook, Telegram's `getUpdates` method returns the message's `chat.id`. Use your positive numeric **private chat ID**, not a username or group ID. Obtain it privately through the [Telegram Bot API](https://core.telegram.org/bots/api#getupdates); avoid posting token-containing URLs in issues or chat transcripts. If you already use a webhook, do not delete it just to retrieve an ID.

## 4. Store secrets

Generate independent random strings for the dashboard password, session signing secret and webhook secret, for example with `openssl rand -hex 32`. Keep them in your password manager. Never reuse an account password.

Run each command; Wrangler prompts for the value without putting it in shell history:

```sh
npx wrangler secret put DASHBOARD_TOKEN
npx wrangler secret put SESSION_SECRET
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
npx wrangler secret put TG_WEBHOOK_SECRET
```

The webhook secret must use letters, digits, underscores or hyphens. Use the same value during registration below. The bot rejects requests without it and only responds to the configured owner.

For Gemini chat and food parsing, create a key in [Google AI Studio](https://aistudio.google.com/apikey), verify your project has free quota for the configured model, and add it:

```sh
npx wrangler secret put GEMINI_API_KEY
```

`worker/config.js` selects `gemini-3.5-flash-lite`; `GEMINI_MODEL` may override it. Check current model availability/free quota for your project. By default a quota error stops that request. If you configure a fallback, the second model may be tried. Database commands and manual entry still work.

Keep `aiRecordContextEnabled` and `medicalDocumentAIEnabled` false for the unpaid starter. Personal-record chat requires a separate assessment of provider terms and data handling; enabling a switch does not change those terms. Manual records and deterministic /today summaries remain available.

Keep `trackerProvider: "manual"` initially. Add values from any device in Manage / History, or use the [normalized import endpoint](docs/TRACKERS.md). For the optional unofficial Garmin connector, set `trackerProvider: "garmin"`, then add `GARMIN_EMAIL` and `GARMIN_PASSWORD` with `wrangler secret put`. Do not enable both sources for the same daily table.

## 5. Deploy and verify the dashboard

```sh
npm run check
npm test
npm run build
npm run deploy
```

Open the workers.dev URL printed by Wrangler. Sign in with `DASHBOARD_TOKEN`. `/health` should return `{"status":"ok"}`. `/api/data` should return 401 when not signed in. The initial dashboard should contain no records.

## 6. Register the webhook

Copy `.env.example` to `.env`. Fill in your new bot token, the same webhook secret, and the deployed HTTPS `WORKER_URL`. `.env` is ignored by Git. The registration script sends the token only to Telegram and does not print it.

```sh
npm run webhook
```

This **changes where your bot sends messages**. Run only for the bot you created for this installation. Send `/help` and `/today` to it. Verify an unauthorized account cannot read or change records.

Then test a sample meal, a supplement toggle, a workout tag, and `/vacation`. Check each in the dashboard and remove your sample entries through Manage / History. Review the fasting calculation using two adjacent dates with known meal times. Test image extraction with a non-sensitive sample image and keep medical uploads disabled in the free starter.

## 7. Optional trial targets and scheduled work

Set these variables under `[vars]` in `wrangler.toml` for an inclusive date-effective trial; omit all five to disable it:

```toml
NUTRITION_TRIAL_START = "2027-01-01"
NUTRITION_TRIAL_END = "2027-01-28"
NUTRITION_TRIAL_CALORIES = "2100"
NUTRITION_TRIAL_PROTEIN = "140"
NUTRITION_TRIAL_FAT_MAX = "75"
```

Baseline values resume automatically after the end date. `CALORIE_TARGET`, `PROTEIN_TARGET` and `FAT_MAX` environment variables can override config.js baselines when needed; avoid maintaining conflicting values in both places.

For scheduled Garmin polling, chat-history cleanup and optional reminders, uncomment the `[triggers]` block and 15-minute cron in `wrangler.toml`. Daily reminders use 22:00 in the configured timezone; weekly reviews use Sunday at 22:00. Enable the respective config switches, redeploy and verify one actual delivery. Vacation days suppress reminders. Cron execution is not proof of message delivery.

## Local development

```sh
cp .dev.vars.example .dev.vars
# Fill only the credentials required for the feature you are testing.
npm run db:local
npm run dev
```

Use Wrangler's printed localhost URL. The local database is separate from production. Cookie security uses `Secure`, so use a browser that supports localhost secure-cookie exceptions or a local HTTPS setup. `npm run demo` is the simpler credential-free UI preview.

## Back up and remove data

Use the dashboard CSV exports for intake and training. For all tables, follow [D1 export instructions](https://developers.cloudflare.com/d1/best-practices/import-export-data/). Store exports privately; CSVs contain health data. Removing a row in the dashboard does not delete Telegram history, AI-provider logs or Cloudflare backups. Rotating `SESSION_SECRET` invalidates existing dashboard sessions.
