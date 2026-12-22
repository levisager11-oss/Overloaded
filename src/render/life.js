// The life of the city: people walking, chatting and waving, pigeons that fly up, gulls, chimney smoke
// and leaves on the wind. Only to look at: nobody here is ever in the way. Everyone near the courier is
// drawn from a few models; how each one moves is worked out by the graphics card.
import * as THREE from "three";
import { Builder, G, KIND as K, tint } from "./builder.js";
import { film, filmPatch } from "./film.js";
import { dotTexture } from "./textures.js";
import { THEMES, SEA_THEMES } from "../data/routes.js";
import { rng, clamp } from "../util.js";

const CURB = 0.14, CHUNK = 40;
/** What someone is doing (the first number of iA). */
export const DO = { stand: 0, walk: 1, wave: 2, cheer: 3, sit: 4, talk: 5, gasp: 6 };
// ------------------------------------------------------------------ models
// Parts are tied to a bone (aB.x) and take one of the person's own colours (aB.y): 0 as painted,
// 1 skin, 2 top, 3 legs, 4 hair.
const BONE = { body: 0, head: 1, armL: 2, armR: 4, legL: 6, legR: 8 };
class FolkBuilder extends Builder {
  constructor() { super(); this.b = []; }
  part(bone, slot, fn) { fn(this); while (this.b.length < this.count * 4) this.b.push(bone, slot, 0, 0); return this; }
  build() { const g = super.build(); g.setAttribute("aB", new THREE.BufferAttribute(new Uint8Array(this.b), 4)); return g; }
}
const W = 0xffffff, DARK = 0x26262e, RED = 0xe2473a;
/** What the seven kinds of people look like: v picks clothes, hair and what they carry. */
function folkGeo(v) {
  const f = new FolkBuilder(), P = (b, s, fn) => f.part(BONE[b], s, fn), skirt = v === 1 || v === 6, coat = v === 2, kid = v === 3, apron = v === 5;
  // legs, each in one piece: the knee bends softly where the leg is at its height
  for (const [side, th] of [[1, "legL"], [-1, "legR"]]) {
    const x = side * 0.088, bare = skirt || kid, k = bare ? [[0, 0.06], [0.046, 0.08], [0.05, 0.2], [0.062, 0.31], [0.055, 0.42], [0.07, 0.6], [0.075, 0.8], [0, 0.8]] : [[0, 0.055], [0.078, 0.06], [0.076, 0.1], [0.072, 0.4], [0.088, 0.62], [0.094, 0.78], [0, 0.82]];
    P(th, bare ? 1 : 3, (m) => m.add(G.lathe(bare ? "legB" : "legT", k, 11), W, { x, ao: 0.1, k: bare ? K.skin : K.cloth }));
    if (kid) P(th, 3, (m) => m.add(G.lathe("shorts", [[0.092, 0.46], [0.094, 0.48], [0.098, 0.78], [0, 0.8]], 11), W, { x, ao: 0.1, k: K.cloth }));
    P(th, 0, (m) => { const c = [0x5a3a28, RED, 0x3a3f52, 0xfff4e4, 0x3f7fa0, 0x2e2a2a, 0x7a4a5a][v]; m.add(G.lump(3, 2, 0.02), c, { x, y: 0.055, z: 0.04, sx: 0.074, sy: 0.06, sz: 0.125, ao: 0.2 }); m.add(G.sphere(1, 12, 5), kid ? RED : tint(c, -0.35), { x, y: 0.02, z: 0.042, sx: 0.081, sy: 0.026, sz: 0.134, ao: 0 }); if (bare) m.add(G.lathe("sock", [[0.052, 0.06], [0.054, 0.17], [0.05, 0.19], [0, 0.19]], 11), W, { x, ao: 0 }); });
  }
  // body
  P("body", skirt || coat ? 2 : 3, (m) => m.add(G.lathe(`hip${skirt ? 1 : coat ? 2 : 0}`, skirt ? [[0.27, 0.44], [0.25, 0.46], [0.2, 0.62], [0.155, 0.84], [0, 0.86]] : coat ? [[0.23, 0.5], [0.22, 0.52], [0.19, 0.7], [0.17, 0.86], [0, 0.88]] : [[0, 0.69], [0.11, 0.7], [0.158, 0.75], [0.168, 0.82], [0.158, 0.88], [0, 0.9]], 14), W, { sz: 0.82, ao: 0.15, k: K.cloth, sway: skirt ? (x, y, z, u) => (1 - u) * 0.02 : 0 }));
  P("body", 2, (m) => { m.add(G.lathe(`torso${v === 5 || v === 0 ? 1 : 0}`, v === 5 ? [[0.17, 0.8], [0.215, 0.88], [0.215, 0.98], [0.195, 1.1], [0.13, 1.19], [0.05, 1.21], [0, 1.21]] : [[0.155, 0.8], [0.165, 0.9], [0.19, 1.05], [0.17, 1.14], [0.1, 1.2], [0.05, 1.21], [0, 1.21]], 16), W, { sz: 0.78, ao: 0.15, k: K.cloth }); });
  P("body", 1, (m) => m.add(G.cyl(0.055, 0.06, 0.1, 9), W, { y: 1.22, ao: 0 }));
  if (coat) P("body", 0, (m) => { m.add(G.torus(0.095, 0.042, 7, 14), 0xf2b83c, { y: 1.205, rx: Math.PI / 2, ao: 0, k: K.cloth }); m.add(G.box(0.1, 0.32, 0.04, 0.02), 0xf2b83c, { x: 0.06, y: 1.03, z: 0.165, rz: 0.1, ao: 0, k: K.cloth }); for (let i = 0; i < 3; i++) m.add(G.sphere(0.017, 6, 5), DARK, { x: -0.03, y: 1.0 - i * 0.12, z: 0.158 + i * 0.008, ao: 0 }); });
  if (apron) P("body", 0, (m) => { m.add(G.lathe("apron", [[0.236, 0.5], [0.232, 0.52], [0.224, 0.88], [0.205, 1.06], [0.19, 1.07]], 12, 0), 0xfff8ec, { sz: 0.8, z: 0.012, ao: 0.1, k: K.cloth, paint: () => 0xfff8ec }); });
  if (kid) P("body", 0, (m) => { m.add(G.box(0.26, 0.3, 0.14, 0.05), 0x3f9fc8, { y: 1.02, z: -0.2, ao: 0.1, k: K.cloth }); m.add(G.box(0.2, 0.12, 0.05, 0.03), 0xffcf3a, { y: 0.96, z: -0.28, ao: 0 }); for (const s of [-1, 1]) m.add(G.torus(0.13, 0.018, 5, 12, Math.PI), 0x2f7fa0, { x: s * 0.1, y: 1.05, z: -0.02, ry: Math.PI / 2, rx: 0, ao: 0 }); });
  if (v === 4) P("body", 0, (m) => { m.rod([-0.14, 1.17, 0.05], [0.2, 0.82, 0.08], 0.016, 0x7a4a30, { seg: 5 }); m.rod([-0.14, 1.17, -0.05], [0.2, 0.82, -0.08], 0.016, 0x7a4a30, { seg: 5 }); m.add(G.box(0.08, 0.22, 0.26, 0.04), 0x9a5a34, { x: 0.235, y: 0.76, ao: 0.1, k: K.cloth }); });
  if (v === 0) P("body", 0, (m) => { for (const s of [-1, 1]) m.rod([s * 0.085, 1.17, 0.105], [s * 0.1, 0.84, 0.135], 0.013, 0x5a3a28, { seg: 5 }); });
  // arms, in one piece as well: straight down from the shoulder, a little away from the body
  for (const [q, up] of [[1, "armL"], [-1, "armR"]]) {
    const short = kid || v === 5 || v === 1, t = { x: q * 0.178, y: 1.13, rz: q * 0.17 }, pts = [[0, -0.47], [0.036, -0.46], [0.041, -0.36], [0.046, -0.23], [0.056, -0.1], [0.06, -0.03], [0.045, 0.025], [0, 0.045]];
    P(up, short ? 1 : 2, (m) => m.add(G.lathe("arm", pts, 11), W, { ...t, ao: 0, k: short ? K.skin : K.cloth }));
    P(up, 2, (m) => m.add(short ? G.lathe("sleeveS", [[0.066, -0.19], [0.07, -0.18], [0.069, -0.05], [0.052, 0.035], [0, 0.055]], 12) : G.lathe("cuff", [[0.042, -0.47], [0.049, -0.465], [0.05, -0.42], [0.043, -0.41]], 11), W, { ...t, ao: 0, k: K.cloth }));
    P(up, 1, (m) => { m.add(G.sphere(1, 10, 8), W, { x: q * 0.262, y: 0.632, z: 0.008, sx: 0.036, sy: 0.054, sz: 0.046, ao: 0, k: K.skin }); m.add(G.sphere(1, 7, 6), W, { x: q * 0.246, y: 0.645, z: 0.048, sx: 0.016, sy: 0.03, sz: 0.018, rx: 0.4, ao: 0, k: K.skin }); });
  }
  if (v === 6) P("armL", 0, (m) => { m.add(G.box(0.1, 0.17, 0.24, 0.05), 0x8c3a4a, { x: 0.29, y: 0.42, z: 0.04, ao: 0.1 }); m.add(G.torus(0.085, 0.012, 5, 12, Math.PI), 0x6a2a38, { x: 0.29, y: 0.5, z: 0.04, ry: Math.PI / 2, sy: 1.5, ao: 0 }); });
  if (v === 1) P("armL", 0, (m) => { m.add(G.lathe("basketF", [[0.09, 0.42], [0.14, 0.55], [0.15, 0.58], [0.12, 0.58], [0, 0.47]], 12), 0xc49a5a, { x: 0.3, z: 0.04, sz: 1.25, ao: 0.2, k: K.thatch }); m.add(G.torus(0.13, 0.012, 5, 14, Math.PI), 0xa87f44, { x: 0.3, y: 0.57, z: 0.04, ao: 0 }); for (let i = 0; i < 4; i++) m.add(G.sphere(0.045, 7, 6), [RED, 0xffb03a, 0x7fae48, RED][i], { x: 0.3 + (i - 1.5) * 0.05, y: 0.59, z: 0.04 + (i % 2) * 0.07 - 0.03, ao: 0 }); });
  // head: a little too big, like in a drawn film
  const hy = 1.44, hr = 0.178;
  P("head", 1, (m) => {
    m.add(G.sphere(1, 20, 16), W, { y: hy, sx: hr * 0.95, sy: hr * 1.08, sz: hr * 0.96, ao: 0.08, k: K.skin }); m.add(G.sphere(1, 12, 8), W, { y: hy - 0.095, z: 0.035, sx: 0.115, sy: 0.085, sz: 0.112, ao: 0, k: K.skin });
    for (const s of [-1, 1]) m.add(G.sphere(1, 8, 6), W, { x: s * 0.17, y: hy - 0.01, sx: 0.025, sy: 0.046, sz: 0.034, ao: 0, k: K.skin });
    m.add(G.sphere(1, 9, 7), 0xffd8c8, { y: hy - 0.02, z: 0.178, sx: v === 5 ? 0.042 : 0.031, sy: 0.031, sz: 0.036, ao: 0, k: K.skin });
  });
  P("head", 0, (m) => {
    for (const s of [-1, 1]) {
      m.add(G.sphere(1, 12, 9), 0xfffdf8, { x: s * 0.066, y: hy + 0.035, z: 0.142, sx: 0.04, sy: 0.048, sz: 0.03, ao: 0 });
      m.add(G.sphere(1, 9, 7), [0x4a2f1c, 0x2f5f3a, 0x2f4f7f, 0x3a2418, 0x2f5f6f, 0x4a2f1c, 0x4f6f8f][v], { x: s * 0.062, y: hy + 0.032, z: 0.163, sx: 0.022, sy: 0.028, sz: 0.014, ao: 0 });
      m.add(G.sphere(0.007, 5, 4), 0xffffff, { x: s * 0.062 + 0.008, y: hy + 0.043, z: 0.176, ao: 0 });
      m.add(G.sphere(1, 8, 6), 0xf59a86, { x: s * 0.098, y: hy - 0.045, z: 0.13, sx: 0.028, sy: 0.018, sz: 0.012, ao: 0 });
    }
    m.add(G.torus(0.045, 0.0085, 5, 10, Math.PI * 0.8), 0x9c3f3a, { y: hy - 0.055, z: 0.163, rz: Math.PI * 1.1, rx: 0.15, ao: 0 });
    if (v === 6) { for (const s of [-1, 1]) m.add(G.torus(0.048, 0.006, 5, 16), 0x4a3a34, { x: s * 0.066, y: hy + 0.03, z: 0.178, ao: 0 }); m.add(G.hard(0.04, 0.008, 0.008), 0x4a3a34, { y: hy + 0.035, z: 0.182, ao: 0 }); }
    if (coat) { m.add(G.dome(0.192, 18, 6), 0xd8574a, { y: hy + 0.055, sy: 0.95, ao: 0, k: K.cloth }); m.add(G.torus(0.182, 0.03, 7, 20), 0xf7e6d0, { y: hy + 0.075, rx: Math.PI / 2, ao: 0, k: K.cloth }); m.add(G.sphere(0.052, 9, 7), 0xf7e6d0, { y: hy + 0.25, ao: 0, k: K.cloth }); }
    if (kid) { m.add(G.dome(0.193, 18, 6), 0xf2b83c, { y: hy + 0.05, sy: 0.9, ao: 0, k: K.cloth }); m.add(G.sphere(1, 14, 6), 0xe07a2c, { y: hy + 0.065, z: 0.19, sx: 0.12, sy: 0.014, sz: 0.09, rx: 0.18, ao: 0 }); }
    if (apron) { m.add(G.lathe("chefhat", [[0.13, 0], [0.135, 0.1], [0.19, 0.16], [0.2, 0.23], [0.14, 0.3], [0, 0.32]], 16), 0xfffaf0, { y: hy + 0.12, ao: 0.1, k: K.cloth }); }
  });
  P("head", 4, (m) => { // hair and brows
    for (const s of [-1, 1]) m.add(G.box(0.062, 0.016, 0.018, 0.006), W, { x: s * 0.067, y: hy + 0.1, z: 0.155, rz: -s * 0.12, ao: 0, k: K.hair });
    if (v === 0 || v === 4 || v === 1 || v === 6) {
      m.add(G.dome(0.19, 18, 6), W, { y: hy + 0.03, z: -0.014, sy: 1.02, ao: 0.1, k: K.hair });
      m.add(G.sphere(1, 14, 10), W, { y: hy + 0.01, z: -0.055, sx: 0.186, sy: 0.17, sz: 0.15, ao: 0.1, k: K.hair });
      for (let i = 0; i < 5; i++) m.add(G.sphere(1, 9, 7), i % 2 ? 0xe8e8e8 : W, { x: -0.11 + i * 0.055, y: hy + 0.145 - Math.abs(i - 1.5) * 0.012, z: 0.105 - Math.abs(i - 2) * 0.012, sx: 0.05, sy: 0.042, sz: 0.062, rz: 0.4, ao: 0, k: K.hair });
    }
    if (v === 0) m.add(G.torus(0.05, 0.02, 6, 12, Math.PI), W, { y: hy - 0.072, z: 0.158, sy: 0.6, ao: 0, k: K.hair });
    if (v === 1) { m.add(G.sphere(0.085, 12, 9), W, { y: hy + 0.2, z: -0.07, ao: 0.1, k: K.hair }); m.add(G.torus(0.06, 0.014, 5, 12), 0xffb0b8, { y: hy + 0.152, z: -0.055, rx: Math.PI / 2 - 0.3, ao: 0 }); }
    if (v === 6) m.add(G.sphere(0.092, 12, 9), W, { y: hy + 0.1, z: -0.19, ao: 0.1, k: K.hair });
    if (v === 4) { m.add(G.lathe("longhair", [[0.05, 1.02], [0.13, 1.06], [0.175, 1.2], [0.185, 1.44], [0, 1.5]], 14), W, { z: -0.055, sz: 0.62, ao: 0.1, k: K.hair, sway: (x, y, z, u) => (1 - u) * 0.02 }); }
    if (v === 5) { m.add(G.torus(0.165, 0.032, 6, 16, Math.PI * 1.1), W, { y: hy - 0.005, rx: Math.PI / 2, rz: Math.PI * 1.95, ao: 0, k: K.hair }); for (const s of [-1, 1]) m.add(G.sphere(1, 9, 6), W, { x: s * 0.04, y: hy - 0.054, z: 0.172, sx: 0.05, sy: 0.018, sz: 0.02, rz: -s * 0.25, ao: 0, k: K.hair }); }
    if (kid || coat) m.add(G.sphere(1, 14, 9), W, { y: hy - 0.01, z: -0.05, sx: 0.18, sy: 0.15, sz: 0.145, ao: 0.1, k: K.hair });
  });
  return f.build();
}
function birdGeo() {
  const f = new FolkBuilder();
  f.part(0, 2, (m) => { m.add(G.sphere(1, 12, 9), W, { y: 0.12, sx: 0.07, sy: 0.075, sz: 0.13, rx: -0.25, ao: 0.2 }); m.add(G.slab("birdtail", [[-0.03, 0], [0.03, 0], [0.055, -0.13], [-0.055, -0.13]], 0.012), 0xb0b0b8, { y: 0.11, z: -0.1, rx: Math.PI / 2 - 0.15, ao: 0 }); });
  f.part(1, 2, (m) => { m.add(G.sphere(1, 9, 7), 0xb8c8c0, { y: 0.2, z: 0.095, sx: 0.036, sy: 0.055, sz: 0.036, rx: 0.3, ao: 0 }); m.add(G.sphere(0.042, 10, 8), 0xd8dce0, { y: 0.25, z: 0.12, ao: 0 }); });
  f.part(1, 0, (m) => { m.add(G.cone(0.013, 0.045, 5), 0xf0a040, { y: 0.245, z: 0.172, rx: Math.PI / 2, ao: 0 }); for (const s of [-1, 1]) m.add(G.sphere(0.0085, 5, 4), 0x201a1a, { x: s * 0.035, y: 0.26, z: 0.138, ao: 0 }); });
  f.part(0, 0, (m) => { for (const s of [-1, 1]) m.add(G.hard(0.008, 0.06, 0.008), 0xe08070, { x: s * 0.025, y: 0.03, ao: 0 }); });
  for (const [s, b] of [[1, 2], [-1, 4]]) f.part(b, 2, (m) => m.add(G.slab("birdwing", [[0, -0.07], [0, 0.08], [0.16, 0.07], [0.32, 0.0], [0.34, -0.05], [0.18, -0.06]], 0.012), 0xd0d4dc, { x: s * 0.05, y: 0.15, z: 0.0, rx: -Math.PI / 2, sx: s, ao: 0 }));
  return f.build();
}

