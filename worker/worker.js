// Market Flash: live headlines from CNBC-TV18's RSS feeds.
//
// A Cloudflare Worker. The web page asks it for news every 30 seconds; it
// reads the feeds, turns them into the same JSON as docs/feed.json, and
// answers. It remembers its last answer for 30 seconds, so CNBC-TV18 gets
// at most ~2 requests a minute however many people have the page open.
//
// No add-ons needed: paste this whole file into the Cloudflare dashboard.

const FEEDS = [
  { name: "Latest",   url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/latest.xml" },
  { name: "Market",   url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/market.xml" },
  { name: "Economy",  url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/economy.xml" },
  { name: "Business", url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/business.xml" },
];
const FRESH_FOR = 30 * 1000;  // reuse a result for 30 seconds
const ALLOW_ORIGIN = "*";     // which websites may read this; "*" = any

// ---------- RSS reading (kept in step with scripts/fetch-feeds.mjs) ----------

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1))
               : ENTITIES[e.toLowerCase()] ?? m);

// Text inside <name>…</name>, with CDATA unwrapped and XML entities decoded.
function tag(xml, name) {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(xml);
  if (!m) return "";
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>|([^<]+|<)/g, (all, cdata, rest) => cdata ?? decode(rest)).trim();
}
// Value of an attribute on the first <name …> tag.
function attr(xml, name, a, filter) {
  const re = new RegExp(`<${name}\\s[^>]*>`, "gi");
  for (const m of xml.match(re) || []) {
    const v = new RegExp(`\\s${a}=["']([^"']*)["']`, "i").exec(m);
    if (v && (!filter || filter(m))) return decode(v[1]);
  }
  return "";
}

function plain(html) {
  return decode(String(html).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}
function short(s, max = 300) {
  if (s.length <= max) return s;
  return s.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

export function parseFeed(xml, source) {
  const items = [];
  for (const [, it] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const link = tag(it, "link");
    const title = plain(tag(it, "title"));
    if (!title || !link) continue;
    const description = tag(it, "description");
    const img = /<img[^>]+src=["']([^"']+)/i.exec(description || tag(it, "content:encoded"));
    const when = new Date(tag(it, "pubDate") || tag(it, "dc:date"));
    items.push({
      id: tag(it, "guid") || link,
      title,
      link,
      summary: short(plain(description)),
      image: attr(it, "media:content", "url") || attr(it, "media:thumbnail", "url")
          || attr(it, "enclosure", "url", t => !/type=/i.test(t) || /type=["']image\//i.test(t))
          || (img ? img[1] : ""),
      published: isNaN(when) ? null : when.toISOString(),
      sources: [source],
    });
  }
  return items;
}

// ---------- Fetch all feeds and merge ----------

async function build() {
  const results = await Promise.allSettled(FEEDS.map(async f => {
    const res = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (personal RSS reader)" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseFeed(await res.text(), f.name);
  }));
  const byId = new Map();
  const errors = [];
  results.forEach((r, i) => {
    if (r.status === "rejected") return errors.push(FEEDS[i].name);
    for (const it of r.value) {
      const had = byId.get(it.id);
      if (had) { if (!had.sources.includes(it.sources[0])) had.sources.push(it.sources[0]); }
      else byId.set(it.id, it);
    }
  });
  const items = [...byId.values()].filter(x => x.published)
    .sort((a, b) => b.published.localeCompare(a.published));
  return { updated: new Date().toISOString(), sections: FEEDS.map(f => f.name), errors, items };
}

let cache = null; // { at, body }

export default {
  async fetch(request) {
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": ALLOW_ORIGIN,
      "Cache-Control": "no-store",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers });

    if (!cache || Date.now() - cache.at > FRESH_FOR) {
      const data = await build();
      // Keep the old answer if every feed failed this time.
      if (data.items.length || !cache) cache = { at: Date.now(), body: JSON.stringify(data) };
    }
    return new Response(cache.body, { headers });
  },
};
