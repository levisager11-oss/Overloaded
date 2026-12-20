// Everything that stands in and beside the road: trees, lamps, the things to ride around,
// the things to duck under, and a few landmarks. Drawn around their own middle on y = 0.
import { G, tint } from "./builder.js";

// Small trim does not need rounded edges: a plain box is 12 triangles instead of 108.
const bx = (w, h, d, r = 0.06, seg = 1) => (seg === 1 && (r <= 0.04 || Math.min(w, h, d) <= 0.2) ? G.hard(w, h, d) : G.box(w, h, d, r, seg));
import { NEON, WARM, AWNINGS } from "./houses.js";

const WOOD = 0xb9864f, WOOD_D = 0x7a5236, STONE = 0xcfc6b8, STONE_D = 0xa89f94, IRON = 0x3a3f52, WHITE = 0xfffaf0;
const RED = 0xe8483f, YEL = 0xffd43b, LEAF = [0x5fbf5a, 0x4fb56a, 0x7acb5c, 0x3fa85a], LEAF_AUT = [0xf2a03c, 0xe8643c, 0xf7c94d];

// ------------------------------------------------------------------ nature
/** One palm frond reaching out along +x and drooping: two flat leaves end to end. */
function frond(m, c, k = 1) {
  m.add(G.ico(1, 1), c, { x: 1.15 * k, y: 0.1 * k, sx: 1.25 * k, sy: 0.07, sz: 0.42 * k, rz: 0.12, ao: 0.2, top: tint(c, 0.18) });
  m.add(G.ico(1, 1), tint(c, -0.08), { x: 2.55 * k, y: -0.42 * k, sx: 0.85 * k, sy: 0.06, sz: 0.32 * k, rz: -0.75, ao: 0.2 });
}
export function tree(B, r, kind = "round", scale = 1) {
  const m = B.matte, s = scale * r.range(0.85, 1.25);
  let top;
  B.push({ s, ry: r() * 6.28 });
  if (kind === "pine") {
    const c = r.pick([0x2f8f5b, 0x3a9d63, 0x2a7f55]);
    m.add(G.cyl(0.13, 0.24, 1.5, 7), WOOD_D, { y: 0.75, ao: 0.3 });
    for (let i = 0; i < 4; i++) m.add(G.cone(1.55 - i * 0.36, 1.75, 9), i % 2 ? tint(c, 0.07) : c, { y: 1.8 + i * 0.95, ry: i * 0.5, ao: 0.55, top: tint(c, 0.24) });
    top = 5.6;
  } else if (kind === "palm") {
    // a curved trunk in rings, a crown of drooping fronds and a few coconuts
    const lean = r.range(0.25, 0.55), h = r.range(4.2, 5.4), c = r.pick([0x3fae5a, 0x4fbf5f, 0x35a352]);
    for (let i = 0; i < 9; i++) { const u = i / 9, x = lean * h * u * u * 0.5; m.add(G.cyl(0.17 - u * 0.05, 0.2 - u * 0.05, h / 9 + 0.04, 7), i % 2 ? 0xa57b4c : 0x8f6840, { x, y: (u + 0.5 / 9) * h, rz: -lean * u * 0.9, ao: 0.25 }); }
    const tx = lean * h * 0.5, ty = h;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.3;
      B.push({ x: tx, y: ty, ry: a });
      frond(m, c, 1);
      B.pop();
    }
    for (let i = 0; i < 3; i++) m.add(G.sphere(0.16, 8, 6), 0x6b4a32, { x: tx + Math.cos(i * 2.1) * 0.22, y: ty - 0.18, z: Math.sin(i * 2.1) * 0.22, ao: 0.2 });
    top = h + 0.6;
  } else if (kind === "poplar") {
    const c = r.pick(LEAF);
    m.add(G.cyl(0.13, 0.22, 1.6, 7), WOOD_D, { y: 0.8, ao: 0.3 });
    m.add(G.ico(1, 2), c, { y: 3.7, sx: 0.92, sz: 0.92, sy: 2.6, ao: 0.5, top: tint(c, 0.22) });
    m.add(G.ico(0.7, 1), tint(c, 0.08), { x: 0.38, y: 2.6, z: 0.22, sy: 1.6, ao: 0.4 });
    m.add(G.ico(0.6, 1), tint(c, -0.08), { x: -0.42, y: 3.2, z: -0.25, sy: 1.7, ao: 0.4 });
    top = 6.3;
  } else {
    const pal = kind === "autumn" ? LEAF_AUT : kind === "blossom" ? [0xffb7d5, 0xff9ec4, 0xffc4dc] : LEAF;
    const c = r.pick(pal), hi = tint(c, 0.12), lo = tint(c, -0.1), th = r.range(1.7, 2.4);
    m.add(G.cyl(0.17, 0.3, th, 8), WOOD_D, { y: th / 2, ao: 0.3, top: tint(WOOD_D, 0.14) });
    m.rod([0, th * 0.72, 0], [0.8, th + 0.5, 0.2], 0.09, WOOD_D); m.rod([0, th * 0.8, 0], [-0.72, th + 0.55, -0.25], 0.08, WOOD_D);
    const blobs = [[0, 1.05, 0, 1.45, c], [0.95, 0.55, 0.25, 1.0, lo], [-0.85, 0.65, -0.3, 1.05, lo], [0.15, 1.95, -0.1, 0.95, hi], [-0.3, 0.9, 0.85, 0.85, c], [0.35, 0.8, -0.9, 0.9, lo], [-0.55, 1.7, 0.3, 0.72, hi]];
    for (const [x, y, z, rad, col] of blobs) m.add(G.ico(rad, 1), col, { x, y: th + y, z, sy: 0.86, ry: r() * 6, ao: 0.45, top: tint(col, 0.2) });
    if (kind !== "autumn") for (let i = 0; i < 9; i++) { // blossom, or apples
      const a = r() * 6.28, e = r.range(-0.2, 1.2), rad = 1.5;
      m.add(G.ico(kind === "blossom" ? 0.13 : 0.1, 0), kind === "blossom" ? 0xfffaf0 : RED, { x: Math.cos(a) * Math.cos(e) * rad, y: th + 1.05 + Math.sin(e) * rad * 0.86, z: Math.sin(a) * Math.cos(e) * rad, ao: 0 });
    }
    top = th + 3;
  }
  B.pop();
  return top * s;
}
export function bush(B, r, c = r.pick(LEAF), s = 1) {
  B.matte.add(G.ico(0.7, 1), c, { y: 0.45 * s, s, sy: 0.75 * s, ry: r() * 6, ao: 0.4, top: tint(c, 0.2) });
  if (r.chance(0.5)) B.matte.add(G.ico(0.5, 1), c, { x: 0.6 * s, y: 0.35 * s, z: 0.2 * s, s, sy: 0.75 * s, ao: 0.4, top: tint(c, 0.2) });
}
export function flowers(B, r, n = 6, spread = 1) {
  const cols = [0xff5d8f, 0xffd166, 0xffffff, 0xb07bff, 0xff7a3c];
  for (let i = 0; i < n; i++) {
    const x = r.range(-spread, spread), z = r.range(-spread, spread);
    B.matte.add(G.cyl(0.015, 0.015, 0.3, 4), 0x3fa85a, { x, y: 0.15, z, ao: 0 });
    B.matte.add(G.ico(0.1, 0), r.pick(cols), { x, y: 0.34, z, ao: 0 });
  }
}
export function rock(B, r, s = 1) {
  const c = r.pick([0xa7a3a0, 0x8f8b8a, 0xb9b3aa]);
  B.matte.add(G.ico(0.8, 0), c, { y: 0.45 * s, s, sy: 0.75 * s, ry: r() * 6, rx: r() * 0.4, ao: 0.4, top: tint(c, 0.15) });
}
export function hedge(B, len, c = 0x4fb56a) {
  B.matte.add(bx(len, 1, 0.9, 0.3, 2), c, { y: 0.5, ao: 0.35, top: tint(c, 0.2) });
}

