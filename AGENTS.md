# Repository instructions

This repository is an experimental single-user health tracker for Cloudflare Workers.

- Keep real secrets in ignored env files or Cloudflare secrets. Never print credentials or health records to logs.
- Use synthetic fixtures only. Do not copy a maintainer's database, deployment history, private notes or credentials into this repository.
- `worker/config.js` is the non-secret installation configuration. Keep date/time behavior consistent across ingestion, fasting, display and schedules.
- Vacation preserves daily data and fasting; exclude vacation days from weekly adherence/workout totals and notifications.
- Conversational chat is read-only. Do not silently turn casual text into medical-record writes.
- Preserve the explicit command flow and authentication checks. Protect every data endpoint.
- Validate database fields and escape values rendered into HTML. Report/document AI extraction uncertainty.
- Run npm run check, npm test, npm run assets, npm run test:browser, npm run scan and npm run build before release. Browser tests require Playwright Chromium or PLAYWRIGHT_CHANNEL=chrome.
- Do not deploy or register a webhook without the owner's explicit authorization for that account/bot.
- Public release readiness is not a claim of clinical validation or successful live onboarding.
