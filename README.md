# Telegram Health Dashboard · 2.1

English · [العربية — واجهة وبوت ودليل إعداد](README.ar.md)

Log through Telegram. Review your daily data in a private dashboard.

![Today view — synthetic example data](docs/screenshots/overview-v2.png)

**New in 2.1** · [See weight, fat mass and skeletal muscle on one chart](docs/screenshots/progress-v2.png). Tap **Change** to compare gains and losses, or select a date to read every measurement together. [Upgrade guide](SETUP.md)

- Track meals, macros, supplements and workouts in one place.
- See daily progress and estimated fasting. Vacation keeps your records visible while excluding those days from weekly adherence and workout totals.
- Use it without a wearable, or connect tracker data through manual entry, daily imports or the optional Garmin connector.

[More screenshots](docs/MEDIA.md) · [Telegram chat examples](docs/TELEGRAM-EXAMPLES.md)

## Try the demo

Requires Node.js 24+ and npm.

```sh
npm ci
npm run assets
npm run demo
```

Open **http://127.0.0.1:8788**. The demo is read-only and uses invented data. No accounts or API keys needed.

Ready to install? **[Follow the setup guide](SETUP.md).** You need your own Telegram bot, Gemini API key and Cloudflare account.

## Two ways to run it

| | Online edition — included | Local AI-managed option — separate implementation |
|---|---|---|
| Runs on | Cloudflare | Your computer |
| AI | Gemini API | Your choice of cloud AI or an on-device model, with a compatible adapter |
| Records | Cloudflare D1 | Local database; SQLite in the existing prototype |
| Availability | Works with your computer off, subject to service limits | Computer must stay awake and connected |
| Current status | Telegram bot and browser dashboard in this repo | Separate Mac/Claude Code prototype; Telegram-only, not bundled here |

Local means the bot and database run on your computer. It can be designed to use Claude, Gemini, OpenAI, another cloud provider or an on-device model. **The existing local prototype uses Claude Code; other adapters are not implemented yet.** Telegram still needs the internet. There is no automatic migration or synchronization between editions.

The rest of this README describes the online edition.

## Set it up for yourself

Edit `worker/config.js` for your timezone, targets, supplements and optional reminders. Defaults are examples, not recommendations. The setup guide covers deployment, optional target trials and webhook registration. Once deployed, the bot runs without a local machine.

Gemini handles conversation and food parsing. Chat is read-only by default. Optional recording previews require confirmation. `/today` uses your records directly. Weekly coaching uses local rules unless you enable record-aware AI. The dashboard includes history, manual body-composition and lab/report records, and CSV exports.

Tracker connections are optional. The Garmin connector is experimental and unofficial. Other devices need an adapter for their API or export format; those adapters are not included. See [tracker connections](docs/TRACKERS.md).

## Cost and privacy

The basic setup is designed for free tiers, within their limits. It is not unlimited or guaranteed to stay available when quotas run out. Check [free-tier requirements](docs/FREE-TIER.md).

**Do not send sensitive or personal information to unpaid Gemini.** Stored-record AI chat and medical-document extraction are off by default. Your current message and food-parsing inputs still go to Gemini. Read [privacy and tracking limitations](PRIVACY.md) before using real data.

## Project status

**Experimental v0.1.0. One owner per installation.** This is a personal tracker, not a clinical system. Local tests have passed; setup with fresh external accounts still needs verification. See [validation](VALIDATION.md) and the [release checklist](docs/RELEASE-CHECKLIST.md).

For development, see [contributing and checks](CONTRIBUTING.md). For an independent review, share the source with [this second-opinion brief](docs/SECOND-OPINION.md). Security concerns belong under [SECURITY.md](SECURITY.md).

MIT licensed. Dependencies retain their own licenses.
