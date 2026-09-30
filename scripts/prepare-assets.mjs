import { mkdir, copyFile } from "node:fs/promises";
const destination = new URL("../public/vendor/", import.meta.url);
await mkdir(destination, { recursive: true });
await copyFile(
  new URL("../node_modules/chart.js/dist/chart.umd.js", import.meta.url),
  new URL("chart.umd.js", destination),
);
await copyFile(
  new URL("../node_modules/chart.js/LICENSE.md", import.meta.url),
  new URL("LICENSE-Chart.js.md", destination),
);
console.log("Prepared locally served Chart.js assets.");
