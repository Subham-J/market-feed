# Market Flash

A live, flash-style news feed for Indian markets. Headlines from 20 RSS feeds
across 8 sources, newest first, with exact times in IST.

**Live site:** https://vedansh-hub.github.io/market-feed/

## Features

- Headlines from CNBC-TV18, Economic Times, Livemint, Business Standard,
  Hindu BusinessLine, NDTV Profit, RBI and SEBI
- New headlines within about a minute of a source publishing them
  (the page checks every 30 seconds; a green **Live** badge shows it's working)
- Live IST clock; times shown in Indian time on any device
- Important news in red (RBI, SEBI, Sensex, Nifty, rates, inflation, FII
  flows, big moves…), with an **Important only** switch
- Filters by section, topic (Nifty, Bank Nifty, RBI, rupee, gold, crude,
  IPOs, results…) and source, plus search
- Bell: a sound and desktop alert for new important news while the page is open
- Share and copy buttons on every headline
- Light and dark mode

## How it works

```
                   every 30 s                     
  Web page  ───────────────────▶  Cloudflare Worker  ──▶  20 RSS feeds
 (docs/)    ◀── newest headlines ─  (worker/worker.js)
     │
     │ on load, then every 10 min
     ▼
 docs/feed.json  ◀── GitHub Actions, every ~30 min: scripts/fetch-feeds.mjs
 (history, last 800 headlines)
```

- **`worker/worker.js`**: the feed list and the RSS reader. Runs on
  Cloudflare as the live source. It skips feeds that haven't changed, to stay
  within Cloudflare's free limits.
- **`scripts/fetch-feeds.mjs`**: runs every ~30 minutes and uses the same feed list and reader to keep
  a history of the last 800 headlines in `docs/feed.json`. If the Worker is
  unreachable, the page falls back to this and shows **Delayed**.
- **`docs/index.html`**: the whole web page, served by GitHub Pages.

## Adding or removing a feed

1. Edit the `FEEDS` list at the top of `worker/worker.js`.
2. Push. GitHub's **Check worker** run tests every feed.
3. Paste the new `worker/worker.js` into the Cloudflare dashboard
   (Workers & Pages → market-flash → Edit code → Deploy).

To try candidate feeds first, list them in a JSON file under `test/` and run
**Actions → Probe feeds → Run workflow** with that file.

## Checks

GitHub runs these automatically:

| Workflow | When | What |
|---|---|---|
| Update feed | every ~30 min | Saves new headlines to the history |
| Check worker | every code change | Reader tests, every real feed, the deployed Worker |
| Probe feeds | by hand | Tests a list of candidate feeds |

A failed check emails the repository owner.

## Run it on your own computer

```bash
node test/test-parser.mjs        # reader tests
node scripts/fetch-feeds.mjs     # update docs/feed.json
npx serve docs                   # open the page at http://localhost:3000
```

## Content

Headlines and summaries belong to their publishers. Each item links to the
original article. Feeds are used for personal reading; check each publisher's
RSS terms before any public or commercial use.
