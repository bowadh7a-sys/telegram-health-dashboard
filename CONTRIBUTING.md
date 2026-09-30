# Contributing

Keep changes small and preserve the single-owner model. Discuss major new integrations before adding them.

1. Use Node.js 24+ and `npm ci`.
2. Work with the read-only synthetic demo or a separate local database.
3. Add behavior tests for bugs or new features. Never use actual health records in fixtures.
4. Run `npm run check`, `npm test`, `npm run assets`, `npm run test:browser`, `npm run scan` `npm run build` and `npm run test:worker`.
5. Explain what changed, how it was tested, and any migration/privacy implications.

Do not deploy to another person's account, change webhook destinations or commit populated environment files. Production schema changes require an additive migration and backup instructions; `schema.sql` is the empty fresh-install baseline.

Use `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` for installed Chrome, or install Playwright Chromium. Generated screenshots go in ignored `artifacts/`; only reviewed synthetic screenshots belong under `docs/screenshots/`.

An override pins `undici` to a patched release for Wrangler's development dependency. Reassess it on Wrangler upgrades; do not remove it without rerunning the audit and build.
