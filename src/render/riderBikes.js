// The bikes: frames, wheels with tread and spokes, chains, bars, saddles, lamps and all the
// little bits that make each one its own. Built in bike space (x: left, y: up, z: forwards).
// Some bikes are built on another one's frame (BIKES[id].base) with their own tyres and extras.
import * as THREE from "three";
import { Builder, G, tint, mix } from "./builder.js";
import { tyreGeo, rimGeo, gearGeo, bandGeo, tubeGeo, slabGeo, latheGeo, halfDisc } from "./riderKit.js";
import { BIKES } from "../data/bikes.js";

export const TYRE = 0x2e2f3a, WALL = 0xd4b183, RIM = 0xdfe4ec, SPOKE = 0xc4ccd8, METAL = 0xcfd6e0, DARKM = 0x545b70, DARK = 0x3a3f52,
  GRIP = 0x2e2f3a, LEATHER = 0x8a5634, CHAIN_D = 0x4b5162, CHAIN_L = 0xa9b1bf, WOOD = 0xd9a467, LENS = 0xfff2c4, REDL = 0xff3b30, AMBER = 0xffa21a;
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Where things are on each bike. rf/rr: wheel sizes, seat/bar/crank: [y, z]. The seat must stay
// where it is (the parcels stand on a shelf at a fixed height above it).
export const SHAPES = {
  city:   { rf: 0.36, rr: 0.36, front: 0.6, rear: -0.52, seat: [0.96, -0.24], crank: [0.34, 0.02], head: [1.0, 0.36], rake: 0.3, ht: 0.15 },
  bmx:    { rf: 0.29, rr: 0.29, front: 0.54, rear: -0.46, seat: [0.88, -0.22], crank: [0.3, 0.02], head: [0.86, 0.39], rake: 0.22, ht: 0.12 },
  cargo:  { rf: 0.3, rr: 0.36, front: 1.12, rear: -0.52, seat: [0.96, -0.24], crank: [0.34, 0.02], head: [0.3, 1.02], rake: 0, ht: 0 },
  racer:  { rf: 0.38, rr: 0.38, front: 0.62, rear: -0.52, seat: [1.0, -0.22], crank: [0.34, 0.03], head: [0.98, 0.42], rake: 0.3, ht: 0.17 },
  penny:  { rf: 0.74, rr: 0.2, front: 0.2, rear: -0.72, seat: [1.51, -0.2], crank: [0.74, 0.2], head: [1.6, 0.14], rake: 0.07, ht: 0.1 },
  tandem: { rf: 0.36, rr: 0.36, front: 1.36, rear: -0.52, seat: [0.96, -0.24], crank: [0.34, 0.02], head: [0.98, 1.12], rake: 0.3, ht: 0.15 },
};

const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _sv = new THREE.Vector3(), _sp = new THREE.Vector3(), _ss = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
/** A thin open spoke from (ax, ay, az) to (cx, cy, cz). */
function spoke(b, ax, ay, az, cx, cy, cz, r, col) {
  _sv.set(cx - ax, cy - ay, cz - az);
  const len = _sv.length();
  _sq.setFromUnitVectors(_up, _sv.normalize());
  _sm.compose(_sp.set((ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2), _sq, _ss.set(r, len, r));
  b.push(_sm.clone()); b.add(G.cyl(1, 1, 1, 3, true), col, { ao: 0 }); b.pop();
}

/** A bar from a to c with round ends. */
function rodc(b, a, c, r, col, seg = 8) {
  b.rod(a, c, r, col, { seg });
  b.add(G.sphere(r, 6, 4), col, { x: a[0], y: a[1], z: a[2], ao: 0 });
  b.add(G.sphere(r, 6, 4), col, { x: c[0], y: c[1], z: c[2], ao: 0 });
}

/** A wheel in the y/z plane around its axle (x). */
function wheel(b, r, o = {}) {
  const tube = o.tube ?? 0.04, R = r - tube, tyre = o.tyre ?? TYRE, wall = o.wall;
  const paint = wall ? (x, y, z) => { const rho = Math.hypot(x, y) - R; return Math.abs(z) > tube * 0.5 && rho < tube * 0.45 ? wall : tyre; } : undefined;
  b.add(tyreGeo(R, tube, o.tread ?? "block", o.knobs ?? 22), tyre, { ry: PI / 2, ao: 0, paint });
  const Ro = R - tube * 0.62, depth = o.depth ?? 0.026, w = o.rimW ?? 0.014, Ri = Ro - depth;
  b.add(rimGeo(Ro, depth, w, o.rimSeg ?? 28), o.rim ?? RIM, { rz: PI / 2, ao: 0 });
  if (o.stripe) b.add(rimGeo(Ro - depth * 0.45, depth * 0.3, w * 1.02, o.rimSeg ?? 28), o.stripe, { rz: PI / 2, ao: 0 });
  // hub, flanges and spokes
  const hw = o.hubW ?? 0.034, fr = o.flange ?? 0.03, n = o.spokes ?? 32;
  b.add(G.cyl(0.02, 0.02, hw * 2 + 0.02, 12), o.hub ?? METAL, { rz: PI / 2, ao: 0 });
  b.add(G.cyl(0.026, 0.026, hw * 1.2, 12), o.hub ?? METAL, { rz: PI / 2, ao: 0 });
  for (const s of [-1, 1]) {
    b.add(G.cyl(fr + 0.005, fr + 0.005, 0.006, 12), o.hub ?? METAL, { x: s * hw, rz: PI / 2, ao: 0 });
    b.add(G.cyl(0.012, 0.012, 0.016, 6), DARKM, { x: s * (hw + 0.018), rz: PI / 2, ao: 0 });
  }
  const sr = o.spokeR ?? 0.0042;
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? 1 : -1, a = (k / n) * PI * 2;
    const cross = o.radial ? 0 : (((k >> 1) % 2) ? 1 : -1) * (o.cross ?? 0.9);
    const ar = a + cross;
    spoke(b, side * hw, Math.cos(a) * fr, Math.sin(a) * fr, side * 0.004, Math.cos(ar) * (Ri + 0.003), Math.sin(ar) * (Ri + 0.003), sr, o.spoke ?? SPOKE);
  }
  if (o.motor) { b.add(G.cyl(0.085, 0.085, 0.07, 18), DARK, { rz: PI / 2, ao: 0 }); b.add(G.cyl(0.05, 0.05, 0.075, 12), METAL, { rz: PI / 2, ao: 0 }); }
  // valve, a spoke reflector
  b.add(G.cyl(0.0055, 0.0055, 0.032, 6), METAL, { y: Ri - 0.012, ao: 0 });
  b.add(G.cyl(0.0075, 0.0075, 0.012, 6), DARK, { y: Ri - 0.032, ao: 0 });
  if (o.reflector) b.add(G.hard(0.012, 0.03, 0.05), AMBER, { y: -(Ri * 0.55), z: 0.012, rx: 0.1, ao: 0 });
  // the cog on the drive side (right: -x)
  if (o.cog === "single") { b.add(gearGeo(0.038, 16, 0.009, 0.006), DARKM, { x: -0.048, ry: PI / 2, ao: 0 }); b.add(G.cyl(0.024, 0.024, 0.012, 10), METAL, { x: -0.048, rz: PI / 2, ao: 0 }); }
  if (o.cog === "cassette") for (let i = 0; i < 3; i++) b.add(gearGeo(0.048 - i * 0.009, 16 - i * 3, 0.007, 0.005), i % 2 ? METAL : 0xb7bfcc, { x: -0.032 - i * 0.011, ry: PI / 2, ao: 0 });
  if (o.pegs) for (const s of [-1, 1]) b.add(G.cyl(0.024, 0.024, 0.1, 12), METAL, { x: s * (hw + 0.07), rz: PI / 2, ao: 0 });
}

