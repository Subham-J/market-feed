// Checks the topic tags in docs/index.html on real headlines that were
// tagged wrongly before (or easily could be).
//   node test/check-tags.mjs
import { readFile } from "node:fs/promises";
const html = await readFile("docs/index.html", "utf8");
const start = html.indexOf("const TOPICS = [");
const block = html.slice(start, html.indexOf("];", start) + 2);
const TOPICS = eval(block.replace("const TOPICS =", "").replace(/;\s*$/, ""));
const tags = title => TOPICS.filter(([, re]) => re.test(title)).map(([l]) => l);

const cases = [
  ["JP Morgan, Jefferies cut S&P 500 targets as AI risks and Fed uncertainty cloud outlook", ["US FED"]],
  ["Stocks to Watch for December 16: Maruti Suzuki, Groww, Grasim Industries, Craftsman Automation and more", []],
  ["Top 10@10: Stocks dip despite FII buying, SpiceJet loses SAT case, dairy shortage hits butter supply", ["FII / FPI"]],
  ["Ektaa Kapoor Drops Hero Ki Horrorine Surprise As Sunita Ahuja Joins Yashvardhan’s Debut", []],
  ["Mehta Hitech Industries shares debut at a 12.5% premium to their issue price on the bourses", ["IPO"]],
  ["Ananya Birla-led Svatantra Microfin raises ₹631 cr from anchor investors", ["IPO"]],
  ["Cholamandalam Finance expects gold loan stress to ease in Q4 FY27, plans 300-plus branches", []],
  ["Gold, silver prices rebound on MCX after sharp fall: What is driving the recovery", ["GOLD", "SILVER"]],
  ["TCS Q3 results: net profit rises 8%", ["RESULTS"]],
  ["Oracle shares climb 11% after Q2 earnings beat estimates; cloud revenue jumps 80%", ["RESULTS"]],
  ["Kotak Neo sees Nifty 50 at 28,980 by December 2027 on earnings recovery", ["NIFTY"]],
  ["Bank Nifty slips 1% as PSU banks drag", ["BANK NIFTY"]],
  ["Sensex, Nifty end lower on weekly expiry", ["NIFTY", "SENSEX"]],
  ["RBI keeps repo rate unchanged at 5.5%", ["RBI"]],
  ["Rupee hits two-week high as inflows blunt upbeat dollar", ["RUPEE"]],
];
let bad = 0;
for (const [title, want] of cases) {
  const got = tags(title);
  const ok = got.length === want.length && want.every(w => got.includes(w));
  if (!ok) { bad++; console.log(`WRONG | ${title}\n        expected [${want}] got [${got}]`); }
}
console.log(bad ? `${bad} of ${cases.length} headlines tagged wrongly` : `All ${cases.length} headlines tagged correctly`);
process.exit(bad ? 1 : 0);
