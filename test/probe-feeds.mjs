// Tries feeds and reports whether each works with our reader.
//   node test/probe-feeds.mjs                    -> the real feeds in worker/worker.js
//   node test/probe-feeds.mjs some-list.json     -> a list of candidates
// Add --detail to print a raw item from each feed. Exits with an error if a
// real feed fails, so GitHub shows a red mark.
import { readFile } from "node:fs/promises";
import { FEEDS, parseFeed } from "../worker/worker.js";

const file = process.argv.slice(2).find(a => !a.startsWith("--"));
const detail = process.argv.includes("--detail");
const feeds = file
  ? JSON.parse(await readFile(file, "utf8")).feeds.map(f => ({ ...f, section: f.section || f.name }))
  : FEEDS;
const now = Date.now();

const rows = await Promise.all(feeds.map(async f => {
  const r = { f };
  try {
    const t0 = Date.now();
    const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (personal RSS reader)" }, signal: AbortSignal.timeout(20000) });
    r.ms = Date.now() - t0;
    r.status = res.status;
    r.changeCheck = !!(res.headers.get("etag") || res.headers.get("last-modified"));
    r.cache = ["cache-control", "age", "expires"].map(h => res.headers.get(h) ? `${h}: ${res.headers.get(h)}` : "").filter(Boolean).join("; ").slice(0, 120);
    const xml = await res.text();
    r.kb = Math.round(xml.length / 1024);
    const items = parseFeed(xml, f);
    r.items = items.length;
    const dated = items.filter(x => x.published).map(x => Date.parse(x.published)).sort((a, b) => b - a);
    r.newestMin = dated.length ? Math.round((now - dated[0]) / 60000) : null;
    r.last24h = dated.filter(t => now - t < 864e5).length;
    r.future = dated.filter(t => t - now > 10 * 60000).length;
    r.dateOnly = items.filter(x => x.dateOnly).length;
    r.sample = items[0]?.title?.slice(0, 90) || "";
    if (!items.length) r.head = xml.slice(0, 160).replace(/\s+/g, " ");
    if (items.length && !dated.length) r.rawDates = [...new Set([...xml.matchAll(/<(pubDate|dc:date|published|updated)[^>]*>([^<]{0,80})/gi)].map(m => m[0]))].slice(0, 3).join("  ");
    if (detail) r.raw = (/<item\b[\s\S]*?<\/item>/i.exec(xml)?.[0] || "").replace(/\s+/g, " ").slice(0, 500);
  } catch (e) { r.error = e.message; }
  r.ok = r.status === 200 && r.items > 0 && !r.future && r.newestMin !== null; // no readable dates counts as a failure
  return r;
}));

for (const r of rows) {
  console.log(`${r.ok ? "OK  " : "FAIL"} | ${r.f.site} — ${r.f.section} | HTTP ${r.status ?? "-"} | ${r.items ?? "-"} items | newest ${r.newestMin ?? "-"} min ago | ${r.last24h ?? "-"} in 24h${r.dateOnly ? ` | ${r.dateOnly} date-only` : ""}${r.future ? ` | ${r.future} IN THE FUTURE` : ""} | ${r.ms ?? "-"} ms ${r.kb ?? "-"} KB | "changed since?" ${r.changeCheck ? "yes" : "no"}`);
  console.log(`       ${r.f.url}`);
  if (r.cache) console.log(`       cache: ${r.cache}`);
  if (r.sample) console.log(`       e.g. "${r.sample}"`);
  if (r.error) console.log(`       error: ${r.error}`);
  if (r.head) console.log(`       starts: ${r.head}`);
  if (r.raw) console.log(`       raw item: ${r.raw}`);
  if (r.rawDates !== undefined) console.log(`       dates we couldn't read: ${r.rawDates || "(no date tags at all)"}`);
}
const failed = rows.filter(r => !r.ok).length;
console.log(`\n${rows.length - failed} of ${rows.length} feeds OK`);
if (!file && failed) process.exitCode = 1;
