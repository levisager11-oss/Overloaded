import { ROUTES, routeTrack } from "../src/data/routes.js";
import { botRide } from "./bot.js";
const id = process.argv[2] || "harbour";
const r = ROUTES.find((x) => x.id === id);
for (const k of [1, 0.85, 0.7, 0.55]) {
  const t = routeTrack(id);
  for (const f of t.feats) if (f.t === "wind") f.power *= k;
  for (const [label, o] of [["keys careless", { keys: true, careful: false }], ["keys careful", { keys: true }], ["smooth careful", {}]]) {
    let line = `wind x${k} ${label.padEnd(15)}`;
    for (const greed of [6, 8, 10, 12, 15]) {
      const cs = [];
      let d = 0;
      for (let seed = 1; seed <= 8; seed++) { const x = botRide(t, { greed, seed, time: r.time, ...o }); cs.push(x.count); d += x.stats.dropped; }
      line += ` | g${greed}: ${(cs.reduce((a, b) => a + b) / 8).toFixed(1)} max ${Math.max(...cs)} (-${(d / 8).toFixed(1)})`;
    }
    console.log(line);
  }
}