// ------------------------------------------------------------------ how they move
const POSE_PARS = `
  attribute vec4 aB, iA; attribute vec3 iSkin, iTop, iLeg, iHair;
  mat3 rX(float a){ float s = sin(a), c = cos(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
  mat3 rY(float a){ float s = sin(a), c = cos(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
  mat3 rZ(float a){ float s = sin(a), c = cos(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
  void turn(inout vec3 p, inout vec3 n, vec3 o, mat3 m){ p = o + m * (p - o); n = m * n; }`;
const POSE_FOLK = `
  void pose(inout vec3 p, inout vec3 n){
    int b = int(aB.x + 0.5), m = int(iA.x + 0.5); float ph = iA.y, t = fTime + iA.y * 7.0; bool left = b == 2 || b == 6; float sd = left ? 1.0 : -1.0, q = left ? ph : ph + 3.1416;
    float th = 0.0, kn = 0.0, sh = 0.0, el = -0.25, out1 = 0.06 + 0.02 * sin(t * 1.3), lift = 0.0, lean = 0.0, nod = sin(t * 0.9) * 0.04;
    if (m == 1) { th = sin(q) * 0.52; kn = 0.12 + 0.85 * max(0.0, cos(q)); sh = -sin(q) * 0.5; el = -0.4 - 0.25 * max(0.0, -sin(q)); lift = abs(cos(ph)) * 0.03 - 0.02; lean = 0.05; nod = cos(ph * 2.0) * 0.03; }
    else if (m == 2) { if (!left) { out1 = 2.35 + sin(t * 9.0) * 0.1; el = 0.0; } lift = max(0.0, sin(t * 6.0)) * 0.015; }
    else if (m == 3) { out1 = 2.6 + sin(t * 8.0) * 0.22; el = 0.0; lift = abs(sin(t * 4.5)) * 0.13; kn = 0.25 * (1.0 - abs(sin(t * 4.5))); th = kn * 0.5; }
    else if (m == 4) { th = 1.45; kn = 1.45; sh = 0.35; el = -0.7; lift = -0.27; }
    else if (m == 5) { sh = 0.35 + 0.25 * sin(t * 2.1 + sd); el = -1.0 - 0.5 * sin(t * 3.3 + sd * 1.7); nod = sin(t * 2.6) * 0.09; }
    else if (m == 6) { out1 = 2.1; el = 0.0; lean = -0.12; }
    if (b >= 6) { float w = smoothstep(0.52, 0.34, p.y); turn(p, n, vec3(sd * 0.09, 0.42, 0.0), rX(kn * w)); turn(p, n, vec3(sd * 0.09, 0.77, 0.0), rX(-th)); }
    else if (b >= 2) { float w = smoothstep(0.98, 0.84, p.y); vec3 e = vec3(sd * 0.22, 0.9, 0.0); turn(p, n, e, rX(el * w)); if (m == 2 && !left) turn(p, n, e, rZ(sin(t * 9.0) * 0.45 * w)); if (m == 6) turn(p, n, e, rZ(sd * 1.7 * w)); turn(p, n, vec3(sd * 0.178, 1.12, 0.0), rZ(sd * out1) * rX(-sh)); }
    else if (b == 1) turn(p, n, vec3(0.0, 1.22, 0.0), rY(iA.z) * rX(nod + (m == 6 ? -0.15 : 0.0)));
    if (b < 6) { turn(p, n, vec3(0.0, 0.76, 0.0), rX(lean) * rY(m == 1 ? sin(ph) * -0.08 : 0.0)); p.y += m == 4 ? 0.0 : sin(t * 1.6) * 0.004; }
    p.y += lift; }`;
