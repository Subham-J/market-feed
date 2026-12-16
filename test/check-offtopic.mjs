// Checks the off-topic headline filter in docs/index.html: political and
// lame headlines are dropped, market-led ones with the same words are not.
// Mirrors the logic in enrich() (hard politics needs a strong market
// signal to survive; soft items need any market signal).
//   node test/check-offtopic.mjs
import { readFile } from "node:fs/promises";
const html = await readFile("docs/index.html", "utf8");
const literal = name => {
  const m = new RegExp(`const ${name} = (/.*\\/i);`).exec(html);
  if (!m) throw new Error(`pattern not found: ${name}`);
  return eval(m[1]);
};
const IMPORTANT = literal("IMPORTANT"), HARD = literal("OFFTOPIC_HARD"),
  SOFT = literal("OFFTOPIC_SOFT"), SIGNAL = literal("MARKET_SIGNAL"), CRIME = literal("OFFTOPIC_CRIME");
const start = html.indexOf("const TOPICS = [");
const TOPICS = eval(html.slice(start, html.indexOf("];", start) + 2).replace("const TOPICS =", "").replace(/;\s*$/, ""));

const offtopic = title => {
  const hot = IMPORTANT.test(title);
  const strong = hot || TOPICS.some(([, re]) => re.test(title));
  const crimeDrop = CRIME.test(title) && !hot && !SIGNAL.test(title);
  return (HARD.test(title) && !strong) || (!strong && !SIGNAL.test(title) && SOFT.test(title)) || crimeDrop;
};

const drop = [
  "Akhilesh Yadav targets BJP over Chhattisgarh tribal unrest, says constitutional rights being denied",
  "Lok Sabha passes bill amid opposition protest over price rise",
  "Election Commission announces poll dates for five states",
  "Prabhas Teams Up With 'Scene' Director Jithu Madhavan For New Film, Promises 'Unfamiliar Madness'",
  "Nagma Shaikh Arrested: What We Know About The Mumbai Influencer And Her Alleged Drug Connections",
  "Can GPT-6.3 Astra Guess Your Phone Password? Viral X Video Sparks Buzz",
  "Magh Mela 2027: Special trains to connect Prayagraj with 3 cities, check dates",
  "Cricket World Cup final: India lifts trophy after thrilling chase",
  "Actor arrested in drug case, say police",
  "Heatwave grips Delhi, schools shut as mercury crosses 48 degrees",
];
const keep = [
  "Sensex jumps 800 points after BJP-led alliance wins election",
  "Promoter arrested in fraud case; company shares tank 20%",
  "ED searches against Subhash Chandra, Essel Group",
  "GrowthCap Ventures targets ₹1,000 crore for second fund, focuses on deeptech and AI",
  "RBI keeps repo rate unchanged at 5.5%",
  "Trump says 'Putin wants to make a deal' as EU urges Moscow to end war",
  "India business growth hits 7-month high, but confidence dips, PMI shows",
  "Heatwave hits wheat crop in Punjab, sugar output may fall",
  "Bollywood star-backed jewellery brand raises ₹500 crore in IPO filing",
  "Parliament approves ₹2 lakh crore defence procurement for armed forces",
  "TCS Q3 results: net profit rises 8%",
];
let bad = 0;
for (const t of drop) if (!offtopic(t)) { bad++; console.log(`KEPT (want drop) | ${t}`); }
for (const t of keep) if (offtopic(t)) { bad++; console.log(`DROPPED (want keep) | ${t}`); }
console.log(bad ? `${bad} of ${drop.length + keep.length} headlines filtered wrongly` : `All ${drop.length + keep.length} headlines filtered correctly`);
process.exit(bad ? 1 : 0);
