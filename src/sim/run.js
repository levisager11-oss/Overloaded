// One ride: a courier on a route, with everything that can happen on the way.
import { clamp, rng } from "../util.js";
import { sampleAt, worldAt } from "./track.js";
import { createBike, placeBike, stepBike, hitRound } from "./bike.js";
import { createStack, stepStack, addParcel, knockOff, shear, recompute, headHeight, stackCm } from "./stack.js";
import { PARCELS, parcelForSlot, SILLY } from "../data/parcels.js";

export const DT = 1 / 60;
export const STRAP_TIME = 9;
const _w = {}, _s = {};

/**
 * mode: "route" (against the clock), "endless" (the shift), "race" (online).
 * opts: { track, mode, seed, silly: ids of surprise parcels, bike: stats, time: seconds, startD,
 *   gentle: the first ride (walls and things only nudge, nothing crashes), home: parcels of the district }
 */
export function createRun(opts) {
  const { track, mode = "route", seed = 1 } = opts;
  const rand = rng(seed);
  const silly = opts.silly ?? SILLY;
  const run = {
    mode, track, rand,
    bike: createBike(opts.bike),
    stack: createStack(),
    time: 0,                              // seconds ridden
    clock: opts.time ?? 120,              // seconds left (route, endless)
    hearts: mode === "endless" ? 3 : 0,
    state: "ready",                       // ready → riding → done
    result: null,
    picks: [], obsts: [], gates: [], bumps: [], winds: [], straps: [], drops: [], puddles: [],
    gentle: !!opts.gentle,
    events: [],
    stats: { picked: 0, dropped: 0, crashes: 0, ducks: 0, gatesHit: 0, bumped: 0, maxCm: 0, deliveries: 0, strapUses: 0, bestBank: 0, puddles: 0, jumps: 0, cleanJumps: 0 },
    delivered: [],                        // endless: everything handed over so far
    bankPoints: 0, bankCm: 0, bestCm: 0,
    next: { pick: 0, obst: 0, gate: 0, bump: 0, strap: 0, drop: 0, puddle: 0 },
    lastS: 0, wind: 0, windT: rand() * 10,
  };
  for (const f of track.feats) {
    if (f.t === "pick") { worldAt(track, f.s, f.d, _w); run.picks.push({ s: f.s, d: f.d, id: parcelForSlot(f.slot, rand, silly, opts.home), x: _w.x, y: _w.y, z: _w.z, got: false }); }
    else if (f.t === "puddle") run.puddles.push({ ...f, wet: false });
    else if (f.t === "obst") { worldAt(track, f.s, f.d, _w); run.obsts.push({ ...f, x: _w.x, y: _w.y, z: _w.z, h: _w.h }); }
    else if (f.t === "gate") run.gates.push({ ...f, done: false });
    else if (f.t === "bump") run.bumps.push({ ...f });
    else if (f.t === "wind") run.winds.push({ ...f });
    else if (f.t === "strap") { worldAt(track, f.s, f.d, _w); run.straps.push({ s: f.s, d: f.d, x: _w.x, y: _w.y, z: _w.z, got: false }); }
    else if (f.t === "deliver") run.drops.push({ s: f.s, d: f.d ?? 0, done: false });
  }
  placeBike(run.bike, track, opts.startS ?? 4, opts.startD ?? 0);
  run.lastS = run.bike.s;
  return run;
}

export const startRun = (run) => { if (run.state === "ready") run.state = "riding"; };