const POSE_BIRD = `
  void pose(inout vec3 p, inout vec3 n){
    int b = int(aB.x + 0.5), m = int(iA.x + 0.5); float ph = iA.y, t = fTime * iA.z + ph;
    if (m == 0) { if (b == 2 || b == 4) { float sd = b == 2 ? 1.0 : -1.0; turn(p, n, vec3(sd * 0.05, 0.15, 0.0), rY(sd * 1.35) * rZ(-sd * 0.2)); p.x = sd * 0.05 + (p.x - sd * 0.05) * 0.5; }
      float peck = smoothstep(0.55, 0.8, sin(fTime * 2.2 + ph * 5.0)) * (0.7 + 0.3 * sin(fTime * 17.0 + ph)); turn(p, n, vec3(0.0, 0.07, 0.0), rX(peck * 0.7)); if (b == 1) turn(p, n, vec3(0.0, 0.16, 0.07), rX(peck * 0.6)); }
    else if (b == 2 || b == 4) { float sd = b == 2 ? 1.0 : -1.0, amp = m == 1 ? 1.05 : 0.18; float out1 = smoothstep(0.05, 0.34, abs(p.x)); turn(p, n, vec3(sd * 0.05, 0.15, 0.0), rZ(sd * (sin(t) * amp + 0.12 + out1 * cos(t) * amp * -0.45))); } }`;
