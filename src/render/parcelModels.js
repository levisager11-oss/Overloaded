// What each parcel looks like. Every model stands on y = 0 and is as tall as its entry in
// data/parcels.js says, so parcels stack without gaps.
import * as THREE from "three";
import { Builder, G, KIND, means, mix, tint } from "./builder.js";
import { kc, strand } from "./riderKit.js";
import { PARCELS } from "../data/parcels.js";

const CARD = 0xcf9458, CARD_D = 0xb87d42, CARD_L = 0xdcab70, TAPE = 0xe9d2a0, LABEL = 0xfffaf0, INK = 0x3d3a48;
const WOOD = 0xc28d54, WOOD_D = 0x8d5f35, RED = 0xdf4238, WHITE = 0xfbf7f0, GOLD = 0xf0bd4a, IRON = 0x77809a;
means(KIND.gold, GOLD);
const { PI, sin, cos } = Math, TAU = PI * 2;
const ring = (n, fn, from = 0) => { for (let i = 0; i < n; i++) { const a = from + (i / n) * TAU; fn(cos(a), sin(a), i, a); } };

/**
 * A box with rounded edges whose sides are not quite flat: cardboard that has been carried about.
 * bulge: how far the sides swell (metres, negative: they sag), seed: where the dents are.
 */
