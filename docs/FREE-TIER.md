# Free-tier baseline

Core services: Telegram Bot API, Gemini Developer API, Cloudflare Workers + D1 + KV. No subscription to Claude Code, Codex, Workers AI or Groq is required to run the hosted bot. Development tools are optional.

Verified against official documentation on 29 September 2026; check your account before installing:

- [Telegram bot platform](https://core.telegram.org/bots): free for developers/users for ordinary bot usage. This app is single-owner and does not use paid broadcasting.
- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing): the default `gemini-3.5-flash-lite` has free input/output quota. Quotas and regional availability depend on your project. Check [AI Studio limits](https://ai.google.dev/gemini-api/docs/rate-limits); no fixed requests/day entitlement is promised here. Transport retries and validation retries can consume extra quota. The app avoids retrying a quota error on the same model. A fallback model is optional and disabled by default. Advanced record questions can require a planning call as well as an answer call when record context is enabled.
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/): Free allows 100,000 requests/day and has CPU limits. D1 and KV have their own limits: [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits/). Your other apps share account allowances. Dashboard refreshes, scheduled tasks and imported records consume quota too.

Use free service plans and verify billing configuration yourself. The repository cannot enforce a financial cap on your account. When quotas run out, requests may fail until reset; paid billing can change that behavior. No unlimited usage or availability SLA is promised. Real free-plan CPU/latency acceptance must be measured with a fresh deployment; local tests do not establish it.

Gemini's [unpaid-service data terms](https://ai.google.dev/gemini-api/terms) are a separate constraint from cost: do not submit sensitive/personal information. Stored-record AI chat and medical-document extraction are disabled in the starter. Read [PRIVACY.md](../PRIVACY.md).

Cloudflare's webhook remains available without a Mac or other local machine. Optional cron tasks also run in Cloudflare. The provided local demo is only a preview. Phone-based tracker bridges may depend on the phone syncing; that does not affect the bot's hosted availability.
