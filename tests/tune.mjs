// Prints each route's size, shape and how a careful computer rider does on it.
import { ROUTES, routeTrack, endlessTrack } from "../src/data/routes.js";
import { minSelfGap } from "../src/sim/track.js";
import { botRide } from "./bot.js";

for (const r of ROUTES) {
  const t = routeTrack(r.id);
  const picks = t.feats.filter((f) => f.t === "pick").length;
  const gates = t.feats.filter((f) => f.t === "gate").length;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < t.n; i++) { minX = Math.min(minX, t.x[i]); maxX = Math.max(maxX, t.x[i]); minZ = Math.min(minZ, t.z[i]); maxZ = Math.max(maxZ, t.z[i]); }
  console.log(`${r.id}: ${t.len} m, ${picks} parcels, ${gates} low things, gap ${minSelfGap(t).toFixed(0)} m, box ${(maxX - minX).toFixed(0)}x${(maxZ - minZ).toFixed(0)}`);
  for (const greed of [6, 9, 12, 16]) {
    const res = [];
    for (let seed = 1; seed <= 5; seed++) res.push(botRide(t, { greed, seed, time: r.time }));
    console.log(`   takes ${greed}: ` + res.map((x) => `${x.count}/${(x.cm / 100).toFixed(1)}m ${x.time.toFixed(0)}s ${x.why[0]}${x.stats.crashes ? " c" + x.stats.crashes : ""} d${x.stats.dropped}`).join(" | "));
  }
}
const e = endlessTrack(5, 3);
console.log("endless 3 km:", e.len, "gap", minSelfGap(e).toFixed(0), "feats", e.feats.length);
