// Run explicitly after deploying YOUR bot. Credentials stay in ignored .env.
const {
  TELEGRAM_BOT_TOKEN: token,
  TG_WEBHOOK_SECRET: secret,
  WORKER_URL: base,
} = process.env;
if (!token || !secret || !base)
  throw new Error(
    "Set TELEGRAM_BOT_TOKEN, TG_WEBHOOK_SECRET and WORKER_URL in .env",
  );
const url = new URL(base);
if (url.protocol !== "https:") throw new Error("WORKER_URL must use HTTPS");
if (!/^[A-Za-z0-9_-]{1,256}$/.test(secret))
  throw new Error(
    "Webhook secret must contain 1–256 letters, digits, underscores or hyphens",
  );
const response = await fetch(
  `https://api.telegram.org/bot${token}/setWebhook`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: new URL("/telegram-webhook", url).href,
      secret_token: secret,
      allowed_updates: ["message", "edited_message", "callback_query"],
    }),
  },
).catch(() => {
  throw new Error(
    "Telegram connection failed; check connectivity and bot credentials privately",
  );
});
const result = await response.json();
if (!response.ok || !result.ok)
  throw new Error(
    "Webhook registration failed; verify your credentials and HTTPS deployment",
  );
console.log("Webhook registered successfully. Send /help to your bot.");
