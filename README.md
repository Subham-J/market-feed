# Market Flash

A live, flash-style news feed for Indian markets. Headlines from 35 RSS feeds
across 8 sources, newest first, with exact times in IST.

**Live site:** https://vedansh-hub.github.io/market-feed/

## Features

**Speed**
- Headlines from CNBC-TV18, Economic Times, Livemint, Business Standard,
  Hindu BusinessLine, The Hindu, Business Today, Times of India, Indian
  Express, Hindustan Times, ThePrint, CNBC (US), NDTV Profit, RBI and SEBI
  (35 RSS feeds)
- Each site's breaking feed is read every 5 seconds and the page checks every
  3 seconds, so a headline reaches you a few seconds after it appears in a
  site's RSS feed (a green **Live** badge shows it's working)
- Fast start: the saved history shows in ~0.3 s, then only newer headlines
  are fetched; the Worker answers within 0.7 s even when a site is slow
- **30-day history**: the `Live | 7D | 30D` selector loads daily archive
  shards (`docs/archive/`) only when you ask for them; the startup file stays
  the last ~800 headlines, so first paint stays instant
- **⚡ Speed labels**: each live headline shows how long after its publish
  time it reached you, with a per-source speed summary at the bottom
- Light on data: a check with nothing new is 32 bytes

**Finding what matters**
- Important news in red (RBI, SEBI, Sensex, Nifty, rates, inflation, FII
  flows, big moves…), with an **Important only** switch
- Politics and off-topic stories (entertainment, sport, general crime,
  festivals) are filtered out by headline keywords; market-led politics stays
- 70+ topic tags from the headline, in 7 colour groups: company events,
  policy & economy, indices & market, global, commodities
  (**COMMODITY - GOLD**, **- OIL**…), money flows, sectors
- Sections: Markets, Economy, Commodities, Business, Tech, India, Regulators
- Topic and source pickers (coloured chips, several at once, search) and
  headline search
- The same story from several sources is shown once, under the source that
  published it first ("+2 more" lists the others and how much later)
- "While you were away": a summary and a marker in the feed when you return
- Bell: a sound and desktop alert for new important news while the page is open

**Comfort**
- Market status in IST ("Indian markets open · close in 2h 15m", holidays)
- **Aa**: Large, Normal, Compact or Headlines only (up to ~10 headlines per
  laptop screen)
- Light / dark mode switch (follows the device until you choose)
- **Installable as an app** (no app store): an icon on the home screen, full
  screen, opens offline with the last saved headlines
- Designed for phones and desktop alike; bottom sheets on phones
- Share and copy buttons on every headline; search words highlighted;
  back-to-top button; "Market ⚡FLASH" logo and lightning-bolt app icon

## How it works

```
                   every 3 s                        fast feeds every 5 s
  Web page  ───────────────────▶  Cloudflare Worker  ──▶  35 RSS feeds
 (docs/)    ◀── only what's new ──  (worker/worker.js)     others every 20 s
     │
     │ on load, then every 10 min
     ▼
 docs/feed.json  ◀── GitHub Actions, every ~30 min: scripts/fetch-feeds.mjs
 (history, last 800 headlines)
```

- **`worker/worker.js`**: the feed list and the RSS reader. Runs on
  Cloudflare as the live source. Feeds marked `fast: true` (each site's
  breaking feed) are read every 5 seconds, the others every 20. It skips
  re-reading feeds that haven't changed, to stay within Cloudflare's free
  limits. Each answer carries a short version code: the page sends it back
  (`?v=`) and gets `{"same":true}` if nothing changed, or asks only for
  headlines after a time (`?since=`).
- **`scripts/fetch-feeds.mjs`**: runs every ~30 minutes and uses the same feed list and reader to keep
  a history of the last 800 headlines in `docs/feed.json`, plus daily shards
  under `docs/archive/` covering the last 30 days (older shards are deleted
  automatically). If the Worker is
  unreachable, the page falls back to this and shows **Delayed**.
- **`docs/index.html`**: the whole web page, served by GitHub Pages.

## Adding or removing a feed

1. Edit the `FEEDS` list at the top of `worker/worker.js`.
2. Push. GitHub's **Check worker** run tests every feed.
3. GitHub's **Deploy worker** workflow deploys it to Cloudflare after the
   tests pass (it needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   repository secrets; without them, paste `worker/worker.js` into the
   Cloudflare dashboard instead).

To try candidate feeds first, list them in a JSON file under `test/` and run
**Actions → Probe feeds → Run workflow** with that file.

## Checks

GitHub runs these automatically:

| Workflow | When | What |
|---|---|---|
| Update feed | every ~30 min | Saves new headlines to the history |
| Check worker | every code change | Page script, reader tests, every real feed, the deployed Worker |
| Deploy worker | Worker code changes | Tests, then deploys `worker/worker.js` to Cloudflare |
| Probe feeds | by hand | Tests a list of candidate feeds |

A failed check emails the repository owner. A feed that fails only from
GitHub's servers (while the live Worker reads it fine) is shown as a warning.

## Run it on your own computer

```bash
node test/check-page.mjs         # page script syntax
node test/test-parser.mjs        # reader tests
node scripts/fetch-feeds.mjs     # update docs/feed.json
npx serve docs                   # open the page at http://localhost:3000
```

## Content

Headlines and summaries belong to their publishers. Each item links to the
original article. Feeds are used for personal reading; check each publisher's
RSS terms before any public or commercial use.
