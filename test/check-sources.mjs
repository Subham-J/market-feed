// Checks the source lists stay in sync: every site in worker/worker.js
// FEEDS appears in the page's SOURCE_GROUPS (so it is listed in the panel),
// and every "Business papers" preset site is a real feed site.
//   node test/check-sources.mjs
import { readFile } from "node:fs/promises";
import { SITES } from "../worker/worker.js";
const html = await readFile("docs/index.html", "utf8");
const block = name => {
  const start = html.indexOf(`const ${name} =`);
  if (start < 0) throw new Error(`not found: ${name}`);
  const end = html.indexOf("];", start) + 2;
  return eval(html.slice(start, end).replace(`const ${name} =`, "").replace(/;\s*$/, ""));
};
const groups = block("SOURCE_GROUPS").flatMap(([, names]) => names);
const papersMatch = /const PAPER_SITES = new Set\((\[.*\])\);/.exec(html);
if (!papersMatch) throw new Error("not found: PAPER_SITES");
const papers = eval(papersMatch[1]);

let bad = 0;
for (const s of SITES) if (!groups.includes(s)) { bad++; console.log(`MISSING from SOURCE_GROUPS | ${s}`); }
for (const s of papers) if (!SITES.includes(s)) { bad++; console.log(`PAPER_SITES has no feed | ${s}`); }
for (const s of SITES) if (groups.filter(g => g === s).length > 1) { bad++; console.log(`DUPLICATE in SOURCE_GROUPS | ${s}`); }
console.log(bad ? `${bad} source list problems` : `All ${SITES.length} sites listed; ${papers.length} business papers`);
process.exit(bad ? 1 : 0);
