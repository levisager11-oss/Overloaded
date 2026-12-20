// A route's road: a line through the city built from straights and bends, sampled every metre.
// Everything on the road (parcels, obstacles, bridges) sits at a distance s along it and an
// offset d to the right of its middle.
import { clamp } from "../util.js";

export const SURF = { asphalt: 0, cobble: 1, gravel: 2, planks: 3, wet: 4, sand: 5, bricks: 6, slick: 7 };
export const SURF_NAMES = Object.keys(SURF);

/** How each surface rides: top speed, how much it shakes the stack, how well tyres hold. */
export const SURF_PROPS = [
  { speed: 1, shake: 0, grip: 1 },        // asphalt
  { speed: 0.96, shake: 0.55, grip: 0.95 }, // cobble
  { speed: 0.9, shake: 0.3, grip: 0.8 },  // gravel
  { speed: 0.97, shake: 0.4, grip: 0.95 }, // planks
  { speed: 1, shake: 0, grip: 0.62 },     // wet
  { speed: 0.74, shake: 0.2, grip: 0.7 }, // sand
  { speed: 0.98, shake: 0.22, grip: 1 },  // bricks
  { speed: 0.96, shake: 0.35, grip: 0.55 }, // slick: wet planks on the docks
];
/** Surfaces that slow a bike down because they give way under the tyres (chunky tyres help). */
export const LOOSE = new Set([SURF.gravel, SURF.sand]);
/** Surfaces where grippy tyres help. */
export const WET = new Set([SURF.wet, SURF.slick]);

/**
 * Collects a route piece by piece. Lengths in metres, bends in degrees (left() and right()),
 * features are placed `at` metres after the start of the piece added last.
 */
export class RouteBuilder {
  constructor() {
    this.segs = [];
    this.feats = [];
    this.len = 0;
    this.cur = { hw: 4.6, surf: SURF.asphalt, theme: 0, walk: 2.4 };
    this.segStart = 0;
  }
  set(opts) { Object.assign(this.cur, opts); return this; }
  _seg(len, turnDeg, dy = 0) {
    this.segStart = this.len;
    this.segs.push({ len, turn: (turnDeg * Math.PI) / 180, dy, ...this.cur });
    this.len += len;
    return this;
  }
  go(len, dy = 0) { return this._seg(len, 0, dy); }
  left(len, deg, dy = 0) { return this._seg(len, deg, dy); }
  right(len, deg, dy = 0) { return this._seg(len, -deg, dy); }
  _f(f) { f.s = this.segStart + f.s; this.feats.push(f); return this; }
  /** A parcel to pick up. slot: "box" (ordinary), "silly" (a surprise), or a parcel's id. */
  pick(at, d = 0, slot = "box") { return this._f({ t: "pick", s: at, d, slot }); }
  /** A row of parcels across or along the road. */
  picks(at, ds, step = 9, slot = "box") { ds.forEach((d, i) => this.pick(at + i * step, d, slot)); return this; }
  /** Something solid on the road. r: its radius in metres. */
  obst(at, d, kind = "bollard", r = 0.5) { return this._f({ t: "obst", s: at, d, kind, r }); }
  /** Something low over the road. clear: free height in metres; from..to: which part of the road it spans. */
  gate(at, kind, clear, from = -99, to = 99) { return this._f({ t: "gate", s: at, kind, clear, from, to }); }
  /** A bump: "hump" (speed bump), "ramp" (a little jump), "curb", "rails". */
  bump(at, kind = "hump") { return this._f({ t: "bump", s: at, kind }); }
  /** Side wind over a stretch. power > 0 blows to the right. gust: comes in sharp gusts (the beach). */
  wind(at, len, power, gust = 0) { return this._f({ t: "wind", s: at, e: this.segStart + at + len, power, gust }); }
  /** A puddle: riding through it makes the bike slide for a moment. r: its half length in metres. */
  puddle(at, d = 0, r = 1.5) { return this._f({ t: "puddle", s: at, d, r }); }
  /** A strap to pick up: holds the stack tight for a while. */
  strap(at, d = 0) { return this._f({ t: "strap", s: at, d }); }
  /** Where parcels are handed over. Without a call, the last 26 m of the route. */
  deliver(at, d = 0) { return this._f({ t: "deliver", s: at, d }); }
  /** Scenery only: a landmark next to the road. */
  deco(at, kind, side = 1, off = 0) { return this._f({ t: "deco", s: at, kind, side, off }); }
  build(opts) { return buildTrack(this.segs, this.feats, opts); }
}

