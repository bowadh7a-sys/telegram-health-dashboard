# Security

Experimental software. No independent security audit has been performed.

## Deployment boundary

One deployment has one Telegram owner and one dashboard password. Do not use it as a shared or patient-facing application. The Telegram webhook requires a secret header and the configured private-chat owner. The dashboard uses signed, expiring HttpOnly/Secure/SameSite cookies, with a same-origin check on browser writes. Failed-login throttling uses KV and is not a substitute for a managed edge rate limit.

Static assets run through the Worker so authentication checks are applied. The only unauthenticated routes are login, logout, health, and the authenticated-by-secret Telegram webhook (plus an unavailable WebSocket endpoint). The tracker import endpoint also accepts a separate write-only bearer secret; it grants no read access. Do not disable `assets.run_worker_first` without reviewing routing.

Use independent random secrets. Keep keys in Worker secrets and git-ignored `.env`/`.dev.vars` files. Do not paste keys, signed cookies, chat exports, medical images or real data into public issues. Rotate affected credentials if exposed; deleting a committed secret does not revoke it.

## Reporting a vulnerability

Do not include exploit details or private data in a public issue. Use the repository's private vulnerability-reporting channel when enabled by the maintainer. Until that channel is available, open only a non-sensitive request for a private contact method. This repository does not publish a personal email address.

## Before a public release

Run `npm run scan`, `npm audit`, the unit/regression and browser checks, and a dry-run build. Scan the complete Git history and inspect screenshots as well as text. A regex scan is a guardrail, not proof that no secret exists. Cloudflare/Telegram/AI permissions and actual delivery need a fresh-account acceptance test.
