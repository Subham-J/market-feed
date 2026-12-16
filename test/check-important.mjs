// Checks the "Important only" score in docs/index.html on real headlines.
// Important = market-wide news (RBI/SEBI/government actions, data, big index
// moves, FII flows, trade deals). Company news is NOT important (owner's choice).
//   node test/check-important.mjs
import { readFile } from "node:fs/promises";
const html = await readFile("docs/index.html", "utf8");
const start = html.indexOf("// ---------- Importance score ----------");
const end = html.indexOf("const IMPORTANT_AT = 3;", start);
const block = html.slice(start, html.indexOf("\n  }\n", end) + 4);
const { importance, IMPORTANT_AT } = new Function(block + "; return { importance, IMPORTANT_AT };")();
const important = (t, site = "Livemint") => importance(t, site).score >= IMPORTANT_AT;

const yes = [
  "Stock Market Today: Sensex Slides 500 Points, Nifty 50 Near 25,750; Infosys, HCLTech, Trent Among Top Drags",
  "Why Markets Are Falling Today? Sensex Slides 800 Points, Nifty Below 25,700; Three Reasons",
  "India's flash composite PMI rises to 58.2 in December as orders pick up",
  "FIIs extend buying streak with ₹1,068 crore inflow, DIIs turn sellers",
  "Sebi eases executive pay disclosure norms for asset management companies",
  "Sebi proposes uniform dormancy rules for demat and trading accounts",
  "RBI gives banks more freedom to decide what services banking agents can offer",
  "Centre imposes anti-dumping duty on Chinese copper cables for 5 yrs",
  "India, EU to sign landmark trade deal on Wednesday; poised to reshape ties",
  "US Market Sell-Off: Dow Jones tanks 800 points, turns negative for 2026 with Nasdaq",
  "RBI cuts repo rate by 25 bps to 5.25%",
  "Fed holds interest rates steady",
  "Sebi demands Rs 10.3 cr from Avadhut Sathe, academy over unregistered advisory services",
  // trade announcements move whole sectors
  "Trump, Modi announce substantial conclusion of India-US interim trade pact negotiations",
  "India, EU to formally sign FTA in Brussels on 16 December",
  "US imposes 25% tariff on Indian goods from August 1",
  "Trump raises tariffs on India to 50% over Russian oil purchases",
  "Govt slashes customs duty on gold and silver to 6%",
  "India bans exports of non-basmati white rice",
  "Govt hikes STT on futures and options",
];
const no = [
  // company news (owner: not important)
  "HDFC Bank appoints three new independent directors to its board",
  "Bank of Maharashtra shares plunge 10% as state announces farmer relief package",
  "Maruti Suzuki hikes prices up to ₹30,000 effective January 2027",
  // forecasts, opinion, speculation, explainers
  "Kotak Neo expects Nifty-50 to gain 12% to 28,980 by Dec 2027",
  "India earnings to outpace EM; Jefferies sees Nifty at 29,500 by Dec.'27",
  "Nifty's next bull run? ICICI Direct flags key signals for 2027",
  "Deals designed to evade minority votes? Sebi is watching",
  "Gold slips on Fed rate-hike bets",
  "Asian markets slide as US inflation fuels Fed rate hike bets",
  // routine / small moves / other countries
  "Stocks to Watch: Lemon Tree, Groww, Nykaa, Select Energy, Deep Ind",
  "Stock Market LIVE: Sensex falls 300 pts, Nifty around 25,800; Nifty PSU Bank, Nifty IT down 2% each",
  "After 19% fall in a year, small-cap realty stock rises 4% despite Sensex, Nifty crash | Check stock returns",
  "Japan's trade deficit widens as rise in fuel import costs take a toll ahead of BoJ decision",
  "India and EU fail to conclude investment pact to coincide with trade deal",
  // trade reactions, explainers and opinions (the announcement is enough)
  "India-US trade deal explained: Which exports get tariff relief and which face 17% duty?",
  "India-US trade deal: 30 stocks in focus as 15 sectors eye export gains from lower tariffs;who benefits? Experts weigh in",
  "Piyush Goyal calls India-US trade deal a defining moment in India’s global rise",
  "Free Trade Agreement about to be signed, EU and India must conclude Bilateral Investment Treaty soon: EU Ambassador",
  "India must cut import duties and release stocks to tame food inflation, says Ashok Gulati",
  "Modi-Trump meeting in Miami may see announcement on substantial conclusion of trade pact",
  "India weighs copper producers' requests for import tariffs: Report",
  "From 50% tariffs to $500 billion ambition, how Modi and Trump sealed the pact",
  "U.S., Vietnam sign trade deal that includes Boeing planes and end to nearly all tariffs on U.S. goods",
  "Gold imports drop 40% after duty hike, but smuggling may be rising",
  "RBI to conduct 14-day Variable Rate Repo (VRR) auction under LAF on December 16, 2026",
];
let bad = 0;
for (const t of yes) if (!important(t)) { bad++; console.log("SHOULD be important:", t, importance(t, "Livemint")); }
for (const t of no) if (important(t)) { bad++; console.log("should NOT be important:", t, importance(t, "Livemint")); }
if (bad) { console.log(`${bad} wrong`); process.exit(1); }
console.log(`All ${yes.length + no.length} headlines scored correctly`);