// ------------------------------------------------------------------ street furniture
export function lamp(B, r, style = "classic") {
  const m = B.matte, pole = B.night ? 0x2a2f5a : IRON;
  m.add(G.cyl(0.14, 0.18, 0.3, 8), pole, { y: 0.15, ao: 0 });
  m.add(G.cyl(0.055, 0.07, 3.6, 6), pole, { y: 1.9, ao: 0 });
  if (style === "modern") {
    m.add(bx(0.1, 0.1, 1.5, 0.04), pole, { y: 3.7, z: 0.65, ao: 0 });
    (B.night ? B.glow : m).add(bx(0.24, 0.07, 0.6, 0.03), B.night ? 0xfff0c0 : 0xfffaf0, { y: 3.63, z: 1.1, ao: 0 });
    if (B.night) pool(B, 0, 1.1, 4.2, 0xffe2a0);
  } else {
    m.add(G.cyl(0.2, 0.08, 0.14, 6), pole, { y: 3.72, ao: 0 });
    (B.night ? B.glow : B.gloss).add(bx(0.3, 0.42, 0.3, 0.08, 2), B.night ? 0xffe9a8 : 0xfff6d8, { y: 3.98, ao: 0 });
    m.add(G.cone(0.26, 0.2, 4), pole, { y: 4.3, ry: Math.PI / 4, ao: 0 });
    if (B.night) pool(B, 0, 0, 3.8, 0xffe2a0);
  }
}
/** A pool of light on the ground (night). */
export function pool(B, x, z, r, color, y = 0.05) {
  if (!B.light) return;
  B.light.add(G.cyl(1, 1, 0.001, 20), color, { x, y, z, sx: r, sz: r, ao: 0, paint: (px, py, pz) => (px * px + pz * pz < 0.01 ? dim(color, 0.42) : 0x000000) });
}
const dim = (c, k) => (((c >> 16) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);

export function bench(B, r) {
  const m = B.matte, c = r?.pick?.([0x4d7a5a, WOOD, 0x9c3d3d]) ?? WOOD;
  for (const s of [-1, 1]) { m.add(bx(0.08, 0.45, 0.5, 0.02), IRON, { x: s * 0.75, y: 0.225, ao: 0 }); m.add(bx(0.08, 0.5, 0.08, 0.02), IRON, { x: s * 0.75, y: 0.7, z: -0.22, rx: -0.15, ao: 0 }); }
  for (let i = 0; i < 3; i++) m.add(bx(1.8, 0.06, 0.14, 0.02), c, { y: 0.47, z: -0.16 + i * 0.16, ao: 0 });
  for (let i = 0; i < 2; i++) m.add(bx(1.8, 0.14, 0.05, 0.02), c, { y: 0.68 + i * 0.2, z: -0.25 - i * 0.03, ao: 0 });
}
export function bin(B) { B.matte.add(G.cyl(0.26, 0.22, 0.75, 10), 0x4d7a5a, { y: 0.4, ao: 0.25 }); B.matte.add(G.cyl(0.29, 0.29, 0.08, 10), 0x3a5f46, { y: 0.8, ao: 0 }); }
export function mailbox(B) {
  B.matte.add(G.cyl(0.07, 0.07, 0.9, 6), IRON, { y: 0.45, ao: 0 });
  B.matte.add(bx(0.5, 0.6, 0.4, 0.12, 2), YEL, { y: 1.15, ao: 0.2 });
  B.matte.add(G.hard(0.3, 0.04, 0.02), IRON, { y: 1.25, z: 0.2, ao: 0 });
}
export function planter(B, r) {
  B.matte.add(bx(1.1, 0.55, 1.1, 0.1, 2), 0xb9a48c, { y: 0.28, ao: 0.25 });
  B.matte.add(G.ico(0.55, 1), r.pick(LEAF), { y: 0.82, sy: 0.7, ao: 0.3 });
  for (let i = 0; i < 5; i++) B.matte.add(G.ico(0.12, 0), r.pick([0xff5d8f, 0xffd166, 0xffffff]), { x: r.range(-0.4, 0.4), y: 1.08, z: r.range(-0.4, 0.4), ao: 0 });
}
export function bollard(B) {
  B.matte.add(G.cyl(0.2, 0.24, 0.85, 10), 0x4a4f60, { y: 0.43, ao: 0.25 });
  B.matte.add(G.sphere(0.2, 10, 6), 0x4a4f60, { y: 0.85, ao: 0 });
  B.matte.add(G.cyl(0.215, 0.215, 0.1, 10), WHITE, { y: 0.66, ao: 0 });
}
export function crates(B, r) {
  const fruit = [[0xff7a3c, 0xffa94d], [RED, 0xff6b6b], [0x8fd14f, 0xb6e36a], [YEL, 0xffe066]];
  const pos = [[-0.42, 0, -0.3], [0.42, 0, 0.3], [-0.38, 0, 0.5], [0.4, 0, -0.5], [0, 0.5, 0]];
  pos.forEach(([x, y, z], i) => {
    B.matte.add(bx(0.78, 0.48, 0.6, 0.04), i % 2 ? WOOD : tint(WOOD, -0.12), { x, y: y + 0.24, z, ry: r.range(-0.3, 0.3), ao: 0.25 });
    const f = r.pick(fruit);
    for (let k = 0; k < 6; k++) B.matte.add(G.ico(0.13, 0), f[k % 2], { x: x + ((k % 3) - 1) * 0.22, y: y + 0.52, z: z + (k < 3 ? -0.13 : 0.13), ao: 0 });
  });
}
export function barrel(B) {
  B.matte.add(G.lathe("barrel", [[0.42, 0], [0.5, 0.25], [0.52, 0.5], [0.5, 0.75], [0.42, 1], [0, 1]], 12), WOOD, { sy: 1.05, ao: 0.3 });
  for (const y of [0.22, 0.82]) B.matte.add(G.torus(0.5, 0.03, 4, 12), IRON, { y, rx: Math.PI / 2, ao: 0 });
}
export function cart(B, r) {
  const m = B.matte, cols = r.pick(AWNINGS);
  m.add(bx(2.0, 0.5, 1.2, 0.06), WOOD, { y: 0.9, ao: 0.25 });
  for (const s of [-1, 1]) { m.add(G.torus(0.42, 0.07, 6, 14), WOOD_D, { x: s * 0.6, y: 0.48, z: 0.65, ao: 0 }); m.add(G.torus(0.42, 0.07, 6, 14), WOOD_D, { x: s * 0.6, y: 0.48, z: -0.65, ao: 0 }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.cyl(0.035, 0.035, 1.5, 5), WOOD_D, { x: sx * 0.92, y: 1.9, z: sz * 0.52, ao: 0 });
  for (let i = 0; i < 5; i++) m.add(bx(0.44, 0.07, 1.5, 0.02), cols[i % 2], { x: -0.88 + i * 0.44, y: 2.68, ao: 0 });
  for (let i = 0; i < 9; i++) m.add(G.ico(0.15, 0), r.pick([0xff7a3c, RED, YEL, 0x8fd14f]), { x: -0.7 + (i % 3) * 0.7 + r.range(-0.1, 0.1), y: 1.24, z: -0.35 + Math.floor(i / 3) * 0.35, ao: 0 });
}
export function fountain(B) {
  const m = B.matte, T = Math.PI * 2;
  m.add(G.cyl(3.25, 3.35, 0.62, 28), STONE, { y: 0.31, ao: 0.3 });
  m.add(G.torus(3.08, 0.22, 7, 28), tint(STONE, 0.1), { y: 0.64, rx: Math.PI / 2, ao: 0 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * T; m.add(bx(0.55, 0.78, 0.36, 0.08), STONE_D, { x: Math.cos(a) * 3.3, y: 0.39, z: Math.sin(a) * 3.3, ry: -a + Math.PI / 2, ao: 0.2 }); }
  B.gloss.add(G.cyl(2.92, 2.92, 0.08, 28), 0x4fbdea, { y: 0.56, ao: 0 });
  m.add(G.lathe("fountain", [[0.5, 0], [0.34, 0.3], [0.3, 1.1], [1.2, 1.3], [1.3, 1.42], [0.3, 1.5], [0.24, 2.2], [0.7, 2.34], [0.74, 2.44], [0.16, 2.5], [0.12, 2.9], [0, 3.0]], 14), STONE, { y: 0.5, ao: 0.3 });
  B.gloss.add(G.cyl(1.14, 1.14, 0.05, 16), 0x7fd6f5, { y: 1.9, ao: 0 });
  B.gloss.add(G.cyl(0.64, 0.64, 0.05, 12), 0x7fd6f5, { y: 2.93, ao: 0 });
  for (let i = 0; i < 8; i++) { // water falling from bowl to bowl
    const a = (i / 8) * T + 0.2;
    B.gloss.add(G.tube("fw1", [[0.7, 2.92, 0], [0.98, 2.75, 0], [1.06, 1.95, 0]], 0.04, 6, 5), 0xd8f4ff, { ry: -a, ao: 0 });
    B.gloss.add(G.tube("fw2", [[1.28, 1.9, 0], [1.78, 1.68, 0], [1.98, 0.62, 0]], 0.055, 6, 5), 0xd8f4ff, { ry: -a, ao: 0 });
    B.gloss.add(G.torus(0.2, 0.035, 4, 10), 0xf2fcff, { x: Math.cos(a) * 1.98, y: 0.61, z: Math.sin(a) * 1.98, rx: Math.PI / 2, ao: 0 });
  }
  B.gloss.add(G.cyl(0.03, 0.07, 0.7, 6), 0xd8f4ff, { y: 3.8, ao: 0 }); B.gloss.add(G.sphere(0.12, 8, 6), 0xf2fcff, { y: 4.2, ao: 0 });
}
export function bandstand(B) {
  const m = B.matte;
  m.add(G.cyl(3.5, 3.6, 0.6, 8), 0xf0e6d0, { y: 0.3, ao: 0.25 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; m.add(G.cyl(0.09, 0.11, 3, 6), WHITE, { x: Math.cos(a) * 3.2, y: 2.1, z: Math.sin(a) * 3.2, ao: 0.1 }); m.add(bx(2.5, 0.5, 0.06, 0.03), 0x7fc6a4, { x: Math.cos(a + Math.PI / 8) * 3.0, y: 0.95, z: Math.sin(a + Math.PI / 8) * 3.0, ry: -(a + Math.PI / 8) + Math.PI / 2, ao: 0 }); }
  m.add(G.cone(4.1, 1.6, 8), 0x5aa870, { y: 4.4, ao: 0.15, top: 0x8fd6a4 });
  m.add(G.sphere(0.22, 8, 6), 0xe9b949, { y: 5.3, ao: 0 });
}
export function stage(B, r) {
  const m = B.matte;
  m.add(G.cyl(3.3, 3.4, 0.7, 20), 0x2a2f5a, { y: 0.35, ao: 0.2 });
  B.glow.add(G.torus(3.3, 0.08, 5, 24), 0xff4fa3, { y: 0.72, rx: Math.PI / 2, ao: 0 });
  // drums, a bass, a mic
  m.add(G.cyl(0.55, 0.55, 0.5, 14), RED, { y: 1.0, z: -0.8, rx: Math.PI / 2, ao: 0.1 });
  m.add(G.cyl(0.3, 0.3, 0.25, 12), 0xfffaf0, { x: -0.9, y: 1.45, z: -0.6, ao: 0 });
  B.metal.add(G.cyl(0.4, 0.4, 0.02, 14), 0xe9b949, { x: 0.9, y: 1.8, z: -0.7, rx: 0.2, ao: 0 });
  m.add(G.cyl(0.02, 0.02, 1.5, 5), 0xcfd6e0, { x: 1.2, y: 1.45, z: 1.0, ao: 0 }); m.add(G.sphere(0.08, 8, 6), 0x3a3f52, { x: 1.2, y: 2.22, z: 1.0, ao: 0 });
  for (const s of [-1, 1]) { m.add(bx(0.9, 1.2, 0.7, 0.08), 0x1c2040, { x: s * 2.3, y: 1.3, z: -1.2, ao: 0.1 }); B.glow.add(G.cyl(0.26, 0.26, 0.02, 12), 0x4ff0ff, { x: s * 2.3, y: 1.4, z: -0.84, rx: Math.PI / 2, ao: 0 }); }
  pool(B, 0, 0, 7, 0xff7ad0);
}
export function container(B, r) {
  const cols = [0xd9614c, 0x4d8fd1, 0x3a9d8f, 0xf2b84b, 0x8a6fd1];
  for (let i = 0; i < 2; i++) {
    const c = r.pick(cols);
    B.matte.add(bx(2.5, 1.25, 2.5, 0.05), c, { y: 0.63 + i * 1.27, ry: i * 0.12, ao: 0.25 });
    for (let k = 0; k < 6; k++) B.matte.add(G.hard(0.06, 1.1, 2.54), tint(c, -0.14), { x: -1.0 + k * 0.4, y: 0.63 + i * 1.27, ry: i * 0.12, ao: 0 });
  }
}
export function buoy(B) {
  B.matte.add(G.cyl(0.6, 0.7, 0.5, 12), RED, { y: 0.25, ao: 0.3 });
  B.matte.add(G.cone(0.6, 1.0, 12), WHITE, { y: 1.0, ao: 0.15 });
  B.matte.add(G.cyl(0.62, 0.62, 0.16, 12), WHITE, { y: 0.3, ao: 0 });
  (B.night ? B.glow : B.matte).add(G.sphere(0.14, 8, 6), 0xffe14f, { y: 1.6, ao: 0 });
}
export function tram(B, r) {
  const m = B.matte, c = r.pick([0xe8483f, 0xffb02e, 0x3fa7e8]);
  m.add(bx(2.3, 2.3, 3.4, 0.3, 3), c, { y: 1.55, ao: 0.22 });
  m.add(bx(2.34, 0.5, 3.44, 0.2, 2), WHITE, { y: 1.15, ao: 0 });
  m.add(bx(2.1, 0.2, 3.2, 0.08), 0x39405a, { y: 2.78, ao: 0 });
  m.add(bx(2.0, 0.4, 3.0, 0.08), 0x2e2f3a, { y: 0.3, ao: 0 });
  const g = B.night ? B.glow : B.gloss, gc = B.night ? 0xffe9a8 : 0x9cc8e8;
  for (const s of [-1, 1]) { for (let i = -1; i <= 1; i++) g.add(bx(0.05, 0.7, 0.8, 0.02), gc, { x: s * 1.16, y: 1.95, z: i * 1.0, ao: 0 }); g.add(bx(1.7, 0.7, 0.05, 0.02), gc, { y: 1.95, z: s * 1.71, ao: 0 }); B.glow.add(G.sphere(0.12, 8, 6), 0xfff3cf, { x: 0.7, y: 0.9, z: s * 1.72, ao: 0 }); B.glow.add(G.sphere(0.12, 8, 6), 0xfff3cf, { x: -0.7, y: 0.9, z: s * 1.72, ao: 0 }); }
  m.add(G.cyl(0.03, 0.03, 0.9, 4), IRON, { y: 3.3, rz: 0.4, ao: 0 });
}
/** A puddle on the road, flat and shiny, with a darker wet rim. r: half its length. */
export function puddle(B, r, rad) {
  B.matte.add(G.cyl(1, 1, 0.012, 20), 0x2c3344, { sx: rad * 0.95 * 1.12, sz: rad * 1.12, y: 0.004, ao: 0 });
  B.gloss.add(G.cyl(1, 1, 0.014, 20), 0x46566e, { sx: rad * 0.95, sz: rad, y: 0.008, ao: 0, top: 0x55688a });
  B.gloss.add(G.cyl(1, 1, 0.016, 14), 0x7d93b4, { x: rad * 0.25, z: -rad * 0.2, sx: rad * 0.3, sz: rad * 0.22, y: 0.01, ao: 0 });
}
/** Traffic cones: three in a row, or a little group. */
export function cones(B, r) {
  for (const [x, z] of [[-0.5, 0], [0, 0.35], [0.5, -0.1]]) {
    B.matte.add(bx(0.5, 0.06, 0.5, 0.02), 0x3a3f52, { x, z, y: 0.03, ao: 0.2 });
    B.matte.add(G.cone(0.2, 0.72, 12), 0xff6a2a, { x, z, y: 0.42, ao: 0.15 });
    for (const y of [0.3, 0.52]) B.matte.add(G.cyl(0.16 - (y - 0.3) * 0.25, 0.17 - (y - 0.3) * 0.25, 0.09, 12), WHITE, { x, z, y, ao: 0 });
  }
}
/** A red and white barrier on two feet. */
export function barrier(B, r) {
  const m = B.matte;
  for (const s of [-1, 1]) { m.add(bx(0.12, 1.0, 0.12, 0.03), 0x8f96a3, { x: s * 0.9, y: 0.5, ao: 0.15 }); m.add(bx(0.5, 0.08, 0.6, 0.03), 0x3a3f52, { x: s * 0.9, y: 0.04, ao: 0.2 }); }
  for (const y of [0.85, 0.45]) { const n = 6; for (let i = 0; i < n; i++) m.add(bx(1.9 / n + 0.005, 0.24, 0.08, 0.02), i % 2 ? RED : WHITE, { x: -0.95 + (i + 0.5) * (1.9 / n), y, ao: 0 }); }
  (B.night ? B.glow : B.gloss).add(G.sphere(0.08, 8, 6), 0xffb02e, { x: -0.9, y: 1.06, ao: 0 });
}
/** A cement mixer, its drum tilted up. */
export function mixer(B, r) {
  const m = B.matte, c = r.pick([0xffb02e, RED, 0x3fa7e8]);
  m.add(bx(2.0, 0.25, 1.3, 0.05), 0x3a3f52, { y: 0.55, ao: 0.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.cyl(0.3, 0.3, 0.16, 12), 0x2e2f3a, { x: sx * 0.7, y: 0.3, z: sz * 0.7, rx: Math.PI / 2, ao: 0 });
  m.add(G.lathe("drum", [[0.2, 0], [0.72, 0.35], [0.8, 0.75], [0.55, 1.2], [0.28, 1.35], [0.2, 1.3]], 16), c, { y: 0.95, x: -0.2, rz: -0.55, ao: 0.25 });
  for (let i = 0; i < 3; i++) m.add(G.torus(0.6 - i * 0.12, 0.03, 4, 14), tint(c, -0.2), { y: 1.35 + i * 0.25, x: -0.2 + 0.4 + i * 0.14, rz: -0.55, rx: Math.PI / 2, ao: 0 });
  m.add(bx(0.5, 0.9, 0.9, 0.08), 0x7b8798, { x: 0.8, y: 1.1, ao: 0.15 });
  m.add(G.ico(0.5, 1), 0xb9b3aa, { x: 0.3, y: 0.0, z: 1.0, sy: 0.35, ao: 0.3 });
}
/** A beach parasol and a towel. */
export function parasol(B, r) {
  const m = B.matte, cols = r.pick([[RED, WHITE], [0x3fa7e8, WHITE], [YEL, 0xff7eb6], [0x3ecf8e, WHITE]]);
  m.add(G.cyl(0.035, 0.035, 2.3, 6), WHITE, { y: 1.15, rz: 0.1, ao: 0.1 });
  m.add(G.cone(1.25, 0.55, 8), cols[0], { y: 2.28, x: -0.12, rz: 0.1, ao: 0.1, paint: (x, y, z) => (Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 2 ? cols[0] : cols[1]) });
  m.add(bx(0.9, 0.02, 1.8, 0.01), r.pick([0xff7eb6, 0x8e6cf0, YEL, 0x3fa7e8]), { x: 0.9, y: 0.02, ao: 0 });
}
/** A few people standing together, chatting (they don't move out of the way). */
export function crowd(B, r) {
  const n = 4;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.5; B.push({ x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, ry: -a - Math.PI / 2 }); person(B, r, r.chance(0.25)); B.pop(); }
  if (r.chance(0.5)) { B.gloss.add(G.sphere(0.22, 12, 8), r.pick([RED, YEL, 0x3fa7e8]), { y: 0.22, x: 0.1, ao: 0.2, paint: (x, y, z) => (Math.floor(Math.atan2(z, x) * 1.9 + 4) % 2 ? WHITE : RED) }); }
}
/** A heap of sand or gravel. */
export function sandpile(B, r) {
  const c = r.pick([0xe8cf98, 0xcfc2a8, 0xd9b98a]);
  B.matte.add(G.cone(1.7, 1.3, 9), c, { y: 0.62, sz: 0.8, ry: r() * 3, ao: 0.4, top: tint(c, 0.12) });
  if (r.chance(0.5)) B.matte.add(bx(0.06, 1.2, 0.2, 0.02), WOOD_D, { x: 0.5, y: 1.0, rz: -0.5, ao: 0 });
}
/** Concrete pipes lying on their side. */
export function pipes(B, r) {
  for (const [x, y, z] of [[-0.6, 0.5, 0], [0.6, 0.5, 0], [0, 1.35, 0]]) { B.matte.add(G.cyl(0.55, 0.55, 2.0, 14, true), 0xb9b3aa, { x, y, z, rx: Math.PI / 2, ao: 0.3 }); B.matte.add(G.torus(0.49, 0.06, 4, 14), 0x8f8b8a, { x, y, z: 1.0, ao: 0 }); }
}
const OBST = { bollard, crates, barrel, cart, fountain, bandstand, stage, container, buoy, tram, planter, bench, cones, barrier, mixer, parasol, crowd, rock: (B, r) => { rock(B, r, 1.25); B.push({ x: 0.75, z: 0.4 }); rock(B, r, 0.6); B.pop(); } };
export function obstacle(B, r, kind) { (OBST[kind] ?? bollard)(B, r); }

// ------------------------------------------------------------------ things to duck under
// Drawn across the road: x from -half to +half (x = +right as the rider sees it is handled by
// the caller), the lowest edge exactly at `clear`. from/to limit it to part of the road.
function hazard(B, x0, x1, y, z = 0) {
  const n = Math.max(2, Math.round((x1 - x0) / 0.55));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) B.matte.add(bx(w + 0.01, 0.3, 0.3, 0.045), i % 2 ? RED : WHITE, { x: x0 + w * (i + 0.5), y: y + 0.15, z, ao: 0 });
}
export function gate(B, r, kind, clear, half, from, to, walk) {
  const m = B.matte;
  const x0 = Math.max(-half - walk, from), x1 = Math.min(half + walk, to);
  const full = from < -half && to > half;
  const post = (x, h, c = IRON, rad = 0.12) => m.add(G.cyl(rad, rad * 1.2, h, 8), c, { x, y: h / 2, ao: 0.15 });
  const edge = half + walk - 0.25;
  switch (kind) {
    case "banner": {
      post(-edge, clear + 1.3, 0x6b4a32); post(edge, clear + 1.3, 0x6b4a32);
      const c = r.pick([RED, 0x3fa7e8, 0x3ecf8e, 0xffb02e]);
      m.add(bx(edge * 2, 1.0, 0.08, 0.03), c, { y: clear + 0.72, ao: 0 });
      m.add(bx(edge * 2 - 1, 0.5, 0.1, 0.03), WHITE, { y: clear + 0.72, ao: 0 });
      hazard(B, -edge, edge, clear);
      break;
    }
    case "bunting": {
      post(-edge, clear + 1.5, WHITE, 0.09); post(edge, clear + 1.5, WHITE, 0.09);
      const cols = [RED, YEL, 0x3fa7e8, 0x3ecf8e, 0xff7eb6];
      const n = Math.round(edge * 2 / 0.62);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = -edge + u * edge * 2, sag = Math.sin(u * Math.PI) * 0.75;
        m.add(G.cone(0.3, 0.62, 3), cols[i % cols.length], { x, y: clear + 0.75 - sag + 0.31 + (0.75 - sag) * 0, rz: Math.PI, sz: 0.12, ao: 0 });
      }
      m.add(G.tube("bunt" + Math.round(edge * 10), [[-edge, 1.45, 0], [-edge / 2, 0.92, 0], [0, 0.7, 0], [edge / 2, 0.92, 0], [edge, 1.45, 0]], 0.025, 16, 4), 0x6b4a32, { y: clear, ao: 0 });
      hazard(B, -1.2, 1.2, clear);
      break;
    }
    case "towngate": {
      const tw = 3.4, th = clear + 7.5;
      for (const s of [-1, 1]) {
        m.add(bx(tw, th, 5, 0.25, 2), STONE, { x: s * (half + tw / 2 + 0.2), y: th / 2, ao: 0.25, top: tint(STONE, 0.08) });
        m.add(G.cone(2.9, 3.4, 4), 0xb5473a, { x: s * (half + tw / 2 + 0.2), y: th + 1.7, ry: Math.PI / 4, ao: 0.1 });
        for (let i = 0; i < 3; i++) (B.night ? B.glow : B.gloss).add(G.hard(0.5, 0.9, 0.06), B.night ? 0xffe9a8 : 0x5b86b8, { x: s * (half + tw / 2 + 0.2), y: 3 + i * 2.6, z: 2.52, ao: 0 });
      }
      m.add(bx(half * 2 + 0.6, 4.2, 4.4, 0.2, 2), tint(STONE, -0.06), { y: clear + 2.3, ao: 0.15 });
      m.add(G.arch(half - 0.2, half + 0.5, 4.6, 16), STONE_D, { y: clear - half + 0.2, sy: 1, ao: 0 });
      m.add(G.cyl(1.1, 1.1, 0.16, 20), WHITE, { y: clear + 3.2, z: 2.24, rx: Math.PI / 2, ao: 0 });
      m.add(G.hard(0.08, 0.8, 0.05), IRON, { y: clear + 3.5, z: 2.34, ao: 0 }); m.add(G.hard(0.55, 0.08, 0.05), IRON, { x: 0.25, y: clear + 3.2, z: 2.34, ao: 0 });
      m.add(G.roof(half * 2 + 1.4, 2.2, 5), 0xb5473a, { y: clear + 4.4, ao: 0.1 });
      hazard(B, -half, half, clear, 2.3); hazard(B, -half, half, clear, -2.3);
      break;
    }
    case "arch": case "tunnel": {
      const deep = kind === "tunnel" ? 3 : 2.2, c = kind === "tunnel" ? 0x8f8b8a : 0xe9b7a0;
      const W = half + walk + 0.6;
      for (const s of [-1, 1]) m.add(bx(1.6, clear + 2.8, deep, 0.15), c, { x: s * (W + 0.3), y: (clear + 2.8) / 2, ao: 0.25 });
      m.add(bx(W * 2 + 2.2, 2.6, deep, 0.2, 2), c, { y: clear + 1.5, ao: 0.1, top: tint(c, 0.1) });
      if (kind === "tunnel") { for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; rockAt(B, Math.cos(a) * (W + 1.4), clear + 1.2 + Math.sin(a) * 2.6, 0, 1.4 + (i % 3) * 0.3, r); }  const nb = Math.round(W * 2 / 0.9); for (let i = 0; i < nb; i++) for (const sz of [-1, 1]) m.add(bx(W * 2 / nb - 0.04, 0.6, 0.3, 0.07), i % 2 ? 0xb1acaa : 0x77736f, { x: -W + (i + 0.5) * (W * 2 / nb), y: clear + 0.62, z: sz * (deep / 2 + 0.02), ao: 0 });
        for (let i = 0; i < 7; i++) m.add(G.ico(0.55, 1), r.pick(LEAF), { x: r.range(-W, W), y: clear + 3.0 + r.range(0, 0.9), z: r.range(-0.8, 0.8), sy: 0.6, ao: 0.3 }); }
      else { m.add(G.roof(W * 2 + 2.6, 1.3, deep + 0.5), 0xb5473a, { y: clear + 2.8, ao: 0.1 }); for (let i = -1; i <= 1; i++) (B.night ? B.glow : B.gloss).add(G.hard(0.8, 0.9, 0.06), B.night ? 0xffe9a8 : 0x5b86b8, { x: i * 2.4, y: clear + 1.7, z: deep / 2 + 0.01, ao: 0 }); }
      hazard(B, -W + 0.2, W - 0.2, clear, deep / 2); hazard(B, -W + 0.2, W - 0.2, clear, -deep / 2);
      break;
    }
    case "awning": {
      const side = x0 < -half ? -1 : 1; // which side it hangs from
      const cols = r.pick(AWNINGS), len = x1 - x0, n = Math.round(len / 0.5);
      for (let i = 0; i < n; i++) m.add(bx(len / n + 0.01, 0.1, 3.4, 0.03), cols[i % 2], { x: x0 + (i + 0.5) * (len / n), y: clear + 0.3 + Math.abs(i - (side < 0 ? 0 : n - 1)) * 0.03, ao: 0 });
      post(side < 0 ? x1 - 0.15 : x0 + 0.15, clear + 0.3, WHITE, 0.07);
      hazard(B, x0, x1, clear, 1.6); hazard(B, x0, x1, clear, -1.6);
      break;
    }
    case "branch": {
      const side = !full && x0 > -half ? 1 : -1; // the tree stands on this side
      const tx = side * (half + walk * 0.6), th = clear + 2.4, c = r.pick(LEAF);
      m.add(G.cyl(0.42, 0.72, th, 9), WOOD_D, { x: tx, y: th / 2, ao: 0.35, top: tint(WOOD_D, 0.12) });
      for (const [x, y, z, rad, t] of [[0, 1.3, 0, 2.3, 0], [1.5, 0.6, 0.6, 1.6, -0.1], [-1.5, 0.7, -0.5, 1.7, -0.1], [0.3, 2.6, -0.2, 1.6, 0.12], [-0.4, 0.9, 1.5, 1.4, 0], [0.5, 0.8, -1.5, 1.5, -0.08]])
        m.add(G.ico(rad, 1), tint(c, t), { x: tx + x, y: th + y, z, sy: 0.85, ry: r() * 6, ao: 0.45, top: tint(c, t + 0.2) });
      const reach = full ? side * -(half + 0.5) : side < 0 ? x1 : x0;
      m.add(G.tube("br" + Math.round((reach - tx) * 10) + "," + Math.round(clear * 10), [[tx, clear + 1.7, 0], [(tx + reach) / 2, clear + 0.8, 0.25], [reach, clear + 0.46, 0]], 0.24, 10, 7), WOOD_D, { ao: 0 });
      const a = Math.min(tx, reach), b = Math.max(tx, reach);
      for (let x = a + 0.7; x < b; x += 1.05) { const lc = r.pick(LEAF); m.add(G.ico(0.72, 1), lc, { x, y: clear + 1.35 + r.range(0, 0.2), z: r.range(-0.45, 0.45), sy: 0.8, ry: r() * 6, ao: 0.4, top: tint(lc, 0.2) }); }
      hazard(B, Math.max(x0, -half - 0.3), Math.min(x1, half + 0.3), clear);
      break;
    }
    case "crane": {
      const W = half + walk + 1.2;
      for (const s of [-1, 1]) { m.add(bx(0.7, clear + 6.5, 0.7, 0.08), YEL, { x: s * W, y: (clear + 6.5) / 2, ao: 0.2 }); m.add(bx(1.6, 0.5, 2.4, 0.1), IRON, { x: s * W, y: 0.25, ao: 0 }); }
      m.add(bx(W * 2 + 2, 0.9, 1.1, 0.1), YEL, { y: clear + 6.2, ao: 0.1 });
      m.add(bx(1.4, 0.8, 1.4, 0.1), 0x39405a, { y: clear + 5.4, ao: 0 });
      for (const s of [-1, 1]) m.add(G.cyl(0.03, 0.03, 2.5, 4), IRON, { x: s * 1.6, y: clear + 3.9, ao: 0 });
      const c = r.pick([0xd9614c, 0x4d8fd1, 0x3a9d8f]);
      m.add(bx(half * 2 + 1, 2.4, 2.5, 0.08), c, { y: clear + 1.4, ao: 0.2 });
      for (let k = 0; k < Math.floor(half * 2 / 0.5); k++) m.add(G.hard(0.07, 2.2, 2.54), tint(c, -0.14), { x: -half + 0.2 + k * 0.5, y: clear + 1.4, ao: 0 });
      hazard(B, -half - 0.5, half + 0.5, clear, 1.2); hazard(B, -half - 0.5, half + 0.5, clear, -1.2);
      break;
    }
    case "pipe": {
      const W = half + walk + 0.3;
      for (const s of [-1, 1]) { m.add(bx(0.4, clear + 1.4, 0.4, 0.06), 0x7b8798, { x: s * W, y: (clear + 1.4) / 2, ao: 0.2 }); }
      for (let i = 0; i < 3; i++) m.add(G.cyl(0.26, 0.26, W * 2 + 1.5, 10), [YEL, 0x3fa7e8, RED][i], { y: clear + 0.52 + (i === 1 ? 0.5 : 0), z: (i - 1) * 0.5, rz: Math.PI / 2, ao: 0.1 });
      hazard(B, -half - 0.3, half + 0.3, clear);
      break;
    }
    case "cablecar": { // a footbridge between the terraces
      const W = half + walk + 0.4;
      for (const s of [-1, 1]) m.add(bx(1.6, clear + 1.3, 2.6, 0.2, 2), STONE, { x: s * (W + 0.6), y: (clear + 1.3) / 2, ao: 0.25 });
      m.add(bx(W * 2 + 2.8, 0.5, 2.4, 0.1), WOOD, { y: clear + 0.47, ao: 0.1 });
      for (const sz of [-1, 1]) { m.add(bx(W * 2 + 2.8, 0.1, 0.1, 0.03), WOOD_D, { y: clear + 1.7, z: sz * 1.1, ao: 0 }); for (let x = -W; x <= W; x += 1.2) m.add(bx(0.1, 1.0, 0.1, 0.03), WOOD_D, { x, y: clear + 1.2, z: sz * 1.1, ao: 0 }); }
      for (let x = -W + 0.6; x < W; x += 1.5) { m.add(bx(0.9, 0.3, 0.3, 0.06), WOOD_D, { x, y: clear + 1.0, z: 1.22, ao: 0 }); m.add(G.ico(0.26, 0), r.pick([RED, 0xff7eb6, YEL]), { x, y: clear + 1.26, z: 1.24, ao: 0 }); }
      hazard(B, -half - 0.3, half + 0.3, clear, 1.2); hazard(B, -half - 0.3, half + 0.3, clear, -1.2);
      break;
    }
    case "hook": { // a crane arm over part of the road, a crate swinging low on its hook
      const side = x0 < -half ? -1 : 1, W = half + walk + 1.4, tx = side * W, reach = side < 0 ? x1 : x0;
      m.add(bx(0.8, clear + 7.2, 0.8, 0.08), YEL, { x: tx, y: (clear + 7.2) / 2, ao: 0.2 }); m.add(bx(1.8, 0.5, 2.2, 0.1), IRON, { x: tx, y: 0.25, ao: 0 });
      m.add(bx(Math.abs(tx - reach) + 2.2, 0.7, 0.8, 0.08), YEL, { x: (tx + reach) / 2, y: clear + 7.0, ao: 0.1 });
      for (let k = 0; k < Math.floor(Math.abs(tx - reach) / 0.8); k++) m.add(G.hard(0.06, 0.66, 0.84), tint(YEL, -0.2), { x: tx - side * (0.6 + k * 0.8), y: clear + 7.0, ao: 0 });
      const cx = (x0 + x1) / 2, c = r.pick([0xd9614c, 0x4d8fd1, 0x3a9d8f, 0x8a6fd1]);
      m.add(G.cyl(0.03, 0.03, 4.3, 4), IRON, { x: cx - 0.3, y: clear + 4.85, ao: 0 }); m.add(G.cyl(0.03, 0.03, 4.3, 4), IRON, { x: cx + 0.3, y: clear + 4.85, ao: 0 });
      m.add(G.torus(0.16, 0.05, 5, 10, Math.PI * 1.4), IRON, { x: cx, y: clear + 2.75, ao: 0 });
      m.add(bx(Math.max(1.6, x1 - x0), 2.2, 2.2, 0.08), c, { x: cx, y: clear + 1.2, ao: 0.2 });
      for (let k = 0; k < 5; k++) m.add(G.hard(0.06, 2.0, 2.24), tint(c, -0.14), { x: cx - (x1 - x0) / 2 + 0.3 + k * ((x1 - x0 - 0.6) / 4), y: clear + 1.2, ao: 0 });
      hazard(B, x0, x1, clear, 1.12); hazard(B, x0, x1, clear, -1.12);
      break;
    }
    case "scaffold": { // scaffolding over the road: poles, boards and a green net
      const W = half + walk + 0.4;
      for (const sx of [-1, 1]) for (const sz of [-1.1, 1.1]) B.metal.add(G.cyl(0.06, 0.06, clear + 3.4, 6), 0xaab2c2, { x: sx * W, y: (clear + 3.4) / 2, z: sz, ao: 0.1 });
      for (const y of [clear + 0.12, clear + 2.3]) { m.add(bx(W * 2 + 0.6, 0.12, 2.6, 0.02), WOOD, { y, ao: 0.1 }); for (const sz of [-1.1, 1.1]) B.metal.add(G.cyl(0.05, 0.05, W * 2 + 0.6, 6), 0xaab2c2, { y: y + 0.9, z: sz, rz: Math.PI / 2, ao: 0 }); }
      for (const sx of [-1, 1]) B.metal.add(G.cyl(0.04, 0.04, clear * 1.3, 5), 0xaab2c2, { x: sx * W, y: clear / 2, z: 0, rx: 0.9, ao: 0 });
      m.add(bx(W * 2 + 0.6, 2.0, 0.04, 0.01), 0x3fa85a, { y: clear + 1.3, z: 1.25, ao: 0 });
      m.add(bx(1.6, 0.5, 0.06, 0.03), YEL, { y: clear + 1.4, z: 1.29, ao: 0 });
      hazard(B, -W + 0.1, W - 0.1, clear, 1.2); hazard(B, -W + 0.1, W - 0.1, clear, -1.2);
      break;
    }
    case "beam": { // a steel beam hanging from a crane over part of the road
      const a = Math.max(x0, -half - 0.4), b2 = Math.min(x1, half + 0.4), cx = (a + b2) / 2;
      B.metal.add(bx(b2 - a + 0.6, 0.12, 0.5, 0.02), 0xc8553d, { x: cx, y: clear + 0.06, ao: 0 });
      B.metal.add(bx(b2 - a + 0.6, 0.12, 0.5, 0.02), 0xc8553d, { x: cx, y: clear + 0.6, ao: 0 });
      B.metal.add(bx(b2 - a + 0.6, 0.5, 0.08, 0.02), tint(0xc8553d, -0.12), { x: cx, y: clear + 0.33, ao: 0 });
      for (const s of [-1, 1]) m.add(G.cyl(0.025, 0.025, 4.0, 4), IRON, { x: cx + s * (b2 - a) * 0.3, y: clear + 2.66, rz: -s * 0.2, ao: 0 });
      m.add(G.cyl(0.04, 0.04, 6, 4), IRON, { x: cx, y: clear + 7.6, ao: 0 });
      m.add(bx(0.4, 0.3, 0.3, 0.05), YEL, { x: cx, y: clear + 4.6, ao: 0 });
      hazard(B, a, b2, clear - 0.02, 0.32); hazard(B, a, b2, clear - 0.02, -0.32);
      break;
    }
    case "palm": { // a palm tree leaning right across part of the road
      const side = !full && x0 > -half ? 1 : -1, tx = side * (half + walk * 0.6), reach = full ? side * -(half + 0.5) : side < 0 ? x1 : x0;
      const n = 10, c = r.pick([0x3fae5a, 0x4fbf5f]);
      for (let i = 0; i < n; i++) { const u = i / n, u2 = (i + 1) / n, y0 = (clear + 0.9) * Math.sin(u * Math.PI / 2) * 1.0, y1 = (clear + 0.9) * Math.sin(u2 * Math.PI / 2); const xa = tx + (reach - tx) * u * u, xb = tx + (reach - tx) * u2 * u2; m.rod([xa, y0 + 0.3, 0], [xb, y1 + 0.3, 0], 0.24 - u * 0.08, i % 2 ? 0xa57b4c : 0x8f6840); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.push({ x: reach, y: clear + 1.25, ry: a }); frond(m, c, 0.9); B.pop(); }
      hazard(B, Math.max(x0, -half - 0.3), Math.min(x1, half + 0.3), clear);
      break;
    }
    case "neon": {
      const c = r.pick(NEON), c2 = r.pick(NEON);
      const a = Math.max(x0, -half - walk + 0.3), b = Math.min(x1, half + walk - 0.3);
      const postX = full ? [-edge, edge] : [x0 < -half ? -edge : edge];
      for (const px of postX) post(px, clear + 1.6, 0x2a2f5a, 0.1);
      m.add(bx(b - a, 1.0, 0.16, 0.06), 0x161a3a, { x: (a + b) / 2, y: clear + 0.75, ao: 0 });
      B.glow.add(bx(b - a - 0.3, 0.16, 0.22, 0.07, 2), c, { x: (a + b) / 2, y: clear + 0.1, ao: 0 });
      B.glow.add(bx(b - a - 0.3, 0.14, 0.22, 0.06, 2), c2, { x: (a + b) / 2, y: clear + 1.2, ao: 0 });
      const n = Math.max(1, Math.floor((b - a) / 1.3));
      for (let i = 0; i < n; i++) B.glow.add(G.torus(0.2, 0.05, 5, 12), i % 2 ? c2 : c, { x: a + (i + 0.5) * ((b - a) / n), y: clear + 0.68, z: 0.1, ao: 0 });
      pool(B, (a + b) / 2, 0, 4, c);
      break;
    }
    case "lanterns": {
      const a = Math.max(x0, -edge), b = Math.min(x1, edge);
      post(-edge, clear + 1.6, 0x2a2f5a, 0.08); post(edge, clear + 1.6, 0x2a2f5a, 0.08);
      m.add(G.tube("lan" + Math.round(edge * 10), [[-edge, 1.5, 0], [0, 1.15, 0], [edge, 1.5, 0]], 0.02, 10, 4), 0x161a3a, { y: clear, ao: 0 });
      const n = Math.max(2, Math.round((b - a) / 0.95));
      for (let i = 0; i < n; i++) {
        const x = a + (i + 0.5) * ((b - a) / n), c = [0xff6b5a, 0xffc94d, 0xff8fb8][i % 3];
        B.glow.add(G.sphere(0.34, 10, 8), c, { x, y: clear + 0.36, sy: 1.05, ao: 0.2 });
        m.add(G.cyl(0.14, 0.14, 0.06, 8), 0x161a3a, { x, y: clear + 0.72, ao: 0 }); m.add(G.cyl(0.14, 0.14, 0.05, 8), 0x161a3a, { x, y: clear + 0.02, ao: 0 });
        m.add(G.cyl(0.012, 0.012, 0.5, 3), 0x161a3a, { x, y: clear + 1.0, ao: 0 });
      }
      pool(B, (a + b) / 2, 0, 4.5, 0xffb070);
      break;
    }
  }
}
function rockAt(B, x, y, z, s, r) { const c = r.pick([0xa7a3a0, 0x8f8b8a, 0xb9b3aa]); B.matte.add(G.ico(1, 0), c, { x, y, z, s, sy: s * 0.8, ry: r() * 6, ao: 0.35 }); }

// ------------------------------------------------------------------ bumps
export function bump(B, kind, half) {
  const m = B.matte;
  if (kind === "hump") {
    const n = Math.round(half * 2 / 0.7), w = (half * 2) / n;
    for (let i = 0; i < n; i++) m.add(G.cyl(0.42, 0.42, w + 0.01, 10), i % 2 ? YEL : 0x2e2f3a, { x: -half + (i + 0.5) * w, y: -0.26, rz: Math.PI / 2, ao: 0 });
  } else if (kind === "ramp") {
    // rises towards -z, the way riders come
    m.add(G.slab("ramp", [[0, 0], [1.9, 0], [1.9, 0.5]], half * 2 - 0.4), WOOD, { ry: Math.PI / 2, z: 0.95, ao: 0.1 });
    for (let i = 0; i < 4; i++) m.add(bx(half * 2 - 0.4, 0.03, 0.08, 0.01), YEL, { y: 0.08 + i * 0.115, z: 0.62 - i * 0.44, rx: 0.257, ao: 0 });
  } else if (kind === "rails") {
    for (const z of [-0.72, 0.72]) B.metal.add(bx(half * 2 + 6, 0.07, 0.1, 0.02), 0xaab2c2, { y: 0.03, z, ry: 0.22, ao: 0 });
    for (let i = -6; i <= 6; i++) m.add(bx(0.3, 0.04, 2.2, 0.01), WOOD_D, { x: i * 1.0, y: 0.012, z: -i * 0.22, ry: 0.22, ao: 0 });
  }
}

// ------------------------------------------------------------------ start and finish
export function startArch(B, half, walk, color = 0x3fa7e8) {
  // a blow-up arch, like at a fun run
  const e = half + 1.0, g = B.gloss, leg = 3.2, stripe = (x, y) => (Math.floor((Math.atan2(y, x) / Math.PI) * 9 + 0.001) % 2 ? color : WHITE);
  g.add(G.torus(e, 0.55, 10, 27, Math.PI), color, { y: leg, ao: 0, paint: stripe, flat: true });
  for (const s of [-1, 1]) {
    g.add(G.cyl(0.55, 0.6, leg, 12), s < 0 ? WHITE : color, { x: s * e, y: leg / 2, ao: 0.2 });
    g.add(G.sphere(0.8, 12, 8), tint(color, -0.2), { x: s * e, y: 0.14, sy: 0.3, ao: 0 });
    B.matte.add(G.cyl(0.03, 0.03, 1.5, 5), WHITE, { x: s * e, y: leg + 0.4 + e * 0.38 + 1.0, z: 0, ao: 0 });
  }
  B.matte.add(bx(e * 1.2, 0.9, 0.12, 0.06), WHITE, { y: leg + e - 1.25, ao: 0 });
  for (let i = 0; i < 5; i++) B.matte.add(bx(0.5, 0.5, 0.16, 0.06), [RED, YEL, color, 0x3ecf8e, 0xff7eb6][i], { x: (i - 2) * e * 0.22, y: leg + e - 1.25, ao: 0 });
  for (const s of [-1, 1]) B.matte.rod([s * e * 0.55, leg + e - 0.85, 0], [s * e * 0.62, leg + e * 0.72, 0], 0.02, IRON);
}
/** A waiting customer (or anyone standing around). */
export function person(B, r, cheer = false) {
  const m = B.matte, shirt = r.pick([RED, 0x3fa7e8, 0x3ecf8e, YEL, 0xff7eb6, 0x8e6cf0, WHITE]), skin = r.pick([0xf2c8a2, 0xd9a47a, 0xa8714a, 0xf7d9bf]);
  const s = r.range(0.9, 1.08);
  B.push({ s });
  for (const x of [-0.1, 0.1]) m.add(G.cyl(0.07, 0.07, 0.6, 6), r.pick([0x39405a, 0x5a4a3a, 0x3a5f7a]), { x, y: 0.3, ao: 0.2 });
  for (const x of [-0.1, 0.1]) m.add(bx(0.13, 0.07, 0.22, 0.03), 0x2e2f3a, { x, y: 0.035, z: 0.04, ao: 0 }); // shoes
  m.add(bx(0.4, 0.55, 0.26, 0.11, 2), shirt, { y: 0.88, ao: 0.2 });
  m.add(G.sphere(0.19, 12, 10), skin, { y: 1.36, ao: 0.1 });
  m.add(G.sphere(0.04, 6, 4), skin, { y: 1.34, z: 0.19, ao: 0 }); // nose
  for (const ex of [-0.07, 0.07]) m.add(G.sphere(0.022, 6, 4), 0x2e2f3a, { x: ex, y: 1.4, z: 0.17, ao: 0 });
  m.add(G.dome(0.2, 10, 5), r.pick([0x3a2a20, 0x6b4a32, 0xe9b949, 0x2e2f3a, 0xc8553d]), { y: 1.38, ao: 0 });
  for (const sx of [-1, 1]) {
    if (cheer) m.rod([sx * 0.22, 1.08, 0], [sx * 0.36, 1.6, 0.05], 0.055, shirt, { caps: true });
    else m.rod([sx * 0.22, 1.08, 0], [sx * 0.28, 0.66, 0.06], 0.055, shirt, { caps: true });
  }
  B.pop();
}
export function finishZone(B, r, half, walk) {
  const m = B.matte, e = half + 0.9, H = 7.5;
  // two towers of parcels hold the banner up
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const w = [1.6, 1.4, 1.5, 1.25, 1.35, 1.15][i], c = i % 2 ? 0xd9a467 : 0xc98f52, t = { x: s * (e + 0.35) + (i % 2 ? 0.08 : -0.06) * s, y: i * 1.25 + 0.625, ry: ((i % 3) - 1) * 0.14 };
    m.add(bx(w, 1.25, w, 0.08), c, { ...t, ao: 0.2 });
    m.add(bx(w + 0.02, 1.27, 0.24, 0.02), 0xf3e2b8, { ...t, ao: 0 });
    if (i % 2) m.add(bx(0.5, 0.34, 0.03, 0.02), WHITE, { ...t, x: t.x + 0.2, y: t.y + 0.2, z: w / 2 + 0.01, ao: 0 });
  }
  m.add(bx(e * 2 + 2.6, 1.7, 0.5, 0.14, 2), RED, { y: H + 0.85, ao: 0.1 });
  const nq = Math.round((e * 2 + 1.6) / 0.5), cw = (e * 2 + 1.6) / nq;
  for (let i = 0; i < nq; i++) for (let j = 0; j < 2; j++) for (const sz of [-1, 1]) m.add(G.hard(cw, 0.5, 0.04), (i + j) % 2 ? 0x2e2f3a : WHITE, { x: -e - 0.8 + (i + 0.5) * cw, y: H + 0.6 + j * 0.5, z: sz * 0.255, ao: 0 });
  // a golden parcel with a bow on top
  B.metal.add(bx(1.3, 1.1, 1.0, 0.1, 2), 0xf2c14e, { y: H + 2.25, ao: 0.15 });
  B.gloss.add(bx(1.34, 1.14, 0.22, 0.04), RED, { y: H + 2.25, ao: 0 }); B.gloss.add(bx(0.22, 1.14, 1.04, 0.04), RED, { y: H + 2.25, ao: 0 });
  for (const s of [-1, 1]) B.gloss.add(G.torus(0.22, 0.08, 6, 12), RED, { x: s * 0.22, y: H + 2.95, rz: s * 0.5, ao: 0 });
  // balloons tied to the towers
  const cols = [RED, YEL, 0x3fa7e8, 0x3ecf8e, 0xff7eb6, 0x8e6cf0];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const bx = s * (e + 0.35) + r.range(-0.9, 0.9), by = H + 2.4 + r.range(0, 1.6), bz = r.range(-0.6, 0.6);
    B.gloss.add(G.sphere(0.45, 12, 10), cols[(i + (s > 0 ? 3 : 0)) % 6], { x: bx, y: by, z: bz, sy: 1.18, ao: 0.12 });
    B.gloss.add(G.cone(0.08, 0.12, 5), cols[(i + (s > 0 ? 3 : 0)) % 6], { x: bx, y: by - 0.56, z: bz, ao: 0 });
    m.rod([bx, by - 0.6, bz], [s * (e + 0.35), H, 0], 0.012, WHITE);
  }
  // chequered paint on the road
  const n = Math.round(half * 2 / 0.8), w = (half * 2) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) m.add(G.hard(w, 0.02, 0.8), WHITE, { x: -half + (i + 0.5) * w, y: 0.022, z: (j - 1) * 0.8, ao: 0 });
  // customers along the last metres
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; B.push({ x: s * (half + 0.9 + r.range(0, walk - 1.2)), z: 3 + Math.floor(i / 2) * 2.6 + r.range(-0.6, 0.6), ry: -s * Math.PI / 2 + r.range(-0.4, 0.4), y: 0.14 }); person(B, r, i % 3 !== 0); B.pop(); }
  // a table to put things on
  m.add(bx(half * 1.2, 0.1, 1.2, 0.03), WOOD, { y: 0.9, z: 20, ao: 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.cyl(0.06, 0.06, 0.9, 5), WOOD_D, { x: sx * half * 0.55, y: 0.45, z: 20 + sz * 0.5, ao: 0 });
}
/** A delivery bay beside the road (endless shift). */
export function dropBay(B, r) {
  const m = B.matte;
  const n = 6;
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) m.add(G.hard(0.86, 0.02, 0.86), 0x3ecf8e, { x: -2.15 + i * 0.86, y: 0.022, z: -1.3 + j * 0.86, ao: 0 });
  for (const s of [-1, 1]) m.add(G.cyl(0.1, 0.12, 3.6, 8), WHITE, { x: s * 2.6, y: 1.8, ao: 0.1 });
  m.add(bx(5.4, 0.9, 0.2, 0.08, 2), 0x3ecf8e, { y: 3.4, ao: 0 });
  m.add(bx(4.6, 0.5, 0.24, 0.06), WHITE, { y: 3.4, ao: 0 });
  B.matte.add(G.cone(0.5, 0.7, 4), 0x3ecf8e, { y: 4.4, rz: Math.PI, ao: 0 });
  // the sign: a parcel on each side of an arrow down to the bay (on both faces)
  for (const f of [-1, 1]) {
    for (const x of [-1.5, 1.5]) {
      m.add(G.hard(0.44, 0.36, 0.03), 0xc98a4b, { x, y: 3.4, z: f * 0.13, ao: 0 });
      m.add(G.hard(0.44, 0.06, 0.035), 0xa86c33, { x, y: 3.5, z: f * 0.132, ao: 0 });
      m.add(G.hard(0.07, 0.36, 0.04), 0x3fa7e8, { x, y: 3.4, z: f * 0.134, ao: 0 });
    }
    m.add(G.hard(0.16, 0.2, 0.03), 0x2fb57a, { y: 3.52, z: f * 0.13, ao: 0 });
    m.add(G.cone(0.22, 0.22, 3), 0x2fb57a, { y: 3.33, z: f * 0.125, rz: Math.PI, sz: 0.12, ao: 0 });
  }
}
/** A windsock on a pole: shows where the wind blows. dir: +1 blows to the rider's right. */
export function windsock(B, dir) {
  B.matte.add(G.cyl(0.05, 0.07, 4.2, 6), WHITE, { y: 2.1, ao: 0.1 });
  for (let i = 0; i < 4; i++) B.matte.add(G.cyl(0.26 - i * 0.045, 0.3 - i * 0.045, 0.42, 8, true), i % 2 ? WHITE : RED, { x: -dir * (0.25 + i * 0.4), y: 4.0 - i * 0.05, rz: Math.PI / 2, ao: 0 });
}

