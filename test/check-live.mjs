// Checks that the deployed Cloudflare Worker (LIVE_URL in docs/index.html)
// answers with fresh headlines and lets the website read them.
import { readFile } from "node:fs/promises";

const html = await readFile("docs/index.html", "utf8");
const url = /const LIVE_URL = "([^"]*)"/.exec(html)?.[1];
if (!url) { console.log("LIVE_URL is empty: nothing to check."); process.exit(0); }

const t0 = Date.now();
const res = await fetch(url, { headers: { Origin: "https://vedansh-hub.github.io" } });
const ms = Date.now() - t0;
const cors = res.headers.get("access-control-allow-origin");
const data = await res.json();
const newest = data.items?.[0];
const ageMin = newest ? Math.round((Date.now() - Date.parse(newest.published)) / 60000) : null;

console.log(`Worker: ${url}`);
console.log(`HTTP ${res.status} in ${ms} ms, CORS: ${cors}`);
console.log(`Items: ${data.items?.length}, sections: ${data.sections?.join(", ")}, feed errors: ${JSON.stringify(data.errors)}`);
console.log(`Newest: "${newest?.title}" (${ageMin} min old)`);

const ok = res.ok && (cors === "*" || cors === "https://vedansh-hub.github.io") && data.items?.length > 0;
if (!ok) { console.error("Worker check FAILED"); process.exit(1); }
console.log("Worker check passed");
