import { ROUTES, routeTrack } from "../src/data/routes.js";
import { botRide } from "./bot.js";
import { TUNE } from "../src/sim/stack.js";
const sets = process.argv.slice(2).map((a) => JSON.parse(a));
const routes = ["oldtown", "market", "night"].map((id) => [ROUTES.find((r) => r.id === id), routeTrack(id)]);
for (const set of sets.length ? sets : [{}]) {
  Object.assign(TUNE, { G: 0.45, K: 60, L: 1.2, P: 0.9, residual: 0.22 }, set);
  console.log(JSON.stringify(set));
  for (const [label, o] of [["keys careless", { keys: true, careful: false }], ["keys careful", { keys: true }], ["smooth careful", {}]]) {
    let line = `  ${label.padEnd(15)}`;
    for (const greed of [4, 6, 8, 10, 12, 15]) {
      let c = 0, d = 0, n = 0;
      for (const [r, t] of routes) for (let seed = 1; seed <= 4; seed++) { const x = botRide(t, { greed, seed, time: r.time, ...o }); c += x.count; d += x.stats.dropped; n++; }
      line += ` | g${greed}: ${(c / n).toFixed(1)} (-${(d / n).toFixed(1)})`;
    }
    console.log(line);
  }
}
