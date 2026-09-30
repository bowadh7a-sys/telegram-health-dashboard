// Conservative source/archive guardrail. Matches are never printed (they may be secrets).
import { readdir, readFile } from "node:fs/promises";
import { relative, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const ignored = new Set([
  ".git",
  "node_modules",
  ".wrangler",
  "dist",
  "dist-ar",
  "artifacts",
  "vendor",
]);
const rules = [
  ["Telegram token", /\b\d{6,12}:[A-Za-z0-9_-]{30,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{30,}\b/],
  ["private key", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  [
    "GitHub token",
    /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/,
  ],
  ["personal home path", /(?:\/Users\/|\/home\/)[A-Za-z0-9_.-]+\//],
];
const failures = [];
let scanned = 0;
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const file = join(directory, entry.name),
      name = relative(root, file);
    if (entry.isSymbolicLink()) {
      failures.push([name, "symlink requires explicit review"]);
      continue;
    }
    if (entry.isDirectory()) {
      await walk(file);
      continue;
    }
    if (
      /^(?:\.env|\.dev\.vars)(?:\.|$)/.test(entry.name) &&
      !entry.name.endsWith(".example")
    )
      failures.push([name, "local secrets file"]);
    if (/\.(?:db|sqlite|sqlite3|log)(?:$|-)/.test(entry.name))
      failures.push([name, "database or log file"]);
    if (/\.(?:png|jpg|jpeg|webp)$/.test(entry.name)) continue;
    const content = await readFile(file, "utf8");
    scanned++;
    for (const [label, pattern] of rules)
      if (pattern.test(content)) failures.push([name, label]);
  }
}
await walk(root);
if (failures.length) {
  for (const [name, label] of failures) console.error(`${name}: ${label}`);
  process.exitCode = 1;
} else
  console.log(
    `PASS: ${scanned} text files checked; no credential patterns, home paths, local secret files or database/log artifacts found. Review screenshots and Git history separately.`,
  );
