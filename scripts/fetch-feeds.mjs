// Reads every feed listed in worker/worker.js, merges new items with the
// ones saved before, and writes docs/feed.json (the page's hot history,
// last ~800 items) plus docs/archive/YYYY-MM-DD.json daily shards holding
// the last 30 days (see writeArchive).
// Runs on GitHub every ~30 minutes (the workflow's schedule).
//
//   node scripts/fetch-feeds.mjs
//
// Optional: OUT_FILE changes where the hot feed writes, ARCHIVE_DIR where
// the shards go (the dry-run test uses both), and FEEDS_FILE points to a
// JSON list of feeds to use instead of the real ones.

import { readFile, writeFile, readdir, mkdir, unlink } from "node:fs/promises";
import { FEEDS, SECTIONS, SITES, parseFeed, mergeInto, sortSections, fetchFeed } from "../worker/worker.js";

const OUT_FILE = process.env.OUT_FILE || "docs/feed.json";
const ARCHIVE_DIR = process.env.ARCHIVE_DIR || "docs/archive";
const KEEP = 800;       // how many items to keep in the hot feed
const KEEP_DAYS = 30;   // days of archive shards to retain

const istDayOf = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

// Merge everything we have (fresh + hot feed + existing shards) into daily
// IST shards under ARCHIVE_DIR, prune anything older than KEEP_DAYS, and
// write index.json ({ dates: [{ date, count }] }, newest first) so the
// page knows which days exist without probing 30 URLs.
async function writeArchive(pool, nowMs) {
  try {
    for (const name of await readdir(ARCHIVE_DIR).catch(() => [])) {
      if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) continue;
      try {
        const shard = JSON.parse(await readFile(`${ARCHIVE_DIR}/${name}`, "utf8"));
        for (const x of shard.items || []) if (!pool.has(x.id)) pool.set(x.id, upgrade(x));
      } catch {}
    }
  } catch {}
  for (const it of pool.values()) sortSections(it.sources);
  const cutoff = istDayOf(nowMs - (KEEP_DAYS - 1) * 864e5);
  const byDay = new Map();
  for (const it of pool.values()) {
    const t = Date.parse(it.published);
    if (!Number.isFinite(t)) continue;
    const day = istDayOf(t);
    if (day < cutoff) continue;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(it);
  }
  const dates = [...byDay.keys()].sort().reverse();
  await mkdir(ARCHIVE_DIR, { recursive: true });
  const keepFiles = new Set(["index.json"]);
  for (const day of dates) {
    const dayItems = byDay.get(day).sort((a, b) => b.published.localeCompare(a.published));
    await writeFile(`${ARCHIVE_DIR}/${day}.json`, JSON.stringify({ date: day, items: dayItems }) + "\n");
    keepFiles.add(`${day}.json`);
  }
  for (const name of await readdir(ARCHIVE_DIR)) {
    if (/^\d{4}-\d{2}-\d{2}\.json$/.test(name) && !keepFiles.has(name)) await unlink(`${ARCHIVE_DIR}/${name}`);
  }
  const index = { dates: dates.map(day => ({ date: day, count: byDay.get(day).length })) };
  await writeFile(`${ARCHIVE_DIR}/index.json`, JSON.stringify(index) + "\n");
  const total = dates.reduce((n, d) => n + byDay.get(d).length, 0);
  console.log(`Archive: ${total} items in ${dates.length} day shards (${dates.at(-1) || "-"} .. ${dates[0] || "-"})`);
}

// Items saved before several sites were added: all CNBC-TV18, section "Market".
function upgrade(it) {
  it.site ||= "CNBC-TV18";
  it.sources = (it.sources || []).map(s => s === "Market" ? "Markets" : s);
  return it;
}

async function main() {
  const feeds = process.env.FEEDS_FILE ? JSON.parse(await readFile(process.env.FEEDS_FILE, "utf8")).feeds : FEEDS;
  let old = [];
  try { old = JSON.parse(await readFile(OUT_FILE, "utf8")).items || []; } catch {}

  const byId = new Map(old.map(x => [x.id, upgrade(x)]));
  const now = new Date().toISOString();
  const errors = [];
  let added = 0, corrected = 0;
  const results = await Promise.allSettled(feeds.map(async f => parseFeed(await fetchFeed(f), f)));
  results.forEach((r, i) => {
    const f = feeds[i];
    if (r.status === "rejected") {
      console.error(`${f.site} ${f.section}: failed (${r.reason.message})`);
      return errors.push(`${f.site} ${f.section}`);
    }
    console.log(`${f.site} ${f.section}: ${r.value.length} items`);
    // A headline without a readable date is skipped, never stamped "now":
    // that would show an old story as new (Livemint once served such a
    // version of a feed). The Worker does the same.
    const dated = r.value.filter(it => it.published);
    if (dated.length < r.value.length) console.log(`  skipped ${r.value.length - dated.length} without a readable date`);
    // A story saved before with a different time (e.g. RBI's, read 5½ hours
    // off before the time-zone fix) gets the time the feed gives now.
    for (const it of dated) {
      const had = byId.get(it.id);
      if (had && had.published !== it.published) { had.published = it.published; corrected++; }
    }
    added += mergeInto(byId, dated);
  });

  const mergedAll = [...byId.values()].sort((a, b) => b.published.localeCompare(a.published));
  await writeArchive(new Map(mergedAll.map(x => [x.id, x])), Date.now());
  const items = mergedAll.slice(0, KEEP);
  for (const it of items) sortSections(it.sources);

  const sites = process.env.FEEDS_FILE ? [...new Set(feeds.map(f => f.site))] : SITES;
  // Compact JSON: this file is downloaded by every visitor on load and
  // hourly history checks, so pretty-printing would just waste bandwidth.
  await writeFile(OUT_FILE, JSON.stringify({ updated: now, sections: SECTIONS, sites, errors, items }) + "\n");
  console.log(`Saved ${items.length} items (${added} new, ${corrected} times corrected) to ${OUT_FILE}`);
  if (errors.length === feeds.length) process.exitCode = 1;
}

main();