// ------------------------------------------------------------------ landmarks
export function landmark(B, r, kind) {
  const m = B.matte;
  switch (kind) {
    case "clocktower": {
      const wall = 0xf2c9a0, GOLD = 0xe9b949;
      m.add(bx(6.2, 1.4, 6.2, 0.2), STONE_D, { y: 0.7, ao: 0.3 });
      m.add(bx(5, 11.6, 5, 0.25, 2), wall, { y: 7.0, ao: 0.25, top: 0xf8e2c2 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 8; i++) m.add(bx(0.72, 0.62, 0.72, 0.08), i % 2 ? STONE : tint(STONE, -0.1), { x: sx * 2.3, y: 1.8 + i * 1.36, z: sz * 2.3, ao: 0 });
      m.add(bx(5.9, 0.5, 5.9, 0.12), STONE, { y: 12.9, ao: 0 });
      m.add(bx(5.3, 4.3, 5.3, 0.2, 2), tint(wall, 0.12), { y: 15.3, ao: 0.12 });
      m.add(bx(6.0, 0.5, 6.0, 0.12), STONE, { y: 17.6, ao: 0 });
      for (let i = 0; i < 4; i++) {
        B.push({ ry: i * Math.PI / 2 });
        for (const y of [4.6, 9.0]) { // tall windows with a round top
          m.add(bx(1.2, 2.0, 0.14, 0.06), WHITE, { y, z: 2.5, ao: 0 }); m.add(G.cyl(0.6, 0.6, 0.14, 14), WHITE, { y: y + 1.0, z: 2.5, rx: Math.PI / 2, ao: 0 });
          (B.night ? B.glow : B.gloss).add(G.hard(0.84, 1.8, 0.06), B.night ? 0xffe9a8 : 0x5b86b8, { y, z: 2.56, ao: 0 }); (B.night ? B.glow : B.gloss).add(G.cyl(0.42, 0.42, 0.06, 12), B.night ? 0xffe9a8 : 0x7fa8d0, { y: y + 1.0, z: 2.56, rx: Math.PI / 2, ao: 0 });
          m.add(bx(1.5, 0.14, 0.3, 0.04), STONE, { y: y - 1.05, z: 2.58, ao: 0 });
        }
        if (i === 0) { m.add(bx(1.7, 2.5, 0.2, 0.1), WOOD_D, { y: 2.45, z: 2.52, ao: 0.2 }); m.add(G.cyl(0.85, 0.85, 0.2, 14), WOOD_D, { y: 3.7, z: 2.52, rx: Math.PI / 2, ao: 0 }); B.metal.add(G.sphere(0.09, 6, 4), GOLD, { x: 0.5, y: 2.4, z: 2.66, ao: 0 }); }
        m.add(G.cyl(1.75, 1.75, 0.14, 26), WHITE, { y: 15.3, z: 2.68, rx: Math.PI / 2, ao: 0 });
        B.metal.add(G.torus(1.75, 0.13, 6, 26), GOLD, { y: 15.3, z: 2.74, ao: 0 });
        for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; m.add(G.hard(k % 3 ? 0.07 : 0.12, k % 3 ? 0.2 : 0.34, 0.05), IRON, { x: Math.sin(a) * 1.42, y: 15.3 + Math.cos(a) * 1.42, z: 2.77, rz: -a, ao: 0 }); }
        m.add(bx(0.17, 0.95, 0.06, 0.03), IRON, { x: Math.sin(-1.05) * 0.42, y: 15.3 + Math.cos(-1.05) * 0.42, z: 2.79, rz: 1.05, ao: 0 });
        m.add(bx(0.11, 1.35, 0.06, 0.03), IRON, { x: Math.sin(1.05) * 0.6, y: 15.3 + Math.cos(1.05) * 0.6, z: 2.81, rz: -1.05, ao: 0 });
        B.metal.add(G.sphere(0.14, 8, 6), GOLD, { y: 15.3, z: 2.83, ao: 0 });
        m.add(G.cone(0.55, 1.5, 4), 0xb5473a, { x: 2.6, y: 18.6, z: 2.6, ry: Math.PI / 4, ao: 0 });
        B.pop();
      }
      m.add(G.cone(4.0, 5.4, 4), 0xb5473a, { y: 20.55, ry: Math.PI / 4, ao: 0.2, top: 0xd9715a });
      B.metal.add(G.sphere(0.42, 10, 8), GOLD, { y: 23.5, ao: 0 });
      m.add(G.cyl(0.05, 0.05, 1.8, 5), IRON, { y: 24.6, ao: 0 }); m.add(G.slab("flag", [[0, 0], [1.3, 0.3], [0, 0.7]], 0.04), RED, { y: 24.7, ao: 0 });
      break;
    }
    case "towercrane": {
      const YC = 0xffb02e;
      m.add(bx(5, 1.2, 5, 0.1), 0x9aa0a8, { y: 0.6, ao: 0.3 });
      for (let i = 0; i < 11; i++) { m.add(bx(1.6, 2.1, 1.6, 0.04), YC, { y: 2.2 + i * 2.1, ao: i ? 0 : 0.2 }); for (const s of [-1, 1]) B.metal.add(G.hard(1.64, 0.08, 0.08), tint(YC, -0.2), { y: 2.2 + i * 2.1 + s * 0.6, z: 0.8, rz: s * 0.8, ao: 0 }); }
      m.add(bx(2.2, 1.6, 2.4, 0.1), 0xfffaf0, { y: 25.2, z: 0.6, ao: 0.1 }); (B.night ? B.glow : B.gloss).add(G.hard(2.0, 0.8, 0.06), 0x5b86b8, { y: 25.4, z: 1.82, ao: 0 });
      m.add(bx(1.0, 1.0, 28, 0.06), YC, { y: 26.6, z: 8, ao: 0 });
      for (let k = 0; k < 26; k++) B.metal.add(G.hard(0.06, 0.96, 0.06), tint(YC, -0.2), { y: 26.6, z: -4 + k, rx: 0.8, ao: 0 });
      m.add(bx(1.8, 1.4, 2.4, 0.06), 0x8f96a3, { y: 26.5, z: -5.4, ao: 0.1 });
      m.add(G.cone(0.6, 3.2, 4), YC, { y: 29, ry: Math.PI / 4, ao: 0 });
      m.add(G.cyl(0.03, 0.03, 12, 4), IRON, { y: 20.6, z: 16, ao: 0 });
      m.add(bx(2.6, 0.5, 0.5, 0.04), 0xc8553d, { y: 14.4, z: 16, ao: 0 });
      break;
    }
    case "ferris": {
      const R = 11, c = [RED, YEL, 0x3fa7e8, 0x3ecf8e, 0xff7eb6, 0x8e6cf0];
      for (const s of [-1, 1]) { m.rod([s * 1.6, 0, -4], [s * 0.9, R + 1.2, 0], 0.3, WHITE); m.rod([s * 1.6, 0, 4], [s * 0.9, R + 1.2, 0], 0.3, WHITE); }
      B.push({ y: R + 1.2 });
      for (const s of [-1, 1]) { m.add(G.torus(R, 0.18, 6, 40), WHITE, { x: s * 0.8, ry: Math.PI / 2, ao: 0 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; m.rod([s * 0.8, 0, 0], [s * 0.8, Math.cos(a) * R, Math.sin(a) * R], 0.06, WHITE); } }
      m.add(G.cyl(0.6, 0.6, 2.4, 12), 0x8f96a3, { rz: Math.PI / 2, ao: 0 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, y = Math.cos(a) * R, z = Math.sin(a) * R; m.add(bx(1.6, 1.2, 1.4, 0.18, 2), c[i % c.length], { y: y - 1.0, z, ao: 0.15 }); m.add(G.cyl(0.04, 0.04, 0.7, 4), IRON, { y: y - 0.2, z, ao: 0 }); (B.night ? B.glow : B.gloss).add(G.sphere(0.14, 6, 4), 0xfff3cf, { x: 1.0, y, z, ao: 0 }); }
      B.pop();
      m.add(bx(6, 0.6, 10, 0.1), 0xfffaf0, { y: 0.3, ao: 0.2 });
      break;
    }
    case "lighthouse": {
      m.add(G.cyl(4.6, 5.6, 1.4, 14), 0x8f8b8a, { y: 0.5, ao: 0.35 });
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4; rockAt(B, Math.cos(a) * 5.4, 0.4, Math.sin(a) * 5.4, 1.1 + (i % 3) * 0.35, r); }
      for (let i = 0; i < 5; i++) m.add(G.cyl(2.8 - i * 0.2, 3.0 - i * 0.2, 2.8, 20), i % 2 ? WHITE : RED, { y: 2.6 + i * 2.8, ao: i ? 0 : 0.25 });
      m.add(G.cyl(2.9, 2.5, 0.4, 20), IRON, { y: 15.4, ao: 0 });
      m.add(G.torus(2.75, 0.06, 5, 20), IRON, { y: 16.5, rx: Math.PI / 2, ao: 0 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; m.add(G.cyl(0.04, 0.04, 1.0, 5), IRON, { x: Math.cos(a) * 2.75, y: 16.05, z: Math.sin(a) * 2.75, ao: 0 }); }
      (B.night ? B.glow : B.gloss).add(G.cyl(1.5, 1.5, 2.2, 12), B.night ? 0xfff3a8 : 0xd8f0ff, { y: 16.7, ao: 0 });
      B.glow.add(G.sphere(0.6, 10, 8), 0xfff3a8, { y: 16.7, ao: 0 });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.add(G.cyl(0.06, 0.06, 2.2, 5), IRON, { x: Math.cos(a) * 1.52, y: 16.7, z: Math.sin(a) * 1.52, ao: 0 }); }
      m.add(G.cone(2.0, 1.7, 14), RED, { y: 18.65, ao: 0.1 }); B.metal.add(G.sphere(0.3, 8, 6), 0xe9b949, { y: 19.6, ao: 0 });
      m.add(bx(1.3, 2.3, 0.4, 0.1), 0x39405a, { y: 2.35, z: 2.85, ao: 0.2 }); m.add(bx(1.6, 0.2, 0.6, 0.05), 0x8f8b8a, { y: 1.3, z: 3.0, ao: 0 });
      for (const [y, a] of [[6.4, 0.5], [9.6, -0.6], [12.4, 0.2]]) { const rad = 3.0 - ((y - 1.2) / 14) * 1.0; B.push({ ry: a }); m.add(bx(0.8, 1.1, 0.3, 0.08), WHITE, { y, z: rad - 0.06, ao: 0 }); (B.night ? B.glow : B.gloss).add(G.hard(0.5, 0.8, 0.1), B.night ? 0xffe9a8 : 0x5b86b8, { y, z: rad + 0.06, ao: 0 }); B.pop(); }
      break;
    }
    case "ship": {
      m.add(G.slab("hull", [[-10, 2.4], [-9, 0], [8, 0], [11, 2.6]], 5.5, 0.3), 0x39405a, { ao: 0.3 });
      m.add(G.slab("hull2", [[-10, 2.4], [11, 2.6], [11.2, 3.2], [-10.2, 3.0]], 5.7, 0.1), RED, { ao: 0 });
      m.add(bx(7, 2.6, 4, 0.3, 2), WHITE, { x: -4, y: 4.3, ao: 0.15 });
      m.add(bx(4, 1.8, 3.2, 0.3, 2), WHITE, { x: -4.5, y: 6.4, ao: 0.1 });
      m.add(G.cyl(0.8, 0.9, 3, 12), RED, { x: -5.5, y: 8.4, ao: 0.1 }); m.add(G.cyl(0.84, 0.84, 0.6, 12), IRON, { x: -5.5, y: 9.6, ao: 0 });
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) m.add(bx(2.3, 1.2, 2.2, 0.05), [0xd9614c, 0x4d8fd1, 0x3a9d8f, 0xf2b84b][(i + k) % 4], { x: 2 + i * 2.4, y: 3.7 + k * 1.22, ao: 0.2 });
      (B.night ? B.glow : B.gloss).add(bx(3.6, 0.7, 3.3, 0.1), B.night ? 0xffe9a8 : 0x5b86b8, { x: -4.5, y: 6.7, ao: 0 });
      m.add(bx(4.3, 0.2, 3.5, 0.08), 0x39405a, { x: -4.5, y: 7.4, ao: 0 });
      m.add(G.cyl(0.07, 0.09, 4.2, 6), WHITE, { x: -3, y: 9.4, ao: 0 }); m.add(bx(0.06, 0.06, 2.2, 0.02), WHITE, { x: -3, y: 10.6, ao: 0 }); B.glow.add(G.sphere(0.14, 6, 4), 0xff4f4f, { x: -3, y: 11.6, ao: 0 });
      m.add(bx(20.6, 0.22, 5.74, 0.05), WHITE, { x: 0.5, y: 2.2, ao: 0 });
      for (let i = 0; i < 16; i++) for (const sz of [-1, 1]) m.add(G.cyl(0.04, 0.04, 0.8, 5), WHITE, { x: -9.4 + i * 1.3, y: 3.5, z: sz * 2.75, ao: 0 });
      for (const sz of [-1, 1]) m.add(bx(19.8, 0.07, 0.07, 0.02), WHITE, { x: 0.35, y: 3.9, z: sz * 2.75, ao: 0 });
      for (let i = 0; i < 2; i++) m.add(G.torus(0.34, 0.11, 6, 14), i ? WHITE : RED, { x: -7.2 + i * 5.6, y: 4.4, z: 2.06, ao: 0 });
      B.metal.add(G.torus(0.3, 0.07, 5, 10), IRON, { x: 9.6, y: 2.0, z: 2.5, ry: 0.3, ao: 0 });
      for (let i = 0; i < 5; i++) (B.night ? B.glow : B.gloss).add(G.cyl(0.3, 0.3, 0.1, 10), B.night ? 0xffe9a8 : 0x5b86b8, { x: -6.6 + i * 1.3, y: 4.5, z: 2.0, rx: Math.PI / 2, ao: 0 });
      break;
    }
    case "windmill": {
      m.add(G.cyl(4.3, 4.5, 0.6, 14), STONE_D, { y: 0.3, ao: 0.2 });
      m.add(G.cyl(2.2, 3.4, 9, 14), WHITE, { y: 5.1, ao: 0.3, top: 0xf7f1e4 });
      m.add(G.cyl(3.9, 3.9, 0.16, 14), WOOD, { y: 4.1, ao: 0 });
      m.add(G.torus(3.85, 0.06, 5, 14), WOOD_D, { y: 5.0, rx: Math.PI / 2, ao: 0 });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; m.add(G.cyl(0.05, 0.05, 0.9, 5), WOOD_D, { x: Math.cos(a) * 3.85, y: 4.6, z: Math.sin(a) * 3.85, ao: 0 }); m.rod([Math.cos(a) * 2.7, 3.0, Math.sin(a) * 2.7], [Math.cos(a) * 3.7, 4.05, Math.sin(a) * 3.7], 0.05, WOOD_D); }
      m.add(G.dome(2.5, 14, 6), 0x8c4a3a, { y: 9.55, sy: 1.15, ao: 0.1, top: 0xb5603f }); B.metal.add(G.sphere(0.2, 8, 6), 0xe9b949, { y: 12.5, ao: 0 });
      m.add(bx(1.4, 2.4, 0.4, 0.1), WOOD_D, { y: 1.8, z: 3.2, ao: 0.2 }); m.add(G.cyl(0.7, 0.7, 0.4, 12), WOOD_D, { y: 3.0, z: 3.2, rx: Math.PI / 2, ao: 0 }); B.metal.add(G.sphere(0.08, 6, 4), 0xe9b949, { x: 0.4, y: 1.8, z: 3.42, ao: 0 });
      for (const [y, a] of [[6.6, 0.9], [6.6, -0.9], [8.2, 2.6]]) { const rad = 3.4 - ((y - 0.6) / 9) * 1.2; B.push({ ry: a }); m.add(bx(0.9, 1.1, 0.3, 0.08), 0x7a5236, { y, z: rad - 0.08, ao: 0 }); (B.night ? B.glow : B.gloss).add(G.hard(0.6, 0.8, 0.1), B.night ? 0xffe9a8 : 0x5b86b8, { y, z: rad + 0.04, ao: 0 }); B.pop(); }
      B.push({ y: 9.6, z: 2.75, rz: 0.5 });
      for (let i = 0; i < 4; i++) {
        B.push({ rz: i * Math.PI / 2 });
        m.add(bx(0.2, 6.6, 0.16, 0.05), WOOD_D, { y: 3.3, ao: 0 });
        m.add(bx(1.25, 4.7, 0.03, 0.01), 0xf7ecd2, { x: 0.82, y: 4.05, z: -0.02, ao: 0 });
        for (const x of [0.22, 1.45]) m.add(bx(0.07, 4.8, 0.08, 0.02), WOOD, { x, y: 4.05, z: 0.03, ao: 0 });
        for (let k = 0; k < 7; k++) m.add(bx(1.3, 0.06, 0.08, 0.02), WOOD, { x: 0.82, y: 1.7 + k * 0.78, z: 0.03, ao: 0 });
        B.pop();
      }
      m.add(G.cyl(0.36, 0.36, 0.9, 10), WOOD_D, { z: -0.2, rx: Math.PI / 2, ao: 0 }); m.add(G.cone(0.3, 0.5, 10), 0x8c4a3a, { z: 0.45, rx: Math.PI / 2, ao: 0 });
      B.pop();
      break;
    }
    case "pond": {
      B.glass.add(G.cyl(9, 9, 0.06, 26), 0x56c8f0, { y: 0.06, sz: 0.7, ao: 0 });
      m.add(G.torus(9, 0.4, 5, 26), 0xd8c7a0, { y: 0.05, rx: Math.PI / 2, sy: 0.7, ao: 0 });
      for (let i = 0; i < 5; i++) { const a = i * 1.3, d = 3 + (i % 3) * 1.6; m.add(G.cyl(0.6, 0.6, 0.04, 9), 0x4fb56a, { x: Math.cos(a) * d, y: 0.11, z: Math.sin(a) * d * 0.7, ao: 0 }); if (i % 2) m.add(G.ico(0.16, 0), 0xff9ec4, { x: Math.cos(a) * d, y: 0.2, z: Math.sin(a) * d * 0.7, ao: 0 }); }
      for (let i = 0; i < 3; i++) { const x = -2 + i * 2.2, z = 1 - i * 1.4; B.gloss.add(G.sphere(0.3, 10, 8), 0xfffaf0, { x, y: 0.25, z, sy: 0.7, sz: 1.3, ao: 0.1 }); B.gloss.add(G.sphere(0.16, 8, 6), 0xfffaf0, { x, y: 0.52, z: z + 0.3, ao: 0 }); B.gloss.add(G.cone(0.06, 0.16, 5), 0xff8a3c, { x, y: 0.5, z: z + 0.5, rx: Math.PI / 2, ao: 0 }); }
      break;
    }
    case "playground": {
      m.add(G.cyl(5, 5, 0.1, 20), 0xf0dca4, { y: 0.05, ao: 0 });
      for (const s of [-1, 1]) { m.rod([s * 1.6, 0, -2.2], [0, 3, -2], 0.08, RED); m.rod([s * 1.6, 0, -1.8], [0, 3, -2], 0.08, RED); }
      m.rod([-0.01, 3, -2], [0.01, 3, 1.6], 0.08, RED);
      for (const s of [-1, 1]) { m.rod([s * 1.6, 0, 1.4], [0, 3, 1.6], 0.08, RED); m.rod([s * 1.6, 0, 1.8], [0, 3, 1.6], 0.08, RED); }
      for (const z of [-0.8, 0.5]) { m.rod([0, 3, z - 0.25], [0.3, 0.8, z - 0.25], 0.02, IRON); m.rod([0, 3, z + 0.25], [0.3, 0.8, z + 0.25], 0.02, IRON); m.add(bx(0.2, 0.06, 0.6, 0.02), YEL, { x: 0.3, y: 0.8, z, ao: 0 }); }
      m.add(G.slab("slide", [[0, 0], [3.4, 0], [3.4, 0.3], [0.2, 2.2], [0, 2.2]], 0.9, 0.05), 0x3fa7e8, { x: 2.4, z: -0.5, ry: Math.PI / 2, ao: 0.1 });
      break;
    }
    case "carousel": {
      const cols = [RED, 0x3fa7e8, YEL, 0x3ecf8e, 0xff7eb6, 0x8e6cf0], sect = (x, y, z) => (Math.floor((Math.atan2(x, z) / Math.PI + 1) * 6 + 0.001) % 2 ? RED : WHITE);
      m.add(G.cyl(4.1, 4.3, 0.5, 24), 0xfff1d6, { y: 0.25, ao: 0.2 });
      m.add(G.cyl(4.0, 4.0, 0.06, 24), RED, { y: 0.52, ao: 0, paint: sect, flat: true });
      B.metal.add(G.torus(4.15, 0.08, 5, 24), 0xe9b949, { y: 0.5, rx: Math.PI / 2, ao: 0 });
      m.add(G.cyl(0.55, 0.55, 4.2, 12), RED, { y: 2.6, ao: 0.1, paint: sect, flat: true });
      for (let k = 0; k < 6; k++) (B.night ? B.glow : B.gloss).add(bx(0.5, 1.0, 0.06, 0.2), B.night ? 0xffe9a8 : 0xbfe3f5, { x: Math.cos(k * 1.047) * 0.56, y: 2.9, z: Math.sin(k * 1.047) * 0.56, ry: -k * 1.047 + Math.PI / 2, ao: 0 });
      for (let i = 0; i < 6; i++) { // horses going up and down
        const a = (i / 6) * Math.PI * 2, c = cols[i], up = (i % 2) * 0.45;
        B.push({ x: Math.cos(a) * 2.95, z: Math.sin(a) * 2.95, ry: -a, y: 1.2 + up });
        B.metal.add(G.cyl(0.04, 0.04, 4.2, 6), 0xe9b949, { y: 1.4 - up, ao: 0 });
        B.gloss.add(bx(0.42, 0.5, 1.1, 0.2, 2), WHITE, { y: 0.3, ao: 0.15 });
        B.gloss.add(bx(0.3, 0.7, 0.36, 0.14, 2), WHITE, { y: 0.74, z: 0.42, rx: 0.5, ao: 0 });
        B.gloss.add(bx(0.26, 0.3, 0.52, 0.12, 2), WHITE, { y: 1.05, z: 0.7, rx: 0.25, ao: 0 });
        B.gloss.add(bx(0.44, 0.14, 0.5, 0.06), c, { y: 0.57, z: -0.05, ao: 0 }); B.gloss.add(bx(0.1, 0.6, 0.12, 0.04), c, { y: 0.9, z: 0.24, rx: 0.5, ao: 0 });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.gloss.add(G.cyl(0.055, 0.045, 0.55, 6), WHITE, { x: sx * 0.13, y: -0.15, z: sz * 0.36, rx: -sz * 0.35, ao: 0 });
        B.gloss.add(G.cone(0.09, 0.5, 6), c, { y: 0.35, z: -0.6, rx: -2.2, ao: 0 });
        B.pop();
      }
      m.add(G.cone(4.7, 2.3, 12), RED, { y: 5.85, ry: Math.PI / 12, ao: 0.05, paint: (x, y, z) => (Math.floor((Math.atan2(x, z) / Math.PI + 1) * 6 + 0.5) % 2 ? RED : 0xfffaf0), flat: true });
      m.add(G.cyl(4.7, 4.7, 0.5, 24, true), YEL, { y: 4.5, ao: 0, paint: (x, y, z) => (Math.floor((Math.atan2(x, z) / Math.PI + 1) * 12 + 0.001) % 2 ? YEL : RED), flat: true });
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; B.glow.add(G.sphere(0.1, 6, 4), 0xfff3cf, { x: Math.cos(a) * 4.74, y: 4.2, z: Math.sin(a) * 4.74, ao: 0 }); }
      B.metal.add(G.sphere(0.36, 10, 8), 0xe9b949, { y: 7.2, ao: 0 });
      m.add(G.cyl(0.04, 0.04, 1.0, 5), IRON, { y: 7.9, ao: 0 }); m.add(G.slab("flag", [[0, 0], [1.3, 0.3], [0, 0.7]], 0.04), YEL, { y: 7.9, ao: 0 });
      break;
    }
  }
  function door() { m.add(bx(1.2, 2.2, 0.2, 0.08), WOOD_D, { y: 1.1, z: 3.2, ao: 0.2 }); }
}

