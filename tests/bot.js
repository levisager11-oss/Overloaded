// A computer rider for checking routes: it steers smoothly towards parcels until it has enough,
// goes around solid things and ducks under low ones.
import { createRun, startRun, stepRun, DT } from "../src/sim/run.js";
import { clamp, wrapAngle } from "../src/util.js";
import { sampleAt } from "../src/sim/track.js";
import { topHeight, headHeight } from "../src/sim/stack.js";

const _s = {};
export function botRide(track, { greed = 8, seed = 1, time = 150, mode = "route", jerky = false, keys = false, careful = true, bike, maxTime = 400 } = {}) {
  const delay = []; // a keyboard rider: full left or right, a moment late
  const run = createRun({ track, mode, seed, time, bike });
  startRun(run);
  const input = { steer: 0, brake: false, duck: false };
  let t = 0;
  while (run.state === "riding" && t < maxTime) {
    const b = run.bike, st = run.stack;
    // where to be: the next parcel while still hungry, else the middle; never where something solid is
    let target = 0, best = 1e9;
    if (st.count < greed) for (const p of run.picks) {
      if (p.got || p.s < b.s + 2 || p.s > b.s + 40) continue;
      if (p.s < best) { best = p.s; target = p.d; }
    }
    if (mode === "endless") for (const dz of run.drops) if (!dz.done && dz.s > b.s && dz.s < b.s + 50 && st.count >= Math.min(greed, 5)) target = dz.d;
    if (st.count >= greed) for (const p of run.picks) { // full: ride around parcels
      if (p.got || p.s < b.s - 1 || p.s > b.s + 18) continue;
      if (Math.abs(p.d - target) < 1.9) target = p.d + (target >= p.d ? 1 : -1) * 2.6;
    }
    for (const o of run.obsts) {
      if (o.s < b.s - 1 || o.s > b.s + 22) continue;
      if (Math.abs(o.d - target) < o.r + 1.1) target = o.d + (target >= o.d ? 1 : -1) * (o.r + 1.5);
    }
    let duck = false;
    for (const g of run.gates) {
      if (g.done || g.s < b.s || g.s > b.s + Math.max(8, b.v * 0.9)) continue;
      const inSpan = b.d >= g.from - 0.5 && b.d <= g.to + 0.5;
      if (inSpan && (topHeight({ ...st, duck: 0 }, b.stats.seat) > g.clear || headHeight({ duck: 0 }, b.stats.seat) > g.clear)) duck = true;
    }
    sampleAt(track, b.s + 6 + b.v * 0.5, _s);
    target = clamp(target, -_s.hw + 0.8, _s.hw - 0.8);
    // aim at a point ahead on the road
    const look = 7 + b.v * 0.55;
    sampleAt(track, b.s + look, _s);
    const tx = _s.x - Math.cos(_s.h) * target, tz = _s.z + Math.sin(_s.h) * target;
    const want = Math.atan2(tx - b.x, tz - b.z);
    const err = wrapAngle(want - b.h);
    let steer = clamp(-err * 2.2, -1, 1);
    if (jerky) steer = Math.sign(Math.sin(t * 5)) * 1;
    if (!careful) steer = clamp(-err * 2.2, -1, 1);
    // a careful rider counter-steers a leaning stack and slows down for it
    const lean = Math.abs(st.roll);
    if (careful) steer += clamp(st.roll * 1.2 + st.rollV * 0.25, -0.5, 0.5) * (st.count > 3 ? 1 : 0);
    sampleAt(track, b.s + 14, _s);
    const bend = Math.abs(_s.k);
    const safeV = Math.sqrt(8.2 * 0.8 / Math.max(bend, 0.004)) * (st.count > 8 ? 0.82 : 1);
    if (keys) { delay.push(Math.abs(steer) > 0.18 ? Math.sign(steer) : 0); steer = delay.length > 9 ? delay.shift() : 0; }
    input.steer = clamp(steer, -1, 1);
    input.brake = b.v > safeV || (lean > 0.3 && b.v > 6);
    input.duck = duck;
    stepRun(run, input);
    run.events.length = 0;
    t += DT;
  }
  return run.result ?? { count: run.stack.count, cm: 0, time: t, why: "stuck", stats: run.stats, points: 0 };
}
