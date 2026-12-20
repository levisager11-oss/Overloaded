// node dev/play.cjs <url path> <out prefix> <width> <height> [step ...]
// A step is "wait:ms", "shot:name", "eval:js", "click:selector", "key:Name", "keydown:Name", "keyup:Name" or "tap:x,y".
const { chromium } = require("playwright");
(async () => {
  const [, , path, out, w = "1280", h = "800", ...steps] = process.argv;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  const touch = process.env.TOUCH === "1";
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message + "\n" + (e.stack || "").split("\n").slice(0, 4).join("\n")));
  await page.goto(`http://localhost:${process.env.PORT || 5199}` + path);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).catch(() => errors.push("not ready"));
  for (const s of steps) {
    const i = s.indexOf(":"), k = s.slice(0, i), v = s.slice(i + 1);
    try {
      if (k === "wait") await page.waitForTimeout(+v);
      else if (k === "shot") await page.screenshot({ path: `${out}-${v}.png` });
      else if (k === "eval") { const r = await page.evaluate(v); if (r !== undefined) console.log("eval →", JSON.stringify(r)); }
      else if (k === "click") await page.click(v, { timeout: 4000 });
      else if (k === "key") await page.keyboard.press(v);
      else if (k === "keydown") await page.keyboard.down(v);
      else if (k === "keyup") await page.keyboard.up(v);
      else if (k === "tap") { const [x, y] = v.split(",").map(Number); await page.touchscreen.tap(x, y); }
    } catch (e) { errors.push(`step ${s}: ${e.message.split("\n")[0]}`); }
  }
  if (errors.length) console.log([...new Set(errors)].slice(0, 14).join("\n"));
  await browser.close();
})();
