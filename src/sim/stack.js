// The tower of parcels on the courier's back. It behaves like a broom balanced on a hand: the
// taller it is, the slower and wider it sways, and what pushes it is every *change* in how the
// bike moves. Past a tipping angle the top parcel slides off.
import { clamp } from "../util.js";
import { PARCELS } from "../data/parcels.js";

export const SHED_ANGLE = 0.46;   // radians of lean at the top where a parcel slides off
export const DUCK_PITCH = 1.12;   // how far back the stack lies when the rider ducks
export const BASE_Y = 1.28;       // height of the backpack's top over the road
export const DUCK_DROP = 0.42;    // how much lower the backpack sits when ducking
/** Numbers that set how hard balancing is (tests tune them). */
export const TUNE = { G: 0.65, K: 55, L: 1.2, P: 0.9, residual: 0.32 };

export function createStack() {
  return {
    items: [],                 // bottom first: { id, cond (1 = perfect), slosh, sloshV, twitch }
    roll: 0, rollV: 0,         // lean to the right (+) / left (-)
    pitch: 0, pitchV: 0,       // lean forwards (+) / backwards (-)
    flex: 0, flexV: 0,         // the S-bend that whips through a tall stack
    duck: 0,                   // 0 upright .. 1 fully ducked
    duckTime: 0,
    shedCd: 0, strap: 0,
    H: 0, M: 0, eff: 0, w2: 60, zeta: 0.5, sail: 1,
    peak: 0,                   // the largest lean since the last check, for the HUD
    count: 0,
  };
}

/** Works out the stack's numbers after it changed. hold: the bike's grip on it. */
export function recompute(st, hold = 1) {
  let H = 0, M = 0, mz = 0, wob = 0, sail = 0;
  for (const it of st.items) {
    const p = PARCELS[it.id];
    const zc = H + p.h / 2;
    it.z = H; it.zc = zc;
    H += p.h; M += p.m; mz += Math.max(0.2, p.m) * zc; wob += p.wob * p.h; sail += (p.sail || 1) * p.h;
  }
  const n = st.items.length;
  st.count = n; st.H = H; st.M = Math.max(0.3, M);
  let mAbs = 0;
  for (const it of st.items) mAbs += Math.max(0.2, PARCELS[it.id].m);
  const topHeavy = n ? clamp((mz / mAbs) / (H / 2), 0.6, 1.5) : 1;
  const avgWob = n ? wob / H : 1;
  st.eff = H * (0.75 + 0.25 * topHeavy) * avgWob;
  const strap = st.strap > 0 ? 2.2 : 1;
  st.w2 = (hold * strap * TUNE.K) / Math.pow(1 + (st.eff / TUNE.L) ** 2, TUNE.P);
  st.zeta = (0.16 + 0.39 / (1 + st.eff / 1.5)) * (st.strap > 0 ? 1.5 : 1);
  st.sail = n ? sail / Math.max(0.4, H) : 1;
  return st;
}

export function addParcel(st, id, hold = 1) {
  st.items.push({ id, cond: 1, slosh: 0, sloshV: 0, twitch: 2 + Math.random() * 3, z: 0, zc: 0 });
  recompute(st, hold);
  st.pitchV -= 0.25; // a little thump as it lands
  st.flexV += 0.6;
}

/** Height of the stack's top above the road, as it stands now (ducked or not). */
export function topHeight(st, seat = 0) {
  const lie = st.duck * DUCK_PITCH + st.pitch * 0.5;
  return BASE_Y + seat - st.duck * DUCK_DROP + Math.cos(clamp(lie, -1.5, 1.5)) * st.H;
}
/** Height of the rider's head. */
export const headHeight = (st, seat = 0) => 1.72 + seat - st.duck * 0.62;

/**
 * One step. f: { lat, lon, kickRoll, kickPitch, shake, wind, duck, hold }
 *   lat: sideways push in m/s² (+ pushes the stack to the right), lon: bike acceleration.
 * Returns the parcels that fell this step: [{ id, dir, fwd, cond }].
 */
