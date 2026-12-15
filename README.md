# Market Flash

A live, flash-style news feed for Indian markets. Headlines from 20 RSS feeds
across 8 sources, newest first, with exact times in IST.

**Live site:** https://vedansh-hub.github.io/market-feed/

## Features

- Headlines from CNBC-TV18, Economic Times, Livemint, Business Standard,
  Hindu BusinessLine, NDTV Profit, RBI and SEBI
- Built for speed: each site's breaking feed is read every 5 seconds and the
  page checks every 3 seconds, so a headline reaches you a few seconds after
  it appears in a site's RSS feed (a green **Live** badge shows it's working)
- **⚡ Speed labels**: each live headline shows how long after its publish
  time it reached you, with a per-source speed summary at the bottom
- Light on data: a check with nothing new is 32 bytes (about 20–25 MB a day
  for a tab open all day)
- Live IST clock; times shown in Indian time on any device
- Important news in red (RBI, SEBI, Sensex, Nifty, rates, inflation, FII
  flows, big moves…), with an **Important only** switch
- Filters by section, topic (Nifty, Bank Nifty, RBI, rupee, gold, crude,
  IPOs, results…) and source, plus search
- Bell: a sound and desktop alert for new important news while the page is open
- The same story from several sources is shown once, under the source that
  published it first ("+2 more sources" lists the others and how much later)
- "While you were away": a summary and a marker in the feed when you return
- Market status next to the clock (pre-open, open, closing session, closed)
- Share and copy buttons on every headline
- Light and dark mode

## How it works

```
                   every 3 s                        fast feeds every 5 s
  Web page  ───────────────────▶  Cloudflare Worker  ──▶  20 RSS feeds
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
  a history of the last 800 headlines in `docs/feed.json`. If the Worker is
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
