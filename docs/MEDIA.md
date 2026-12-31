# Screenshots and Telegram examples

All records shown here are synthetic. Dashboard images are captures of the actual interface. Telegram images are illustrated conversations using actual command-handler responses from an in-memory test database, not captures of the Telegram app. No live messages or AI requests were sent.

## Health 2027

![Overview](screenshots/overview-v2.png)
![Body composition comparison](screenshots/progress-v2.png)
![ملخص اليوم](screenshots/ar/overview-v2.png)
![مقارنة قياسات الجسم](screenshots/ar/progress-v2.png)

Run `MEDIA=1 npm run test:v2` after localization with Playwright Chromium installed to regenerate these four fictional examples.

## Classic dashboard

### Daily view — light

![Daily nutrition, meals, supplements and fasting](screenshots/today-light.png)

### Daily view — dark

![Daily dashboard in dark mode](screenshots/today-dark.png)

### Progress

![Progress view using synthetic records](screenshots/progress-light.png)

### Health records

![Health records using synthetic sample data](screenshots/records-light.png)

### Mobile

<img src="screenshots/today-mobile.png" width="390" alt="Mobile dashboard with synthetic data">

## Telegram examples

Saved lunch and a supplement update:

<img src="screenshots/telegram-logging.png" width="640" alt="Illustrated Telegram saved-meal and supplement example">

Vacation registration:

<img src="screenshots/telegram-vacation.png" width="640" alt="Illustrated Telegram vacation example">

Daily summary and estimated fasting:

<img src="screenshots/telegram-today.png" width="640" alt="Illustrated Telegram daily-summary example">

[Read the text transcripts](TELEGRAM-EXAMPLES.md).

## Using these on GitHub

The README links to this gallery and the transcripts. PNGs live in `docs/screenshots/`; relative links will work when the repository is uploaded. Keep the synthetic/illustrated labels visible when sharing. These images do not demonstrate live Telegram delivery, AI recognition or a real tracker connection.

Suggested post text:

> I have been using Telegram to log meals, supplements and workouts, with a dashboard to review the daily data. I am preparing a version others can set up themselves. The online version uses Telegram, Gemini and Cloudflare. A separate local setup is also part of the direction. These screenshots use sample data. I would appreciate feedback on the setup and anything that needs fixing before a public release.

## Regenerate

After `npm ci` and `npm run assets`, run:

```sh
npx playwright install chromium
npm run media
```

Or use an installed Chrome: `PLAYWRIGHT_CHANNEL=chrome npm run media`.

The generator checks saved-meal logging, vacation registration, fasting output and image layout before writing the images. It mocks Telegram transport, uses no AI key and starts an empty in-memory database. Dashboard fixtures come from `demo/data.json`; chat examples are separate synthetic scenarios. Do not replace either with personal records.
