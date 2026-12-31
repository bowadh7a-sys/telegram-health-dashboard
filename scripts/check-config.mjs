import assert from "node:assert/strict";
import { APP_CONFIG as c } from "../worker/config.js";
new Intl.DateTimeFormat("en", { timeZone: c.timezone }).format();
for (const key of ["calories", "protein", "fat"])
  assert(
    Number.isFinite(c[key]) && c[key] > 0,
    `${key} must be a positive number`,
  );
for (const key of ["weightKg", "muscleKg"])
  assert(
    c[key] === null || (Number.isFinite(c[key]) && c[key] > 0),
    `${key} must be null or a positive number`,
  );
assert(
  Array.isArray(c.supplements) &&
    c.supplements.every(
      (s) => typeof s === "string" && s.trim() && s.length <= 80,
    ),
  "Invalid supplements",
);
assert.equal(
  new Set(c.supplements).size,
  c.supplements.length,
  "Duplicate supplements",
);
for (const [alias, name] of Object.entries(c.supplementAliases))
  assert(
    alias.trim() && c.supplements.includes(name),
    "Alias must refer to a configured supplement",
  );
for (const key of ["actionPreviewsEnabled","workersAIEnabled","remindersEnabled", "weeklyReviewEnabled", "aiRecordContextEnabled", "medicalDocumentAIEnabled"])
  assert.equal(typeof c[key], "boolean");
console.log("PASS: installation configuration is valid.");

assert.match(c.geminiModel, /^[a-zA-Z0-9._-]+$/);
assert.ok(["manual", "garmin"].includes(c.trackerProvider));