/** The chain around the chainring (centre c, radius rc) and the cog (k, rk), at x. */
function chain(b, x, c, rc, k, rk) {
  const path = [];
  const N = 14;
  path.push([k[0] + rk, k[1]]);
  path.push([c[0] + rc, c[1]]);
  for (let i = 1; i < N; i++) { const a = (i / N) * PI; path.push([c[0] + Math.cos(a) * rc, c[1] + Math.sin(a) * rc]); }
  path.push([c[0] - rc, c[1]]);
  path.push([k[0] - rk, k[1]]);
  for (let i = 1; i < N; i++) { const a = PI + (i / N) * PI; path.push([k[0] + Math.cos(a) * rk, k[1] + Math.sin(a) * rk]); }
  path.push([k[0] + rk, k[1]]);
  // walk it, one link every pitch
  const pitch = 0.042;
  let carry = 0, n = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [y0, z0] = path[i], [y1, z1] = path[i + 1];
    const len = Math.hypot(y1 - y0, z1 - z0);
    let t = carry;
    while (t < len) {
      const u = t / len, y = y0 + (y1 - y0) * u, z = z0 + (z1 - z0) * u;
      b.add(G.hard(0.008, 0.009, pitch * 0.92), n % 2 ? CHAIN_L : CHAIN_D, { x, y, z, rx: Math.atan2(-(y1 - y0), z1 - z0) });
      n++; t += pitch;
    }
    carry = t - len;
  }
}

/** A saddle: a soft teardrop. kind: "comfy", "race", "bmx", "leather". */
function saddle(b, at, col, kind, tilt = 0.06) {
  const L = kind === "race" ? 0.27 : kind === "bmx" ? 0.24 : 0.25, W = kind === "comfy" ? 0.11 : kind === "race" ? 0.07 : kind === "leather" ? 0.095 : 0.08;
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, w = W * (0.3 + 0.7 * Math.pow(Math.sin(Math.min(1, t * 1.35) * PI * 0.5), 1.6));
    pts.push([w, -L * 0.62 + t * L]);
  }
  for (let i = 1; i < 5; i++) { const a = (i / 5) * PI; pts.push([Math.cos(a) * W, L * 0.38 + Math.sin(a) * W * 0.45]); }
  for (let i = 8; i >= 0; i--) pts.push([-pts[i][0], pts[i][1]]);
  const geo = slabGeo(`saddle_${kind}`, pts, kind === "comfy" ? 0.07 : 0.05, 0.018, 3);
  b.add(geo, col, { x: at[0], y: at[1], z: at[2], rx: -PI / 2 + tilt, ao: 0.35 });
  // a seam around the side
  b.add(G.box(0.012, 0.012, L * 0.7, 0.005), tint(col, 0.25), { x: at[0], y: at[1] + 0.024, z: at[2] + 0.02, rx: tilt, ao: 0 });
  if (kind === "leather") for (const s of [-1, 1]) b.add(G.sphere(0.008, 6, 4), 0xe9c46a, { x: at[0] + s * W * 0.8, y: at[1] + 0.012, z: at[2] - L * 0.32, ao: 0 });
}

/** A coil spring standing on a point. */
function spring(b, at, h, r, col) {
  for (let i = 0; i < 4; i++) b.add(G.torus(r, 0.0045, 3, 8), col, { x: at[0], y: at[1] + 0.006 + (i / 3) * h, z: at[2], rx: PI / 2 + 0.15, ao: 0 });
}

/** A wicker basket: rows of strips and upright ribs. c: centre of the bottom. */
function basket(b, c, w, h, d, col) {
  const rows = 4;
  for (let i = 0; i < rows; i++) {
    const y = c[1] + 0.02 + (i + 0.5) * ((h - 0.03) / rows), k = i % 2 ? tint(col, -0.12) : col;
    b.add(G.hard(w, (h - 0.03) / rows * 0.86, 0.014), k, { x: c[0], y, z: c[2] + d / 2, ao: 0 });
    b.add(G.hard(w, (h - 0.03) / rows * 0.86, 0.014), k, { x: c[0], y, z: c[2] - d / 2, ao: 0 });
    for (const s of [-1, 1]) b.add(G.hard(0.014, (h - 0.03) / rows * 0.86, d), k, { x: c[0] + s * w / 2, y, z: c[2], ao: 0 });
  }
  b.add(G.hard(w, 0.02, d), tint(col, -0.3), { x: c[0], y: c[1] + 0.01, z: c[2], ao: 0 });
  const nx = Math.round(w / 0.06), nz = Math.round(d / 0.06);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) b.add(G.cyl(0.006, 0.006, h, 3), tint(col, -0.22), { x: c[0] - w / 2 + (i / nx) * w, y: c[1] + h / 2, z: c[2] + s * (d / 2 + 0.004), ao: 0 });
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) b.add(G.cyl(0.006, 0.006, h, 3), tint(col, -0.22), { x: c[0] + s * (w / 2 + 0.004), y: c[1] + h / 2, z: c[2] - d / 2 + (i / nz) * d, ao: 0 });
  // the rim
  for (const s of [-1, 1]) {
    b.add(G.cyl(0.013, 0.013, w + 0.026, 6), tint(col, 0.12), { x: c[0], y: c[1] + h, z: c[2] + s * d / 2, rz: PI / 2, ao: 0 });
    b.add(G.cyl(0.013, 0.013, d + 0.026, 6), tint(col, 0.12), { x: c[0] + s * w / 2, y: c[1] + h, z: c[2], rx: PI / 2, ao: 0 });
  }
}

/** A round lamp facing forwards: body into b, lens into glow (a builder or null). */
function lamp(b, glow, at, r, body = METAL, len = 0.06) {
  b.add(G.cyl(r * 0.8, r, len, 12), body, { x: at[0], y: at[1], z: at[2] - len / 2, rx: PI / 2, ao: 0 });
  b.add(G.torus(r * 0.9, r * 0.18, 5, 14), tint(body, 0.2), { x: at[0], y: at[1], z: at[2] + 0.002, ao: 0 });
  (glow || b).add(G.sphere(r * 0.86, 12, 6), LENS, { x: at[0], y: at[1], z: at[2] + 0.004, sz: 0.35, ao: 0 });
}
/** A small rear light facing backwards. */
function rearLight(b, glow, at, w = 0.05, h = 0.03) {
  b.add(G.box(w + 0.012, h + 0.012, 0.03, 0.008), DARK, { x: at[0], y: at[1], z: at[2] + 0.012, ao: 0 });
  (glow || b).add(G.box(w, h, 0.012, 0.005), REDL, { x: at[0], y: at[1], z: at[2] - 0.006, ao: 0 });
}
/** A brake lever: a curved blade in front of a grip at p, pointing along dir (outwards). */
function lever(b, p, dir, col = DARKM) {
  const q = [p[0] + dir[0] * 0.02, p[1] - 0.006, p[2] + 0.03];
  b.add(G.box(0.03, 0.022, 0.03, 0.008), col, { x: p[0], y: p[1], z: p[2] + 0.012, ao: 0 });
  rodc(b, [p[0], p[1] - 0.004, p[2] + 0.026], [q[0] + dir[0] * 0.07, q[1] - 0.012, q[2] + 0.01], 0.0065, METAL);
}

