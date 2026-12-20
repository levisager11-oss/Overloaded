// Two couriers race each other through a relay on this computer.
// node dev/race.cjs <out prefix>   (PORT=dev server port, ROUTE=route id; needs: npx wrangler dev --port 8787 --local --var MIN_RACE_S:0 in relay/)
const { chromium } = require("playwright");
(async () => {
  const out = process.argv[2] || "race";
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const q = "q=low&bot&turbo=1&relay=ws://localhost:8787";
  const mk = async (w, h) => { const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.on("pageerror", (e) => console.log("PAGEERROR", e.message)); p.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); }); return p; };
  const A = await mk(960, 540), B = await mk(960, 540);
  await A.goto(`http://localhost:${process.env.PORT || 5199}/?${q}`); await A.waitForFunction(() => window.__ready);
  await A.evaluate(() => { window.__game.app.setName("Anna"); window.__game.app.nav("online"); window.__game.app.net.create(); });
  await A.waitForFunction(() => window.__game.app.net.room, null, { timeout: 8000 });
  const code = await A.evaluate(() => window.__game.app.net.room.code);
  console.log("room", code);
  await B.goto(`http://localhost:${process.env.PORT || 5199}/?${q}&room=${code}`); await B.waitForFunction(() => window.__ready);
  await B.evaluate(() => window.__game.app.setName("Ben"));
  await B.waitForFunction(() => window.__game.app.net.room && window.__game.app.net.room.players.length === 2, null, { timeout: 10000 });
  await A.waitForTimeout(800);
  await A.screenshot({ path: `${out}-lobbyA.png` }); await B.screenshot({ path: `${out}-lobbyB.png` });
  await A.evaluate((r) => window.__game.app.net.setRoute(r), process.env.ROUTE || "oldtown");
  await A.waitForTimeout(500);
  await A.evaluate(() => window.__game.app.net.start());
  await A.waitForTimeout(14000);
  await A.screenshot({ path: `${out}-raceA.png` }); await B.screenshot({ path: `${out}-raceB.png` });
  const st = (p) => p.evaluate(() => { const g = window.__game.G; return { scene: g.scene, kind: g.ctx && g.ctx.kind, s: g.ses && Math.round(g.ses.run.bike.s), d: g.ses && +g.ses.run.bike.d.toFixed(1), state: g.ses && g.ses.run.state, remotes: g.ses && g.ses.remotes.size, others: g.race && [...g.race.others.values()].map((o) => o.name + ":" + o.n), bumped: g.ses && g.ses.run.stats.bumped }; });
  console.log("A", JSON.stringify(await st(A))); console.log("B", JSON.stringify(await st(B)));
  // end the race quickly: A delivers, B is cut off by the clock
  await A.evaluate(() => window.__game.jump(window.__game.G.track.len - 60));
  await B.waitForFunction(() => window.__game.G.race && window.__game.G.race.ends, null, { timeout: 60000 }).catch(() => console.log("B never heard of the first finisher"));
  await B.waitForTimeout(1500);
  await B.screenshot({ path: `${out}-firstB.png` });
  await B.evaluate(() => { const g = window.__game.G; if (g.race && g.race.ends) g.race.ends = performance.now() + 1500; });
  await B.waitForFunction(() => window.__game.G.screen.name === "results", null, { timeout: 60000 }).catch(() => console.log("B got no results"));
  await A.waitForFunction(() => window.__game.G.screen.name === "results", null, { timeout: 30000 }).catch(() => console.log("A got no results"));
  await B.waitForTimeout(9000);
  console.log("A screen", await A.evaluate(() => window.__game.G.screen.name), "B screen", await B.evaluate(() => window.__game.G.screen.name));
  await A.screenshot({ path: `${out}-resA.png` }); await B.screenshot({ path: `${out}-resB.png` });
  await B.evaluate(() => window.__game.app.rideAgain());
  await B.waitForTimeout(6000);
  await B.screenshot({ path: `${out}-backB.png` });
  await browser.close();
})();
