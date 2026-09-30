# Health dashboard — second opinion before sharing

Good day,

I have been using a Telegram bot and dashboard to keep track of meals, macros, supplements, workouts and fasting. I am preparing a version that other people can set up for themselves. Before I share it as a public repo, I want an independent review of the idea and the actual code.

The aim is simple: log through Telegram and see the daily data clearly. I want it useful without making the setup expensive or difficult to maintain.

There should be two options:

1. **Fully online.** Telegram, Gemini API and Cloudflare. The bot and dashboard run online, so there is no need to leave a computer running. The basic setup should work within the free tiers, but I do not want to promise unlimited use or ignore the limits.
2. **Local AI-managed system.** The bot and database run on the user's computer. The AI can be Claude's cloud service, Gemini, OpenAI, another provider or a model running on the computer itself. Local means where the system runs; it does not mean Claude only or necessarily offline. The computer needs to stay awake and connected for the Telegram bot to work.

The Cloudflare version is included in this package. There is a separate Mac prototype using Claude Code, but it is not included here. It has no browser dashboard or interchangeable model adapters yet. Supporting other AI systems is part of the intended direction, not something I want described as already working.

Garmin should also be optional. I want people to use their own tracker according to how its data can be connected. The current package has an experimental unofficial Garmin connector, manual entry and a common daily-data import endpoint. Other trackers need an adapter for their API or export. We should not call that universal tracker support.

A few details matter to me. Vacation days should still show the usual records and fasting time, with a vacation note, but stay out of weekly adherence and workout totals. Fasting is estimated from the previous day's last logged intake to the next day's first, including cheat-meal markers. Missing records should not become a claim that someone was fasting. AI conversation should not silently change saved records.

My main concern with the free setup is privacy. The current draft keeps stored records and previous chat out of Gemini conversation by default and disables medical-document extraction. The current message and food-parsing inputs still go to Gemini. Please check the current provider terms yourself; these switches do not make every use of health data suitable for a free API.

Please review the attached source, not only this description. I want you to challenge the weak points:

- Does the online setup realistically fit the free tiers, including Worker CPU time, database use and AI limits?
- Is the distinction between online, locally hosted and on-device AI clear? What would supporting another AI system actually require?
- Are authentication, secrets and health-data handling adequate for a public starter?
- Can retries, failed AI calls, partial imports or duplicate Telegram updates corrupt or double-count records?
- Are the vacation, fasting, timezone and missing-data rules correct?
- Is the tracker approach practical? Are we preserving units and source definitions rather than treating different devices as equivalent?
- Can someone new follow the setup, and does the documentation claim anything the code does not provide?

Start with the problems that should stop a public release. For each code finding, give the file and line, what can go wrong, and the smallest reasonable fix. Separate confirmed findings from concerns that need testing. Check existing tests and identify important gaps; a passing test suite alone is not proof that the system is ready.

The main files are `worker/index.js`, `worker/config.js`, `schema.sql`, `wrangler.toml`, `public/` and `tests/`. Read `SETUP.md`, `PRIVACY.md`, `VALIDATION.md` and the tracker/free-tier guides under `docs/`. Live onboarding with fresh accounts remains unverified.

Please return the review and recommended fixes first. Do not deploy, connect accounts or change live services. If the local prototype is needed for a proper review of that option, say so rather than assuming it works like the hosted version.