const frontMatrix = (S) => new THREE.Matrix4().compose(V(0, S.head[0], S.head[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(-S.rake, 0, 0)), V(1, 1, 1));

/**
 * Builds a bike. Returns its meshes and where the courier's hands and feet go.
 * mk(builder, material) makes a mesh.
 */
export function buildBike(id, paint, jersey, mats, mk, parts = {}) {
  const bike = BIKES[id]?.base ?? (SHAPES[id] ? id : "city");
  const S = SHAPES[bike];
  const f = new Builder(), m = new Builder(), x = new Builder(), gl = new Builder(); // frame: gloss, matte, metal, glow
  const fg = new Builder(), fm = new Builder(), fl = new Builder();                   // front: gloss, matte, glow
  const front = new THREE.Group(), steerG = new THREE.Group();
  const FM = frontMatrix(S), inv = FM.clone().invert();
  front.position.set(0, S.head[0], S.head[1]); front.rotation.x = -S.rake; front.add(steerG);
  for (const b of [fg, fm, fl]) b.push(inv);            // front parts are drawn in bike space
  const acc = tint(paint, 0.3), pale = tint(paint, 0.55), dk = tint(paint, -0.25);
  const seat = [0, S.seat[0], S.seat[1]], bb = [0, S.crank[0], S.crank[1]];
  const rearAx = [0, S.rr, S.rear], frontAx = [0, S.rf, S.front];
  // the steering axis: from the top of the head tube down
  const axis = V(0, -Math.cos(S.rake), Math.sin(S.rake));
  const onAxis = (d) => [0, S.head[0] + axis.y * d, S.head[1] + axis.z * d];
  const htTop = onAxis(0), htBot = onAxis(S.ht);
  const along = (a, b2, t) => [a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, a[2] + (b2[2] - a[2]) * t];
  const out = { S, front, steerG, wheels: [], cranks: [], grips: null, gripsDuck: null, steerGrips: true, crankR: 0.16, pedalX: 0.145, spare: null, dog: null, steerCrank: false };
  const CX = -0.072; // the chain line (right side)
  const T = { city: 0.028, bmx: 0.034, cargo: 0.03, racer: 0.022, penny: 0.03, tandem: 0.026 }[bike];
  const stay = T * 0.62;
  const seatDir = [0, seat[1] - bb[1], seat[2] - bb[2]], sl = Math.hypot(seatDir[1], seatDir[2]);
  const seatAt = (t) => [0, bb[1] + seatDir[1] * t, bb[2] + seatDir[2] * t];
  const cluster = seatAt(bike === "bmx" ? 0.62 : 0.78);
  const postTop = [0, seat[1] - 0.035, seat[2] + 0.01];

  // ---------------------------------------------------------------- common: rear triangle, seatpost
  const stays = (from, r, splay = 0.06) => { for (const s of [-1, 1]) { rodc(f, [s * 0.022, from[1], from[2]], [s * splay, rearAx[1] + 0.012, rearAx[2] + 0.03], r, paint); } };
  const dropouts = () => { for (const s of [-1, 1]) f.add(G.box(0.012, 0.05, 0.05, 0.01), dk, { x: s * 0.062, y: rearAx[1], z: rearAx[2] + 0.012, ao: 0 }); };
  if (bike !== "penny") {
    rodc(f, bb, cluster, T, paint);
    stays(bb, stay); stays(cluster, stay * 0.9, 0.06);
    f.rod([0.04, cluster[1] - 0.18, cluster[2] - 0.12], [-0.04, cluster[1] - 0.18, cluster[2] - 0.12], stay * 0.7, paint);   // bridge
    dropouts();
    rodc(x, cluster, postTop, 0.0145, METAL);
    f.add(G.cyl(T * 1.25, T * 1.25, 0.03, 12), dk, { x: cluster[0], y: cluster[1], z: cluster[2], rx: -Math.atan2(seatDir[2], seatDir[1]), ao: 0 });
    // bottom bracket shell
    f.add(G.cyl(T * 1.3, T * 1.3, 0.09, 12), dk, { y: bb[1], z: bb[2], rz: PI / 2, ao: 0 });
  }
  // the head tube and fork (the fork turns: drawn into the front builders)
  const headTube = (r = T * 1.25) => {
    f.rod(htTop, htBot, r, paint, { caps: false });
    f.add(G.cyl(r * 1.15, r * 1.15, 0.018, 12), DARKM, { x: 0, y: htTop[1] + 0.008 * Math.cos(S.rake), z: htTop[2] - 0.008 * Math.sin(S.rake), rx: -S.rake, ao: 0 });
    f.add(G.cyl(r * 1.15, r * 1.15, 0.018, 12), DARKM, { x: 0, y: htBot[1] - 0.008 * Math.cos(S.rake), z: htBot[2] + 0.008 * Math.sin(S.rake), rx: -S.rake, ao: 0 });
  };
  const fork = (crown, ax, spread = 0.052, r = T * 0.75, bendF = 0.035) => {
    fg.add(G.box(spread * 2 + 0.03, 0.035, 0.05, 0.014), paint, { x: 0, y: crown[1], z: crown[2], rx: -S.rake, ao: 0 });
    for (const s of [-1, 1]) {
      const a = [s * spread, crown[1] - 0.01, crown[2]], c = [s * spread, ax[1], ax[2]];
      const mid = [s * spread, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2 + bendF * 0.4];
      const low = [s * spread, c[1] + (a[1] - c[1]) * 0.18, c[2] - 0.005 + bendF * 0.3];
      fg.add(tubeGeo(`fork${bike}${s}`, [a, mid, low, c], r, 10, 7), paint, { ao: 0 });
      fg.add(G.box(0.012, 0.045, 0.04, 0.01), dk, { x: s * spread, y: ax[1], z: ax[2], ao: 0 });
    }
  };

  // ---------------------------------------------------------------- per bike
  let wheelF = {}, wheelR = {};
  if (bike === "city") {
    headTube();
    // a step-through frame: two curved tubes sweeping low from the head tube
    const h1 = along(htTop, htBot, 0.75), h2 = along(htTop, htBot, 0.2);
    f.add(tubeGeo("city_dt", [h1, [0, 0.62, 0.3], [0, 0.42, 0.16], [0, bb[1] + 0.04, bb[2] + 0.03]], T, 18, 9), paint, { ao: 0 });
    f.add(tubeGeo("city_dt2", [h2, [0, 0.76, 0.24], [0, 0.6, 0.02], seatAt(0.42)], T * 0.82, 18, 8), paint, { ao: 0 });
    fork(htBot, frontAx);
    // mudguards, chain guard, rack, kickstand
    m.add(bandGeo(S.rr + 0.035, 0.032, 0.012, 2.15, 18, 0.95), acc, { y: S.rr, z: S.rear, rz: PI / 2, ao: 0 });
    fm.add(bandGeo(S.rf + 0.035, 0.032, 0.012, 1.85, 16, -0.05), acc, { y: S.rf, z: S.front, rz: PI / 2, ao: 0 });
    for (const s of [-1, 1]) { x.rod([s * 0.06, S.rr + 0.005, S.rear + 0.02], [s * 0.04, S.rr + Math.sin(1.9) * (S.rr + 0.045), S.rear + Math.cos(1.9) * (S.rr + 0.045)], 0.004, METAL); }
    const guardY = bb[1] + 0.035, guardZ = (bb[2] + S.rear) / 2;
    m.add(G.box(0.012, 0.075, Math.abs(bb[2] - S.rear) - 0.02, 0.012), acc, { x: CX - 0.022, y: guardY + 0.03, z: guardZ - 0.02, rx: -Math.atan2(S.rr - bb[1], bb[2] - S.rear) * 0.6, ao: 0 });
    m.add(halfDisc(0.115, 0.012, 14), acc, { x: CX - 0.022, y: bb[1] + 0.01, z: bb[2] + 0.005, rx: PI, ry: PI / 2, ao: 0 });
    // rear rack over the wheel
    const ry0 = S.rr + 0.43, rz0 = S.rear + 0.14, rz1 = S.rear - 0.2;
    for (const s of [-1, 1]) {
      rodc(x, [s * 0.085, ry0, rz0], [s * 0.085, ry0, rz1], 0.008, METAL);
      x.rod([s * 0.085, ry0, rz1], [s * 0.065, S.rr + 0.01, S.rear - 0.01], 0.007, METAL);
      x.rod([s * 0.085, ry0, rz0 - 0.08], [s * 0.065, S.rr + 0.02, S.rear + 0.02], 0.006, METAL);
      x.rod([s * 0.085, ry0, rz0], [s * 0.03, cluster[1] - 0.06, cluster[2] - 0.05], 0.006, METAL);
    }
    for (let i = 0; i < 4; i++) x.rod([-0.085, ry0, rz0 - i * 0.11], [0.085, ry0, rz0 - i * 0.11], 0.006, METAL);
    m.add(G.box(0.15, 0.02, 0.02, 0.008), 0x3fa7e8, { y: ry0 + 0.012, z: rz0 - 0.18, ao: 0 });   // a bungee hook strap
    rearLight(m, gl, [0, ry0 - 0.02, rz1 - 0.02]);
    // kickstand, folded along the left chain stay
    rodc(x, [0.05, bb[1] - 0.01, bb[2] - 0.12], [0.07, bb[1] - 0.05, bb[2] - 0.38], 0.01, DARKM);
    x.add(G.box(0.03, 0.012, 0.05, 0.005), DARKM, { x: 0.07, y: bb[1] - 0.055, z: bb[2] - 0.4, ao: 0 });
    saddle(m, [0, seat[1] + 0.005, seat[2] - 0.01], LEATHER, "leather", 0.02);
    for (const s of [-1, 1]) spring(x, [s * 0.05, seat[1] - 0.055, seat[2] - 0.08], 0.045, 0.014, DARKM);
    x.rod([-0.05, seat[1] - 0.04, seat[2] - 0.08], [0.05, seat[1] - 0.04, seat[2] - 0.08], 0.006, DARKM);
    // bars: swept back, on a quill stem
    const st = onAxis(-0.09), clamp = [0, st[1] + 0.02, st[2] + 0.02];
    fg.rod(htTop, st, 0.017, METAL, { caps: false });
    rodc(fg, st, clamp, 0.017, METAL);
    const barPts = (s) => [[s * 0.27, clamp[1] + 0.06, clamp[2] - 0.17], [s * 0.24, clamp[1] + 0.055, clamp[2] - 0.07], [s * 0.15, clamp[1] + 0.03, clamp[2] + 0.02], [0, clamp[1], clamp[2] + 0.02]];
    const bl = barPts(1), br = barPts(-1);
    fm.add(tubeGeo("city_bar", [...bl, ...br.slice(0, 3).reverse()], 0.0115, 24, 6), METAL, { ao: 0 });
    const grip = (s) => { const a = [s * 0.255, clamp[1] + 0.058, clamp[2] - 0.1], b2 = [s * 0.272, clamp[1] + 0.06, clamp[2] - 0.2]; rodc(fm, a, b2, 0.02, 0x7a4a2e); return [a, b2]; };
    const gL = grip(1), gR = grip(-1);
    lever(fm, [0.2, clamp[1] + 0.048, clamp[2] - 0.035], [1, 0, 0]); lever(fm, [-0.2, clamp[1] + 0.048, clamp[2] - 0.035], [-1, 0, 0]);
    fm.add(G.dome(0.03, 12, 5), 0xe9b949, { x: 0.11, y: clamp[1] + 0.045, z: clamp[2] + 0.01, ao: 0 });
    fm.add(G.cyl(0.01, 0.01, 0.02, 6), METAL, { x: 0.11, y: clamp[1] + 0.03, z: clamp[2] + 0.01, ao: 0 });
    out.grips = gripPair(gL, gR);
    // basket on the front, with a baguette and flowers
    const bc = [0, S.rf + 0.48, S.front - 0.02];
    basket(fm, bc, 0.36, 0.2, 0.28, 0xd8b37a);
    for (const s of [-1, 1]) fm.rod([s * 0.12, bc[1] + 0.01, bc[2] - 0.12], [s * 0.05, S.rf + 0.02, S.front + 0.01], 0.006, METAL);
    fm.rod([0, bc[1] + 0.12, bc[2] - 0.14], [0, clamp[1] - 0.02, clamp[2] + 0.02], 0.008, METAL);
    fm.add(G.cyl(0.032, 0.03, 0.34, 10), 0xe0a25a, { x: -0.07, y: bc[1] + 0.2, z: bc[2] - 0.02, rx: 0.5, rz: -0.25, ao: 0.1 });
    for (let i = 0; i < 4; i++) fm.add(G.hard(0.03, 0.006, 0.008), 0xf4d9a8, { x: -0.07 - 0.04 * Math.sin(-0.25), y: bc[1] + 0.12 + i * 0.07 * Math.cos(0.5), z: bc[2] - 0.06 + i * 0.07 * Math.sin(0.5) * 0.95, rx: 0.5, rz: -0.25, ao: 0 });
    fm.rod([0.08, bc[1] + 0.1, bc[2] + 0.02], [0.1, bc[1] + 0.3, bc[2] + 0.05], 0.005, 0x3e9e4f);
    fm.add(G.sphere(0.03, 7, 5), 0xff7eb6, { x: 0.1, y: bc[1] + 0.31, z: bc[2] + 0.05, ao: 0 });
    fm.add(G.sphere(0.012, 6, 4), 0xffd43b, { x: 0.1, y: bc[1] + 0.315, z: bc[2] + 0.078, ao: 0 });
    fm.rod([0.12, bc[1] + 0.1, bc[2] - 0.04], [0.15, bc[1] + 0.26, bc[2] - 0.06], 0.005, 0x3e9e4f);
    fm.add(G.sphere(0.026, 7, 5), 0xffffff, { x: 0.15, y: bc[1] + 0.27, z: bc[2] - 0.06, ao: 0 });
    fm.add(G.sphere(0.011, 6, 4), 0xffd43b, { x: 0.15, y: bc[1] + 0.27, z: bc[2] - 0.035, ao: 0 });
    lamp(fm, fl, [0, bc[1] - 0.06, bc[2] + 0.17], 0.036);
    // brakes and cables
    fg.add(G.box(0.07, 0.02, 0.025, 0.008), DARKM, { y: S.rf * 2 + 0.06, z: S.front - 0.01, ao: 0 });
    m.add(G.box(0.07, 0.02, 0.025, 0.008), DARKM, { y: cluster[1] - 0.19, z: cluster[2] - 0.14, ao: 0 });
    fm.add(tubeGeo("city_cab", [[0.2, clamp[1] + 0.04, clamp[2] - 0.02], [0.14, clamp[1] - 0.06, clamp[2] + 0.1], [0.03, S.rf * 2 + 0.1, S.front - 0.04]], 0.005, 10, 4), DARK, { ao: 0 });
    m.add(tubeGeo("city_cab2", [h2, [0.03, 0.72, 0.18], [0.03, 0.55, 0.0], [0.03, cluster[1] - 0.1, cluster[2] - 0.08], [0, cluster[1] - 0.18, cluster[2] - 0.14]], 0.005, 16, 4), DARK, { ao: 0 });
    wheelF = { tube: 0.042, tread: "block", wall: WALL, reflector: true };
    wheelR = { ...wheelF, cog: "single" };
  } else if (bike === "bmx") {
    headTube(T * 1.15);
    rodc(f, along(htTop, htBot, 0.85), bb, T, paint);
    rodc(f, along(htTop, htBot, 0.2), cluster, T * 0.95, paint);
    f.add(G.box(0.012, 0.1, 0.12, 0.01), dk, { y: htBot[1] + 0.03, z: htBot[2] - 0.08, rx: 0.6, ao: 0 });   // gusset
    fork(htBot, frontAx, 0.055, T * 0.85, 0.01);
    // pads on the top tube, the stem and the bar
    const tt0 = along(htTop, htBot, 0.2), ttm = along(tt0, cluster, 0.45);
    f.add(G.cyl(T * 1.9, T * 1.9, 0.22, 12), acc === paint ? DARK : DARK, { x: 0, y: ttm[1], z: ttm[2], rx: PI / 2 - Math.atan2(cluster[1] - tt0[1], cluster[2] - tt0[2]) * -1 - PI, ao: 0.15 });
    // stem and riser bars with a crossbar
    const st = onAxis(-0.05), clamp = [0, st[1] + 0.02, st[2] + 0.035];
    fg.add(G.box(0.07, 0.05, 0.08, 0.016), DARKM, { x: 0, y: st[1] + 0.01, z: st[2] + 0.02, ao: 0 });
    const by = clamp[1] + 0.2;
    const bar = (s) => [[s * 0.07, clamp[1], clamp[2]], [s * 0.14, clamp[1] + 0.09, clamp[2] - 0.01], [s * 0.18, by - 0.02, clamp[2] - 0.03], [s * 0.24, by, clamp[2] - 0.045], [s * 0.34, by + 0.004, clamp[2] - 0.05]];
    fm.add(tubeGeo("bmx_barL", bar(1), 0.012, 14, 6), METAL, { ao: 0 });
    fm.add(tubeGeo("bmx_barR", bar(-1), 0.012, 14, 6), METAL, { ao: 0 });
    fm.rod([-0.07, clamp[1], clamp[2]], [0.07, clamp[1], clamp[2]], 0.012, METAL);
    fm.rod([-0.16, by - 0.08, clamp[2] - 0.02], [0.16, by - 0.08, clamp[2] - 0.02], 0.01, METAL);
    fm.add(G.cyl(0.03, 0.03, 0.2, 10), DARK, { y: by - 0.08, z: clamp[2] - 0.02, rz: PI / 2, ao: 0.1 });
    fm.add(G.cyl(0.031, 0.031, 0.05, 10), acc, { y: by - 0.08, z: clamp[2] - 0.02, rz: PI / 2, ao: 0 });
    const grip = (s) => { const a = [s * 0.25, by + 0.001, clamp[2] - 0.046], b2 = [s * 0.345, by + 0.004, clamp[2] - 0.05]; rodc(fm, a, b2, 0.024, DARK); fm.add(G.cyl(0.032, 0.032, 0.008, 12), acc, { x: s * 0.245, y: by, z: clamp[2] - 0.046, rz: PI / 2, ao: 0 }); return [a, b2]; };
    out.grips = gripPair(grip(1), grip(-1));
    lever(fm, [-0.21, by - 0.002, clamp[2] - 0.02], [-1, 0, 0]);
    lamp(fm, fl, [0, clamp[1] + 0.02, clamp[2] + 0.07], 0.024, DARK, 0.04);
    // u-brake on the seat stays and its cable
    m.add(G.box(0.1, 0.03, 0.025, 0.01), DARKM, { y: cluster[1] - 0.16, z: cluster[2] - 0.1, ao: 0 });
    m.add(tubeGeo("bmx_cab", [[-0.02, htTop[1] - 0.02, htTop[2] - 0.03], [-0.02, cluster[1] + 0.02, (htTop[2] + cluster[2]) / 2], [-0.02, cluster[1] + 0.01, cluster[2] + 0.02], [0, cluster[1] - 0.15, cluster[2] - 0.1]], 0.005, 14, 4), DARK, { ao: 0 });
    saddle(m, [0, seat[1] + 0.005, seat[2]], DARK, "bmx", 0.1);
    m.add(G.box(0.05, 0.02, 0.1, 0.008), acc, { y: seat[1] + 0.03, z: seat[2] - 0.05, rx: 0.1, ao: 0 });
    rearLight(m, gl, [0, cluster[1] + 0.03, cluster[2] - 0.035], 0.035, 0.022);
    wheelF = { tube: 0.056, tread: "knob", knobs: 16, rim: METAL, spokes: 36, pegs: true, depth: 0.03, rimW: 0.018 };
    wheelR = { ...wheelF, cog: "single" };
  } else if (bike === "cargo") {
    // a long low tube to the box, a column up to the bars
    const fz = S.head[1];
    rodc(f, bb, [0, 0.3, 0.5], T, paint);
    rodc(f, [0, 0.3, 0.5], [0, 0.3, fz], T, paint);
    for (const s of [-1, 1]) rodc(f, [s * 0.22, 0.3, 0.5], [s * 0.22, 0.3, fz - 0.04], T * 0.7, paint);
    f.rod([-0.22, 0.3, 0.5], [0.22, 0.3, 0.5], T * 0.7, paint);
    f.rod([-0.22, 0.3, fz - 0.04], [0.22, 0.3, fz - 0.04], T * 0.7, paint);
    const col = [0, 1.02, 0.36];
    rodc(f, [0, 0.3, 0.46], col, T, paint);
    rodc(f, cluster, [0, 0.82, 0.32], T * 0.8, paint);
    // the box
    const bw = 0.64, bh = 0.34, bd = 0.62, bz = 0.8, by0 = 0.35;
    m.add(G.box(bw - 0.04, 0.03, bd - 0.04, 0.01), tint(WOOD, -0.25), { y: by0 + 0.02, z: bz, ao: 0 });
    const plank = (w, h, d, px, py, pz, i) => m.add(G.hard(w, h, d), i % 2 ? WOOD : tint(WOOD, 0.1), { x: px, y: py, z: pz, ao: 0.08 });
    for (let i = 0; i < 3; i++) {
      const py = by0 + 0.06 + i * 0.11;
      for (const s of [-1, 1]) { plank(bw, 0.1, 0.022, 0, py, bz + s * bd / 2, i); plank(0.022, 0.1, bd, s * bw / 2, py, bz, i + 1); }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.box(0.04, bh + 0.02, 0.04, 0.012), DARKM, { x: sx * bw / 2, y: by0 + bh / 2 + 0.01, z: bz + sz * bd / 2, ao: 0 });
    for (const s of [-1, 1]) { m.add(G.box(bw + 0.03, 0.025, 0.03, 0.01), DARKM, { y: by0 + bh + 0.01, z: bz + s * bd / 2, ao: 0 }); m.add(G.box(0.03, 0.025, bd + 0.03, 0.01), DARKM, { x: s * bw / 2, y: by0 + bh + 0.01, z: bz, ao: 0 }); }
    // a sticker on the front: a parcel with a heart
    m.add(G.box(0.16, 0.12, 0.008, 0.006), 0xfffaf0, { y: by0 + 0.2, z: bz + bd / 2 + 0.015, ao: 0 });
    m.add(G.box(0.08, 0.06, 0.006, 0.004), paint, { y: by0 + 0.19, z: bz + bd / 2 + 0.02, ao: 0 });
    m.add(G.box(0.012, 0.06, 0.007, 0.002), 0xfffaf0, { y: by0 + 0.19, z: bz + bd / 2 + 0.023, ao: 0 });
    lamp(m, gl, [0, by0 + bh - 0.06, bz + bd / 2 + 0.035], 0.04);
    // bars on the column, a link rod down to the front axle
    const clamp = [0, 1.06, 0.34];
    f.add(G.box(0.06, 0.05, 0.08, 0.015), DARKM, { y: col[1] + 0.01, z: col[2] - 0.01, ao: 0 });
    const bar = (s) => [[0, clamp[1], clamp[2]], [s * 0.15, clamp[1] + 0.03, clamp[2] - 0.01], [s * 0.26, clamp[1] + 0.07, clamp[2] - 0.06], [s * 0.3, clamp[1] + 0.08, clamp[2] - 0.13]];
    m.add(tubeGeo("cargo_barL", bar(1), 0.012, 12, 6), METAL, { ao: 0 }); m.add(tubeGeo("cargo_barR", bar(-1), 0.012, 12, 6), METAL, { ao: 0 });
    const grip = (s) => { const a = [s * 0.285, clamp[1] + 0.078, clamp[2] - 0.09], b2 = [s * 0.305, clamp[1] + 0.082, clamp[2] - 0.19]; rodc(m, a, b2, 0.021, GRIP); return [a, b2]; };
    out.grips = gripPair(grip(1), grip(-1)); out.steerGrips = false;
    lever(m, [0.22, clamp[1] + 0.06, clamp[2] - 0.04], [1, 0, 0]); lever(m, [-0.22, clamp[1] + 0.06, clamp[2] - 0.04], [-1, 0, 0]);
    m.add(G.dome(0.03, 12, 5), 0xe9b949, { x: 0.12, y: clamp[1] + 0.035, z: clamp[2] + 0.0, ao: 0 });
    rodc(x, [0.04, 0.5, 0.42], [0.04, 0.32, fz - 0.06], 0.008, METAL);
    // front: an axle beam with two wheels, it turns under the box
    for (const s of [-1, 1]) { rodc(fg, [0, 0.3, fz], [s * 0.4, S.rf, S.front], T, paint); fg.add(G.box(0.03, 0.06, 0.05, 0.012), dk, { x: s * 0.36, y: S.rf, z: S.front, ao: 0 }); }
    fg.add(G.cyl(0.04, 0.04, 0.08, 12), dk, { y: 0.3, z: fz, ao: 0 });
    for (const s of [-1, 1]) fm.add(bandGeo(S.rf + 0.035, 0.03, 0.012, 1.7, 14, 0.15), acc, { x: s * 0.4, y: S.rf, z: S.front, rz: PI / 2, ao: 0 });
    m.add(bandGeo(S.rr + 0.035, 0.032, 0.012, 2.15, 18, 0.95), acc, { y: S.rr, z: S.rear, rz: PI / 2, ao: 0 });
    m.add(G.box(0.012, 0.075, Math.abs(bb[2] - S.rear) - 0.02, 0.012), acc, { x: CX - 0.022, y: bb[1] + 0.06, z: (bb[2] + S.rear) / 2 - 0.02, ao: 0 });
    m.add(halfDisc(0.115, 0.012, 14), acc, { x: CX - 0.022, y: bb[1] + 0.01, z: bb[2] + 0.005, rx: PI, ry: PI / 2, ao: 0 });
    rearLight(m, gl, [0, S.rr + Math.sin(2.7) * (S.rr + 0.05), S.rear + Math.cos(2.7) * (S.rr + 0.05) - 0.01]);
    saddle(m, [0, seat[1] + 0.005, seat[2] - 0.01], DARK, "comfy", 0.03);
    for (const s of [-1, 1]) spring(x, [s * 0.05, seat[1] - 0.06, seat[2] - 0.08], 0.05, 0.014, DARKM);
    // a two-leg stand folded under the box
    for (const s of [-1, 1]) rodc(x, [s * 0.2, 0.28, 0.62], [s * 0.26, 0.18, 0.86], 0.011, DARKM);
    wheelF = { tube: 0.04, tread: "block", knobs: 18, spokes: 28, wall: 0xf5f3ee };
    wheelR = { tube: 0.042, tread: "block", spokes: 32, cog: "single", wall: 0xf5f3ee };
  } else if (bike === "racer") {
    headTube(T * 1.4);
    rodc(f, along(htTop, htBot, 0.85), bb, T * 1.2, paint);
    rodc(f, along(htTop, htBot, 0.15), cluster, T, paint);
    fork(htBot, frontAx, 0.05, T * 0.8, 0.045);
    // drop bars on a long stem
    const st = onAxis(-0.03), clamp = [0, st[1] + 0.03, st[2] + 0.1];
    rodc(fg, st, clamp, 0.016, DARKM);
    const tape = 0xf5f3ee;
    const drop = (s) => [[0, clamp[1], clamp[2]], [s * 0.12, clamp[1], clamp[2]], [s * 0.2, clamp[1], clamp[2] + 0.005], [s * 0.21, clamp[1] + 0.005, clamp[2] + 0.07], [s * 0.21, clamp[1] - 0.04, clamp[2] + 0.12], [s * 0.21, clamp[1] - 0.12, clamp[2] + 0.1], [s * 0.21, clamp[1] - 0.15, clamp[2] + 0.04], [s * 0.21, clamp[1] - 0.15, clamp[2] - 0.02]];
    fm.add(tubeGeo("racer_dropL", drop(1), 0.0125, 30, 7), tape, { ao: 0 }); fm.add(tubeGeo("racer_dropR", drop(-1), 0.0125, 30, 7), tape, { ao: 0 });
    fm.rod([-0.11, clamp[1], clamp[2]], [0.11, clamp[1], clamp[2]], 0.0135, DARKM);
    const hood = (s) => {
      const a = [s * 0.21, clamp[1] + 0.02, clamp[2] + 0.07], b2 = [s * 0.21, clamp[1] + 0.03, clamp[2] + 0.13];
      fm.add(G.box(0.03, 0.04, 0.075, 0.014), DARK, { x: a[0], y: (a[1] + b2[1]) / 2 + 0.005, z: (a[2] + b2[2]) / 2, rx: -0.2, ao: 0 });
      rodc(fm, [s * 0.21, clamp[1] + 0.02, clamp[2] + 0.14], [s * 0.21, clamp[1] - 0.09, clamp[2] + 0.15], 0.006, METAL);
      return [b2, a];
    };
    out.grips = gripPair(hood(1), hood(-1), true);
    out.gripsDuck = gripPair([[0.21, clamp[1] - 0.14, clamp[2] + 0.06], [0.21, clamp[1] - 0.15, clamp[2] - 0.02]], [[-0.21, clamp[1] - 0.14, clamp[2] + 0.06], [-0.21, clamp[1] - 0.15, clamp[2] - 0.02]], true);
    lamp(fm, fl, [0.06, clamp[1] - 0.02, clamp[2] + 0.03], 0.018, DARK, 0.035);
    // bottle cage and bottle on the down tube
    const dt0 = along(htTop, htBot, 0.85), dtm = along(dt0, bb, 0.55), dang = Math.atan2(dt0[2] - bb[2], dt0[1] - bb[1]);
    m.push({ x: 0, y: dtm[1] + 0.045 * Math.sin(dang), z: dtm[2] - 0.045 * Math.cos(dang), rx: dang });
    m.add(G.cyl(0.032, 0.032, 0.18, 12), jersey === 0xf5f3ee ? paint : 0xf5f3ee, { ao: 0.1 });
    m.add(G.cyl(0.0325, 0.0325, 0.05, 12), jersey, { y: 0.02, ao: 0 });
    m.add(G.cyl(0.02, 0.026, 0.03, 10), DARK, { y: 0.1, ao: 0 });
    m.add(G.cyl(0.008, 0.008, 0.02, 6), DARK, { y: 0.12, ao: 0 });
    m.pop();
    x.push({ x: 0, y: dtm[1] + 0.03 * Math.sin(dang), z: dtm[2] - 0.03 * Math.cos(dang), rx: dang });
    for (const s of [-1, 1]) rodc(x, [s * 0.022, -0.08, -0.012], [s * 0.022, 0.07, -0.012], 0.004, METAL);
    x.add(G.torus(0.034, 0.004, 4, 12, PI * 1.3), METAL, { y: -0.04, rx: PI / 2, rz: -PI * 0.15, ao: 0 });
    x.pop();
    // derailleurs, brakes, cables
    x.add(G.box(0.02, 0.07, 0.03, 0.008), DARKM, { x: -0.07, y: S.rr - 0.05, z: S.rear + 0.01, ao: 0 });
    x.add(G.cyl(0.014, 0.014, 0.012, 8), METAL, { x: -0.075, y: S.rr - 0.08, z: S.rear + 0.02, rz: PI / 2, ao: 0 });
    x.add(G.cyl(0.014, 0.014, 0.012, 8), METAL, { x: -0.075, y: S.rr - 0.13, z: S.rear + 0.04, rz: PI / 2, ao: 0 });
    x.add(G.box(0.012, 0.03, 0.06, 0.006), DARKM, { x: -0.04, y: seatAt(0.32)[1], z: seatAt(0.32)[2] + 0.02, ao: 0 });
    fg.add(G.box(0.08, 0.02, 0.03, 0.008), DARKM, { y: S.rf * 2 + 0.04, z: S.front - 0.025, ao: 0 });
    m.add(G.box(0.08, 0.02, 0.03, 0.008), DARKM, { y: cluster[1] - 0.17, z: cluster[2] - 0.13, ao: 0 });
    m.add(tubeGeo("racer_cab", [along(htTop, htBot, 0.3), along(along(htTop, htBot, 0.15), cluster, 0.5), [0, cluster[1] + 0.02, cluster[2] + 0.03], [0, cluster[1] - 0.16, cluster[2] - 0.13]], 0.0045, 14, 4), DARK, { ao: 0 });
    saddle(m, [0, seat[1] + 0.005, seat[2] + 0.01], DARK, "race", 0.05);
    m.add(G.box(0.03, 0.012, 0.16, 0.005), paint, { y: seat[1] + 0.031, z: seat[2] + 0.04, rx: 0.05, ao: 0 });
    rearLight(m, gl, [0, postTop[1] - 0.12, postTop[2] - 0.03], 0.03, 0.04);
    wheelF = { tube: 0.022, tread: "slick", knobs: 48, wall: WALL, depth: 0.05, rim: 0x30333f, stripe: 0xf5f3ee, spokes: 20, radial: true, rimW: 0.012, hubW: 0.028, flange: 0.022 };
    wheelR = { ...wheelF, spokes: 24, radial: false, cross: 0.6, cog: "cassette" };
  } else if (bike === "penny") {
    // the backbone curves down along the big wheel to the little one
    const bbPts = [[0, S.head[0] - 0.02, S.head[1] - 0.03], [0, 1.45, -0.18], [0, 1.2, -0.45], [0, 0.86, -0.62], [0, 0.52, -0.7], [0, S.rr + 0.12, S.rear + 0.08]];
    f.add(tubeGeo("penny_bb", bbPts, T, 28, 9), paint, { ao: 0 });
    f.add(G.sphere(T * 1.4, 10, 8), dk, { y: S.head[0] - 0.02, z: S.head[1] - 0.03, ao: 0 });
    for (const s of [-1, 1]) rodc(f, [0, S.rr + 0.12, S.rear + 0.08], [s * 0.045, S.rr, S.rear], T * 0.6, paint);
    f.rod([0.015, 0.7, -0.68], [0.09, 0.66, -0.7], 0.012, DARKM);   // the mounting step
    f.add(G.box(0.06, 0.012, 0.05, 0.006), DARKM, { x: 0.11, y: 0.665, z: -0.7, ao: 0 });
    // fork straight down to the hub, cranks on the hub (they turn with the wheel)
    const crown = onAxis(0.04);
    fg.add(G.box(0.2, 0.04, 0.05, 0.016), paint, { y: crown[1], z: crown[2], ao: 0 });
    for (const s of [-1, 1]) rodc(fg, [s * 0.095, crown[1] - 0.01, crown[2]], [s * 0.095, S.rf, S.front], T * 0.8, paint);
    for (const s of [-1, 1]) fg.add(G.box(0.02, 0.07, 0.06, 0.01), dk, { x: s * 0.095, y: S.rf, z: S.front, ao: 0 });
    // moustache bars with wooden spade grips, a spoon brake on the tyre
    const clamp = [0, S.head[0] + 0.04, S.head[1] + 0.02];
    fg.add(G.cyl(0.024, 0.024, 0.06, 10), DARKM, { y: S.head[0] + 0.02, z: S.head[1], ao: 0 });
    const bar = (s) => [[0, clamp[1], clamp[2]], [s * 0.15, clamp[1] + 0.01, clamp[2] + 0.01], [s * 0.28, clamp[1] - 0.04, clamp[2] + 0.02], [s * 0.34, clamp[1] - 0.12, clamp[2]]];
    fm.add(tubeGeo("penny_barL", bar(1), 0.011, 14, 6), METAL, { ao: 0 }); fm.add(tubeGeo("penny_barR", bar(-1), 0.011, 14, 6), METAL, { ao: 0 });
    const grip = (s) => { const a = [s * 0.31, clamp[1] - 0.075, clamp[2] + 0.01], b2 = [s * 0.355, clamp[1] - 0.17, clamp[2] - 0.005]; rodc(fm, a, b2, 0.022, 0xa66a3e); return [a, b2]; };
    out.grips = gripPair(grip(1), grip(-1));
    rodc(fm, [-0.2, clamp[1] - 0.01, clamp[2] + 0.04], [-0.02, S.rf * 2 + 0.03, S.front - 0.02], 0.006, METAL);
    fm.add(G.box(0.05, 0.015, 0.09, 0.006), DARKM, { y: S.rf * 2 + 0.02, z: S.front - 0.05, rx: 0.3, ao: 0 });
    // a lantern hanging from the hub
    fm.push({ x: 0.16, y: S.rf - 0.06, z: S.front });
    fm.add(G.box(0.06, 0.08, 0.06, 0.01), DARK, { y: -0.04, ao: 0 });
    fm.add(G.cone(0.045, 0.04, 4), DARK, { y: 0.02, ry: PI / 4, ao: 0 });
    fm.add(G.cyl(0.007, 0.007, 0.07, 6), METAL, { y: 0.06, ao: 0 });
    fm.pop();
    fl.add(G.box(0.044, 0.05, 0.064, 0.006), LENS, { x: 0.16, y: S.rf - 0.1, z: S.front, ao: 0 });
    fl.add(G.box(0.064, 0.05, 0.044, 0.006), LENS, { x: 0.16, y: S.rf - 0.1, z: S.front, ao: 0 });
    // saddle on a long leaf spring
    m.add(tubeGeo("penny_spring", [[0, 1.5, -0.08], [0, 1.53, -0.17], [0, 1.47, -0.26], [0, 1.44, -0.31]], 0.008, 10, 4), DARKM, { sx: 3.2, ao: 0 });
    saddle(m, [0, seat[1] + 0.005, seat[2]], LEATHER, "leather", 0.08);
    rearLight(m, gl, [0, S.rr + 0.16, S.rear + 0.04], 0.035, 0.03);
    out.crankR = 0.19; out.pedalX = 0.175; out.steerCrank = true;
    wheelF = { tube: 0.032, tread: "none", knobs: 60, rim: 0x30333f, spokes: 56, radial: true, hubW: 0.075, flange: 0.065, depth: 0.03, rimW: 0.016, rimSeg: 48, spokeR: 0.0035, crank: 0.19 };
    wheelR = { tube: 0.024, tread: "none", knobs: 30, rim: 0x30333f, spokes: 16, radial: true, depth: 0.018, rimW: 0.01, hubW: 0.025, flange: 0.018 };
  } else if (bike === "tandem") {
    headTube();
    const bb2 = [0, 0.34, 0.76], seat2 = [0, seat[1] - 0.15, 0.5];
    const hm = along(htTop, htBot, 0.2), hl = along(htTop, htBot, 0.85);
    rodc(f, cluster, seat2, T, paint);
    rodc(f, seat2, hm, T, paint);
    rodc(f, bb, bb2, T, paint);
    rodc(f, bb2, seat2, T, paint);
    rodc(f, bb2, hl, T, paint);
    f.rod(hl, bb, T * 0.75, paint);
    f.add(G.cyl(T * 1.3, T * 1.3, 0.09, 12), dk, { y: bb2[1], z: bb2[2], rz: PI / 2, ao: 0 });
    fork(htBot, frontAx);
    // the front seat holds a basket with a cushion (the dog sits there)
    rodc(x, seat2, [0, seat[1] - 0.04, 0.47], 0.0145, METAL);
    saddle(m, [0, seat[1] - 0.03, 0.47], DARK, "comfy", 0.03);
    const bc = [0, seat[1] + 0.01, 0.47];
    basket(m, bc, 0.3, 0.13, 0.32, 0xd8b37a);
    m.add(G.box(0.27, 0.05, 0.29, 0.025), 0xe86a7a, { y: bc[1] + 0.05, z: bc[2], ao: 0.2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.sphere(0.012, 6, 4), 0xf5f3ee, { x: sx * 0.07, y: bc[1] + 0.076, z: bc[2] + sz * 0.07, ao: 0 });
    out.dog = V(0, bc[1] + 0.07, bc[2]);
    // stoker bars for the courier, on the front seat post
    const sb = [0, seat[1] - 0.09, 0.44], clamp = [0, 1.1, 0.33];
    rodc(x, sb, [0, clamp[1], clamp[2] + 0.03], 0.014, METAL);
    m.add(G.box(0.05, 0.04, 0.05, 0.014), DARKM, { y: sb[1], z: sb[2], ao: 0 });
    const sbar = (s) => [[0, clamp[1], clamp[2]], [s * 0.14, clamp[1] + 0.01, clamp[2] - 0.01], [s * 0.22, clamp[1] + 0.03, clamp[2] - 0.05]];
    m.add(tubeGeo("tandem_sbarL", sbar(1), 0.012, 10, 6), METAL, { ao: 0 }); m.add(tubeGeo("tandem_sbarR", sbar(-1), 0.012, 10, 6), METAL, { ao: 0 });
    const sgrip = (s) => { const a = [s * 0.2, clamp[1] + 0.026, clamp[2] - 0.04], b2 = [s * 0.27, clamp[1] + 0.034, clamp[2] - 0.09]; rodc(m, a, b2, 0.021, GRIP); return [a, b2]; };
    out.grips = gripPair(sgrip(1), sgrip(-1)); out.steerGrips = false;
    // captain's bars on the front (they turn)
    const st = onAxis(-0.08), fc = [0, st[1] + 0.02, st[2] + 0.03];
    fg.rod(htTop, st, 0.017, METAL);
    rodc(fg, st, fc, 0.017, METAL);
    const cbar = (s) => [[0, fc[1], fc[2]], [s * 0.14, fc[1] + 0.02, fc[2] - 0.0], [s * 0.24, fc[1] + 0.05, fc[2] - 0.08], [s * 0.27, fc[1] + 0.055, fc[2] - 0.15]];
    fm.add(tubeGeo("tandem_cbarL", cbar(1), 0.012, 12, 6), METAL, { ao: 0 }); fm.add(tubeGeo("tandem_cbarR", cbar(-1), 0.012, 12, 6), METAL, { ao: 0 });
    for (const s of [-1, 1]) rodc(fm, [s * 0.255, fc[1] + 0.053, fc[2] - 0.1], [s * 0.272, fc[1] + 0.056, fc[2] - 0.19], 0.021, GRIP);
    fm.add(G.dome(0.03, 12, 5), 0xe9b949, { x: 0.12, y: fc[1] + 0.03, z: fc[2], ao: 0 });
    lamp(fm, fl, [0, S.rf * 2 + 0.02, S.front + 0.06], 0.036);
    fm.rod([0, S.rf * 2 + 0.02, S.front + 0.02], [0, S.rf * 2 + 0.06, S.front - 0.02], 0.008, METAL);
    // mudguards, chain guard, timing chain on the left
    m.add(bandGeo(S.rr + 0.035, 0.032, 0.012, 2.15, 18, 0.95), acc, { y: S.rr, z: S.rear, rz: PI / 2, ao: 0 });
    fm.add(bandGeo(S.rf + 0.035, 0.032, 0.012, 1.85, 16, -0.05), acc, { y: S.rf, z: S.front, rz: PI / 2, ao: 0 });
    rearLight(m, gl, [0, S.rr + Math.sin(2.7) * (S.rr + 0.05), S.rear + Math.cos(2.7) * (S.rr + 0.05) - 0.01]);
    m.add(G.box(0.012, 0.075, Math.abs(bb[2] - S.rear) - 0.02, 0.012), acc, { x: CX - 0.022, y: bb[1] + 0.06, z: (bb[2] + S.rear) / 2 - 0.02, ao: 0 });
    chain(x, -CX, [bb2[1], bb2[2]], 0.09, [bb[1], bb[2]], 0.09); // front cranks first, so it wraps round the outsides
    out.spare = { c: V(...bb2), R: 0.16, x: 0.145 };
    m.add(G.box(0.07, 0.02, 0.025, 0.008), DARKM, { y: cluster[1] - 0.19, z: cluster[2] - 0.14, ao: 0 });
    fg.add(G.box(0.07, 0.02, 0.025, 0.008), DARKM, { y: S.rf * 2 + 0.06, z: S.front - 0.01, ao: 0 });
    saddle(m, [0, seat[1] + 0.005, seat[2] - 0.01], DARK, "comfy", 0.03);
    wheelF = { tube: 0.042, tread: "block", wall: WALL, spokes: 36, reflector: true };
    wheelR = { ...wheelF, cog: "single", spokes: 40 };
  }

  // ---------------------------------------------------------------- chain, chainring, cranks
  // ---------------------------------------------------------------- bikes on another one's frame, and parts
  if (id === "cruiser") { // fat white-wall balloon tyres and a cool box on the rack
    for (const w of [wheelF, wheelR]) Object.assign(w, { tube: 0.07, tread: "block", knobs: 18, wall: 0xfbf7f0 });
    m.add(G.box(0.2, 0.15, 0.26, 0.03, 2), 0x3fc6e0, { y: S.rr + 0.53, z: S.rear - 0.03, ao: 0.2 });
    m.add(G.box(0.21, 0.04, 0.27, 0.015), 0xfbf7f0, { y: S.rr + 0.62, z: S.rear - 0.03, ao: 0 });
  } else if (id === "mtb") { // knobbly tyres and a sprung fork
    for (const w of [wheelF, wheelR]) Object.assign(w, { tube: 0.062, tread: "knob", knobs: 18, rim: DARKM, pegs: false });
    for (const sx of [-1, 1]) { const a = along(htBot, frontAx, 0.25), c = along(htBot, frontAx, 0.62); fm.rod([sx * 0.058, a[1], a[2]], [sx * 0.058, c[1], c[2]], 0.022, DARK); fm.add(G.cyl(0.026, 0.026, 0.04, 10), 0xffb02e, { x: sx * 0.058, y: c[1], z: c[2], rx: -S.rake, ao: 0 }); }
  } else if (id === "ebike") { // a battery on the down tube and a motor in the back wheel
    const a = along(bb, htBot, 0.18), c = along(bb, htBot, 0.7), ang = Math.atan2(c[2] - a[2], c[1] - a[1]);
    m.add(G.box(0.075, Math.hypot(c[1] - a[1], c[2] - a[2]), 0.07, 0.025, 2), DARK, { y: (a[1] + c[1]) / 2 + 0.045, z: (a[2] + c[2]) / 2 - 0.02, rx: ang, ao: 0.15 });
    gl.add(G.box(0.012, 0.05, 0.012, 0.004), 0x3ecf8e, { x: 0.04, y: (a[1] + c[1]) / 2 + 0.06, z: (a[2] + c[2]) / 2 - 0.02, rx: ang, ao: 0 });
    wheelR.motor = true;
  }
  if (parts.tyres === "chunky") for (const w of [wheelF, wheelR]) Object.assign(w, { tube: Math.max(w.tube ?? 0.04, 0.064), tread: "knob", knobs: 18 });
  else if (parts.tyres === "grippy") for (const w of [wheelF, wheelR]) Object.assign(w, { tread: "knob", knobs: Math.max(w.knobs ?? 22, 28), wall: 0x3fa7e8 });

  if (bike !== "penny") {
    chain(x, CX, [bb[1], bb[2]], 0.092, [S.rr, S.rear], 0.042);
    const mkCrank = (c, withRing) => {
      const cb = new Builder(), R = out.crankR;
      if (withRing) {
        cb.add(gearGeo(0.088, 26, 0.009, 0.006, 5), METAL, { x: CX, ry: PI / 2, ao: 0 });
        cb.add(G.cyl(0.03, 0.03, 0.012, 10), DARKM, { x: CX, rz: PI / 2, ao: 0 });
        // the tandem's timing chain runs to the front cranks on the left
        if (out.spare) cb.add(gearGeo(0.088, 26, 0.009, 0.006), METAL, { x: -CX, ry: PI / 2, ao: 0 });
      } else cb.add(gearGeo(0.088, 26, 0.009, 0.006), METAL, { x: -CX, ry: PI / 2, ao: 0 });
      cb.add(G.cyl(0.016, 0.016, 0.2, 8), DARKM, { rz: PI / 2, ao: 0 });
      // arms: left points up at rest, right down
      for (const s of [-1, 1]) {
        const ax = s * (out.pedalX - 0.035);
        cb.add(G.box(0.018, R + 0.04, 0.03, 0.009), METAL, { x: ax, y: s * R / 2, ao: 0 });
        cb.add(G.cyl(0.008, 0.008, 0.03, 6), DARKM, { x: s * (out.pedalX - 0.018), y: s * R, rz: PI / 2, ao: 0 });
      }
      const g = new THREE.Group(); g.position.copy(c); const cm = mk(cb, mats.metal); cm.name = "crank"; g.add(cm); out.cranks.push(g); return g;
    };
    mkCrank(V(...bb), true);
    if (out.spare) mkCrank(out.spare.c, false);
  }

  // ---------------------------------------------------------------- wheels
  const wR = new Builder(); wheel(wR, S.rr, wheelR);
  const rearW = mk(wR, mats.matte); rearW.name = "wheelR"; rearW.position.set(...rearAx);
  out.wheels.push({ obj: rearW, r: S.rr });
  const addFront = (pos) => {
    const wb = new Builder(); wheel(wb, S.rf, wheelF);
    if (wheelF.crank) { // penny: cranks on the hub, they turn with the wheel
      const R = wheelF.crank;
      for (const s of [-1, 1]) {
        wb.add(G.box(0.022, R + 0.04, 0.034, 0.01), METAL, { x: s * 0.13, y: (s > 0 ? R : -R) / 2, ao: 0 });
        wb.add(G.cyl(0.009, 0.009, 0.04, 6), DARKM, { x: s * 0.15, y: s > 0 ? R : -R, rz: PI / 2, ao: 0 });
      }
    }
    const w = mk(wb, mats.matte); w.name = "wheelF";
    w.position.copy(new THREE.Vector3(...pos).applyMatrix4(inv));
    steerG.add(w);
    out.wheels.push({ obj: w, r: S.rf });
  };
  if (bike === "cargo") { addFront([0.4, S.rf, S.front]); addFront([-0.4, S.rf, S.front]); } else addFront(frontAx);

  // ---------------------------------------------------------------- meshes
  const named = (b, mat, n) => { const o = mk(b, mat); o.name = n; return o; };
  out.static = [named(f, mats.gloss, "frame"), named(m, mats.matte, "parts")];
  if (!x.empty) out.static.push(named(x, mats.metal, "metal"));
  if (!gl.empty) out.static.push(named(gl, mats.glow, "lights"));
  if (!fg.empty) steerG.add(named(fg, mats.gloss, "frontFrame"));
  if (!fm.empty) steerG.add(named(fm, mats.matte, "frontParts"));
  if (!fl.empty) steerG.add(named(fl, mats.glow, "frontLights"));
  out.FM = FM; out.inv = inv;
  // grips on turning bars: in the front's own space
  if (out.steerGrips) for (const gp of [out.grips, out.gripsDuck]) if (gp) for (const g of [gp.L, gp.R]) { g.p.applyMatrix4(inv); g.ax.transformDirection(inv); }
  return out;
}

/** Hand holds from two grips [inner, outer] (left, right): the middle of each, and its axis. */
function gripPair(gL, gR, hood = false) {
  const one = ([a, b], s) => {
    const p = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    const ax = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (s < 0) ax.negate();           // the axis always points to the bike's left
    return { p, ax, hood };
  };
  return { L: one(gL, 1), R: one(gR, -1) };
}