/** One step of DT. input: { steer, brake, duck }. Events for sound and pictures land in run.events. */
export function stepRun(run, input) {
  const { bike, stack, track, events } = run;
  if (run.state !== "riding") {
    // roll out after the finish
    if (run.state === "done" && bike.v > 0.05) stepBike(bike, track, { steer: 0, brake: true, duck: false }, DT, stack.M);
    stepStack(stack, DT, { lat: bike.push * 0.3, lon: 0, kickRoll: 0, kickPitch: 0, shake: 0, wind: 0, duck: false, hold: bike.stats.hold }, _shed);
    return;
  }
  run.time += DT;
  const wasDuck = stack.duck > 0.5;
  let crash = 0;
  stepBike(bike, track, input, DT, stack.M, (kind, power) => {
    if (kind === "crash" && !run.gentle) crash = Math.max(crash, power);
    else if (kind === "crash") { bike.v *= 0.5; bike.kickRoll += (bike.d > 0 ? -1 : 1) * 0.12; events.push({ t: "wall", power }); }
    else events.push({ t: kind, power });
  });
  if (run.ext) { bike.kickRoll += run.ext.roll; bike.kickPitch += run.ext.pitch; bike.v *= run.ext.slow; run.ext = null; }
  const s0 = run.lastS, s1 = bike.s;
  run.lastS = s1;
  const alive = bike.down <= 0;

  if (alive) {
    // parcels to grab
    for (const p of near(run.picks, "pick", run, s1, 6)) {
      if (p.got || Math.abs(p.s - s1) > 1.3 || Math.abs(p.d - bike.d) > 1.25 || bike.air > 1) continue;
      p.got = true;
      addParcel(stack, p.id, bike.stats.hold);
      run.stats.picked++;
      const cm = stackCm(stack);
      if (cm > run.stats.maxCm) run.stats.maxCm = cm;
      events.push({ t: "pick", id: p.id, x: p.x, y: p.y, z: p.z, n: stack.count });
    }
    for (const p of near(run.straps, "strap", run, s1, 6)) {
      if (p.got || Math.abs(p.s - s1) > 1.3 || Math.abs(p.d - bike.d) > 1.25) continue;
      p.got = true; stack.strap = STRAP_TIME; run.stats.strapUses++;
      recompute(stack, bike.stats.hold);
      stack.rollV *= 0.3; stack.pitchV *= 0.3;
      events.push({ t: "strap" });
    }
    // solid things
    for (const o of near(run.obsts, "obst", run, s1, 8)) {
      if (Math.abs(o.s - s1) > o.r + 2) continue;
      const vn = hitRound(bike, o.x, o.z, o.r);
      if (vn < 0) continue;
      if (vn > 5 && bike.safe <= 0 && !run.gentle) { crash = Math.max(crash, vn); o.hit = true; }
      else {
        bike.v *= 0.86;
        const side = Math.sign(o.d - bike.d) || 1;
        bike.kickRoll += side * clamp(0.1 + vn * 0.08, 0.1, 0.4);
        if (!o.touch || run.time - o.touch > 0.4) events.push({ t: "wall", power: Math.max(1.5, vn) });
        o.touch = run.time;
      }
    }
    // low things: duck, or lose what sticks out
    for (const g of near(run.gates, "gate", run, s1, 4)) {
      if (g.done || !(s0 < g.s && s1 >= g.s)) continue;
      g.done = true;
      if (bike.d < g.from || bike.d > g.to) continue;
      const seat = bike.stats.seat || 0;
      if (headHeight(stack, seat) > g.clear + 0.05 && bike.safe <= 0 && !run.gentle) { crash = Math.max(crash, 8); events.push({ t: "gatehit", kind: g.kind, n: 0, head: true }); continue; }
      const fell = shear(stack, g.clear, seat, bike.stats.hold, []);
      if (fell.length) { run.stats.gatesHit++; dropped(run, fell, "gate"); events.push({ t: "gatehit", kind: g.kind, n: fell.length }); }
      else if (stack.duck > 0.5 && stack.count) { run.stats.ducks++; events.push({ t: "ducked", kind: g.kind }); }
    }
    // bumps in the road
    for (const u of near(run.bumps, "bump", run, s1, 4)) {
      if (!(s0 < u.s && s1 >= u.s) || bike.air > 0.05) continue;
      const k = clamp(bike.v / 10, 0.2, 1.3), soft = bike.stats.soft || 1;
      if (u.kind === "ramp") { bike.vy = 2.2 + bike.v * 0.32; bike.air = 0.01; bike.kickPitch -= 0.18 * k * soft; run.stats.jumps++; run.jumpN = stack.count; run.jumpT = run.time; }
      else if (u.kind === "rails") { bike.kickRoll += (run.rand() - 0.5) * 0.5 * k * soft; bike.kickPitch += 0.08 * k * soft; }
      else { bike.vy = 1.2 + bike.v * 0.12; bike.air = 0.01; bike.kickPitch += 0.3 * k * soft; }
      events.push({ t: "bump", kind: u.kind, power: k });
    }
  }
  // puddles: the tyres float for a moment and the bike slides sideways
  if (alive) for (const p of near(run.puddles, "puddle", run, s1, 4)) {
    const inside = Math.abs(p.s - s1) < p.r && Math.abs(p.d - bike.d) < p.r * 0.8 + 0.2 && bike.air < 0.05;
    if (inside && !p.wet) {
      p.wet = true;
      const k = clamp(bike.v / 10, 0.3, 1.3), side = Math.sign(bike.steer) || (run.rand() < 0.5 ? -1 : 1);
      const calm = clamp(1 / (bike.stats.wet || 1), 0.45, 1);
      bike.slip = 0.85 * calm;
      bike.drift = side * (0.7 + bike.v * 0.09) * calm;
      bike.kickRoll += side * 0.13 * k * calm;
      run.stats.puddles++;
      worldAt(track, p.s, p.d, _w);
      events.push({ t: "splash", x: _w.x, y: _w.y, z: _w.z, power: k });
    } else if (!inside && p.wet && Math.abs(p.s - s1) > p.r + 1) p.wet = false;
  }
  // a jump that lands with nothing lost
  if (run.jumpT && bike.air <= 0 && run.time - run.jumpT > 0.25) { if (stack.count >= run.jumpN && stack.count > 0) run.stats.cleanJumps++; run.jumpT = 0; }
  // side wind comes in gusts (at the beach in sharp ones)
  let wind = 0;
  for (const w of run.winds) if (s1 >= w.s && s1 <= w.e) {
    run.windT += DT;
    const edge = Math.min(1, (s1 - w.s) / 8, (w.e - s1) / 8);
    const wave = Math.sin(run.windT * 1.7) * Math.sin(run.windT * 0.61 + 1);
    wind = w.power * edge * (w.gust ? 0.25 + 1.05 * Math.pow(Math.max(0, Math.sin(run.windT * 1.15) * Math.sin(run.windT * 0.43 + 2)), 0.6) : 0.55 + 0.45 * wave);
  }
  run.wind = wind;

  if (crash > 0 && bike.down <= 0) {
    bike.down = 1.6; bike.safe = 0;
    run.stats.crashes++;
    const n = stack.count;
    const fell = knockOff(stack, Math.min(n, Math.max(2, Math.ceil(n / 2))), (run.rand() - 0.5) * 2, 0.8, bike.stats.hold, []);
    dropped(run, fell, "crash");
    stack.rollV += (run.rand() - 0.5) * 2; stack.pitchV += 1;
    events.push({ t: "crash", power: crash });
    if (run.mode === "endless") { run.hearts--; if (run.hearts <= 0) return finish(run, "crash"); }
  }

  const fell = stepStack(stack, DT, {
    lat: bike.push, lon: bike.aLon, kickRoll: bike.kickRoll, kickPitch: bike.kickPitch,
    shake: bike.shake, wind, duck: input.duck && alive, hold: bike.stats.hold,
  }, _shed);
  if (fell.length) dropped(run, fell.slice(), "tip");
  for (const it of stack.items) if (it.meow) { it.meow = false; events.push({ t: "meow" }); }
  if (!wasDuck && stack.duck > 0.5) events.push({ t: "duck" });

  // handing over
  for (const dz of near(run.drops, "drop", run, s1, 4)) {
    if (dz.done || !(s0 < dz.s && s1 >= dz.s)) continue;
    if (run.mode === "endless") {
      if (Math.abs(bike.d - dz.d) > 2.6 || !stack.count || !alive) continue;
      dz.done = true;
      bank(run);
    } else {
      dz.done = true;
      return finish(run, "delivered");
    }
  }
  if (run.mode !== "race") {
    run.clock -= DT;
    if (run.clock <= 0) { run.clock = 0; return finish(run, "time"); }
    const c = Math.ceil(run.clock);
    if (c <= 10 && c !== run.lastTick) { run.lastTick = c; events.push({ t: "tick", n: c }); }
  }
  if (bike.s >= track.len - 2 && run.mode !== "endless") finish(run, "delivered");
}
const _shed = [];