const soft = (w, h, d, r, bulge = 0.008, seed = 0, n = 3) => kc(`soft${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r},${bulge},${seed},${n}`, () => {
  const line = (H) => { const a = [-H, -H + r * 0.3, -H + r]; for (let i = 1; i < n; i++) a.push((-H + r) + (i / n) * 2 * (H - r)); a.push(H - r, H - r * 0.3, H); return a; };
  const S = [w / 2, h / 2, d / 2], L = S.map(line), pos = [], nor = [], idx = [], m = L[0].length, v = [0, 0, 0], c = [0, 0, 0], e = [0, 0, 0];
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const b = (ax + 1) % 3, g = (ax + 2) % 3, base = pos.length / 3;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      v[ax] = s * S[ax]; v[b] = L[b][i]; v[g] = L[g][j];
      let len = 0; for (let k = 0; k < 3; k++) { c[k] = Math.max(-S[k] + r, Math.min(S[k] - r, v[k])); e[k] = v[k] - c[k]; len += e[k] * e[k]; }
      len = Math.sqrt(len) || 1; const u = v[b] / S[b], t = v[g] / S[g], q = (1 - u * u) * (1 - t * t), dent = sin(u * 3.1 + seed * 2.3 + ax) * sin(t * 2.7 + seed + s) * 0.7;
      for (let k = 0; k < 3; k++) pos.push(c[k] + (e[k] / len) * r + (k === ax ? s * bulge * q * (1 + dent) : 0));
      nor.push(e[0] / len, e[1] / len, e[2] / len);
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = base + j * m + i, B = a + 1, C = a + m, D = C + 1; if (s > 0) idx.push(a, B, D, a, D, C); else idx.push(a, D, B, a, C, D); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
});
/** A shape turned round y with ribs: r(t, a) is its radius at height t (0..1) and angle a. */
const ribbed = (key, r, h, ts = 12, as = 24) => kc(`rb${key}`, () => {
  const pos = [], idx = [], uv = [];
  for (let j = 0; j <= ts; j++) for (let i = 0; i <= as; i++) { const a = (i / as) * TAU, t = j / ts, R = r(t, a); pos.push(sin(a) * R, h(t), cos(a) * R); uv.push(a * 0.25, h(t)); }
  for (let j = 0; j < ts; j++) for (let i = 0; i < as; i++) { const a = j * (as + 1) + i, b = a + as + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // the seam's two edges share one direction, or a line shows
  const n = g.attributes.normal; for (let j = 0; j <= ts; j++) { const a = j * (as + 1), b = a + as, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
});
const cord = (m, pts, r, col, o = {}) => m.add(strand(pts, r, r, { seg: o.seg ?? 14, rs: o.rs ?? 6, closed: o.closed, out: o.out ?? (() => new THREE.Vector3(0.01, 1, 0.02)) }), col, { ao: 0, k: o.k });
/** A bow with two loops and two tails, lying on a lid at height y. */
function bow(m, y, s, col) {
  const out = () => new THREE.Vector3(0, 0, 1);
  for (const x of [-1, 1]) {
    m.add(strand([[0, y, 0], [x * s * 0.75, y + s * 0.62, 0.02], [x * s * 1.3, y + s * 0.4, 0], [x * s * 0.85, y + s * 0.05, -0.02], [0, y + s * 0.06, 0]], s * 0.06, s * 0.26, { seg: 14, rs: 6, out }), col, { ao: 0 });
    m.add(strand([[0, y + s * 0.08, 0], [x * s * 0.5, y + s * 0.12, s * 0.45], [x * s * 0.85, y + s * 0.02, s * 1.0]], (t) => s * (0.1 + t * 0.12), s * 0.035, { seg: 8, rs: 6 }), col, { ao: 0 });
  }
  m.add(G.sphere(s * 0.24, 10, 8), tint(col, 0.08), { y: y + s * 0.14, sy: 0.8, ao: 0 });
}
/** Two eyes with highlights and a small smile, facing +z: for things that are more alive than they should be. */
function face(m, g, y, z, s, { smile = true, gap = 1, ink = 0x2b2433 } = {}) {
  for (const x of [-1, 1]) { g.add(G.sphere(s, 10, 8), ink, { x: x * s * 1.7 * gap, y, z, sy: 1.25, sz: 0.5, ao: 0 }); g.add(G.sphere(s * 0.36, 6, 5), WHITE, { x: x * s * 1.7 * gap + s * 0.3, y: y + s * 0.5, z: z + s * 0.42, sz: 0.5, ao: 0 }); }
  if (smile) m.add(strand([[-s * 1.05, y - s * 0.95, z], [0, y - s * 1.7, z + s * 0.2], [s * 1.05, y - s * 0.95, z]], (t) => s * 0.2 * Math.min(1, 0.4 + sin(t * PI)), s * 0.14, { seg: 8, rs: 5, out: () => new THREE.Vector3(0, 0, 1) }), ink, { ao: 0 });
}

function tapedBox(B, w, h, card, tape, o = {}) {
  const m = B.matte, g = B.gloss, z = w / 2 + 0.004, flat = { ao: 0 };
  m.kind = KIND.card; m.id = o.seed ?? 0;
  m.add(soft(w, h - 0.006, w, 0.022, 0.007, o.seed ?? 0), card, { y: h / 2 - 0.003, ao: 0.34, top: tint(card, 0.05) });
  // the lid: two flaps that meet under the tape, and the short flaps' edges at the sides
  for (const s of [-1, 1]) m.add(G.box(w * 0.482, 0.012, w * 0.985, 0.005), tint(card, 0.06), { x: s * w * 0.247, y: h - 0.007, ao: 0, rz: s * -0.006 });
  m.add(G.hard(w * 0.018, 0.004, w * 0.97), tint(card, -0.45), { y: h - 0.006, ...flat });
  for (const s of [-1, 1]) m.add(G.hard(0.003, 0.004, w * 0.94), tint(card, -0.3), { x: s * (w / 2 + 0.0005), y: h - 0.024, ...flat });
  m.kind = 0;
  // shiny tape over the lid and down both ends, its ends torn
  g.add(G.box(w * 0.16, 0.006, w + 0.008, 0.002), tape, { y: h, ...flat });
  for (const s of [-1, 1]) { g.add(G.box(w * 0.16, h * 0.3, 0.005, 0.002), tape, { y: h - h * 0.15, z: s * (w / 2 + 0.004), ...flat }); for (let i = 0; i < 4; i++) g.add(G.cone(w * 0.021, 0.022, 3), tape, { x: (i - 1.5) * w * 0.04, y: h * 0.7 - 0.008, z: s * (w / 2 + 0.004), rx: PI, sz: 0.12, ...flat }); }
  // the address label: a name, a street, a bar code and a stamp
  const lw = Math.min(w * 0.4, 0.25), lh = Math.min(h * 0.44, 0.17), lx = -w * 0.5 + lw * 0.62, ly = h * 0.3;
  m.push({ x: lx, y: ly, z: z + 0.004, rz: o.tilt ?? 0.03 });
  m.add(G.box(lw, lh, 0.004, 0.0015), LABEL, flat);
  m.add(G.hard(lw * 0.96, lh * 0.16, 0.002), o.brand ?? RED, { y: lh * 0.38, z: 0.003, ...flat });
  for (let i = 0; i < 3; i++) m.add(G.hard(lw * (0.52 - i * 0.09), lh * 0.055, 0.002), INK, { x: -lw * (0.17 + i * 0.045), y: lh * (0.18 - i * 0.14), z: 0.003, ...flat });
  for (let i = 0; i < 11; i++) m.add(G.hard(lw * [0.02, 0.035, 0.014, 0.028][(i * 5) % 4], lh * 0.2, 0.002), INK, { x: lw * (-0.4 + i * 0.055), y: -lh * 0.33, z: 0.003, ...flat });
  m.add(G.hard(lw * 0.17, lh * 0.32, 0.002), o.stamp ?? 0x3f8fd0, { x: lw * 0.37, y: lh * 0.1, z: 0.003, ...flat }); m.add(G.hard(lw * 0.11, lh * 0.2, 0.002), 0xffe9b8, { x: lw * 0.37, y: lh * 0.1, z: 0.004, ...flat });
  m.pop();
  if (o.fragile) { // the glass that says "handle with care"
    m.push({ x: w * 0.27, y: h * 0.45, z: z + 0.003, rz: 0.1 });
    m.add(G.box(w * 0.3, w * 0.36, 0.004, 0.0015), RED, flat); m.add(G.hard(w * 0.25, w * 0.31, 0.002), WHITE, { z: 0.002, ...flat });
    m.add(G.cone(w * 0.075, w * 0.13, 10), RED, { y: w * 0.06, z: 0.004, rx: PI, sz: 0.06, ...flat }); m.add(G.hard(w * 0.018, w * 0.1, 0.002), RED, { y: -w * 0.05, z: 0.004, ...flat }); m.add(G.hard(w * 0.1, w * 0.02, 0.002), RED, { y: -w * 0.1, z: 0.004, ...flat });
    m.pop();
  }
  if (o.arrows) for (const s of [-1, 1]) for (const k of [-1, 1]) { // this way up
    const x = s * (w / 2 + 0.007), zz = k * w * 0.1 - w * 0.12;
    m.add(G.hard(0.002, h * 0.2, w * 0.045), INK, { x, y: h * 0.42, z: zz, ...flat }); m.add(G.cone(w * 0.07, w * 0.1, 4), INK, { x, y: h * 0.42 + h * 0.1 + w * 0.045, z: zz, sx: 0.03, ry: 0, ...flat });
    if (k > 0) m.add(G.hard(0.002, h * 0.022, w * 0.36), INK, { x, y: h * 0.28, z: -w * 0.12, ...flat });
  }
  if (o.string) { // tied up with string, a knot on top
    const c = 0xb8452f, r = 0.007, a = w / 2 + 0.012;
    for (const t of [0, PI / 2]) { m.push({ ry: t }); cord(m, [[a - 0.014, h + 0.004, 0.09], [a, h * 0.9, 0.09], [a + 0.002, h * 0.5, 0.09], [a, 0.03, 0.09], [a - 0.02, 0.004, 0.09]], r, c); cord(m, [[-a + 0.014, h + 0.004, 0.09], [-a, h * 0.9, 0.09], [-a - 0.002, h * 0.5, 0.09], [-a, 0.03, 0.09], [-a + 0.02, 0.004, 0.09]], r, c); m.add(G.cyl(r, r, a * 2 - 0.02, 6), c, { y: h + 0.006, z: 0.09, rz: PI / 2, ...flat }); m.pop(); }
    m.push({ x: 0.09, z: 0.09 }); bow(m, h + 0.004, 0.06, c); m.pop();
  }
}

const MODELS = {
  box_s: (B, p) => tapedBox(B, p.w, p.h, CARD_L, TAPE, { string: true, seed: 3, brand: 0x3e9c78, stamp: 0xd8643c }),
  box_m: (B, p) => tapedBox(B, p.w, p.h, CARD, 0x4f9ddb, { fragile: true, seed: 11, tilt: -0.04, brand: 0x3a6fb5, stamp: 0x8a5cc0 }),
  box_l: (B, p) => tapedBox(B, p.w, p.h, CARD_D, TAPE, { arrows: true, seed: 23 }),
  crate: (B, p) => {
    const m = B.matte, w = p.w, h = p.h; m.kind = KIND.planks;
    m.add(G.hard(w - 0.07, h - 0.06, w - 0.07), tint(WOOD_D, -0.45), { y: h / 2, ao: 0.4 });
    // three boards a side with gaps to look through, straw showing between them
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const y = 0.085 + i * ((h - 0.17) / 2), c = tint(WOOD, [-0.05, 0.06, -0.12][(i + (s + 1)) % 3]), hh = (h - 0.02) / 3 - 0.022;
      m.id = i * 7 + (s + 1) * 13;
      m.add(soft(w - 0.004, hh, 0.028, 0.007, 0.001, i, 1), c, { y, z: s * (w / 2 - 0.014), ao: 0.16, rz: (i - 1) * 0.006 });
      m.add(soft(0.028, hh, w - 0.004, 0.007, 0.001, i + 4, 1), tint(c, -0.04), { y, x: s * (w / 2 - 0.014), ao: 0.16 });
    }
    m.kind = KIND.boards;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      m.add(soft(0.07, h - 0.012, 0.022, 0.006, 0, 1, 1), tint(WOOD, 0.1), { x: sx * (w / 2 - 0.036), y: h / 2 - 0.004, z: sz * (w / 2 + 0.006), ao: 0.2 });
      m.add(soft(0.022, h - 0.012, 0.07, 0.006, 0, 2, 1), tint(WOOD, 0.05), { x: sx * (w / 2 + 0.006), y: h / 2 - 0.004, z: sz * (w / 2 - 0.036), ao: 0.2 });
      for (const y of [0.06, h / 2, h - 0.07]) B.metal.add(G.sphere(0.009, 6, 4), 0x8a8f9c, { x: sx * (w / 2 - 0.036), y, z: sz * (w / 2 + 0.018), sz: 0.5, ao: 0 });
    }
    for (let i = 0; i < 4; i++) { m.id = 40 + i * 9; m.add(soft((w - 0.02) / 4 - 0.01, 0.024, w + 0.012, 0.006, 0.001, i, 1), tint(WOOD, [0.12, 0.02, 0.09, -0.04][i]), { x: (i - 1.5) * ((w - 0.02) / 4), y: h - 0.012, ao: 0 }); }
    m.kind = 0;
    for (let i = 0; i < 7; i++) cord(m, [[-w * 0.36 + i * 0.07, h * 0.36, w / 2 - 0.03], [-w * 0.34 + i * 0.07, h * 0.33 + sin(i * 2.1) * 0.02, w / 2 + 0.006], [-w * 0.3 + i * 0.072, h * 0.29 + sin(i) * 0.02, w / 2 + 0.014]], 0.005, i % 2 ? 0xe6c46a : 0xd4a94a, { seg: 5, rs: 4 });
    // the stencil: an apple in a ring, burnt into the board
    m.add(G.torus(0.052, 0.006, 5, 20), 0x6d3f22, { y: h * 0.52, z: w / 2 + 0.001, sz: 0.3, ao: 0 }); m.add(G.sphere(0.025, 10, 6), 0x6d3f22, { y: h * 0.51, z: w / 2, sz: 0.12, ao: 0 }); m.add(G.box(0.02, 0.008, 0.003, 0.001), 0x6d3f22, { x: 0.012, y: h * 0.51 + 0.03, z: w / 2 + 0.002, rz: 0.5, ao: 0 });
  },
  mailbag: (B, p) => {
    const m = B.matte, r = p.w / 2, h = p.h, col = 0x5e7fb4;
    m.kind = KIND.cloth;
    m.add(ribbed("bag", (t, a) => { const k = t < 0.12 ? 0.62 + t * 2.9 : t < 0.5 ? 0.97 + 0.04 * sin(t * 6) : 1 - ((t - 0.5) / 0.5) ** 1.7 * 0.62; return r * k * (1 + (0.02 + 0.09 * Math.max(0, t - 0.45)) * sin(a * 9 + t * 3) + 0.03 * sin(a * 2 + 1)); }, (t) => h * 0.9 * t, 18, 54), col, { own: true, ao: 0.42, top: tint(col, 0.12) });
    m.add(ribbed("bagneck", (t, a) => r * (0.38 + 0.2 * t) * (1 + 0.1 * sin(a * 9)), (t) => h * (0.86 + 0.13 * t), 5, 72), tint(col, 0.1), { own: true, ao: 0.35 });
    m.kind = 0;
    cord(m, Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU; return [cos(a) * r * 0.42, h * 0.875 + sin(i * 2) * 0.003, sin(a) * r * 0.42]; }), 0.013, 0xe8d6ac, { closed: true, seg: 26 });
    cord(m, [[r * 0.4, h * 0.87, 0.06], [r * 0.62, h * 0.8, 0.1], [r * 0.72, h * 0.62, 0.13]], 0.009, 0xe8d6ac); m.add(G.sphere(0.018, 8, 6), 0xd9b36a, { x: r * 0.725, y: h * 0.6, z: 0.13, ao: 0 });
    // the post horn on its belly, and letters that look out
    m.add(G.torus(0.05, 0.011, 6, 20), GOLD, { y: h * 0.46, z: r * 0.985, sz: 0.5, ao: 0 }); m.add(G.cone(0.034, 0.075, 10), GOLD, { x: 0.075, y: h * 0.46 - 0.045, z: r * 0.97, rz: PI / 2 + 0.2, sz: 0.4, ao: 0 });
    [[0.05, 0.3, 0.35, WHITE, RED], [-0.06, -0.35, -0.3, 0xffe3b0, 0x3a6fb5], [0.0, 0.05, 0.9, 0xd8ecf5, 0x3e9c78]].forEach(([x, rz, ry, c, s], i) => {
      m.push({ x, y: h * 0.95, z: (i - 1) * 0.035, rz, ry }); m.add(G.box(0.15, 0.1, 0.006, 0.002), c, { ao: 0 }); m.add(G.hard(0.026, 0.03, 0.008), s, { x: 0.052, y: 0.026, ao: 0 }); m.pop(); });
  },
  pizza: (B, p) => {
    const m = B.matte, w = p.w, h = p.h / 3; m.kind = KIND.card;
    for (let i = 0; i < 3; i++) {
      const c = [0xf3ead8, 0xe9dcc2, 0xf7efe0][i]; m.push({ y: h * i, ry: (i - 1) * 0.1, x: (i - 1) * 0.012 }); m.id = i * 31;
      m.add(soft(w - 0.012, h - 0.012, w - 0.012, 0.007, 0.002, i), c, { y: h / 2 - 0.004, ao: 0.3 });
      m.add(soft(w, 0.02, w, 0.006, 0.006, i + 5), tint(c, 0.12), { y: h - 0.012, ao: 0 }); // the lid's edge
      m.add(G.box(w * 0.18, h * 0.5, 0.006, 0.002), tint(c, -0.06), { y: h * 0.62, z: w / 2 - 0.001, ao: 0 });
      for (const s of [-1, 1]) { m.add(G.cyl(0.011, 0.011, 0.004, 8), 0x5a4636, { x: s * w * 0.32, y: h * 0.45, z: w / 2 - 0.004, rx: PI / 2, ao: 0, k: 0 }); m.add(G.hard(w * 0.17, h * 0.13, 0.003), i % 2 ? 0x3e9c58 : RED, { x: s * w * 0.31, y: h * 0.72, z: w / 2 - 0.003, ao: 0, k: 0 }); }
      m.pop();
    }
    // printed on top: a slice with olives, tomatoes and dripping cheese
    m.kind = 0; m.push({ y: p.h + 0.001, ry: 0.1, x: 0.012 });
    const wedge = (r) => kc(`wedge${r}`, () => { const s = new THREE.Shape(); s.moveTo(0, -r); s.lineTo(r * 0.62, r * 0.55); s.quadraticCurveTo(0, r * 0.92, -r * 0.62, r * 0.55); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-PI / 2); return g; });
    m.add(G.cyl(w * 0.36, w * 0.36, 0.003, 32), RED, { ao: 0 }); m.add(G.cyl(w * 0.335, w * 0.335, 0.004, 32), 0xfff3d8, { ao: 0 });
    m.add(wedge(0.2), 0xc9853f, { y: 0.001, ao: 0, z: 0 }); m.add(wedge(0.172), 0xffce5c, { y: 0.0035, ao: 0, z: 0.012 });
    for (const [x, z] of [[-0.05, -0.05], [0.052, -0.045], [0.004, 0.03], [0.0, -0.085]]) m.add(G.cyl(0.026, 0.026, 0.004, 12), 0xd8432f, { x, y: 0.007, z, ao: 0 });
    for (const [x, z] of [[-0.012, -0.03], [0.028, 0.0], [-0.03, 0.012], [0.004, 0.085]]) m.add(G.torus(0.0095, 0.0045, 5, 10), 0x35352c, { x, y: 0.008, z, rx: PI / 2, ao: 0 });
    m.pop();
  },
  plant: (B, p) => {
    const m = B.matte, g = B.gloss, h = p.h, pot = 0xc9683c, green = 0x4aa862;
    m.add(G.lathe("saucer", [[0, 0], [0.86, 0], [1, 0.6], [0.94, 1], [0.8, 0.5], [0, 0.4]], 24), tint(pot, -0.12), { sx: 0.2, sz: 0.2, sy: 0.035, ao: 0 });
    m.add(G.lathe("pot2", [[0, 0.02], [0.68, 0.02], [0.72, 0.05], [0.94, 0.72], [1.06, 0.74], [1.1, 0.78], [1.1, 0.97], [1.06, 1], [0.94, 1], [0.9, 0.9], [0.9, 0.8]], 28), pot, { sx: 0.185, sz: 0.185, sy: 0.27, y: 0.01, ao: 0.35, k: KIND.plaster });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; m.add(G.cone(0.022, 0.034, 3), 0xf6dfb6, { x: sin(a) * 0.158, y: 0.12, z: cos(a) * 0.158, ry: a, rx: -0.32, sz: 0.1, ao: 0 }); }
    m.add(G.cyl(0.166, 0.166, 0.02, 20), 0x4a3324, { y: 0.258, ao: 0, k: KIND.rock }); for (let i = 0; i < 9; i++) m.add(G.lump(i % 3, 1, 0.2), [0xe8dfd0, 0xc9bfae, 0xd9a988][i % 3], { x: sin(i * 2.4) * (0.1 + 0.012 * (i % 4)), y: 0.27, z: cos(i * 2.4) * (0.1 + 0.012 * (i % 4)), s: 0.016 + 0.003 * (i % 3), ao: 0 });
    // a cactus with ribs, two arms, a flower and a good mood
    const y0 = 0.26, body = h - y0 - 0.035, R = 0.098, rib = (n) => (t, a) => Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)) * (0.9 + 0.12 * sin(t * PI)) * (1 + 0.085 * cos(a * n));
    m.add(ribbed("cactus", (t, a) => R * rib(9)(t, a), (t) => body * t, 18, 54), green, { y: y0, top: 0x7fd07f, ao: 0.25 });
    const arm = (s, y, len, up) => { m.add(strand([[s * R * 0.7, y, 0], [s * (R + 0.045), y + 0.005, 0.005], [s * (R + 0.085), y + 0.05, 0.005], [s * (R + len), y + up, 0]], (t) => 0.042 * Math.sqrt(1 - Math.max(0, (t - 0.8) / 0.2) ** 2 * 0.92), (t) => 0.042 * Math.sqrt(1 - Math.max(0, (t - 0.8) / 0.2) ** 2 * 0.92), { seg: 16, rs: 12, out: () => new THREE.Vector3(0, 0, 1) }), green, { top: 0x7fd07f, ao: 0.1 }); m.add(G.sphere(0.018, 8, 6), 0xff86b8, { x: s * (R + len), y: y + up + 0.006, ao: 0 }); };
    arm(1, y0 + body * 0.36, 0.088, 0.13); arm(-1, y0 + body * 0.25, 0.082, 0.1);
    for (let i = 0; i < 40; i++) { const a = ((i % 9) / 9) * TAU + (i > 17 ? 0 : 0), t = 0.1 + 0.8 * ((i * 0.37) % 1), r = R * rib(9)(t, a) + 0.003; if (Math.abs(sin(a)) < 0.5 && cos(a) > 0 && t > 0.42 && t < 0.72) continue; m.add(G.cone(0.0045, 0.018, 3), 0xfff3cf, { x: sin(a) * r, y: y0 + body * t, z: cos(a) * r, rx: PI / 2, ry: a, ao: 0 }); }
    face(m, g, y0 + body * 0.6, R * 0.985, 0.0155); for (const s of [-1, 1]) m.add(G.sphere(0.013, 8, 5), 0xf39a86, { x: s * 0.052, y: y0 + body * 0.6 - 0.024, z: R * 0.84, sz: 0.4, sy: 0.7, ao: 0 });
    ring(6, (c, s) => m.add(G.sphere(0.024, 8, 6), 0xff6fae, { x: c * 0.026, y: h - 0.032, z: s * 0.026, sy: 0.55, rz: -c * 0.6, rx: s * 0.6, ao: 0 })); m.add(G.sphere(0.015, 8, 6), 0xffd95a, { y: h - 0.022, ao: 0 });
  },
  melon: (B, p) => {
    const m = B.matte, g = B.gloss, r = p.w / 2, h = p.h;
    m.add(G.torus(r * 0.6, 0.03, 8, 24), 0xd9bf86, { y: 0.03, rx: PI / 2, ao: 0, k: KIND.thatch }); m.add(G.torus(r * 0.5, 0.022, 6, 24), 0xc9a968, { y: 0.045, rx: PI / 2, ao: 0, k: KIND.thatch });
    g.add(ribbed("melon2", (t, a) => sin(Math.acos(1 - 2 * t)) * (1 + 0.012 * cos(a * 10)) * (1 - 0.05 * Math.exp(-(((t - 1) * 14) ** 2))), (t) => -cos(Math.acos(1 - 2 * t)), 22, 80), 0x2f8a3c, {
      y: h / 2 + 0.012, sx: r, sz: r * 1.08, sy: h / 2 - 0.014, ao: 0.3,
      paint: (x, y, z) => { const a = Math.atan2(x, z), j = sin(y * 11 + sin(a * 5) * 1.4) * 0.16 + sin(y * 23 + a * 7) * 0.08, v = sin((a + j * 0.35) * 10); return v > 0.42 ? 0x1c5e2b : v > 0.2 ? 0x2c7d38 : v < -0.7 ? 0x9ed06a : 0x62b04e; } });
    cord(m, [[0, h - 0.012, 0], [0.012, h + 0.012, 0.004], [0.034, h + 0.02, 0.01], [0.03, h + 0.034, 0.02]], 0.0085, 0x7a6a3a);
    // a sticker, as fruit has
    m.push({ y: h * 0.56, ry: 0.35 }); m.add(G.sphere(1, 16, 8), 0xffd23f, { z: r * 1.035, sx: 0.045, sy: 0.034, sz: 0.008, ao: 0 }); m.add(G.sphere(1, 12, 6), RED, { z: r * 1.041, sx: 0.032, sy: 0.02, sz: 0.007, ao: 0 }); m.pop();
  },
  tank: (B, p) => {
    const m = B.matte, g = B.gloss, w = p.w, h = p.h, d = w * 0.72, frame = 0x2f3546;
    m.add(soft(w, 0.045, d, 0.012, 0), frame, { y: 0.0225, ao: 0 }); m.add(soft(w, 0.04, d, 0.012, 0), frame, { y: h - 0.02, ao: 0 }); g.add(G.box(w * 0.4, 0.012, d * 0.3, 0.004), 0xffe9a8, { y: h - 0.046, ao: 0 });
    m.add(G.box(w * 0.2, 0.004, 0.05, 0.002), 0x566080, { y: h, ao: 0 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.box(0.018, h - 0.05, 0.018, 0.005), frame, { x: sx * (w / 2 - 0.01), y: h / 2, z: sz * (d / 2 - 0.01), ao: 0 });
    m.add(G.box(w - 0.045, 0.05, d - 0.045, 0.012), 0xf0d9a0, { y: 0.068, ao: 0, k: KIND.plaster });
    for (let i = 0; i < 26; i++) m.add(G.lump(i % 4, 1, 0.15), [0xff9d6b, 0xf6efe2, 0x8fd0d8, 0xe7c46c][i % 4], { x: ((i * 0.377) % 1 - 0.5) * (w - 0.1), y: 0.094, z: ((i * 0.619) % 1 - 0.5) * (d - 0.1), s: 0.013 + (i % 3) * 0.004, ao: 0 });
    // weeds that sway, a little castle, bubbles
    for (let i = 0; i < 7; i++) { const x = -w * 0.36 + (i % 4) * 0.03 + (i > 4 ? w * 0.62 : 0), z = -d * 0.2 + (i * 0.37 % 1) * d * 0.3, L = 0.13 + (i % 3) * 0.05; m.add(strand([[0, 0, 0], [0.015, L * 0.33, 0.006], [-0.012, L * 0.66, 0], [0.012, L, 0.008]], (t) => 0.014 * (1 - t * 0.8), 0.003, { seg: 9, rs: 5, out: () => new THREE.Vector3(0, 0, 1) }), i % 2 ? 0x3aa868 : 0x5cc46e, { x, y: 0.09, z, ry: i, ao: 0.4, sway: (a, y) => y * 0.12 }); }
    m.push({ x: w * 0.27, y: 0.09, z: -d * 0.1 }); m.add(G.cyl(0.045, 0.052, 0.1, 12), 0xd8a7b8, { y: 0.05, ao: 0.2, k: KIND.plaster }); ring(6, (c, s) => m.add(G.box(0.018, 0.02, 0.018, 0.004), 0xe4b8c6, { x: c * 0.038, y: 0.108, z: s * 0.038, ao: 0 })); m.add(G.sphere(0.016, 8, 6), 0x3d2f45, { y: 0.03, z: 0.044, sy: 1.6, sz: 0.4, ao: 0 }); m.pop();
    for (const [x, y, s] of [[0.2, 0.2, 0.008], [0.215, 0.27, 0.011], [0.19, 0.34, 0.007], [-0.12, 0.36, 0.009]]) g.add(G.sphere(s, 8, 6), 0xf2fbff, { x, y, z: 0.05, ao: 0 });
    // the goldfish, with veils for fins
    for (const b of [m, g]) b.push({ x: 0.02, y: h * 0.5, z: d * 0.14, ry: 0.35 });
    g.add(kc("goldfish", () => { const s = new THREE.SphereGeometry(1, 20, 14), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), k = x < 0 ? 1 - 0.62 * x * x : 1 - 0.1 * x * x; q.setXYZ(i, x < 0 ? x * 1.18 : x, q.getY(i) * k, q.getZ(i) * k); } s.computeVertexNormals(); return s; }), 0xff8a2e, { x: 0, sx: 0.082, sy: 0.056, sz: 0.036, ao: 0, paint: (x, y) => (y < -0.45 ? 0xffd08a : x > 0.62 ? 0xffa04a : 0xf8741f) });
    for (const s of [-1, 1]) m.add(strand([[-0.07, 0, 0], [-0.115, s * 0.022, 0.004], [-0.17, s * 0.05, -0.006]], (t) => 0.008 + 0.03 * t, 0.0025, { seg: 8, rs: 6, out: () => new THREE.Vector3(0, 0, 1) }), 0xffa64a, { ao: 0, sway: (x) => (-x - 0.06) * 0.12 });
    m.add(strand([[-0.03, 0.045, 0], [-0.045, 0.075, 0], [-0.075, 0.09, 0]], (t) => 0.026 * (1 - t * 0.7), 0.0025, { seg: 7, rs: 6, out: () => new THREE.Vector3(0, 0, 1) }), 0xffa64a, { ao: 0 });
    for (const s of [-1, 1]) { m.add(strand([[0.012, -0.022, s * 0.028], [-0.012, -0.042, s * 0.05], [-0.03, -0.045, s * 0.056]], (t) => 0.016 * (1 - t * 0.5), 0.002, { seg: 6, rs: 6 }), 0xffb566, { ao: 0 }); g.add(G.sphere(0.0135, 10, 8), WHITE, { x: 0.052, y: 0.014, z: s * 0.024, ao: 0 }); g.add(G.sphere(0.008, 8, 6), 0x1c1a26, { x: 0.058, y: 0.015, z: s * 0.0315, ao: 0 }); }
    m.pop(); g.pop();
    B.glass.add(G.box(w - 0.024, (h - 0.1) * 0.86, d - 0.024, 0.008), 0x4fc0ea, { y: 0.05 + (h - 0.1) * 0.43, ao: 0.1, sz: 0.3, z: -d * 0.3 });
    B.glass.add(G.box(w - 0.006, h - 0.07, d - 0.006, 0.008), 0xe6f8ff, { y: h / 2, ao: 0 });
  },
  gnome: (B, p) => {
    const m = B.matte, g = B.gloss, h = p.h, blue = 0x3f7fce, skin = 0xf0b896, white = 0xf7f3ea;
    for (const s of [-1, 1]) { g.add(G.sphere(1, 12, 8), 0x5a3a28, { x: s * 0.075, y: 0.042, z: 0.045, sx: 0.06, sy: 0.044, sz: 0.095, ao: 0.2 }); m.add(G.cyl(0.05, 0.055, 0.07, 12), 0x7a5236, { x: s * 0.07, y: 0.085, z: 0.0, ao: 0.2 }); }
    m.add(G.lathe("gnomecoat", [[0, 0.06], [0.9, 0.0], [1.02, 0.05], [1.0, 0.3], [0.86, 0.62], [0.62, 0.92], [0.4, 1.0], [0, 1]], 24), blue, { y: 0.09, sx: 0.158, sz: 0.142, sy: 0.24, ao: 0.35, k: KIND.cloth });
    g.add(G.torus(0.149, 0.016, 8, 26), 0x6b4128, { y: 0.17, rx: PI / 2, sy: 0.9, ao: 0 }); B.metal.add(G.box(0.05, 0.042, 0.014, 0.006), GOLD, { y: 0.17, z: 0.146, ao: 0 });
    m.add(G.sphere(0.093, 18, 12), skin, { y: 0.352, ao: 0, k: KIND.skin }); for (const s of [-1, 1]) m.add(G.sphere(0.022, 8, 6), skin, { x: s * 0.095, y: 0.345, sz: 0.6, ao: 0, k: KIND.skin });
    // beard and moustache in locks
    for (let i = -4; i <= 4; i++) { const x = i * 0.021, L = 0.17 - Math.abs(i) * 0.017; m.add(strand([[x * 0.92, 0.336, 0.078 - Math.abs(i) * 0.005], [x * 1.15, 0.29, 0.112 - Math.abs(i) * 0.006], [x * 0.95, 0.336 - L * 0.7, 0.148 - Math.abs(i) * 0.009], [x * 0.35, 0.336 - L, 0.15]], (t) => 0.021 * (1 - t * 0.75), 0.013, { seg: 10, rs: 7, out: () => new THREE.Vector3(0, 0.2, 1) }), i % 2 ? white : 0xeae4d6, { ao: 0, k: KIND.hair }); }
    for (const s of [-1, 1]) { m.add(strand([[s * 0.004, 0.335, 0.108], [s * 0.04, 0.328, 0.112], [s * 0.075, 0.335, 0.09], [s * 0.086, 0.352, 0.076]], (t) => 0.017 * (1 - t * 0.7), 0.014, { seg: 9, rs: 7, out: () => new THREE.Vector3(0, 0, 1) }), white, { ao: 0, k: KIND.hair }); m.add(strand([[s * 0.018, 0.396, 0.085], [s * 0.04, 0.403, 0.081], [s * 0.06, 0.392, 0.068]], 0.0085, 0.007, { seg: 6, rs: 6, out: () => new THREE.Vector3(0, 0, 1) }), white, { ao: 0 }); g.add(G.sphere(0.0115, 10, 8), 0x26303f, { x: s * 0.034, y: 0.374, z: 0.0835, sz: 0.6, ao: 0 }); g.add(G.sphere(0.004, 6, 4), WHITE, { x: s * 0.034 + 0.004, y: 0.379, z: 0.0905, ao: 0 }); m.add(G.sphere(0.02, 8, 6), 0xe8866c, { x: s * 0.056, y: 0.35, z: 0.066, sz: 0.4, ao: 0 }); }
    m.add(G.sphere(0.026, 12, 8), 0xe59078, { y: 0.352, z: 0.104, ao: 0, k: KIND.skin });
    // the hat, bent at the tip
    const top = h - 0.02; m.add(strand([[0, 0.385, -0.002], [0, 0.43, -0.004], [0.004, 0.5, -0.008], [0.018, top - 0.05, -0.014], [0.05, top, -0.012]], (t) => (0.106 * (1 - t) ** 0.85 + 0.011) * Math.sqrt(1 - t ** 9), (t) => (0.106 * (1 - t) ** 0.85 + 0.011) * Math.sqrt(1 - t ** 9), { seg: 18, rs: 18, out: () => new THREE.Vector3(0, 0, 1) }), RED, { ao: 0.28, k: KIND.cloth }); m.add(G.torus(0.101, 0.014, 8, 26), tint(RED, -0.12), { y: 0.396, rx: PI / 2, ao: 0, k: KIND.cloth });
    // arms: one waves, one holds a lantern
    m.add(strand([[0.1, 0.285, 0.01], [0.155, 0.25, 0.05], [0.165, 0.27, 0.115]], 0.034, 0.032, { seg: 9, rs: 10 }), blue, { ao: 0, k: KIND.cloth }); m.add(G.sphere(0.03, 10, 8), 0xd8a34a, { x: 0.166, y: 0.278, z: 0.135, ao: 0 });
    m.add(strand([[-0.1, 0.285, 0.01], [-0.165, 0.27, 0.03], [-0.2, 0.345, 0.045]], 0.034, 0.032, { seg: 9, rs: 10 }), blue, { ao: 0, k: KIND.cloth }); m.add(G.sphere(0.03, 10, 8), 0xd8a34a, { x: -0.204, y: 0.37, z: 0.048, ao: 0 });
    cord(m, [[0.166, 0.278, 0.15], [0.166, 0.262, 0.168], [0.166, 0.24, 0.17]], 0.004, 0x333844, { seg: 5, rs: 5 }); m.add(G.cyl(0.026, 0.03, 0.01, 8), 0x333844, { x: 0.166, y: 0.236, z: 0.17, ao: 0 }); B.glow.add(G.cyl(0.02, 0.022, 0.04, 8), 0xffd27a, { x: 0.166, y: 0.212, z: 0.17 }); m.add(G.cyl(0.028, 0.028, 0.008, 8), 0x333844, { x: 0.166, y: 0.19, z: 0.17, ao: 0 });
  },
  tv: (B, p) => {
    const m = B.matte, g = B.gloss, w = p.w, h = p.h - 0.1, d = w * 0.78, y0 = 0.06, wood = 0xa9642f, cx = -w * 0.115, cy = y0 + h / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { m.add(G.cyl(0.019, 0.011, 0.066, 10), 0x5e3a20, { x: sx * w * 0.37, y: 0.034, z: sz * d * 0.36, rz: sx * 0.12, ao: 0 }); B.metal.add(G.cyl(0.0125, 0.011, 0.014, 10), GOLD, { x: sx * w * 0.375, y: 0.008, z: sz * d * 0.36, ao: 0 }); }
    m.add(soft(w, h, d, 0.045, 0.006, 2), wood, { y: cy, ao: 0.32, top: tint(wood, 0.08), k: KIND.wood });
    m.add(soft(w * 0.93, h * 0.88, 0.02, 0.009, 0.001, 1), 0xefe1c2, { y: cy, z: d / 2 - 0.001, ao: 0 });
    m.add(soft(w * 0.655, h * 0.79, 0.03, 0.014, 0, 1), 0x3d2c22, { x: cx, y: cy, z: d / 2 + 0.004, ao: 0 });
    // the screen shows a test card, a little curved
    const sw = w * 0.57, sh = h * 0.67, bars = [0xf6f4ea, 0xf2d94e, 0x55d0d8, 0x55c860, 0xd866c8, 0xe0503e, 0x3e62d8];
    B.glow.add(kc(`screen${w}`, () => { const q = new THREE.PlaneGeometry(sw, sh, 28, 16), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / (sw / 2), y = a.getY(i) / (sh / 2), r = 1 - 0.035 * (x * x * y * y); a.setXYZ(i, a.getX(i) * r, a.getY(i) * r, 0.016 * (1 - x * x) * (1 - y * y) + 0.004); } q.computeVertexNormals(); return q; }), 0xffffff, { x: cx, y: cy, z: d / 2 + 0.018, flat: true, ao: 0, paint: (x, y) => { const u = x / sw + 0.5, v = y / sh + 0.5; if (v > 0.3) return tint(bars[Math.min(6, Math.floor(u * 7))], -0.28); if (v > 0.18) return tint(bars[6 - Math.min(6, Math.floor(u * 7))], -0.5); return [0x20242e, 0x5a6070, 0xb8bcc6, 0x20242e][Math.min(3, Math.floor(u * 4))]; } });
    for (const [y, r] of [[0.74, 0.033], [0.53, 0.026]]) { B.metal.add(G.cyl(r * 1.25, r * 1.3, 0.012, 20), GOLD, { x: w * 0.345, y: y0 + h * y, z: d / 2 + 0.012, rx: PI / 2, ao: 0 }); g.add(G.cyl(r * 0.85, r, 0.03, 16), 0x3a2a22, { x: w * 0.345, y: y0 + h * y, z: d / 2 + 0.028, rx: PI / 2, ao: 0 }); m.add(G.hard(0.005, r * 0.8, 0.003), WHITE, { x: w * 0.345, y: y0 + h * y + r * 0.3, z: d / 2 + 0.044, ao: 0 }); }
    m.add(G.box(w * 0.17, h * 0.27, 0.008, 0.003), 0x8a6a48, { x: w * 0.345, y: y0 + h * 0.25, z: d / 2 + 0.011, ao: 0, k: KIND.cloth }); for (let i = 0; i < 6; i++) B.metal.add(G.box(w * 0.17, 0.0045, 0.007, 0.002), GOLD, { x: w * 0.345, y: y0 + h * (0.14 + i * 0.045), z: d / 2 + 0.016, ao: 0 });
    // the aerial folds flat so the next parcel can sit on top
    g.add(G.sphere(0.034, 12, 8), 0x2f2a33, { y: p.h - 0.045, sy: 0.7, ao: 0 });
    for (const s of [-1, 1]) { B.metal.add(G.cyl(0.0035, 0.005, 0.26, 6), 0xd4d9e2, { x: s * 0.13, y: p.h - 0.022, z: -0.02 * s, rz: -s * (PI / 2 - 0.09), ry: s * 0.15, ao: 0 }); g.add(G.sphere(0.009, 8, 6), RED, { x: s * 0.257, y: p.h - 0.01, z: -0.06 * s * s, ao: 0 }); }
  },
  cat: (B, p) => {
    const m = B.matte, g = B.gloss, w = p.w, h = p.h, d = w * 0.82, shell = 0xa58be6, dark = 0x7a62c4, fur = 0xeb9a4c, z = d / 2;
    m.add(soft(w, h * 0.42, d, 0.06, 0.012, 1), shell, { y: h * 0.22, ao: 0.35 }); m.add(soft(w * 0.97, h * 0.46, d * 0.97, 0.08, 0.016, 2), tint(shell, 0.16), { y: h * 0.655, ao: 0.1 });
    m.add(soft(w * 1.03, 0.03, d * 1.03, 0.014, 0, 0, 1), dark, { y: h * 0.43, ao: 0 }); for (const s of [-1, 1]) { g.add(G.box(0.05, 0.07, 0.022, 0.008), 0xffd76a, { x: s * w * 0.41, y: h * 0.45, z: z * 1.02, ao: 0 }); for (let i = 0; i < 4; i++) m.add(G.box(0.012, h * 0.17, 0.022, 0.006), 0x4b3b80, { x: s * (w * 0.485), y: h * 0.67, z: (i - 1.5) * 0.065, ao: 0 }); }
    cord(m, [[-w * 0.2, h * 0.86, 0], [-w * 0.17, h * 0.955, 0], [0, h * 0.968, 0], [w * 0.17, h * 0.955, 0], [w * 0.2, h * 0.86, 0]], 0.017, dark, { rs: 8, seg: 18 });
    // the doorway, dark inside, and the passenger with their paws on the sill
    m.add(G.cyl(h * 0.33, h * 0.33, 0.03, 28), 0x1d1830, { y: h * 0.44, z: z - 0.004, rx: PI / 2, sx: 1.22, ao: 0 }); m.add(G.torus(h * 0.33, 0.017, 8, 32), dark, { y: h * 0.44, z: z + 0.012, sx: 1.22, ao: 0 });
    for (const b of [m, g, B.glow]) b.push({ y: h * 0.42, z: z - 0.018 });
    m.add(G.sphere(1, 20, 14), fur, { sx: 0.112, sy: 0.092, sz: 0.066, ao: 0, paint: (x, y) => (y > 0.35 && Math.abs(Math.abs(x) % 0.34 - 0.17) < 0.06 ? 0xb8642a : y < -0.35 ? 0xf6c48a : fur) });
    for (const s of [-1, 1]) {
      m.add(G.cone(0.036, 0.062, 4), fur, { x: s * 0.066, y: 0.088, z: 0.0, rz: -s * 0.3, sz: 0.55, ao: 0 }); m.add(G.cone(0.021, 0.038, 4), 0xf0a0a0, { x: s * 0.0655, y: 0.085, z: 0.014, rz: -s * 0.3, sz: 0.4, ao: 0 });
      m.add(G.sphere(0.029, 12, 8), 0xfbe6cb, { x: s * 0.021, y: -0.032, z: 0.055, sy: 0.75, sz: 0.7, ao: 0 });
      B.glow.add(G.sphere(0.0235, 14, 10), 0xc4e86a, { x: s * 0.043, y: 0.014, z: 0.0505, sz: 0.5, sy: 1.02, ao: 0 }); g.add(G.sphere(0.012, 10, 8), 0x15131c, { x: s * 0.043, y: 0.014, z: 0.0578, sx: 0.62, sy: 1.35, sz: 0.5, ao: 0 }); g.add(G.sphere(0.0045, 6, 5), WHITE, { x: s * 0.043 + 0.006, y: 0.023, z: 0.063, ao: 0 });
      for (const k of [-1, 0, 1]) cord(m, [[s * 0.03, -0.03 + k * 0.006, 0.07], [s * 0.075, -0.026 + k * 0.016, 0.076], [s * 0.12, -0.03 + k * 0.026, 0.066]], 0.0013, WHITE, { seg: 5, rs: 4 });
      m.add(G.sphere(1, 12, 8), 0xfbe6cb, { x: s * 0.058, y: -0.108, z: 0.055, sx: 0.028, sy: 0.022, sz: 0.036, ao: 0 });
    }
    g.add(G.sphere(0.009, 8, 6), 0xe8788a, { y: -0.018, z: 0.074, sy: 0.7, ao: 0 });
    for (const b of [m, g, B.glow]) b.pop();
    for (const i of [-2, -1, 1, 2]) B.metal.add(G.cyl(0.0055, 0.0055, h * (Math.abs(i) === 2 ? 0.44 : 0.62), 8), 0xe4e6f0, { x: i * w * 0.105, y: h * 0.44, z: z + 0.052 - Math.abs(i) * 0.006, ao: 0 });
    // the name plate: a fish
    m.add(G.sphere(1, 12, 8), 0xffd76a, { y: h * 0.13, z: z + 0.012, sx: 0.034, sy: 0.018, sz: 0.006, ao: 0 }); m.add(G.cone(0.018, 0.026, 3), 0xffd76a, { x: -0.042, y: h * 0.13, z: z + 0.012, rz: -PI / 2, sz: 0.25, ao: 0 });
  },
  cake: (B, p) => {
    const m = B.matte, g = B.gloss, cream = 0xfff1dc, pink = 0xf98fb8;
    m.add(G.cyl(0.31, 0.3, 0.018, 36), 0xf4ead6, { y: 0.009, ao: 0 }); ring(22, (c, s) => m.add(G.sphere(0.022, 8, 5), 0xffffff, { x: c * 0.305, y: 0.012, z: s * 0.305, sy: 0.35, ao: 0 }));
    const tiers = [[0.265, 0.235, 0.018, cream], [0.195, 0.2, 0.253, 0xffd7e2], [0.13, 0.17, 0.453, cream]];
    tiers.forEach(([r, h, y, c], k) => {
      m.add(G.lathe(`tier${r}`, [[0, 0], [r, 0], [r, h * 0.86], [r * 0.985, h * 0.96], [r * 0.94, h], [0, h]], 36), c, { y, ao: 0.2 });
      // icing that ran over the edge, a rope of cream at the foot
      const n = Math.round(r * 62); ring(n, (cx, s, i) => { const L = h * (0.2 + 0.2 * ((i * 0.618) % 1)); g.add(G.cyl(r * 0.075 + 0.003, r * 0.06 + 0.004, L, 8), k === 1 ? 0xfff6ea : pink, { x: cx * r * 0.985, y: y + h - L / 2, z: s * r * 0.985, ao: 0 }); g.add(G.sphere(r * 0.06 + 0.005, 8, 6), k === 1 ? 0xfff6ea : pink, { x: cx * r * 0.985, y: y + h - L, z: s * r * 0.985, ao: 0 }); });
      g.add(G.lathe(`ice${r}`, [[0, 0], [r * 1.035, -0.004], [r * 1.045, 0.006], [r * 1.0, 0.015], [0, 0.016]], 36), k === 1 ? 0xfff6ea : pink, { y: y + h - 0.004, ao: 0 });
      ring(Math.round(r * 74), (cx, s) => m.add(G.sphere(0.0155, 7, 5), k === 1 ? pink : 0xfffaf0, { x: cx * (r + 0.004), y: y + 0.014, z: s * (r + 0.004), ao: 0 }));
      if (k < 2) ring(k ? 6 : 8, (cx, s) => { const R = (r + tiers[k + 1][0]) / 2; m.add(G.lathe("dollop", [[0, 0], [1, 0], [0.92, 0.3], [0.5, 0.75], [0, 1]], 9), 0xfffaf0, { x: cx * R, y: y + h + 0.008, z: s * R, sx: 0.022, sz: 0.022, sy: 0.026, ao: 0 }); g.add(G.sphere(0.0145, 10, 8), 0xd8213c, { x: cx * R, y: y + h + 0.04, z: s * R, ao: 0 }); }, k * 0.4);
    });
    // roses down one side
    for (const [a, y, r, s, c] of [[0.5, 0.31, 0.2, 1, 0xf0476a], [0.75, 0.285, 0.235, 0.8, 0xffb23e], [0.28, 0.275, 0.24, 0.75, 0xfff0f4], [0.95, 0.5, 0.135, 0.75, 0xf0476a], [0.62, 0.47, 0.18, 0.7, 0xffb23e]]) { const x = sin(a) * r, z = cos(a) * r; for (let i = 0; i < 6; i++) m.add(G.sphere(0.022 * s, 8, 6), tint(c, i * 0.045), { x: x + cos(i * 2.1) * 0.014 * s, y: y + 0.01 + i * 0.003, z: z + sin(i * 2.1) * 0.014 * s, sy: 0.75, ao: 0 }); m.add(G.sphere(0.013 * s, 8, 6), tint(c, -0.1), { x, y: y + 0.032 * s, z, ao: 0 }); for (const q of [-1, 1]) m.add(G.sphere(0.02 * s, 7, 5), 0x5da858, { x: x + q * 0.032 * s, y, z: z + 0.012, sy: 0.35, ry: q, ao: 0 }); }
    // the couple on top
    const ty = 0.637; m.add(G.lathe("dress", [[0, 0], [1, 0], [0.82, 0.25], [0.36, 0.7], [0.3, 1]], 16), WHITE, { x: -0.036, y: ty, sx: 0.042, sz: 0.042, sy: 0.105, ao: 0.15 }); m.add(G.sphere(0.024, 12, 8), 0xf0c09a, { x: -0.036, y: ty + 0.128, ao: 0 }); m.add(G.sphere(0.0265, 12, 8), 0x6b3a20, { x: -0.036, y: ty + 0.133, z: -0.006, ao: 0 }); m.add(G.cone(0.035, 0.1, 10), 0xffffff, { x: -0.036, y: ty + 0.1, z: -0.024, rx: 0.2, sz: 0.5, ao: 0 });
    m.add(G.cyl(0.022, 0.026, 0.108, 12), 0x2b2b3a, { x: 0.036, y: ty + 0.054, ao: 0 }); m.add(G.box(0.014, 0.03, 0.006, 0.002), WHITE, { x: 0.036, y: ty + 0.09, z: 0.02, ao: 0 }); m.add(G.sphere(0.024, 12, 8), 0x9a6238, { x: 0.036, y: ty + 0.13, ao: 0 }); m.add(G.cyl(0.018, 0.018, 0.034, 12), 0x2b2b3a, { x: 0.036, y: ty + 0.166, ao: 0 }); m.add(G.cyl(0.028, 0.028, 0.005, 14), 0x2b2b3a, { x: 0.036, y: ty + 0.15, ao: 0 });
    m.add(G.sphere(0.009, 8, 6), RED, { x: -0.0045, y: ty + 0.185, ao: 0 }); m.add(G.sphere(0.009, 8, 6), RED, { x: 0.0065, y: ty + 0.185, ao: 0 }); m.add(G.cone(0.0125, 0.019, 8), RED, { x: 0.001, y: ty + 0.172, rx: PI, sz: 0.7, ao: 0 });
  },
  balloons: (B, p) => {
    const m = B.matte, g = B.gloss, w = p.w, h = p.h, pink = 0xf27fb0, sun = 0xffd75a;
    m.add(soft(w * 0.95, h * 0.8, w * 0.95, 0.018, 0.005, 4), pink, { y: h * 0.4, ao: 0.32, k: KIND.card }); m.add(soft(w, h * 0.2, w, 0.018, 0.003, 5), tint(pink, 0.1), { y: h * 0.86, ao: 0, k: KIND.card });
    for (let i = 0; i < 20; i++) for (const s of [0, PI / 2, PI, -PI / 2]) if ((i * 7 + Math.round(s)) % 3) m.add(G.cyl(0.012, 0.012, 0.003, 8), 0xfff2f6, { x: cos(s) * (((i * 0.37) % 1) - 0.5) * w * 0.8 + sin(s) * (w * 0.476 + 0.004), y: h * (0.08 + 0.6 * ((i * 0.61) % 1)), z: -sin(s) * (((i * 0.37) % 1) - 0.5) * w * 0.8 + cos(s) * (w * 0.476 + 0.004), ry: s, rx: PI / 2, ao: 0 });
    g.add(G.box(w * 0.99, h * 0.8, w * 0.14, 0.006), sun, { y: h * 0.4, ao: 0 }); g.add(G.box(w * 0.14, h * 0.8, w * 0.99, 0.006), sun, { y: h * 0.4, ao: 0 }); g.add(G.box(w + 0.014, h * 0.205, w * 0.14, 0.006), sun, { y: h * 0.862, ao: 0 }); g.add(G.box(w * 0.14, h * 0.205, w + 0.014, 0.006), sun, { y: h * 0.862, ao: 0 });
    [RED, 0x3fa0e0, sun, 0x4fc48a].forEach((c, i) => {
      const a = (i / 4) * TAU + 0.6, R = 0.52 + (i % 2) * 0.2, bx = cos(a) * R, bz = sin(a) * R * 0.8 - 0.05, by = h + 0.62 + ((i * 3) % 4) * 0.13;
      cord(m, [[cos(a) * w * 0.12, h * 0.98, sin(a) * w * 0.12], [bx * 0.45, h + 0.2, bz * 0.5], [bx * 0.9, by - 0.36, bz * 0.9], [bx, by - 0.24, bz]], 0.0045, 0xfaf3e4, { seg: 14, rs: 5 });
      g.add(G.lathe("balloon", [[0, -1.22], [0.12, -1.17], [0.42, -0.9], [0.78, -0.42], [0.98, 0.08], [0.95, 0.45], [0.72, 0.78], [0.38, 0.96], [0, 1.02]], 24), c, { x: bx, y: by, z: bz, s: 0.19, ao: 0.12, top: tint(c, 0.12) });
      g.add(G.cone(0.024, 0.032, 8), tint(c, -0.1), { x: bx, y: by - 0.238, z: bz, ao: 0 });
      g.add(G.sphere(0.03, 10, 6), tint(c, 0.75), { x: bx - 0.075, y: by + 0.1, z: bz + 0.135, sx: 0.8, sy: 1.3, sz: 0.25, ry: -0.45, rx: -0.5, ao: 0 });
    });
  },
  tuba: (B, p) => {
    const b = B.metal, brass = 0xf0b63e, h = p.h, m = B.matte; b.kind = KIND.gold; const out = () => new THREE.Vector3(0, 0, 1), pipe = (pts, r, seg = 26, c = brass) => b.add(strand(pts, r, r, { seg, rs: 12, out }), c, { ao: 0 });
    m.add(soft(0.42, 0.04, 0.34, 0.015, 0, 1), 0x7d2f3a, { y: 0.02, ao: 0, k: KIND.cloth });
    b.add(G.lathe("tubabell2", [[0.052, 0], [0.056, 0.3], [0.07, 0.52], [0.1, 0.7], [0.15, 0.84], [0.215, 0.94], [0.272, 0.985], [0.286, 0.992], [0.288, 1], [0.268, 0.996], [0.205, 0.95], [0.135, 0.84], [0.08, 0.66], [0.04, 0.45]], 36), brass, { x: 0.05, y: h * 0.26, sy: h * 0.74, ao: 0.12 });
    pipe([[0.05, h * 0.27, 0], [0.05, h * 0.16, 0], [0.01, 0.075, 0], [-0.07, 0.06, 0], [-0.14, 0.09, 0], [-0.165, 0.18, 0], [-0.165, h * 0.5, 0], [-0.14, h * 0.58, 0], [-0.09, h * 0.56, 0], [-0.075, h * 0.46, 0], [-0.075, 0.2, 0.02]], 0.046, 44);
    pipe([[-0.075, 0.2, 0.05], [-0.06, 0.13, 0.055], [0.0, 0.115, 0.06], [0.03, 0.17, 0.06], [0.03, 0.34, 0.055]], 0.021, 20, tint(brass, 0.12)); pipe([[-0.03, 0.34, 0.075], [-0.03, 0.19, 0.08], [0.005, 0.155, 0.08], [0.1, 0.17, 0.08], [0.11, 0.25, 0.07]], 0.016, 20, tint(brass, 0.12));
    for (let i = 0; i < 3; i++) { const x = -0.045 + i * 0.05; b.add(G.cyl(0.021, 0.021, 0.17, 14), tint(brass, 0.2), { x, y: 0.34, z: 0.095, ao: 0 }); b.add(G.cyl(0.0235, 0.0235, 0.012, 14), 0xe9eef6, { x, y: 0.43, z: 0.095, ao: 0 }); b.add(G.cyl(0.0235, 0.0235, 0.012, 14), 0xe9eef6, { x, y: 0.25, z: 0.095, ao: 0 }); b.add(G.cyl(0.005, 0.005, 0.03 + (i === 1 ? 0 : 0.012), 6), 0xe9eef6, { x, y: 0.448, z: 0.095, ao: 0 }); B.gloss.add(G.cyl(0.0165, 0.0165, 0.009, 12), WHITE, { x, y: 0.463 + (i === 1 ? 0 : 0.008), z: 0.095, ao: 0 }); }
    pipe([[-0.165, h * 0.5, 0.0], [-0.19, h * 0.6, 0.03], [-0.17, h * 0.68, 0.09], [-0.12, h * 0.7, 0.13]], 0.014, 14, tint(brass, 0.1)); b.add(G.cone(0.028, 0.045, 14), 0xe9eef6, { x: -0.098, y: h * 0.706, z: 0.142, rz: 1.4, ry: -0.5, ao: 0 });
  },
  jelly: (B, p) => {
    const m = B.matte, g = B.gloss, H = p.h - 0.045, red = 0xf03a5c;
    m.add(G.lathe("plate", [[0, 0.2], [0.55, 0.2], [0.6, 0], [0.66, 0], [0.7, 0.3], [0.98, 0.8], [1, 1], [0.95, 0.95], [0.66, 0.5], [0, 0.45]], 36), 0xf6f8fb, { sx: 0.28, sz: 0.28, sy: 0.05, ao: 0 }); m.add(G.torus(0.268, 0.004, 5, 40), 0x4f8fd0, { y: 0.047, rx: PI / 2, ao: 0 });
    g.add(ribbed("jelly2", (t, a) => { const top = t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1; const step = t < 0.4 ? 1 : 0.8; return (0.225 - 0.045 * t) * step * (1 + 0.075 * Math.abs(sin(a * 6)) - 0.05) * top * (t < 0.05 ? 0.96 + t : 1); }, (t) => H * (t > 0.86 ? 0.86 + 0.14 * sin(((t - 0.86) / 0.14) * PI / 2) : t), 30, 72), red, { y: 0.03, ao: 0.12, top: 0xff8a98 });
    for (const [r, y, n, s] of [[0.232, 0.045, 14, 0.026], [0, H + 0.018, 1, 0.045]]) ring(n, (c, q) => m.add(G.lathe("dollop", [[0, 0], [1, 0], [0.92, 0.3], [0.5, 0.75], [0, 1]], 9), 0xfffaf0, { x: c * r, y: y - 0.012, z: q * r, sx: s, sz: s, sy: s * 0.95, ao: 0 }));
    g.add(G.sphere(0.0215, 12, 8), 0xc8142e, { y: p.h - 0.004, ao: 0 }); cord(m, [[0, p.h + 0.01, 0], [0.008, p.h + 0.035, 0], [0.028, p.h + 0.05, 0.004]], 0.0026, 0x5a7a34, { seg: 6, rs: 4 });
    face(m, g, H * 0.27, 0.224, 0.019); 
  },
  anvil: (B, p) => {
    const b = B.metal, m = B.matte;
    m.add(soft(0.5, 0.05, 0.34, 0.012, 0, 2), WOOD_D, { y: 0.025, ao: 0.2, k: KIND.planks }); // a board, so it doesn't scratch
    b.add(kc("anvil2", () => { // a waist, a flat face and a horn
      const rings = [[-0.24, 0.13, 0.125, 0.31], [-0.236, 0.14, 0.12, 0.31], [-0.13, 0.14, 0.12, 0.31], [0.12, 0.14, 0.115, 0.31], [0.2, 0.115, 0.15, 0.308], [0.28, 0.08, 0.2, 0.3], [0.34, 0.045, 0.24, 0.295], [0.375, 0.015, 0.265, 0.288]], rs = 20, pos = [], idx = [];
      rings.forEach(([x, w, y0, y1]) => { for (let j = 0; j < rs; j++) { const u = ((j + 0.5) / rs) * TAU, c = cos(u), s = sin(u), pw = x > 0.15 ? 0.85 : 0.28, f = (v) => Math.sign(v) * Math.abs(v) ** pw; pos.push(x, (y0 + y1) / 2 + f(s) * (y1 - y0) / 2, f(c) * w); } });
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < rs; j++) { const j2 = (j + 1) % rs, q = i * rs; idx.push(q + j, q + j2, q + rs + j, q + j2, q + rs + j2, q + rs + j); }
      for (const [i, t] of [[0, 1], [rings.length - 1, 0]]) { const c = pos.length / 3; pos.push(rings[i][0], (rings[i][2] + rings[i][3]) / 2, 0); for (let j = 0; j < rs; j++) { const a = i * rs + j, e = i * rs + ((j + 1) % rs); idx.push(...(t ? [c, e, a] : [c, a, e])); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }), IRON, { y: 0.05, ao: 0.2, top: 0xa4acc0 });
    b.add(G.lathe("anvilfoot", [[1, 0], [1, 0.16], [0.86, 0.3], [0.56, 0.5], [0.5, 0.7], [0.62, 1]], 28), tint(IRON, -0.08), { y: 0.05, sx: 0.2, sz: 0.15, sy: 0.14, ao: 0.3 });
    b.add(G.hard(0.03, 0.004, 0.03), 0x15161c, { x: -0.19, y: 0.3605, ao: 0 });
    // "10 t", painted on by someone with a sense of humour
    const w = (x, y, sx, sy, rz = 0) => m.add(G.box(sx, sy, 0.004, 0.001), WHITE, { x: x - 0.03, y: 0.262 + y, z: 0.142, rz, ao: 0 });
    w(-0.075, 0, 0.012, 0.075); w(-0.086, 0.028, 0.02, 0.01, 0.6); m.add(G.torus(0.026, 0.0065, 5, 16), WHITE, { x: -0.055, y: 0.262, z: 0.142, sy: 1.25, sz: 0.3, ao: 0 }); w(0.05, 0, 0.012, 0.075); w(0.05, 0.015, 0.042, 0.011); w(0.058, -0.032, 0.02, 0.011);
  },
  clock: (B, p) => {
    const m = B.matte, g = B.gloss, b = B.metal, h = p.h, w = 0.42, wood = 0x9c5a2e, dark = 0x6a3a20, mid = h - 0.66, my = 0.13 + mid / 2;
    m.kind = KIND.wood;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(G.sphere(0.034, 10, 8), dark, { x: sx * 0.18, y: 0.028, z: sz * 0.12, sy: 0.8, ao: 0 });
    m.add(soft(w + 0.08, 0.09, 0.34, 0.016, 0, 1, 1), wood, { y: 0.09, ao: 0.2 }); m.add(soft(w + 0.03, 0.03, 0.31, 0.01, 0, 1, 1), dark, { y: 0.14, ao: 0 });
    m.add(soft(w - 0.03, mid, 0.26, 0.014, 0, 3, 2), wood, { y: my, ao: 0.28, top: tint(wood, 0.06) });
    m.add(soft(w + 0.03, 0.03, 0.31, 0.01, 0, 1, 1), dark, { y: 0.13 + mid, ao: 0 }); m.add(soft(w + 0.03, 0.4, 0.3, 0.02, 0, 2, 2), tint(wood, 0.05), { y: h - 0.33, ao: 0.1 });
    m.add(soft(w + 0.1, 0.03, 0.36, 0.01, 0, 1, 1), dark, { y: h - 0.12, ao: 0 });
    // the pediment, low enough to stack on
    m.add(G.slab("ped", [[-0.24, 0], [0.24, 0], [0.24, 0.03], [0.15, 0.05], [0.085, 0.095], [0, 0.103], [-0.085, 0.095], [-0.15, 0.05], [-0.24, 0.03]], 0.3, 0.008), wood, { y: h - 0.106, ao: 0 }); b.add(G.sphere(0.022, 12, 8), GOLD, { y: h - 0.052, z: 0.155, sz: 0.5, ao: 0 });
    m.kind = 0;
    // the dial: numerals as strokes, a painted moon and sun
    const cy = h - 0.33, z = 0.152; g.add(G.cyl(0.16, 0.16, 0.012, 36), 0xfff6e0, { y: cy, z, rx: PI / 2, ao: 0 }); b.add(G.torus(0.162, 0.013, 8, 40), GOLD, { y: cy, z: z + 0.006, ao: 0 }); m.add(G.torus(0.1, 0.0025, 4, 32), 0xc9a24a, { y: cy, z: z + 0.007, ao: 0 });
    ring(12, (c, s, i) => { const q = i % 3 === 0 ? [-0.008, 0, 0.008] : [0]; for (const o of q) m.add(G.hard(0.0045, 0.028, 0.002), INK, { x: c * 0.128 - s * o, y: cy + s * 0.128 + c * o, z: z + 0.007, rz: Math.atan2(s, c) - PI / 2, ao: 0 }); });
    m.add(G.box(0.012, 0.092, 0.004, 0.002), INK, { x: 0.024, y: cy + 0.036, z: z + 0.01, rz: -0.6, ao: 0 }); m.add(G.box(0.014, 0.066, 0.004, 0.002), INK, { x: -0.022, y: cy + 0.016, z: z + 0.012, rz: 0.95, ao: 0 }); b.add(G.sphere(0.011, 10, 8), GOLD, { y: cy, z: z + 0.014, sz: 0.5, ao: 0 });
    // behind glass: pendulum and weights
    const dy = my + 0.01, dh = mid - 0.1; m.add(soft(w * 0.6, dh, 0.02, 0.008, 0, 1, 1), 0x24130c, { y: dy, z: 0.126, ao: 0 }); for (const s of [-1, 1]) { m.add(G.box(0.022, dh + 0.03, 0.024, 0.007), dark, { x: s * w * 0.3, y: dy, z: 0.134, ao: 0 }); m.add(G.box(w * 0.64, 0.022, 0.024, 0.007), dark, { y: dy + s * dh / 2, z: 0.134, ao: 0 }); }
    b.add(G.cyl(0.0045, 0.0045, dh * 0.7, 6), GOLD, { x: 0.02, y: dy + dh * 0.13, z: 0.143, rz: 0.06, ao: 0 }); b.add(G.sphere(0.056, 20, 12), GOLD, { x: 0.042, y: dy - dh * 0.24, z: 0.146, sz: 0.2, ao: 0 }); for (const s of [-1, 1]) { b.add(G.cyl(0.0025, 0.0025, dh * (0.35 + s * 0.08), 5), GOLD, { x: s * 0.075, y: dy + dh * (0.32 - s * 0.04), z: 0.14, ao: 0 }); b.add(G.cyl(0.017, 0.017, 0.09, 12), 0xd9dfe8, { x: s * 0.075, y: dy + dh * (0.32 - s * 0.04) - dh * (0.35 + s * 0.08) / 2 - 0.04, z: 0.142, ao: 0 }); }
  },
  duck: (B, p) => {
    const g = B.gloss, m = B.matte, y = 0xffcf2e;
    g.add(kc("duckbody", () => { const s = new THREE.SphereGeometry(1, 30, 20), q = s.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i), v = q.getY(i), z = q.getZ(i); const back = Math.max(0, -z), tail = Math.max(0, -z - 0.62) / 0.38; v += tail * tail * 0.75 + (v > 0 ? -0.12 * (1 - Math.abs(z)) : 0); if (v < -0.55) v = -0.55 - (-0.55 - v) * 0.25; x *= 1 - back * back * 0.45; z = z < 0 ? z * 1.12 : z; q.setXYZ(i, x, v, z); } s.computeVertexNormals(); return s; }), y, { y: 0.225, sx: 0.31, sy: 0.255, sz: 0.31, z: 0.0, ao: 0.28, top: 0xffdf5c });
    g.add(G.sphere(0.182, 28, 20), y, { y: 0.545, z: 0.1, sy: 0.96, ao: 0.12, top: 0xffdf5c }); g.add(G.sphere(0.12, 16, 10), y, { y: 0.4, z: 0.08, sy: 0.6, ao: 0 });
    // a beak that smiles, cheeks, shiny eyes
    const lip = (dy, h, w, l) => kc(`beak${dy}`, () => { const s = new THREE.SphereGeometry(1, 20, 10), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setXYZ(i, x * w, q.getY(i) * h + x * x * 0.03 + Math.max(0, z) ** 2 * 0.018, z * l); } s.computeVertexNormals(); return s; });
    g.add(lip(1, 0.024, 0.085, 0.1), 0xff8427, { y: 0.525, z: 0.275, ao: 0 }); g.add(lip(2, 0.018, 0.07, 0.078), 0xe86a1c, { y: 0.497, z: 0.268, ao: 0 });
    for (const s of [-1, 1]) {
      g.add(G.sphere(0.031, 14, 10), 0xffffff, { x: s * 0.077, y: 0.59, z: 0.245, sz: 0.55, sy: 1.15, ry: s * 0.4, ao: 0 }); g.add(G.sphere(0.021, 12, 8), 0x1c1a26, { x: s * 0.077, y: 0.591, z: 0.2575, sz: 0.5, sy: 1.2, ry: s * 0.4, ao: 0 }); g.add(G.sphere(0.0075, 8, 6), WHITE, { x: s * 0.077 + 0.007, y: 0.603, z: 0.268, ao: 0 });
      m.add(G.sphere(0.028, 10, 6), 0xff9c5a, { x: s * 0.128, y: 0.525, z: 0.212, sz: 0.35, sy: 0.7, ry: s * 0.75, ao: 0 });
      g.add(strand([[s * 0.235, 0.29, 0.13], [s * 0.305, 0.27, 0.03], [s * 0.3, 0.29, -0.1], [s * 0.255, 0.345, -0.205]], (t) => 0.088 * Math.sin(Math.min(1, t * 1.7 + 0.02) * PI / 2) * Math.sqrt(Math.max(0, 1 - t ** 2.4)), (t) => 0.032 * Math.sqrt(Math.max(0, 1 - t ** 3)), { seg: 14, rs: 10, out: () => new THREE.Vector3(s, 0.15, 0) }), tint(y, -0.05), { ao: 0 });
    }
  },
  disco: (B, p) => {
    const b = B.metal, m = B.matte, R = 0.236, cy = 0.27, rows = 15, cols = [0xeef3ff, 0xc3d6ff, 0xf2d3ff, 0xfff0c4, 0xc8f4f0, 0xffd2d8];
    b.add(G.sphere(R * 0.965, 24, 16), 0x3a4058, { y: cy, ao: 0 });
    // little mirrors in rows, each a touch crooked so they flash one after the other
    b.push({ y: cy });
    for (let j = 0; j < rows; j++) { const th = ((j + 0.5) / rows) * PI, r = sin(th), n = Math.max(4, Math.round(r * rows * 2)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + j * 0.37, h1 = sin(i * 12.9 + j * 78.2) * 0.5, h2 = sin(i * 39.3 + j * 11.1) * 0.5, s = (TAU * r * R) / n; b.add(G.hard(1, 1, 0.006), cols[Math.abs(i * 5 + j * 3) % 6], { x: sin(a) * r * R, y: cos(th) * R, z: cos(a) * r * R, ry: a + h1 * 0.09, rx: th - PI / 2 + h2 * 0.09, sx: s * 0.9, sy: (PI * R / rows) * 0.9, ao: 0 }); } }
    b.pop();
    b.add(G.cyl(0.045, 0.055, 0.035, 18), GOLD, { y: p.h - 0.045, ao: 0 }); m.add(G.cyl(0.018, 0.018, 0.03, 12), 0x3a3f52, { y: p.h - 0.015, ao: 0 }); m.add(G.cyl(0.17, 0.2, 0.035, 26), 0x4c2f6e, { y: 0.0175, ao: 0.2, k: KIND.cloth }); b.add(G.torus(0.135, 0.016, 8, 28), GOLD, { y: 0.048, rx: PI / 2, ao: 0 });
  },
  lobster: (B, p) => {
    const m = B.matte, g = B.gloss, h = p.h, w = p.w, d = w * 0.8, red = 0xdb3a26;
    m.kind = KIND.planks; m.add(soft(w, 0.035, d, 0.008, 0, 1, 1), WOOD_D, { y: 0.0175, ao: 0.2 });
    const R = d * 0.46, H = h - 0.055; for (let i = 0; i < 9; i++) { const a = (i / 8) * PI, x = -cos(a) * R, y = 0.03 + sin(a) * H; m.id = i * 11; m.add(soft(w, 0.017, 0.043, 0.005, 0, i, 1), tint(WOOD, [0.02, -0.12, 0.1][i % 3]), { y, z: x, rx: Math.atan2(sin(a) * R, cos(a) * H) * -1 + (cos(a) < 0 ? 0 : 0), ao: 0 }); }
    for (const x of [-0.475, 0, 0.475]) m.add(strand(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * PI; return [x * w, 0.03 + sin(a) * (H - 0.018), -cos(a) * (R - 0.018)]; }), 0.017, 0.009, { seg: 18, rs: 6, out: (q) => new THREE.Vector3(0, q.y, q.z) }), tint(WOOD_D, 0.05), { ao: 0 });
    m.kind = 0;
    // netting at both ends
    for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const u = i / 6, a = u * PI, zz = -cos(a) * R * 0.96, top = 0.03 + sin(a) * H * 0.95; m.rod([s * w * 0.478, 0.035, zz * 0.6], [s * w * 0.478, top, zz], 0.004, 0x3f8fa8, { seg: 5 }); const yy = 0.035 + H * 0.17 * i, zr = R * Math.sqrt(Math.max(0, 1 - ((yy - 0.03) / H) ** 2)) * 0.96; if (i < 6) m.rod([s * w * 0.479, yy, -zr], [s * w * 0.479, yy, zr], 0.004, 0x3f8fa8, { seg: 5 }); }
    // the lobster, claws bound with blue bands
    m.push({ y: 0.12, z: 0.0, ry: PI / 2 }); g.push({ y: 0.12, z: 0.0, ry: PI / 2 });
    g.add(G.sphere(1, 16, 10), red, { sx: 0.062, sy: 0.052, sz: 0.105, z: 0.045, ao: 0.1 }); for (let i = 0; i < 5; i++) g.add(G.sphere(1, 14, 8), tint(red, i % 2 ? -0.08 : 0.06), { sx: 0.054 - i * 0.0055, sy: 0.04 - i * 0.004, sz: 0.032, z: -0.055 - i * 0.033, y: -0.004 - i * 0.004, ao: 0 }); ring(5, (c, s) => { if (s < 0.4) g.add(G.sphere(1, 8, 6), red, { x: c * 0.036, z: -0.215 + s * 0.028, y: -0.024, sx: 0.022, sz: 0.032, sy: 0.007, ry: -c, ao: 0 }); });
    for (const s of [-1, 1]) {
      g.add(strand([[s * 0.045, 0, 0.1], [s * 0.1, 0.02, 0.125], [s * 0.105, 0.03, 0.17]], 0.014, 0.014, { seg: 7, rs: 7 }), red, { ao: 0 }); g.add(G.sphere(1, 14, 9), tint(red, 0.05), { x: s * 0.1, y: 0.036, z: 0.212, sx: 0.034, sy: 0.022, sz: 0.052, ry: -s * 0.2, ao: 0 }); g.add(strand([[s * 0.082, 0.036, 0.235], [s * 0.08, 0.038, 0.268], [s * 0.098, 0.04, 0.292]], (t) => 0.0135 * (1 - t * 0.75), 0.012, { seg: 6, rs: 7 }), red, { ao: 0 }); g.add(strand([[s * 0.118, 0.036, 0.235], [s * 0.128, 0.038, 0.268], [s * 0.11, 0.04, 0.298]], (t) => 0.0155 * (1 - t * 0.75), 0.013, { seg: 6, rs: 7 }), red, { ao: 0 }); m.add(G.torus(0.027, 0.006, 6, 14), 0x3a78d8, { x: s * 0.103, y: 0.037, z: 0.246, sy: 0.72, ao: 0 });
      cord(m, [[s * 0.02, 0.03, 0.14], [s * 0.05, 0.1, 0.17], [s * 0.09, 0.16, 0.14], [s * 0.13, 0.19, 0.06]], 0.0032, 0xe8583e, { seg: 12, rs: 5 }); g.add(G.sphere(0.0125, 8, 6), 0x1a1620, { x: s * 0.026, y: 0.046, z: 0.128, ao: 0 }); for (let i = 0; i < 4; i++) cord(m, [[s * 0.05, -0.01, 0.06 - i * 0.035], [s * 0.1, 0.006, 0.065 - i * 0.045], [s * 0.13, -0.06, 0.07 - i * 0.052]], 0.006, tint(red, -0.05), { seg: 7, rs: 5 });
    }
    m.pop(); g.pop();
    cord(m, [[-w * 0.3, h - 0.03, 0.02], [-w * 0.1, h - 0.004, 0.05], [w * 0.12, h - 0.01, -0.02], [w * 0.3, h - 0.03, 0.03], [w * 0.42, h * 0.72, d * 0.3]], 0.01, 0xe9d3a0, { seg: 22, rs: 6 }); g.add(G.sphere(1, 14, 10), 0xf08a2a, { x: w * 0.4, y: h * 0.52, z: d * 0.42, sx: 0.036, sy: 0.052, sz: 0.036, ao: 0, top: 0xfff4e0 });
  },
  fish: (B, p) => {
    const m = B.matte, g = B.gloss, h = p.h, w = p.w, d = w * 0.7, H = h * 0.72;
    m.add(soft(w, H, d, 0.026, 0.004, 3), 0xe9f1f6, { y: H / 2, ao: 0.3, k: KIND.plaster }); m.add(soft(w * 1.02, 0.035, d * 1.03, 0.012, 0, 2, 1), 0xf7fbfd, { y: H - 0.012, ao: 0 }); m.add(G.box(w * 0.9, 0.02, d * 0.86, 0.006), 0xb9dcea, { y: H + 0.001, ao: 0 });
    for (const s of [-1, 1]) m.add(G.box(w * 0.2, 0.028, 0.01, 0.006), 0xaebfca, { x: s * w * 0.28, y: H * 0.7, z: d / 2 + 0.002, ao: 0 });
    for (let i = 0; i < 34; i++) g.add(G.lump(i % 5, 0, 0.2), i % 3 ? 0xe2f4fc : 0xc6e6f4, { x: ((i * 0.381) % 1 - 0.5) * w * 0.86, y: H + 0.014 + (i % 4) * 0.004, z: ((i * 0.617) % 1 - 0.5) * d * 0.8, s: 0.022 + (i % 3) * 0.006, ry: i, ao: 0 });
    // three fish, silver below and blue above, with a surprised look
    const body = kc("fishbody", () => { const s = new THREE.SphereGeometry(1, 24, 16), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), k = x < 0 ? 1 - 0.78 * (-x) ** 1.7 : 1 - 0.18 * x * x; q.setXYZ(i, x < 0 ? x * 1.25 : x, q.getY(i) * k, q.getZ(i) * k); } s.computeVertexNormals(); return s; }), lie = () => new THREE.Vector3(0, 0, 1);
    [[0x3d6f9c, -0.16, 0.05], [0xc8654a, 0.0, -0.05], [0x4b8a86, 0.16, 0.02]].forEach(([c, z, x], i) => {
      const t = { x, y: h - 0.052, z: z * (d / 0.46), ry: i === 1 ? PI + 0.06 : -0.05 }; g.push(t); m.push(t);
      g.add(body, 0xd5dfe8, { sx: 0.19, sy: 0.045, sz: 0.06, ao: 0, paint: (qx, y, zz) => (zz > 0.28 ? 0xf2f5f7 : zz > 0.0 ? mix(c, 0xe2e8ee, 0.62) : Math.sin(qx * 22) > 0.55 && zz < -0.25 ? tint(c, -0.3) : c) });
      for (const s of [-1, 1]) m.add(strand([[-0.215, 0, 0], [-0.25, 0.004, s * 0.03], [-0.29, 0, s * 0.062]], (q) => 0.01 + 0.016 * sin(q * PI), 0.004, { seg: 7, rs: 6 }), tint(c, -0.1), { ao: 0 });
      m.add(strand([[0.04, 0.0, -0.05], [-0.01, 0.0, -0.082], [-0.075, 0.0, -0.07]], (q) => 0.018 * sin(q * PI) + 0.004, 0.004, { seg: 8, rs: 6 }), tint(c, -0.15), { ao: 0 }); m.add(strand([[0.075, 0.04, 0.01], [0.035, 0.048, 0.024], [0.005, 0.043, 0.03]], (q) => 0.012 * (1 - q * 0.4), 0.004, { seg: 6, rs: 6 }), tint(c, 0.1), { ao: 0 });
      g.add(G.sphere(0.0145, 12, 8), 0xfff8e0, { x: 0.137, y: 0.03, z: -0.006, sy: 0.6, ao: 0 }); g.add(G.sphere(0.0085, 10, 8), 0x14141c, { x: 0.139, y: 0.0365, z: -0.006, sy: 0.5, ao: 0 }); m.add(G.torus(0.0125, 0.0045, 6, 12), 0xd99a94, { x: 0.189, y: 0.003, z: 0.004, ry: PI / 2, ao: 0 }); g.pop(); m.pop();
    });
    for (const [x, z] of [[-0.24, 0.17], [0.25, -0.17]]) { m.add(G.sphere(0.03, 12, 8), 0xffdf4a, { x, y: H + 0.03, z, sx: 1.2, ao: 0 }); }
    // the brand on the side: a fish leaping out of a wave
    m.push({ y: H * 0.42, z: d / 2 + 0.006 }); m.add(G.box(w * 0.42, H * 0.5, 0.004, 0.0015), 0x2f7fb8, { ao: 0 }); m.add(G.sphere(1, 14, 8), WHITE, { sx: 0.06, sy: 0.022, sz: 0.004, y: 0.008, rz: 0.3, ao: 0 }); m.add(G.cone(0.022, 0.034, 3), WHITE, { x: -0.066, y: -0.013, rz: -PI / 2 + 0.3, sz: 0.1, ao: 0 }); for (let i = 0; i < 5; i++) m.add(G.sphere(0.014, 8, 5), 0x9fd8ee, { x: -0.08 + i * 0.04, y: -H * 0.18, sz: 0.2, ao: 0 }); m.pop();
  },
  bricks: (B, p) => {
    const m = B.matte, w = p.w; m.kind = KIND.planks;
    for (const z of [-1, 0, 1]) m.add(soft(w, 0.035, 0.07, 0.006, 0, 1, 1), WOOD_D, { y: 0.0175, z: z * w * 0.38, ao: 0 }); for (let i = 0; i < 5; i++) { m.id = i * 17; m.add(soft(0.092, 0.022, w * 0.94, 0.005, 0, i, 1), tint(WOOD, [0.05, -0.08, 0.1, -0.02, 0.06][i]), { x: (i - 2) * w * 0.225, y: 0.047, ao: 0 }); }
    m.kind = KIND.plaster;
    // courses of bricks with their hollows, every other one turned, one a little out of line
    const y0 = 0.058, bh = (p.h - y0) / 4, L = w * 0.47, D = L / 2 - 0.004;
    for (let l = 0; l < 4; l++) for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) {
      const n = l * 8 + i * 4 + k, c = [0xb9502f, 0xa4432c, 0xc75f3a, 0x96402e, 0xbd5a3c][(n * 7 + l) % 5]; m.id = n * 9;
      m.push({ ry: l % 2 ? PI / 2 : 0, y: y0 + l * bh });
      const bx = (i - 0.5) * (L + 0.008) + sin(n * 5.1) * 0.005, bz = (k - 1.5) * (D + 0.006) + sin(n * 3.3) * 0.004, ry = sin(n * 7.7) * 0.022;
      m.add(soft(L, bh - 0.004, D, 0.009, 0.0015, n % 6, 1), c, { x: bx, y: bh / 2, z: bz, ry, ao: 0.16 });
      if (l === 3) for (const q of [-0.3, 0, 0.3]) m.add(G.cyl(0.0165, 0.0165, 0.003, 12), 0x4a1c12, { x: bx + q * L, y: bh - 0.001, z: bz, ao: 0, k: 0 });
      m.pop();
    }
    m.kind = 0; for (const x of [-0.17, 0.17]) { for (const s of [-1, 1]) B.gloss.add(G.box(0.022, p.h - 0.03, 0.004, 0.0015), 0x3a78c8, { x, y: (p.h + 0.02) / 2 + 0.01, z: s * (w * 0.485), ao: 0 }); B.gloss.add(G.box(0.022, 0.004, w * 0.97, 0.0015), 0x3a78c8, { x, y: p.h + 0.001, ao: 0 }); }
  },
  cone: (B, p) => {
    const m = B.matte, g = B.gloss, h = p.h, orange = 0xf55d1e;
    m.add(soft(0.48, 0.05, 0.48, 0.018, 0.003, 1), 0x25262f, { y: 0.025, ao: 0.2, k: KIND.rubber }); m.add(soft(0.4, 0.016, 0.4, 0.007, 0, 1, 1), 0x33343f, { y: 0.056, ao: 0 });
    const r = (y) => 0.178 - 0.143 * ((y - 0.06) / (h - 0.06));
    m.add(G.lathe("cone2", [[0.196, 0.055], [0.19, 0.068], [r(0.09), 0.09], [r(0.4), 0.4], [r(h - 0.012), h - 0.012], [r(h) - 0.004, h], [0.018, h], [0.014, h - 0.03]], 32), orange, { ao: 0.2, top: tint(orange, 0.08), k: KIND.plaster });
    for (const [a, b] of [[0.2, 0.32], [0.44, 0.52]]) g.add(G.lathe(`band${a}`, [[r(a) + 0.0015, a], [r(a) + 0.004, a + 0.004], [r(b) + 0.004, b - 0.004], [r(b) + 0.0015, b]], 32), 0xf4f6f8, { ao: 0 });
    // it has seen a few building sites
    for (const [a, y, s] of [[0.5, 0.14, 0.03], [2.2, 0.38, 0.022], [4.1, 0.17, 0.034], [5.2, 0.36, 0.018]]) m.add(G.lump(3, 1, 0.3), 0x8a5a3a, { x: sin(a) * r(y), y, z: cos(a) * r(y), sx: s, sy: s * 0.7, sz: s, s: 1, ao: 0 });
  },
  surfboard: (B, p) => {
    const m = B.matte, g = B.gloss, h = p.h, c = 0x2fb6cf, half = h / 2 - 0.012;
    m.add(soft(0.36, 0.07, 0.24, 0.016, 0, 2, 1), WOOD_D, { y: 0.035, ao: 0.2, k: KIND.planks }); m.add(G.box(0.3, 0.012, 0.09, 0.004), 0x2f2a26, { y: 0.07, ao: 0 });
    g.push({ y: h / 2 + 0.008, rx: -0.015 }); m.push({ y: h / 2 + 0.008, rx: -0.015 });
    g.add(kc("board2", () => { // pointed at the nose, square at the tail, the ends bent back
      const s = new THREE.SphereGeometry(1, 36, 44), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = Math.sqrt(Math.max(1e-6, 1 - y * y)), W = y > 0 ? (1 - y ** 2.3) ** 0.8 : (1 - (-y) ** 5) ** 0.7, x = q.getX(i) / k, z = q.getZ(i) / k; q.setXYZ(i, x * W * 0.24, y * half, Math.sign(z) * Math.abs(z) ** 0.8 * 0.03 * Math.min(1, W * 1.6) - (Math.max(0, y - 0.2) ** 2) * 0.1 - Math.max(0, -y - 0.5) ** 2 * 0.06); } s.computeVertexNormals(); return s; }), c, { ao: 0.12, flat: false,
      paint: (x, y) => { const v = y / half, u = x / 0.24; if (Math.abs(u) < 0.035) return 0x8a5a34; if (Math.abs(Math.abs(u) - 0.5 + v * 0.1) < 0.07) return 0xfff4e0; if (v > 0.56) return 0xff6a3a; if (v > 0.47) return 0xfff4e0; if (v < -0.68) return 0xffcf4a; if (v < -0.6) return 0xfff4e0; return c; } });
    // a flower on the deck, three fins at the back
    ring(5, (cx, s) => m.add(G.sphere(1, 10, 6), 0xff6f9c, { x: cx * 0.05, y: -0.03 + s * 0.05, z: 0.034, sx: 0.034, sy: 0.034, sz: 0.004, ao: 0 }), 0.3); m.add(G.sphere(1, 10, 6), 0xffe27a, { y: -0.03, z: 0.037, sx: 0.02, sy: 0.02, sz: 0.005, ao: 0 });
    for (const s of [-1, 0, 1]) g.add(G.slab("fin", [[0, 0.05], [0, -0.05], [0.055, -0.07], [0.085, -0.075], [0.05, -0.01]], 0.007, 0.002), 0x2a2f3c, { x: s * 0.09, y: -half * 0.72 + Math.abs(s) * 0.06, z: -0.03, ry: PI / 2, s: s ? 0.75 : 1, ao: 0 });
    cord(m, [[0, -half * 0.86, 0.03], [0.09, -half * 0.8, 0.06], [0.16, -half * 0.9, 0.05], [0.12, -half * 0.96, 0.06]], 0.005, 0x2a2f3c, { seg: 14 });
    g.pop(); m.pop();
  },
  sandcastle: (B, p) => {
    const m = B.matte, h = p.h, sand = 0xecca8a, wet = 0xcfa665; m.kind = KIND.plaster;
    m.add(G.lathe("tray", [[0, 0], [0.96, 0], [1, 0.3], [1, 1], [0.95, 1], [0.93, 0.5], [0, 0.45]], 32), 0x3f9ed0, { sx: 0.31, sz: 0.31, sy: 0.06, ao: 0, k: 0 }); B.gloss.add(G.cyl(0.29, 0.29, 0.01, 32), 0x6fd0e6, { y: 0.04, ao: 0 });
    m.add(ribbed("sandbase", (t, a) => (0.262 - 0.03 * t) * (1 + 0.03 * sin(a * 5 + 1) + 0.015 * sin(a * 13)), (t) => 0.2 * t, 5, 40), wet, { own: true, y: 0.035, ao: 0.25, top: sand }); m.add(G.cyl(0.232, 0.232, 0.01, 32), sand, { y: 0.232, ao: 0 });
    const tower = (x, z, r, y, H, n) => { m.push({ x, z, y }); m.add(G.lathe(`tw${r}${H}`, [[r * 1.12, 0], [r * 1.05, H * 0.15], [r * 0.93, H * 0.8], [r * 1.04, H * 0.84], [r * 1.02, H], [r * 0.8, H], [0, H * 0.97]], 20), sand, { ao: 0.25, top: tint(sand, 0.1) }); ring(n, (c, s, i, a) => m.add(soft(r * 0.44, r * 0.38, r * 0.3, 0.006, 0, i % 3, 1), tint(sand, 0.06), { x: c * r * 0.86, y: H + r * 0.15, z: s * r * 0.86, ry: -a + PI / 2, ao: 0 })); m.add(G.box(r * 0.22, r * 0.55, 0.01, 0.004), 0x7a5a34, { y: H * 0.5, z: r * 0.99, ao: 0, k: 0 }); m.pop(); };
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; tower(cos(a) * 0.17, sin(a) * 0.17, 0.062, 0.17, 0.17, 6); } tower(0, 0, 0.1, 0.23, 0.2, 8);
    for (let i = 0; i < 4; i++) { m.push({ ry: (i * PI) / 2 }); m.add(soft(0.22, 0.09, 0.035, 0.01, 0.002, i, 1), sand, { y: 0.27, z: 0.165, ao: 0.1 }); for (const x of [-0.07, 0, 0.07]) m.add(soft(0.036, 0.026, 0.035, 0.006, 0, 1, 1), tint(sand, 0.06), { x, y: 0.325, z: 0.165, ao: 0 }); m.pop(); }
    m.kind = 0;
    m.add(G.cyl(0.036, 0.036, 0.02, 16), 0x5a3c22, { y: 0.09, z: 0.236, rx: PI / 2, ao: 0 }); m.add(G.hard(0.072, 0.055, 0.02), 0x5a3c22, { y: 0.065, z: 0.24, ao: 0 });
    // shells, a starfish and a paper flag
    for (const [a, y, c] of [[0.6, 0.12, 0xffc4b0], [-0.6, 0.13, 0xf6efe4], [1.2, 0.1, 0xffe0a0], [-1.3, 0.12, 0xffc4b0], [2.4, 0.12, 0xf6efe4]]) m.add(kc("shell", () => { const s = new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, PI / 2), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const an = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + 0.12 * cos(an * 9); q.setXYZ(i, q.getX(i) * k, q.getY(i), q.getZ(i) * k); } s.computeVertexNormals(); return s; }), c, { x: sin(a) * 0.246, y, z: cos(a) * 0.246, ry: a, rx: 1.3, sx: 0.026, sy: 0.012, sz: 0.026, ao: 0 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; m.add(strand([[0, 0, 0], [sin(a) * 0.018, cos(a) * 0.018, 0.002], [sin(a) * 0.036, cos(a) * 0.036, 0]], (t) => 0.0125 * (1 - t * 0.65), 0.007, { seg: 5, rs: 6, out: () => new THREE.Vector3(0, 0, 1) }), 0xf07a4a, { x: 0.1, y: 0.13, z: 0.238, ry: 0.4, ao: 0 }); }
    m.add(G.cyl(0.004, 0.004, 0.13, 6), 0xf5efe2, { y: h - 0.062, ao: 0 }); m.add(G.sheet(0.085, 0.052, 5, 2, 0.012), RED, { x: 0.046, y: h - 0.002, ao: 0, sway: (x) => (x + 0.04) * 0.2 });
  },
  gold: (B, p) => {
    const g = B.metal, w = p.w, h = p.h, ribbon = 0xd8283a; g.kind = KIND.gold;
    g.add(soft(w * 0.96, h * 0.78, w * 0.96, 0.02, 0.004, 2, 4), 0xffcf48, { y: h * 0.39, ao: 0.12, top: 0xffe084 }); g.add(soft(w, h * 0.2, w, 0.02, 0.004, 3, 4), 0xffd257, { y: h * 0.82, ao: 0 });
    // stars pressed into the foil
    const star = kc("star", () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + PI / 2, r = i % 2 ? 0.42 : 1; s[i ? "lineTo" : "moveTo"](cos(a) * r, sin(a) * r); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); });
    for (let f = 0; f < 4; f++) { g.push({ ry: (f * PI) / 2 }); for (const [x, y, s, r] of [[-0.3, 0.55, 0.034, 0.2], [0.29, 0.28, 0.04, -0.3], [-0.27, 0.2, 0.024, 0.5], [0.33, 0.6, 0.022, 0]]) g.add(star, 0xfff2b8, { x: x * w, y: y * h, z: w * 0.482, s, rz: r, ao: 0 }); g.pop(); }
    B.gloss.add(G.box(w * 0.985, h * 0.79, w * 0.15, 0.006), ribbon, { y: h * 0.395, ao: 0 }); B.gloss.add(G.box(w * 0.15, h * 0.79, w * 0.985, 0.006), ribbon, { y: h * 0.395, ao: 0 }); B.gloss.add(G.box(w + 0.016, h * 0.21, w * 0.15, 0.006), ribbon, { y: h * 0.822, ao: 0 }); B.gloss.add(G.box(w * 0.15, h * 0.21, w + 0.016, 0.006), ribbon, { y: h * 0.822, ao: 0 });
    bow(B.gloss, h * 0.92, 0.12, ribbon);
  },
};

const built = new Map();
/** The meshes' shapes for a parcel, by material name. */
export function parcelGeometry(id) {
  let geo = built.get(id);
  if (!geo) {
    const B = { matte: new Builder(), gloss: new Builder(), glass: new Builder(), metal: new Builder(), glow: new Builder() };
    (MODELS[id] ?? MODELS.box_m)(B, PARCELS[id] ?? PARCELS.box_m);
    geo = {};
    for (const k in B) if (!B[k].empty) geo[k] = B[k].build();
    built.set(id, geo);
  }
  return geo;
}

/** A parcel to put in the scene. */
export function makeParcel(id, mats, shadows = true) {
  const geo = parcelGeometry(id);
  const g = new THREE.Group();
  for (const k in geo) {
    const mesh = new THREE.Mesh(geo[k], mats[k]);
    mesh.castShadow = shadows && k !== "glass" && k !== "glow";
    mesh.receiveShadow = k !== "glass" && k !== "glow";
    if (k === "glass") mesh.renderOrder = 2;
    g.add(mesh);
  }
  g.userData.id = id;
  return g;
}