function posed(mat, bird) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey, pose = bird ? POSE_BIRD : POSE_FOLK, depth = mat.isMeshDepthMaterial;
  mat.onBeforeCompile = (sh, r) => {
    if (depth) sh.uniforms.fTime = film.time; else was.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader.replace("void main() {", `${POSE_PARS}\n${depth ? "uniform float fTime;" : ""}\n${pose}\nvoid main() {`);
    sh.vertexShader = depth
      ? sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position, fN = vec3(0.0, 1.0, 0.0); pose(transformed, fN);")
      : sh.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal = normal, fP = position; pose(fP, objectNormal);").replace("#include <begin_vertex>", "vec3 transformed = fP;")
        .replace("#include <color_vertex>", "#include <color_vertex>\n { int sl = int(aB.y + 0.5); if (sl == 1) vColor.rgb *= iSkin; else if (sl == 2) vColor.rgb *= iTop; else if (sl == 3) vColor.rgb *= iLeg; else if (sl == 4) vColor.rgb *= iHair; }");
  };
  mat.customProgramCacheKey = () => (depth ? "d" : key.call(mat)) + (bird ? "bird" : "folk");
  return mat;
}
let shared = null;
function models() {
  return (shared ??= {
    folk: Array.from({ length: 7 }, (_, v) => folkGeo(v)), bird: birdGeo(),
    mat: posed(filmPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), { rim: 1.5 }), false), birdMat: posed(filmPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), { rim: 1.2 }), true),
    depth: posed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false), dot: dotTexture(),
  });
}
const SKIN = [0xf8d6ba, 0xeec3a0, 0xd4a17c, 0xa87556, 0x7e5743, 0xfce6d6], HAIR = [0x2c1f1a, 0x5a3822, 0x8a5a30, 0xd8a650, 0xa8482a, 0x1c1a20, 0x7a7470], GREY = [0xe8e4e0, 0xd0ccd0, 0xf4efe6];
const TOPS = [0xe2574a, 0x3f8fc8, 0x3fa87f, 0xf2b83c, 0xec7f9e, 0x8a72d0, 0xf4ead8, 0x4f5f8f, 0xe8854a, 0x6fae9a], LEGS = [0x3a4668, 0x5a4a3c, 0x4a5a6a, 0x7a6048, 0x2f3444, 0x8a7a5c];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler();