function near(list, key, run, s, back) {
  // features are sorted by s: move the window's start forward and hand out what is close
  let i = run.next[key];
  while (i < list.length && list[i].s < s - back - 30) i++;
  run.next[key] = i;
  _near.length = 0;
  for (let j = i; j < list.length && list[j].s < s + back + 12; j++) _near.push(list[j]);
  return _near.slice();
}
const _near = [];

function dropped(run, fell, why) {
  run.stats.dropped += fell.length;
  const b = run.bike;
  run.events.push({ t: "shed", why, items: fell, x: b.x, y: b.y, z: b.z, h: b.h, v: b.v });
}

/** Points for parcels handed over. */
export function scoreParcels(items) {
  let pts = 0, cm = 0;
  for (const it of items) { const p = PARCELS[it.id]; pts += p.value * 10 * (0.25 + 0.75 * it.cond); cm += p.h * 100; }
  return { points: Math.round(pts), cm: Math.round(cm) };
}

// Endless shift: hand over everything, get time back. A tall stack pays more per parcel.
function bank(run) {
  const items = run.stack.items.map((it) => ({ id: it.id, cond: it.cond }));
  const { points, cm } = scoreParcels(items);
  const n = items.length;
  const bonus = Math.round(points * Math.min(2, n * 0.06));
  run.bankPoints += points + bonus;
  run.bankCm += cm;
  if (cm > run.bestCm) run.bestCm = cm;
  run.delivered.push(...items);
  run.stats.deliveries++;
  if (n > run.stats.bestBank) run.stats.bestBank = n;
  run.clock = Math.min(99, run.clock + 6 + n * 2.5);
  run.stack.items.length = 0;
  recompute(run.stack, run.bike.stats.hold);
  run.events.push({ t: "bank", items, points: points + bonus, cm, n });
}

export function finish(run, why) {
  if (run.state === "done") return;
  run.state = "done";
  const st = run.stack;
  let delivered, cm, points, timeBonus = 0, clean = false;
  if (run.mode === "endless") {
    delivered = run.delivered; cm = run.bestCm; points = run.bankPoints;
  } else {
    const ok = why === "delivered";
    delivered = ok ? st.items.map((it) => ({ id: it.id, cond: it.cond })) : [];
    const sc = scoreParcels(delivered);
    cm = sc.cm;
    timeBonus = ok && run.mode === "route" && !run.gentle ? Math.round(run.clock * 4) : 0;
    clean = ok && run.stats.dropped === 0 && delivered.length >= 3;
    points = Math.round((sc.points + cm / 2 + timeBonus) * (clean ? 1.25 : 1));
    if (!delivered.length) points = 0;
  }
  run.result = {
    why, mode: run.mode, delivered, count: delivered.length, cm, points, timeBonus, clean,
    time: run.time, clockLeft: run.clock, stats: { ...run.stats },
  };
  run.events.push({ t: "finish", why });
}
