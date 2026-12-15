// Checks that the Worker (worker/worker.js) reads feeds exactly like the
// GitHub fetcher (scripts/fetch-feeds.mjs).
//   node test/compare-parsers.mjs                 -> the test files in test/
//   node test/compare-parsers.mjs --live          -> the real feeds in feeds.json
import { readFile } from "node:fs/promises";
import { parseFeed as viaNode } from "../scripts/fetch-feeds.mjs";
import { parseFeed as viaWorker } from "../worker/worker.js";

const live = process.argv.includes("--live");
const sources = live
  ? JSON.parse(await readFile("feeds.json", "utf8")).feeds
  : [{ name: "Test 1", file: "test/sample-rss.xml" }, { name: "Test 2", file: "test/sample-rss-2.xml" }];

let bad = 0;
for (const s of sources) {
  const xml = s.file ? await readFile(s.file, "utf8")
    : await (await fetch(s.url, { headers: { "User-Agent": "Mozilla/5.0 (personal RSS reader)" } })).text();
  const a = viaNode(xml, s.name), b = viaWorker(xml, s.name);
  let diffs = 0;
  if (a.length !== b.length) { console.log(`${s.name}: ${a.length} vs ${b.length} items`); diffs++; }
  a.forEach((x, i) => {
    for (const k of ["id", "title", "link", "summary", "image", "published"]) {
      if (x[k] !== b[i]?.[k]) {
        if (diffs++ < 5) console.log(`${s.name} item ${i} "${k}" differs:\n  fetcher: ${JSON.stringify(x[k])}\n  worker:  ${JSON.stringify(b[i]?.[k])}`);
      }
    }
  });
  console.log(`${s.name}: ${a.length} items, ${diffs ? diffs + " differences" : "identical"}`);
  bad += diffs;
}
process.exit(bad ? 1 : 0);
