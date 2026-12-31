# Validation · 2.1

English and Arabic chart tests use invented readings to check the shared timeline, all five series, color distinction, metric selection, date selection by keyboard and pointer, change values, language, persistence and mobile widths. A single metric still opens its own chart. The release changes no schema, Worker handlers or Telegram configuration.

## Validation · 2.0

- Synthetic Chrome tests in both languages cover all four views at 320, 390 and 1280 px, chart switching, comparison, persistence, negative fat loss, missing measurements and period summaries.
- Local database tests cover the additive migration, meal retries, duplicate delivery, screenshot review, owner checks, cancellation, expiry, historical evidence and weekly fallback.
- Both built Workers were tested with local D1 and KV, including protected overview, records, preferences, review and Classic routes.
- External Telegram, model providers and production accounts were not used for these checks. Recheck provider availability, account permissions and quotas on your own installation.

## Earlier validation — 29 September 2026

This report describes local checks on the public starter. It does not certify the application or claim that another person's accounts are connected.

## Passed

- Worker/config/helper syntax and installation configuration validation.
- In-memory SQLite regression suite: vacations, preserved records, date-effective targets, supplement aliases, chat behavior, fasting, edits and history.
- Eleven public-starter tests: empty schema, timezone/calendar boundaries, DST transitions, ambiguity and calendar-day history, configurable targets/aliases, webhook owner/secret checks, signed-session expiration/future rejection, cross-origin writes, and spreadsheet-formula escaping.
- Gemini adapter tests verify model selection, message roles, API-key headers, quota/auth errors without automatic fallback, and default withholding of stored records/history. Medical upload tests verify rejection before file download.
- Built Worker in isolated Miniflare: login, unauthenticated API rejection, protected HTML/assets, empty D1/KV, sample meal write and history retrieval; normalized tracker imports, replacement/idempotence, invalid-field rejection, import-token scope and CSRF protections. No real credentials or production storage used.
- Chrome browser tests at 320, 768, 1024 and 1440px: three views, both themes, theme persistence, daily bars, vacation/empty/error states, supplement toggle and escaped lab/report text. No page errors. Data and screenshots are synthetic.
- Read-only localhost demo: sample data served, writes and local-secret paths rejected.
- Regression suite on Node.js 24.15.0; other checks on Node.js 26.5.1.
- Wrangler 4.143.0 deployment dry run. No public-starter deployment performed.
- npm audit: zero known vulnerabilities with the locked dependency set. `undici` 7.29.1 is overridden to address a development dependency advisory.
- Source scan for common credential formats, private keys, personal home paths and database/log artifacts. Additional local scan found none of the original account identifiers, Telegram owner ID, personal names/domains or private source paths.

## Scope and limits

The repository is newly initialized without copied Git history or a remote. Archive contents are restricted to the staged source/documentation/demo files; no node_modules, build output, caches, database files, populated environment files, original deployment notes or Git metadata are included. Screenshots are labelled as synthetic examples.

No live Telegram delivery, Gemini chat or AI image extraction with fresh credentials, external-account deployment, Garmin login or scheduled notification was tested. The CI workflow has been prepared but has not run on GitHub. Follow `docs/RELEASE-CHECKLIST.md` for those acceptance steps.

## Arabic edition — 2026-09-30

The Arabic Worker and three RTL pages are generated from the shared source with `npm run localize`. Local tests passed for Arabic/Persian digits, Arabic month ranges, canonical workout/supplement storage, product confirmations, vacation exclusions with daily records and fasting preserved, meal deletion/undo, and unauthorized-owner rejection. A source comparison confirms SQL statements/fragments remain unchanged.

Chrome tests passed at 1280, 768, 390 and 360 pixels across all dashboard views, with Arabic numeric edits in Manage and the login page. Built Worker tests passed for login, protected assets, empty setup, manual writes, tracker replacement/validation and cross-origin rejection. Both editions pass their build checks. Arabic screenshots and illustrated chats use synthetic data only.

This is local verification, not a live Gemini call, Telegram delivery or a new Cloudflare-account onboarding test. Public source availability does not mean a live instance has been deployed or those external checks have passed.