export function stepStack(st, dt, f, out = []) {
  out.length = 0;
  const n = st.items.length;
  // ducking
  const duckTo = f.duck ? 1 : 0;
  st.duck += clamp(duckTo - st.duck, -dt * 5, dt * 6);
  st.duckTime = f.duck ? st.duckTime + dt : 0;
  if (st.strap > 0) { st.strap -= dt; if (st.strap <= 0) recompute(st, f.hold); }
  if (st.shedCd > 0) st.shedCd -= dt;
  if (!n) {
    st.roll *= 0.9; st.rollV = 0; st.pitch *= 0.9; st.pitchV = 0; st.flex *= 0.9; st.flexV = 0;
    return out;
  }
  // parcels with a life of their own
  let extra = 0;
  for (const it of st.items) {
    const p = PARCELS[it.id];
    const lever = it.zc / Math.max(0.5, st.H);
    if (p.slosh) {
      it.sloshV += (-22 * it.slosh - 1.6 * it.sloshV - f.lat * 0.5) * dt;
      it.slosh += it.sloshV * dt;
      extra += it.slosh * 2.2 * (0.4 + lever);
    }
    if (p.twitch) {
      it.twitch -= dt;
      if (it.twitch <= 0) { it.twitch = 2.5 + Math.random() * 4; st.rollV += (Math.random() < 0.5 ? -1 : 1) * 0.3 * (0.4 + lever); it.meow = true; }
    }
  }
  // holding a duck for long makes the arms tremble
  const tremble = st.duckTime > 2.2 ? Math.min(1.5, (st.duckTime - 2.2) * 0.8) : 0;
  const noise = (f.shake + tremble) * (0.35 + Math.min(1, st.eff / 4));
  const duckSoft = 1 - st.duck * 0.35;
  const w2 = st.w2 * duckSoft;
  const w = Math.sqrt(w2);
  // sway to the side
  const soft = 1 - 0.8 * Math.min(1.4, (st.roll / SHED_ANGLE) ** 2);
  let acc = -w2 * st.roll * soft - 2 * st.zeta * w * st.rollV + TUNE.G * (f.lat + extra + f.wind * st.sail)
    + (Math.random() - 0.5) * noise * 9;
  st.rollV += acc * dt + f.kickRoll;
  st.roll += st.rollV * dt;
  // forwards and backwards (stiffer: the rider's back helps)
  const w2p = w2 * 2.4, wp = Math.sqrt(w2p);
  const softP = 1 - 0.7 * Math.min(1.4, (st.pitch / SHED_ANGLE) ** 2);
  acc = -w2p * st.pitch * softP - 2 * (st.zeta + 0.08) * wp * st.pitchV - TUNE.G * 0.62 * f.lon
    + (Math.random() - 0.5) * noise * 5;
  st.pitchV += acc * dt + f.kickPitch;
  st.pitch += st.pitchV * dt;
  // the whip (only to look at)
  const wf2 = w2 * 6 + 30;
  st.flexV += (-wf2 * st.flex - 2 * 0.22 * Math.sqrt(wf2) * st.flexV - TUNE.G * 1.4 * f.lat) * dt + f.kickRoll * 1.5;
  st.flex += st.flexV * dt;
  st.flex = clamp(st.flex, -0.5, 0.5);

  // fragile things suffer from rough riding
  const rough = Math.abs(st.rollV) * 0.5 + Math.abs(st.pitchV) * 0.5 + Math.abs(f.kickRoll) * 6 + Math.abs(f.kickPitch) * 6 + f.shake * 0.25;
  if (rough > 0.3) for (const it of st.items) {
    const fr = PARCELS[it.id].fragile;
    if (fr && it.cond > 0) it.cond = Math.max(0, it.cond - (rough - 0.3) * fr * dt * 0.42);
  }

  const lean = Math.hypot(st.roll, st.pitch);
  if (lean > st.peak) st.peak = lean;
  // tipping: the top parcel slides off, and a far lean takes more with it
  if (lean > SHED_ANGLE && st.shedCd <= 0) {
    const many = lean > SHED_ANGLE * 1.45 ? 2 : 1;
    for (let i = 0; i < many && st.items.length; i++) shedTop(st, out, st.roll, st.pitch);
    st.shedCd = 0.3;
    st.roll *= 0.8; st.rollV *= 0.45; st.pitch *= 0.8; st.pitchV *= 0.45;
    recompute(st, f.hold);
  }
  st.roll = clamp(st.roll, -1.1, 1.1); st.pitch = clamp(st.pitch, -1.1, 1.1);
  return out;
}

function shedTop(st, out, roll, pitch) {
  const it = st.items.pop();
  out.push({ id: it.id, dir: roll, fwd: pitch, cond: it.cond, z: it.z });
}

/** Knocks the top `k` parcels off (a crash, a bridge). dir/fwd: which way they fly. */
export function knockOff(st, k, dir, fwd, hold, out = []) {
  for (let i = 0; i < k && st.items.length; i++) shedTop(st, out, dir + (Math.random() - 0.5) * 0.6, fwd);
  recompute(st, hold);
  return out;
}

/** Everything above `clear` metres is swept off by something low. Returns what fell. */
export function shear(st, clear, seat, hold, out = []) {
  const lie = Math.cos(clamp(st.duck * DUCK_PITCH + st.pitch * 0.5, -1.5, 1.5));
  const base = BASE_Y + seat - st.duck * DUCK_DROP;
  while (st.items.length) {
    const top = st.items[st.items.length - 1];
    const topY = base + lie * (top.z + PARCELS[top.id].h);
    if (topY <= clear + 0.08) break;
    shedTop(st, out, (Math.random() - 0.5) * 0.5, -0.9);
  }
  if (out.length) { recompute(st, hold); st.pitchV -= 0.8; }
  return out;
}

/** Height of the stack in centimetres, as it counts for a delivery. */
export const stackCm = (st) => Math.round(st.H * 100);
