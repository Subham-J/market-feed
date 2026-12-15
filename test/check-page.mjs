// Fails if the page's script has a syntax error (which would blank the site).
//   node test/check-page.mjs
import { readFile } from "node:fs/promises";
const html = await readFile("docs/index.html", "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
try {
  for (const js of scripts) new Function(js);
  console.log(`Page script OK (${scripts.length} script blocks)`);
} catch (e) {
  console.error("Page script has an error:", e.message);
  process.exit(1);
}