/** Turns pieces into the sampled road. */
export function buildTrack(segs, feats = [], { ds = 1, smoothM = 7 } = {}) {
  let total = 0;
  for (const s of segs) total += s.len;
  const n = Math.max(2, Math.round(total / ds) + 1);
  const k = new Float32Array(n), yRaw = new Float32Array(n);
  const hw = new Float32Array(n), walk = new Float32Array(n);
  const surf = new Uint8Array(n), theme = new Uint8Array(n);
  // piecewise values
  let si = 0, segS0 = 0, y0 = 0;
  for (let i = 0; i < n; i++) {
    const s = i * ds;
    while (si < segs.length - 1 && s >= segS0 + segs[si].len) { segS0 += segs[si].len; y0 += segs[si].dy; si++; }
    const g = segs[si];
    const u = clamp((s - segS0) / g.len, 0, 1);
    k[i] = g.turn / g.len;
    yRaw[i] = y0 + g.dy * (u * u * (3 - 2 * u));
    hw[i] = g.hw; walk[i] = g.walk; surf[i] = g.surf; theme[i] = g.theme;
  }
  const win = Math.max(1, Math.round(smoothM / ds));
  const ks = boxSmooth(k, win), y = boxSmooth(yRaw, Math.max(1, Math.round(5 / ds)));
  const hws = boxSmooth(hw, Math.max(1, Math.round(6 / ds)));
  const x = new Float32Array(n), z = new Float32Array(n), h = new Float32Array(n), slope = new Float32Array(n);
  let px = 0, pz = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    x[i] = px; z[i] = pz; h[i] = ph;
    const kk = ks[i];
    const hm = ph + kk * ds * 0.5;
    px += Math.sin(hm) * ds; pz += Math.cos(hm) * ds; ph += kk * ds;
  }
  for (let i = 0; i < n; i++) slope[i] = (y[Math.min(n - 1, i + 1)] - y[Math.max(0, i - 1)]) / (ds * (i === 0 || i === n - 1 ? 1 : 2));
  const track = { n, ds, len: (n - 1) * ds, x, y, z, h, k: ks, hw: hws, walk, surf, theme, slope, feats: [] };
  track.feats = feats.map((f) => ({ ...f })).sort((a, b) => a.s - b.s);
  if (!track.feats.some((f) => f.t === "deliver")) { track.feats.push({ t: "deliver", s: track.len - 26, d: 0 }); track.feats.sort((a, b) => a.s - b.s); }
  track.finish = track.feats.find((f) => f.t === "deliver").s;
  return track;
}

function boxSmooth(a, w) {
  const n = a.length, out = new Float32Array(n);
  let sum = 0, cnt = 0;
  for (let i = -w; i <= w; i++) { sum += a[clamp(i, 0, n - 1)]; cnt++; }
  for (let i = 0; i < n; i++) {
    out[i] = sum / cnt;
    sum += a[clamp(i + w + 1, 0, n - 1)] - a[clamp(i - w, 0, n - 1)];
  }
  return out;
}

/** Everything about the road at distance s (between two samples). `out` is reused. */
export function sampleAt(track, s, out = {}) {
  const f = clamp(s / track.ds, 0, track.n - 1.0001);
  const i = Math.floor(f), t = f - i, j = i + 1;
  out.i = i;
  out.x = track.x[i] + (track.x[j] - track.x[i]) * t;
  out.y = track.y[i] + (track.y[j] - track.y[i]) * t;
  out.z = track.z[i] + (track.z[j] - track.z[i]) * t;
  out.h = track.h[i] + (track.h[j] - track.h[i]) * t;
  out.k = track.k[i] + (track.k[j] - track.k[i]) * t;
  out.hw = track.hw[i] + (track.hw[j] - track.hw[i]) * t;
  out.slope = track.slope[i] + (track.slope[j] - track.slope[i]) * t;
  out.walk = track.walk[i];
  out.surf = track.surf[i];
  out.theme = track.theme[i];
  return out;
}

const _p = {};
/** The world position of a point at distance s, offset d to the right. */
export function worldAt(track, s, d = 0, out = {}) {
  sampleAt(track, s, _p);
  out.x = _p.x - Math.cos(_p.h) * d;
  out.z = _p.z + Math.sin(_p.h) * d;
  out.y = _p.y;
  out.h = _p.h;
  return out;
}

/**
 * Where a world point is on the road: s along it and d to the right of the middle.
 * `hint` is the last known s; the search stays near it, so parallel streets don't confuse it.
 */
export function locate(track, px, pz, hint, out = {}, reach = 14) {
  const { x, z, n, ds } = track;
  const c = clamp(Math.round(hint / ds), 0, n - 1);
  let best = c, bd = Infinity;
  const lo = Math.max(0, c - reach), hi = Math.min(n - 1, c + reach);
  for (let i = lo; i <= hi; i++) {
    const dx = px - x[i], dz = pz - z[i];
    const dd = dx * dx + dz * dz;
    if (dd < bd) { bd = dd; best = i; }
  }
  const hh = track.h[best];
  const fx = Math.sin(hh), fz = Math.cos(hh);
  const dx = px - x[best], dz = pz - z[best];
  const along = dx * fx + dz * fz;
  out.s = clamp(best * ds + along, 0, track.len);
  out.d = -(dx * Math.cos(hh)) + dz * Math.sin(hh);
  return out;
}

/** The smallest gap between two stretches of road that aren't neighbours (to check a route doesn't cross itself). */
export function minSelfGap(track, skipM = 60) {
  const { x, z, n, ds } = track;
  const step = 4, skip = Math.round(skipM / ds);
  let min = Infinity;
  for (let i = 0; i < n; i += step) for (let j = i + skip; j < n; j += step) {
    const dx = x[i] - x[j], dz = z[i] - z[j];
    const dd = dx * dx + dz * dz;
    if (dd < min) min = dd;
  }
  return Math.sqrt(min);
}