/** A market stall on the pavement. */
export function stall(B, r) {
  const m = B.matte, cols = r.pick(AWNINGS);
  m.add(bx(2.6, 0.9, 1.1, 0.06), WOOD, { y: 0.45, ao: 0.3 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.cyl(0.04, 0.04, 2.6, 5), WOOD_D, { x: sx * 1.25, y: 1.3, z: sz * 0.5, ao: 0 });
  for (let i = 0; i < 6; i++) m.add(bx(0.46, 0.07, 1.7, 0.02), cols[i % 2], { x: -1.15 + i * 0.46, y: 2.62, z: 0.15, rx: 0.16, ao: 0 });
  const goods = r.pick([[0xff7a3c, RED], [YEL, 0x8fd14f], [0xb07bff, 0xff7eb6], [0xf3e2b8, WOOD]]);
  for (let i = 0; i < 10; i++) m.add(G.ico(0.14, 0), goods[i % 2], { x: -1.0 + (i % 5) * 0.5, y: 1.02, z: -0.2 + Math.floor(i / 5) * 0.4, ao: 0 });
}
export function cafe(B, r) {
  const m = B.matte, c = r.pick(AWNINGS)[0];
  m.add(G.cyl(0.5, 0.5, 0.05, 12), WHITE, { y: 0.78, ao: 0 }); m.add(G.cyl(0.05, 0.05, 0.78, 5), IRON, { y: 0.39, ao: 0 });
  m.add(G.cyl(0.03, 0.03, 2.3, 5), WHITE, { y: 1.5, ao: 0 }); m.add(G.cone(1.2, 0.5, 8), c, { y: 2.6, ao: 0.1 });
  for (const s of [-1, 1]) { m.add(bx(0.4, 0.05, 0.4, 0.02), c, { x: s * 0.85, y: 0.48, ao: 0 }); m.add(bx(0.05, 0.5, 0.4, 0.02), c, { x: s * 1.04, y: 0.75, ao: 0 }); for (const z of [-0.16, 0.16]) m.add(G.cyl(0.02, 0.02, 0.48, 4), IRON, { x: s * 0.85, y: 0.24, z, ao: 0 }); }
}
export { WOOD, WOOD_D, STONE, IRON, WHITE, RED, YEL, LEAF, WARM };
