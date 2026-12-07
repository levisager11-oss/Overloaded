import { ROUTES, routeTrack } from "../src/data/routes.js";
import { botRide } from "./bot.js";
for (const r of ROUTES) {
  const t = routeTrack(r.id);
  for (const [label, o] of [["keys careful", { keys: true }], ["keys careless", { keys: true, careful: false }], ["smooth careless", { careful: false }]]) {
    let line = `${r.id.padEnd(8)} ${label.padEnd(16)}`;
    for (const greed of [5, 8, 11, 14]) {
      let c = 0, d = 0, cr = 0, tm = 0;
      for (let seed = 1; seed <= 6; seed++) { const x = botRide(t, { greed, seed, time: r.time, ...o }); c += x.count; d += x.stats.dropped; cr += x.stats.crashes; tm += x.time; }
      line += ` | g${greed}: ${(c / 6).toFixed(1)} del, ${(d / 6).toFixed(1)} drop, ${(cr / 6).toFixed(1)} cr, ${(tm / 6).toFixed(0)}s`;
    }
    console.log(line);
  }
}
