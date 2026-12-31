// Non-secret installation settings. Edit before deploying; redeploy to apply.
// Values below are examples, not dietary or supplement recommendations.
export const APP_CONFIG = Object.freeze({
  geminiModel: "gemini-3.5-flash-lite", // Check availability/free quota in your own AI Studio project.
  geminiFallbackModel: null, // Optional second model. Check its price before enabling.
  workersAIEnabled: false, // Requires an AI binding in your Wrangler config.
  chatModel: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  actionPreviewsEnabled: false,
  aiRecordContextEnabled: false, // Enable only with suitable provider terms for your data.
  medicalDocumentAIEnabled: false,
  trackerProvider: "manual", // manual (any device) or garmin (experimental connector)
  timezone: "UTC", // IANA name, e.g. Europe/London or Asia/Kuwait
  calories: 2000,
  protein: 120,
  fat: 70,
  weightKg: null,
  muscleKg: null,
  supplements: ["Vitamin D", "Creatine"],
  supplementAliases: {
    "vit d": "Vitamin D",
    vitaminD: "Vitamin D",
    creatine: "Creatine",
  },
  remindersEnabled: false,
  weeklyReviewEnabled: false,
});
