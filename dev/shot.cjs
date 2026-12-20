// node dev/shot.cjs <url path> <out.png> [width] [height] [wait ms]
const { chromium } = require("playwright");
(async () => {
  const [, , path, out, w = "1280", h = "800", wait = "1500"] = process.argv;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  await page.goto(`http://localhost:${process.env.PORT || 5199}` + path);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => errors.push("not ready"));
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  if (errors.length) console.log(errors.slice(0, 12).join("\n"));
  await browser.close();
})();
