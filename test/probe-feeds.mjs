// Tries every feed in a list and reports whether it works with our readers.
//   node test/probe-feeds.mjs test/candidate-feeds.json
import { readFile } from "node:fs/promises";
import { parseFeed as viaNode } from "../scripts/fetch-feeds.mjs";
import { parseFeed as viaWorker } from "../worker/worker.js";

const { feeds } = JSON.parse(await readFile(process.argv[2] || "test/candidate-feeds.json", "utf8"));
const now = Date.now();
const rows = await Promise.all(feeds.map(async f => {
  const r = { site: f.site, name: f.name, url: f.url };
  try {
    const t0 = Date.now();
    const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (personal RSS reader)" }, signal: AbortSignal.timeout(20000) });
    r.ms = Date.now() - t0;
    r.status = res.status;
    const xml = await res.text();
    r.kb = Math.round(xml.length / 1024);
    const a = viaNode(xml, f.name), b = viaWorker(xml, f.name);
    r.items = a.length;
    r.workerItems = b.length;
    r.same = a.length === b.length && a.every((x, i) => ["id","title","link","summary","image","published"].every(k => x[k] === b[i][k]));
    const dated = a.filter(x => x.published).map(x => Date.parse(x.published)).sort((x, y) => y - x);
    r.newestMin = dated.length ? Math.round((now - dated[0]) / 60000) : null;
    r.last24h = dated.filter(t => now - t < 864e5).length;
    r.withSummary = a.filter(x => x.summary).length;
    r.withImage = a.filter(x => x.image).length;
    r.sample = a[0]?.title?.slice(0, 90) || "";
    if (process.argv.includes("--detail")) {
      r.rawItem = (/<item\b[\s\S]*?<\/item>/i.exec(xml)?.[0] || "").replace(/\s+/g, " ").slice(0, 700);
      r.diffs = [];
      a.forEach((x, i) => ["id","title","link","summary","image","published"].forEach(k => {
        if (x[k] !== b[i]?.[k] && r.diffs.length < 3) r.diffs.push(`item ${i} ${k}: fetcher=${JSON.stringify(x[k]).slice(0, 200)} worker=${JSON.stringify(b[i]?.[k]).slice(0, 200)}`);
      }));
    }
    if (!a.length) r.head = xml.slice(0, 160).replace(/\s+/g, " ");
  } catch (e) { r.error = e.message; }
  return r;
}));
for (const r of rows) {
  const ok = r.status === 200 && r.items > 0;
  console.log(`${ok ? "OK  " : "FAIL"} | ${r.site} — ${r.name} | HTTP ${r.status ?? "-"} | items ${r.items ?? "-"} (worker ${r.workerItems ?? "-"}, ${r.same ? "same" : "DIFF"}) | newest ${r.newestMin ?? "-"} min ago | ${r.last24h ?? "-"} in 24h | summary ${r.withSummary ?? "-"} image ${r.withImage ?? "-"} | ${r.ms ?? "-"} ms ${r.kb ?? "-"} KB`);
  console.log(`       ${r.url}`);
  if (r.sample) console.log(`       e.g. "${r.sample}"`);
  if (r.error) console.log(`       error: ${r.error}`);
  if (r.head) console.log(`       starts: ${r.head}`);
  if (r.rawItem) console.log(`       raw item: ${r.rawItem}`);
  for (const d of r.diffs || []) console.log(`       diff: ${d}`);
}
