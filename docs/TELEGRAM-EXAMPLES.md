# Telegram chat examples

Synthetic scenarios, generated from the actual command handlers in an in-memory database. No live Telegram or AI requests. The PNGs use an illustrated chat layout, not the Telegram app.

## Log a saved meal. Update your checklist.

A saved lunch is preloaded for this example. Nutrition values are synthetic.

![Log a saved meal. Update your checklist.](screenshots/telegram-logging.png)

**You**

> /meal lunch

**Bot**

> ⭐ *Logged saved meal:* lunch
> 🔥 600 kcal | P 45g | F 18g | C 65g
> _Chicken, rice and vegetables_

**You**

> creatine

**Bot**

> ✅ Creatine marked as taken

## Register a vacation in two messages.

Daily records remain visible. Vacation days are excluded from weekly totals.

![Register a vacation in two messages.](screenshots/telegram-vacation.png)

**You**

> /vacation

**Bot**

> What is the vacation period? Reply with both dates, for example:
> `2026-09-03 to 2026-09-06`
> or `3-6 September 2026`.
>
> Both dates are included. Without a year, I use 2026. Reply within 15 minutes. /cancel to stop.

**You**

> 2026-02-03 to 2026-02-06

**Bot**

> ✅ Vacation registered: *2026-02-03 to 2026-02-06* (4 days, inclusive).
> Excluded from tracking calculations, workout counts and reminders. Existing records are preserved.

## Check your day from Telegram.

Fasting is estimated from logged intake times. No tracker is connected in this example.

![Check your day from Telegram.](screenshots/telegram-today.png)

**You**

> /today

**Bot**

> 📅 *2026-01-15*
>
> ⚠️ *Calories:* 600 / 2000 kcal (30%)
> 🔴 Protein: 45g (target ≥120g)
> ✅ Fat: 18g (limit 70g)
> 🍚 Carbs: 65g
>
> ⏱ Estimated overnight fast: *15h 20m* (2026-01-14 21:10 → 2026-01-15 12:30, UTC). Based on meal logs.
> ⌚ Garmin: no data yet today
>
> 🍽 *1 meal(s) logged:*
>   1. Chicken, rice and vegetables — 600 kcal
>
> *Supplements:*
> ✅ Creatine