/** A set of one model with a place, a pose and colours for each. */
function herd(geo, mat, depth, n) {
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
  const mesh = new THREE.InstancedMesh(g, mat, n), at = {};
  mesh.frustumCulled = false; mesh.castShadow = !!depth; mesh.receiveShadow = true; if (depth) mesh.customDepthMaterial = depth;
  at.iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute("iA", at.iA);
  for (const k of ["iSkin", "iTop", "iLeg", "iHair"]) g.setAttribute(k, (at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)));
  mesh.count = 0;
  return { mesh, at, n: 0,
    begin() { this.n = 0; },
    put(x, y, z, h, scale, pitch, a0, a1, a2, a3, cols) {
      const i = this.n; if (i >= n) return; this.n++;
      _q.setFromEuler(_e.set(pitch, h, 0, "YXZ")); mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q, _s.setScalar(scale)));
      const A = at.iA.array; A[i * 4] = a0; A[i * 4 + 1] = a1; A[i * 4 + 2] = a2; A[i * 4 + 3] = a3;
      for (const k in cols) { const c = cols[k], T = at[k].array; T[i * 3] = c.r; T[i * 3 + 1] = c.g; T[i * 3 + 2] = c.b; }
    },
    end() { mesh.count = this.n; mesh.instanceMatrix.needsUpdate = true; for (const k in at) at[k].needsUpdate = true; mesh.visible = this.n > 0; },
    dispose() { mesh.dispose(); g.dispose(); } };
}
const col = (h) => new THREE.Color(h);
/** Someone, picked by chance: which model, how tall, which colours. */
function someone(r, keep = -1) {
  const v = keep >= 0 ? keep : r.pick([0, 0, 1, 1, 2, 3, 4, 4, 6]), old = v === 6 || (v === 0 && r.chance(0.2));
  return { v, size: v === 3 ? r.range(0.66, 0.78) : r.range(0.94, 1.1), walk: v === 6 ? 0.8 : v === 3 ? 1.5 : r.range(1.05, 1.45), cols: { iSkin: col(r.pick(SKIN)), iTop: col(r.pick(TOPS)), iLeg: col(r.pick(LEGS)), iHair: col(r.pick(old ? GREY : HAIR)) } };
}

