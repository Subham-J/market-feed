// Reads every feed listed in worker/worker.js, merges new items with the
// ones saved before, and writes docs/feed.json (the page's history).
// Runs on GitHub every ~10 minutes.
//
//   node scripts/fetch-feeds.mjs
//
// Optional: OUT_FILE changes where it writes (the tests use it), and
// FEEDS_FILE points to a JSON list of feeds to use instead of the real ones.

import { readFile, writeFile } from "node:fs/promises";
import { FEEDS, SECTIONS, SITES, parseFeed, mergeInto, sortSections, fetchFeed } from "../worker/worker.js";

const OUT_FILE = process.env.OUT_FILE || "docs/feed.json";
const KEEP = 800;  // how many items to keep in total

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

  const items = [...byId.values()]
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, KEEP);
  for (const it of items) sortSections(it.sources);

  const sites = process.env.FEEDS_FILE ? [...new Set(feeds.map(f => f.site))] : SITES;
  // Compact JSON: this file is downloaded by every visitor on load and
  // hourly history checks, so pretty-printing would just waste bandwidth.
  await writeFile(OUT_FILE, JSON.stringify({ updated: now, sections: SECTIONS, sites, errors, items }) + "\n");
  console.log(`Saved ${items.length} items (${added} new, ${corrected} times corrected) to ${OUT_FILE}`);
  if (errors.length === feeds.length) process.exitCode = 1;
}

main();
