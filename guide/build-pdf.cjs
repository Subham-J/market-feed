// Turns guide/how-it-works.html into guide/Market-Flash-How-It-Works.pdf.
//   node guide/build-pdf.cjs
// Needs Playwright with Chromium (installed in Claude's cloud sessions).
// Edit the HTML, run this, and commit both files together.
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("file://" + path.join(__dirname, "how-it-works.html"));
  await page.waitForTimeout(500);
  await page.pdf({
    path: path.join(__dirname, "Market-Flash-How-It-Works.pdf"),
    format: "A4", printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: "<div></div>",
    footerTemplate: '<div style="font-size:8px;color:#8a929c;width:100%;padding:0 17mm;display:flex;justify-content:space-between;font-family:Inter,sans-serif"><span>Market Flash — How it works</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  });
  await browser.close();
  console.log("Wrote guide/Market-Flash-How-It-Works.pdf");
})();
