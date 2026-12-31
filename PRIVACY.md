# Data flow and privacy

## Version 2 data handling

Workout screenshots and captions go to Telegram and Gemini for extraction before confirmation. Crop out identifying details. Cancel prevents a workout entry but cannot retract the upload. D1 stores the proposed fields and preview, including a screenshot hash. Buttons expire after 15 minutes. Scheduled cleanup removes previews more than a day after expiry and provider status events older than 30 days. Without scheduled cleanup they can remain. Status events contain provider, model, outcome, code and time. Message receipts retain chat and message IDs to prevent repeated meal writes. Preferences and approved plans persist after `/newchat`. Browser storage contains chart selections and theme.

Optional action previews send the current text and configured supplement names to the model. Record context can include recent meals, scans, training, sleep, preferences and historical comparisons. Review provider terms before enabling either feature. Use fictional data for demos.

This page describes the fully online edition. The local AI-managed approach keeps the bot service and database on your computer. If it uses a cloud AI provider, selected prompts and records leave the machine for that provider. With an on-device model, inference can stay local, but Telegram messages still pass through Telegram. The existing separate Mac prototype uses Claude Code with hosted inference; other model adapters are not implemented yet.

This is a private, single-owner tracker, not an offline application or a clinical record system.

| Data | Where it goes |
|---|---|
| Telegram messages and uploads | Telegram, then your Cloudflare Worker |
| Meals, macros, supplements, workouts, scans and extracted lab/report values | Your Cloudflare D1 database |
| Conversation | Your current message goes to Gemini or the optional Workers AI chat model. Stored records/history are withheld by default; enabling aiRecordContextEnabled sends selected records and recent turns too |
| Food/photo/report extraction | Gemini only; medical-document extraction is disabled by default |
| Session/rate-limit/draft state | Your Cloudflare KV namespace |
| Optional Garmin credentials | Stored as Worker secrets; used to authenticate to Garmin |
| Optional Garmin tokens | Cached in your KV namespace |
| Charts | Rendered in your browser with locally served Chart.js |

The application stores extracted values and text, not a dedicated archive of original uploaded files. Telegram and the selected AI provider still receive the original content. Their retention and training settings are governed by your chosen service/account configuration; this repository makes no promise about them.

Recent chat context is limited in conversation, but stored rows are cleaned after seven days only when scheduled cleanup is enabled and runs successfully. `/newchat` clears this bot's stored chat turns. It does not delete health records or messages at Telegram. Other health records are retained until you remove them.

Deleting a record here does not remove copies in Telegram, backups, exports, logs or AI-provider systems. CSV and database exports are sensitive. Keep them outside the repository and avoid committing screenshots from a real account.

Use synthetic data in bug reports. Never upload patient information. There is no multi-user separation, institutional compliance certification or comprehensive data-subject request workflow.

## Unpaid Gemini constraints

[Google's terms](https://ai.google.dev/gemini-api/terms) say unpaid-service content can be used for product improvement and reviewed by people; they instruct developers not to submit sensitive, confidential or personal information. Regional, age and permitted-use restrictions also apply. This repository is not a clinical tool. A free API quota is not a promise of private health-data processing.

Default settings withhold stored records and past conversation from AI chat, and block uploads captioned /inbody, /report, /lab or /labs before download. They do not detect or redact sensitive information in ordinary chat, food descriptions, corrections, photos, captions or mislabeled uploads. Never send sensitive content through those paths on unpaid services. The current chat message is sent as written; food extraction receives the submitted text/image and corrections can include the meal being corrected.

By default /today and /week compute summaries without AI. With record context enabled, weekly coaching can send aggregate data to the model. Optional personal-record chat or document extraction requires reviewing your provider/account terms first. Merely setting the flags does not establish compliance or suitability.

Tracker import tokens permit writing daily measurements, not reading the database. An adapter or phone bridge can see the data it sends. Keep its token secret, store it in that service's secret store, and revoke it by rotating TRACKER_IMPORT_TOKEN. The application does not supply or audit third-party bridges.

## Tracking and reliability limits

- **One owner per deployment.** No patient records, shared household accounts or multi-tenant access controls.
- AI can misread food portions, numbers, dates and lab ranges. Review recorded values against the original. Some photo/document commands save extracted results directly; not every write asks for confirmation.
- Fasting is a gap between logs, not proof of no calorie intake. Missing logs can overstate it. Missing/repeated DST wall times return unavailable instead of guessing.
- Garmin uses an unofficial login flow; MFA, account restrictions or vendor changes can break it. It is optional and not required for manual workout tags.
- Weekly averages retain the inherited treatment of missing eligible-day values as zero. Do not use those summaries as clinical measurements.
- Telegram work runs after webhook acknowledgement. Slow/failed processing can require a retry; non-chat commands do not promise exactly-once delivery. Check history before resending a write.
- No independent security audit or clinical validation. Live onboarding with a fresh external account remains a release acceptance step; local tests do not prove provider credentials or Telegram delivery.
