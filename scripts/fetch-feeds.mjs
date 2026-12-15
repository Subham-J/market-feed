// Reads every feed in feeds.json, merges new items with the ones saved
// before, and writes docs/feed.json for the web page to show.
//
//   node scripts/fetch-feeds.mjs
//
// Optional: FEEDS_FILE and OUT_FILE environment variables change the paths
// (the tests use them).

import { readFile, writeFile } from "node:fs/promises";
import { XMLParser } from "fast-xml-parser";

const FEEDS_FILE = process.env.FEEDS_FILE || "feeds.json";
const OUT_FILE = process.env.OUT_FILE || "docs/feed.json";
const KEEP = 500; // how many items to keep in total

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  cdataPropName: false, // CDATA becomes plain text
  trimValues: true,
});

const asArray = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
const text = x => (x == null ? "" : typeof x === "object" ? String(x["#text"] ?? "") : String(x));

// Turn HTML in a summary into short plain text.
function plain(html) {
  return text(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// Long summaries end at a whole word, with "…".
function short(s, max = 300) {
  if (s.length <= max) return s;
  return s.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

// Find a picture for the item, if the feed gives one.
function imageOf(item) {
  const media = asArray(item["media:content"]).concat(asArray(item["media:thumbnail"]));
  for (const m of media) if (m?.["@url"]) return m["@url"];
  for (const e of asArray(item.enclosure)) if (e?.["@url"] && /^image\//.test(e["@type"] || "image/")) return e["@url"];
  const img = /<img[^>]+src=["']([^"']+)/i.exec(text(item.description) || text(item["content:encoded"]));
  return img ? img[1] : "";
}

// RSS gives <link>url</link>; Atom gives <link href="url"/>.
function linkOf(it) {
  for (const l of asArray(it.link)) {
    if (typeof l === "string" && l) return l;
    if (l?.["@href"] && (!l["@rel"] || l["@rel"] === "alternate")) return l["@href"];
  }
  return "";
}

// Works for RSS 2.0 (<item>) and Atom (<entry>) feeds.
export function parseFeed(xml, source) {
  const doc = parser.parse(xml);
  const rss = asArray(doc?.rss?.channel)[0]?.item;
  const atom = doc?.feed?.entry;
  const raw = asArray(rss ?? atom);

  return raw.map(it => {
    const link = linkOf(it);
    const when = new Date(text(it.pubDate || it.published || it.updated || it["dc:date"]));
    return {
      id: text(it.guid) || text(it.id) || link,
      title: plain(it.title),
      link,
      summary: short(plain(it.description || it.summary || it.content)),
      image: imageOf(it),
      published: isNaN(when) ? null : when.toISOString(),
      sources: [source],
    };
  }).filter(x => x.title && x.link);
}

async function main() {
  const { feeds } = JSON.parse(await readFile(FEEDS_FILE, "utf8"));
  let old = [];
  try { old = JSON.parse(await readFile(OUT_FILE, "utf8")).items || []; } catch {}

  const fresh = [];
  const errors = [];
  for (const f of feeds.filter(f => f.url)) {
    try {
      const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (personal RSS reader)" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = parseFeed(await res.text(), f.name);
      console.log(`${f.name}: ${items.length} items`);
      fresh.push(...items);
    } catch (e) {
      console.error(`${f.name}: failed (${e.message})`);
      errors.push(f.name);
    }
  }

  // Merge: one entry per story. A story found in several feeds
  // (say Latest and Market) is kept once, tagged with each section.
  const seen = new Map(old.map(x => [x.id, x]));
  const now = new Date().toISOString();
  let added = 0;
  for (const it of fresh) {
    const had = seen.get(it.id);
    if (had) {
      for (const s of it.sources) if (!had.sources.includes(s)) had.sources.push(s);
      continue;
    }
    seen.set(it.id, { ...it, published: it.published || now });
    added++;
  }
  const order = feeds.map(f => f.name);
  for (const it of seen.values()) it.sources.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  const items = [...seen.values()]
    .sort((a, b) => (b.published || "").localeCompare(a.published || ""))
    .slice(0, KEEP);

  await writeFile(OUT_FILE, JSON.stringify({ updated: now, sections: order, errors, items }, null, 1) + "\n");
  console.log(`Saved ${items.length} items (${added} new) to ${OUT_FILE}`);
  if (errors.length && !fresh.length) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