/** Fills the streets round the courier. chunks: the pieces of the world (their userData says where people stand). */
export function createLife({ eng, track, chunks, seed = 1 }) {
  const M = models(), group = new THREE.Group(), r = rng(seed * 7 + 3), Q = eng.quality, few = Q.name === "low", N = few ? 8 : Q.name === "medium" ? 16 : 26;
  const herds = M.folk.map((g) => herd(g, M.mat, Q.shadows ? M.depth : null, 30)), birds = herd(M.bird, M.birdMat, null, 48);
  for (const h of [...herds, birds]) group.add(h.mesh);
  const at = (s) => { const f = clamp(s / track.ds, 0, track.n - 1.001), i = Math.floor(f), t = f - i, l = (a) => a[i] + (a[i + 1] - a[i]) * t; return { x: l(track.x), y: l(track.y), z: l(track.z), h: l(track.h), hw: l(track.hw), walk: l(track.walk), theme: track.theme[i] }; };
  const place = (p, side, d) => { _p.set(p.x - Math.cos(p.h) * side * d, p.y + CURB, p.z + Math.sin(p.h) * side * d); return _p; };
  const T = (s) => THEMES[track.theme[clamp(Math.round(s / track.ds), 0, track.n - 1)]];

  // ---- people on their way along the pavements
  const walkers = Array.from({ length: N }, (_, i) => ({ ...someone(r), s: 0, side: i % 2 ? 1 : -1, dir: r.chance(0.5) ? 1 : -1, d: 1, phase: r() * 6, friendly: r.chance(0.45), wait: 0, yaw: 0 }));
  let started = false, near = [], nearAt = -1, seen = -1, last = -1, scare = 0, joy = 0, hs = 0;
  const busy = (s, side) => { const c = chunks[Math.floor(s / CHUNK)]; const b = c?.userData.block; if (b) for (const o of b) if (o.side === side && Math.abs(o.s - s) < 2.6) return true; return false; };

  // ---- people who stay where they are (at stalls, on benches, by the finish)
  function gather(ci) {
    near = [];
    for (let i = Math.max(0, ci - 1); i <= ci + 2; i++) for (const f of chunks[i]?.userData.folk ?? []) { if (!f.who) { const fr = rng(Math.floor(f.seed * 1e6) + 5); f.who = someone(fr, f.keep ?? -1); f.phase = fr() * 6; f.friendly = fr.chance(0.5); f.yaw = 0; } near.push(f); }
    if (few) near = near.filter((f, i) => f.cheer || i % 2 === 0);
  }

  // ---- pigeons in little flocks, and gulls or doves in the air
  const flocks = Array.from({ length: few ? 2 : 4 }, () => ({ s: -99, birds: [] }));
  const PIGEON = [0x9aa4b4, 0x7c8698, 0xc8ccd4, 0xb0a498].map(col), GULL = col(0xffffff);
  function settle(f, s) {
    f.s = s; f.up = 0; const p = at(s), side = r.chance(0.5) ? 1 : -1, name = T(s); f.birds = [];
    if (s > track.len - 20 || name === "docks" || name === "night" || name === "site") return;
    const d = p.hw + r.range(-0.7, 1.4), n = r.int(4, 7);
    for (let i = 0; i < n; i++) { const o = place(p, side, d + r.range(-0.9, 0.9)); const x = o.x + r.range(-1.3, 1.3), z = o.z + r.range(-1.3, 1.3); f.birds.push({ x, y: o.y - (d < p.hw - 0.2 ? CURB : 0), z, h: r() * 6.28, ph: r() * 6, vx: 0, vy: 0, vz: 0, go: r() * 0.35, col: r.pick(PIGEON), size: r.range(1.1, 1.35) }); }
    f.x = f.birds[0].x; f.z = f.birds[0].z;
  }
  const gulls = Array.from({ length: few ? 2 : 6 }, () => ({ a: r() * 6.28, R: r.range(9, 24), y: r.range(11, 22), w: r.range(0.22, 0.4) * (r.chance(0.5) ? 1 : -1), ox: r.range(-26, 26), oz: r.range(12, 60), ph: r() * 6 }));

  // ---- smoke from chimneys: soft puffs that rise and drift, all worked out by the graphics card
  const PUFFS = 7, MAXC = few ? 12 : 36, smokeGeo = new THREE.BufferGeometry(), sp = new Float32Array(MAXC * PUFFS * 3), sk = new Float32Array(MAXC * PUFFS * 2);
  for (let i = 0; i < MAXC * PUFFS; i++) { sk[i * 2] = (i % PUFFS) / PUFFS + Math.floor(i / PUFFS) * 0.137; sk[i * 2 + 1] = r(); }
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3)); smokeGeo.setAttribute("k", new THREE.BufferAttribute(sk, 2)); smokeGeo.setDrawRange(0, 0);
  const L = eng.look, smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { fTime: film.time, map: { value: M.dot }, lit: { value: col(L.night ? 0x5a5a90 : L.cloudLit) }, dark: { value: col(L.night ? 0x2a2a58 : L.cloudDark) }, scale: { value: 400 } },
    vertexShader: "attribute vec2 k; uniform float fTime, scale; varying float a, sh; void main(){ float u = fract(fTime * 0.085 + k.x); vec3 p = position; p.y += u * 5.0; p.x += u * u * 3.2 + sin(u * 7.0 + k.y * 6.0) * 0.3 * u; p.z += u * u * 1.1 + cos(u * 6.0 + k.y * 9.0) * 0.25 * u; a = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.35, 1.0, u)); sh = k.y; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (0.45 + u * 2.1) * scale / max(0.5, -mv.z); }",
    fragmentShader: "uniform sampler2D map; uniform vec3 lit, dark; varying float a, sh; void main(){ vec2 q = gl_PointCoord; float m = texture2D(map, q).a; vec3 c = mix(dark, lit, clamp(0.75 - q.y * 0.6 + sh * 0.25, 0.0, 1.0)); gl_FragColor = vec4(c, m * a * 0.5); if (gl_FragColor.a < 0.004) discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
  const smoke = new THREE.Points(smokeGeo, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 2; group.add(smoke);
  function smokes(ci) { let n = 0; for (let i = Math.max(0, ci - 1); i <= ci + 4; i++) for (const o of chunks[i]?.userData.smoke ?? []) { if (n >= MAXC) break; for (let k = 0; k < PUFFS; k++) { const j = (n * PUFFS + k) * 3; sp[j] = o.x; sp[j + 1] = o.y; sp[j + 2] = o.z; } n++; } smokeGeo.setDrawRange(0, n * PUFFS); smokeGeo.attributes.position.needsUpdate = true; }

  // ---- leaves, petals and glowing dust in the air round the camera
  const AIR = { oldtown: [0xe08a2c, 26, 0], market: [0xe8a23c, 18, 0], park: [0xf7a6c6, 80, 1], harbour: [0xffffff, 0, 0], hills: [0xe8902c, 60, 0], night: [0xffd890, 0, 0], docks: [0, 0, 0], site: [0xd8b078, 14, 0], beach: [0xffffff, 0, 0] };
  const themes = [...new Set(Array.from({ length: Math.ceil(track.n / 40) }, (_, i) => track.theme[i * 40]))], main = THEMES[themes[0]], [airC, airN] = AIR[main] ?? AIR.oldtown;
  let leaves = null;
  if (airN && !few) {
    const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, 0, -0.3, 0.5, 0, 0, -0.5, 0, 0, 0.5, 0, 0, 0, 0, 0.3], 3)); const ks = new Float32Array(airN * 4), kc = new Float32Array(airN * 3);
    for (let i = 0; i < airN; i++) { for (let j = 0; j < 4; j++) ks[i * 4 + j] = r(); _c.setHex(i % 4 === 0 && main === "park" ? 0xf2c040 : i % 3 === 0 ? tint(airC, 0.25) : airC); kc.set([_c.r, _c.g, _c.b], i * 3); }
    lg.setAttribute("k", new THREE.InstancedBufferAttribute(ks, 4)); lg.setAttribute("c", new THREE.InstancedBufferAttribute(kc, 3)); lg.instanceCount = airN;
    leaves = new THREE.Mesh(lg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { fTime: film.time, sunC: { value: col(L.sun) } },
      vertexShader: "attribute vec4 k; attribute vec3 c; uniform float fTime; varying vec3 vC; varying float vF; void main(){ vec3 B = vec3(30.0, 8.0, 30.0); vec3 w = vec3(k.x * B.x + fTime * (0.5 + k.w * 0.5), -fTime * (0.45 + k.w * 0.35) + k.y * B.y, k.z * B.z + fTime * 0.25); vec3 o = vec3(cameraPosition.x, cameraPosition.y - 1.0, cameraPosition.z); w = o + mod(w - o + B * 0.5, B) - B * 0.5; w.x += sin(fTime * 1.4 + k.x * 20.0) * 0.4; w.z += cos(fTime * 1.1 + k.z * 20.0) * 0.4; float a = fTime * (1.5 + k.w * 2.0) + k.x * 30.0, b = fTime * 1.1 + k.z * 30.0; vec3 p = position * (0.07 + 0.06 * k.w); p = vec3(p.x * cos(a) - p.z * sin(a), p.x * sin(a) * sin(b) + p.z * cos(b) * 0.6, p.x * sin(a) * cos(b) + p.z * cos(a)); vC = c * (0.65 + 0.5 * abs(sin(a + b))); vF = length(w - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w + p, 1.0); if (vF < 1.6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }",
      fragmentShader: "varying vec3 vC; uniform vec3 sunC; void main(){ gl_FragColor = vec4(vC * (0.5 + sunC * 0.7), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
    leaves.frustumCulled = false; group.add(leaves);
  }

  const life = {
    group,
    /** Everyone near stops and holds their head: the courier fell off. */
    gasp() { scare = 2.6; },
    /** Everyone near cheers (a delivery, the finish). */
    cheer(sec = 3) { joy = sec; },
    /** s: how far along the route the courier is. */
    update(s) {
      const now = eng.time, dt = last < 0 || now < last ? 0 : Math.min(0.1, now - last); last = now;
      const H = film.hero.value, v = dt > 0 ? (s - hs) / dt : 0; hs = s; scare = Math.max(0, scare - dt); joy = Math.max(0, joy - dt);
      const ci = Math.floor(s / CHUNK), built = chunks.reduce((n, c) => n + (c ? 1 : 0), 0);
      if (ci !== nearAt || built !== seen) { nearAt = ci; seen = built; gather(ci); smokes(ci); }
      smokeMat.uniforms.scale.value = eng.renderer.domElement.height * 0.9;
      for (const h of herds) h.begin();
      if (!started || Math.abs(walkers[0].s - s) > 260) { started = true; walkers.forEach((w, i) => { w.s = s - 12 + (i / N) * 105 + r() * 5; }); flocks.forEach((f, i) => settle(f, s + 26 + i * 27 + r() * 12)); }
      for (const w of walkers) {
        if (w.s < s - 14) { w.s += 105 + r() * 10; w.d = 1; w.wait = 0; } else if (w.s > s + 108) w.s -= 100;
        if (w.s < 3 || w.s > track.len - 3) continue;
        const name = T(w.s); if (name === "docks" && w.v !== 2) continue;
        const p = at(w.s), d2 = (p.x - H.x) ** 2 + (p.z - H.z) ** 2, close = d2 < 200, ahead = w.s > s - 2;
        const greet = close && ahead && (w.friendly || joy > 0) && Math.abs(v) < 40, stop = scare > 0 && d2 < 900 || greet;
        if (!stop) { w.s += w.dir * w.walk * dt; w.phase += w.walk * dt * 4.6 / w.size; }
        const want = busy(w.s, w.side) ? 0.95 : w.dir > 0 ? 1.45 : 0.95; w.d += (want - w.d) * Math.min(1, dt * 2.2);
        const o = place(p, w.side, p.hw + Math.min(w.d, p.walk - 0.4)), h = p.h + (w.dir > 0 ? 0 : Math.PI), to = Math.atan2(H.x - o.x, H.z - o.z), x = o.x, y = o.y, z = o.z;
        let dy = Math.atan2(Math.sin(to - h), Math.cos(to - h)); w.turn = (w.turn ?? 0) + ((stop ? dy : 0) - (w.turn ?? 0)) * Math.min(1, dt * 6);
        const yaw = d2 < 420 && ahead ? clamp(dy - w.turn, -1.1, 1.1) : 0; w.yaw += (yaw - w.yaw) * Math.min(1, dt * 5);
        herds[w.v].put(x, y, z, h + w.turn, w.size, 0, scare > 0 && d2 < 900 ? DO.gasp : joy > 0 && close ? DO.cheer : greet ? DO.wave : DO.walk, w.phase, w.yaw, 0, w.cols);
      }
      for (const f of near) {
        const dx = H.x - f.x, dz = H.z - f.z, d2 = dx * dx + dz * dz; if (d2 > 9000) continue;
        const to = Math.atan2(dx, dz), dy = Math.atan2(Math.sin(to - f.h), Math.cos(to - f.h)), look = d2 < 500 ? clamp(dy, -1.2, 1.2) : 0; f.yaw += (look - f.yaw) * Math.min(1, dt * 5);
        const w = f.who, sit = f.pose === DO.sit, m = sit ? DO.sit : scare > 0 && d2 < 900 ? DO.gasp : f.cheer || (joy > 0 && d2 < 900) ? DO.cheer : d2 < 160 && f.friendly ? DO.wave : f.pose ?? DO.talk;
        herds[w.v].put(f.x, f.y, f.z, f.h, w.size, 0, m, f.phase, f.yaw, 0, w.cols);
      }
      for (const h of herds) h.end();
      // birds
      birds.begin();
      for (const f of flocks) {
        if (f.s < s - 12 || f.up > 6) settle(f, s + r.range(60, 105));
        const dx = f.x - H.x, dz = f.z - H.z, reach = 7 + Math.max(0, v) * 0.45;
        if (!f.up && f.birds.length && dx * dx + dz * dz < reach * reach) f.up = 0.001;
        if (f.up) f.up += dt;
        for (const b of f.birds) {
          const go = f.up - b.go;
          if (go > 0) {
            if (!b.vy) { const a = Math.atan2(b.x - H.x, b.z - H.z) + r.range(-0.9, 0.9), sp0 = r.range(3.5, 6); b.vx = Math.sin(a) * sp0 + Math.sin(track.h[clamp(Math.round(s / track.ds), 0, track.n - 1)]) * v * 0.45; b.vz = Math.cos(a) * sp0 + Math.cos(track.h[clamp(Math.round(s / track.ds), 0, track.n - 1)]) * v * 0.45; b.vy = r.range(3.2, 5); b.h = Math.atan2(b.vx, b.vz); }
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy = Math.max(1.5, b.vy - dt * 0.7);
          }
          birds.put(b.x, b.y, b.z, b.h, b.size, go > 0 ? -0.35 : 0, go > 0 ? 1 : 0, b.ph, 26, 0, { iTop: b.col });
        }
      }
      const sky = T(s); if (sky !== "night" && sky !== "docks") for (const g of gulls) {
        g.a += g.w * dt; const p = at(s + g.oz), x = p.x + g.ox + Math.cos(g.a) * g.R, z = p.z + Math.sin(g.a) * g.R, flap = Math.sin(eng.time * 0.7 + g.ph) > 0.35;
        birds.put(x, p.y + g.y + Math.sin(g.a * 2 + g.ph) * 1.5, z, -g.a + (g.w > 0 ? 0 : Math.PI), 2.1, 0, flap ? 1 : 2, g.ph, 10, 0, { iTop: GULL });
      }
      birds.end();
    },
    dispose() { for (const h of [...herds, birds]) h.dispose(); smokeGeo.dispose(); smokeMat.dispose(); leaves?.geometry.dispose(); leaves?.material.dispose(); group.removeFromParent(); },
  };
  return life;
}
