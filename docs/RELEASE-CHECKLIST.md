# Release acceptance checklist

## Prepared locally

- [x] Separate public copy; no original repository history copied.
- [x] Empty fresh-install schema, synthetic demo, sample-only screenshots.
- [x] Configurable timezone, targets, supplements and notification switches.
- [x] Explicit owner/webhook/session checks and escaped lab/report display.
- [x] MIT license, setup, privacy, security and contribution guides.
- [x] Local tests, browser checks, dry-run build and dependency audit (see VALIDATION.md).

## Still required before calling the installation production-ready

- [ ] Create and deploy to a fresh Cloudflare account/resource set.
- [ ] Register a new Telegram bot and verify authorized/unauthorized accounts.
- [ ] Confirm Gemini model/free quota, non-sensitive chat/food parsing and manual corrections.
- [ ] Keep medical-document AI disabled unless separately assessed under suitable provider terms.
- [ ] Test a real chosen tracker adapter and timezone mapping if enabled.
- [ ] Verify an actual reminder and weekly review delivery if enabled.
- [ ] Verify Garmin login/sync for that account if enabled.
- [ ] Export, restore and verify a test backup.
- [ ] Review data handling and provider costs for the intended use.

## Publication

- [ ] Maintainer approves the exact archive/commit and repository name.
- [ ] Create the public remote, enable private vulnerability reporting, and check links after upload.
- [ ] Tag the first release as experimental; do not claim completion of the live tests above.
