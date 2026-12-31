import {sample,review} from '../demo/v2.mjs';
// Read-only localhost preview; serves synthetic fixtures, no credentials or cloud calls.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const arabic=process.argv.includes("--ar");
const root = new URL("../", import.meta.url);
const routes = {
  "/": [arabic?"public/ar/health-2027.html":"public/health-2027.html","text/html"],
  "/classic": [arabic ? "public/ar/dashboard.html" : "public/dashboard.html", "text/html"],
  "/api/data": [arabic ? "demo/data.ar.json" : "demo/data.json", "application/json"],
  "/vendor/chart.umd.js": ["public/vendor/chart.umd.js", "text/javascript"],
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if(req.method==="GET" && ["/api/overview","/api/review"].includes(path)){
    const date=new URL(req.url,"http://localhost").searchParams.get("date");
    res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"});
    res.end(JSON.stringify(path==="/api/review"?review:sample(arabic,/^\d{4}-\d{2}-\d{2}$/.test(date)?date:undefined)));
    return;
  }
  if (req.method !== "GET" || !routes[path]) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("Read-only demo: this action is unavailable.");
    return;
  }
  try {
    const [file, type] = routes[path];
    let data = await readFile(new URL(file, root));
    if (type === "text/html")
      data = data
        .toString()
        .replace(
          "<body>",
          `<body><div role="note" style="padding:12px;margin-bottom:16px;border:1px solid currentColor">${arabic ? "عرض تجريبي — بيانات افتراضية. الإجراءات معطّلة." : "DEMO — synthetic example data. No personal records. Actions are disabled."}</div>`,
        );
    res.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  } catch {
    res.writeHead(500);
    res.end("Run npm run assets first.");
  }
});
server.listen(Number(process.env.PORT) || 8788, "127.0.0.1", () =>
  console.log(
    "Read-only sample dashboard: http://127.0.0.1:" +
      (Number(process.env.PORT) || 8788),
  ),
);
