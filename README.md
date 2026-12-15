# Market feed

A web page that shows CNBC-TV18 market headlines as a live, timestamped feed.

## How it works

1. `feeds.json` lists the RSS feeds to follow.
2. Every 10 minutes, a GitHub Actions job (`.github/workflows/update-feed.yml`)
   runs `scripts/fetch-feeds.mjs`, which reads the feeds and saves the
   headlines to `docs/feed.json`.
3. GitHub Pages serves the `docs/` folder. The page (`docs/index.html`) reads
   `feed.json` and checks for new headlines every 2 minutes.

## Setup

1. Put the feed link(s) in `feeds.json`.
2. Push this folder to a **public** GitHub repository.
3. In the repository: **Settings → Pages → Deploy from a branch →** `main`, folder `/docs`.
4. **Actions → Update feed → Run workflow** to fetch the first headlines now.

## Run it on your own computer

```bash
npm install
node scripts/fetch-feeds.mjs
npx serve docs
```

Headlines and summaries belong to CNBC-TV18; the page links each one to the
original article.
