// What each parcel looks like. Every model stands on y = 0 and is as tall as its entry in
// data/parcels.js says, so parcels stack without gaps.
import * as THREE from "three";
import { Builder, G, tint } from "./builder.js";
import { PARCELS } from "../data/parcels.js";

const CARD = 0xd9a467, CARD_D = 0xc58c4f, CARD_L = 0xe7bd85, TAPE = 0xf3e2b8, LABEL = 0xfffaf0, INK = 0x4a4a55;
const WOOD = 0xc9955c, WOOD_D = 0x9a6a3c, RED = 0xe8483f, WHITE = 0xfbf7f0;

function tapedBox(B, w, h, card, tape, opts = {}) {
  const m = B.matte;
  m.add(G.box(w, h, w, 0.045, 2), card, { y: h / 2, ao: 0.3 });
  // tape over the top and down the front and back
  m.add(G.box(w * 0.17, 0.012, w + 0.012, 0.004), tape, { y: h + 0.002, ao: 0 });
  m.add(G.box(w * 0.17, h * 0.42, 0.012, 0.004), tape, { y: h - h * 0.21, z: w / 2 + 0.002, ao: 0 });
  m.add(G.box(w * 0.17, h * 0.42, 0.012, 0.004), tape, { y: h - h * 0.21, z: -w / 2 - 0.002, ao: 0 });
  // a label with a few lines of "text"
  const lx = -w * 0.2, ly = h * 0.34, lw = w * 0.34, lh = Math.min(h * 0.4, 0.16);
  m.add(G.box(lw, lh, 0.01, 0.004), LABEL, { x: lx, y: ly, z: w / 2 + 0.004, ao: 0 });
  for (let i = 0; i < 3; i++) m.add(G.hard(lw * (0.75 - i * 0.18), lh * 0.1, 0.004), INK, { x: lx - lw * (0.02 + i * 0.09), y: ly + lh * (0.26 - i * 0.24), z: w / 2 + 0.011, ao: 0 });
  if (opts.fragile) {
    m.add(G.box(w * 0.28, w * 0.28, 0.01, 0.004), RED, { x: w * 0.24, y: h * 0.5, z: w / 2 + 0.004, rz: 0.12, ao: 0 });
    m.add(G.hard(w * 0.05, w * 0.16, 0.004), WHITE, { x: w * 0.24, y: h * 0.52, z: w / 2 + 0.011, rz: 0.12, ao: 0 });
  }
  if (opts.arrows) for (const sx of [-1, 1]) {
    m.add(G.hard(0.03, h * 0.3, 0.004), INK, { x: sx * w * 0.5 + sx * 0.003, y: h * 0.45, z: -w * 0.18, ry: Math.PI / 2, ao: 0 });
    m.add(G.cone(0.05, 0.07, 3), INK, { x: sx * w * 0.5 + sx * 0.003, y: h * 0.66, z: -w * 0.18, sx: 0.2, ao: 0 });
  }
}

const MODELS = {
  box_s: (B, p) => tapedBox(B, p.w, p.h, CARD_L, TAPE),
  box_m: (B, p) => tapedBox(B, p.w, p.h, CARD, 0x5aa9e6, { fragile: true }),
  box_l: (B, p) => tapedBox(B, p.w, p.h, CARD_D, TAPE, { arrows: true }),
  crate: (B, p) => {
    const m = B.matte, w = p.w, h = p.h;
    m.add(G.box(w - 0.06, h - 0.06, w - 0.06, 0.02), WOOD_D, { y: h / 2, ao: 0.3 });
    for (let i = 0; i < 4; i++) {
      const y = 0.07 + i * ((h - 0.14) / 3);
      for (const s of [-1, 1]) {
        m.add(G.box(w, 0.085, 0.03, 0.01), WOOD, { y, z: s * (w / 2 - 0.015), ao: 0.1 });
        m.add(G.box(0.03, 0.085, w, 0.01), WOOD, { y, x: s * (w / 2 - 0.015), ao: 0.1 });
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.box(0.06, h, 0.06, 0.012), tint(WOOD, 0.12), { x: sx * (w / 2 - 0.02), y: h / 2, z: sz * (w / 2 - 0.02) });
    m.add(G.box(w, 0.035, w, 0.012), tint(WOOD, 0.1), { y: h - 0.018, ao: 0 });
    // slats on the lid, hand holes in the sides and a stencilled mark
    for (let i = -1; i <= 1; i++) m.add(G.hard(0.012, 0.004, w - 0.02), WOOD_D, { x: i * w * 0.27, y: h + 0.0005, ao: 0 });
    for (const s of [-1, 1]) m.add(G.hard(0.16, 0.04, 0.012), 0x4a3320, { x: 0, y: h * 0.72, z: s * (w / 2 + 0.002), ao: 0 });
    m.add(G.hard(0.14, 0.1, 0.006), 0xfffaf0, { x: -w * 0.2, y: h * 0.4, z: w / 2 + 0.003, ao: 0 });
    m.add(G.hard(0.1, 0.014, 0.006), INK, { x: -w * 0.2, y: h * 0.42, z: w / 2 + 0.007, ao: 0 });
  },
  mailbag: (B, p) => {
    const m = B.matte, r = p.w / 2, h = p.h;
    m.add(G.lathe("bag", [[0, 0], [0.62, 0.02], [0.96, 0.22], [1, 0.5], [0.86, 0.78], [0.52, 0.93], [0.4, 1]], 16), 0x7e98c2, { sx: r, sz: r, sy: h, ao: 0.35 });
    m.add(G.torus(r * 0.42, 0.025, 6, 14), 0xf0e6d0, { y: h * 0.91, rx: Math.PI / 2, ao: 0 });
    m.add(G.cyl(r * 0.99, r * 0.99, h * 0.12, 16, true), RED, { y: h * 0.5, ao: 0 });
    m.add(G.box(0.2, 0.012, 0.14, 0.004), LABEL, { x: 0.05, y: h + 0.0, z: 0.02, rz: 0.5, rx: 0.2, ao: 0 });
  },
  pizza: (B, p) => {
    const m = B.matte, w = p.w, h = p.h / 3;
    for (let i = 0; i < 3; i++) {
      m.add(G.box(w, h - 0.008, w, 0.014), i === 1 ? 0xf6efe0 : WHITE, { y: h * (i + 0.5), ry: (i - 1) * 0.09, ao: 0.2 });
    }
    m.add(G.cyl(w * 0.24, w * 0.24, 0.008, 18), RED, { y: p.h + 0.002, ao: 0 });
    m.add(G.cyl(w * 0.15, w * 0.15, 0.009, 18), 0xffd166, { y: p.h + 0.004, ao: 0 });
    m.add(G.hard(w * 0.5, 0.02, 0.004), RED, { y: h * 0.5, z: w / 2 + 0.003, ao: 0 });
  },
  plant: (B, p) => {
    const m = B.matte, h = p.h;
    m.add(G.lathe("pot", [[0, 0], [0.72, 0], [1, 0.82], [1.08, 0.84], [1.08, 1], [0.9, 1]], 16), 0xd97a4a, { sx: 0.2, sz: 0.2, sy: 0.3, ao: 0.3 });
    m.add(G.cyl(0.18, 0.18, 0.02, 14), 0x5b4033, { y: 0.285, ao: 0 });
    const cactus = 0x4fb56a, body = h - 0.36;
    m.add(G.cyl(0.085, 0.095, body, 10), cactus, { y: 0.3 + body / 2, top: 0x76d488 });
    m.add(G.sphere(0.085, 10, 6), 0x76d488, { y: 0.3 + body, ao: 0 });
    m.add(G.cyl(0.05, 0.05, 0.14, 8), cactus, { x: 0.13, y: 0.48, rz: Math.PI / 2 });
    m.add(G.cyl(0.05, 0.05, 0.14, 8), cactus, { x: 0.19, y: 0.55 }); m.add(G.sphere(0.05, 8, 6), 0x76d488, { x: 0.19, y: 0.62, ao: 0 });
    m.add(G.cyl(0.045, 0.045, 0.12, 8), cactus, { x: -0.12, y: 0.42, rz: Math.PI / 2 });
    m.add(G.cyl(0.045, 0.045, 0.1, 8), cactus, { x: -0.17, y: 0.47 }); m.add(G.sphere(0.045, 8, 6), 0x76d488, { x: -0.17, y: 0.52, ao: 0 });
    m.add(G.sphere(0.045, 8, 6), 0xff7eb6, { y: h - 0.03, sy: 0.6, ao: 0 });
    m.add(G.sphere(0.02, 6, 4), 0xffe066, { y: h - 0.005, ao: 0 });
  },
  melon: (B, p) => {
    const m = B.matte, r = p.w / 2, h = p.h;
    m.add(G.torus(r * 0.55, 0.035, 6, 16), 0xe9d8b4, { y: 0.035, rx: Math.PI / 2, ao: 0 });
    m.add(G.sphere(1, 20, 14), 0x2f9e44, {
      y: h / 2 + 0.01, sx: r, sz: r * 1.12, sy: h / 2 - 0.01, ao: 0.25,
      paint: (x, y, z) => (Math.sin(Math.atan2(x, y) * 7 + Math.sin(z * 9) * 0.5) > 0.25 ? 0x1f7a34 : 0x49b85c),
    });
    m.add(G.cyl(0.012, 0.016, 0.05, 6), 0x7a5a36, { y: h / 2, z: r * 1.12, rx: Math.PI / 2, ao: 0 });
  },
  tank: (B, p) => {
    const m = B.matte, w = p.w, h = p.h, d = w * 0.7;
    m.add(G.box(w, 0.05, d, 0.015), 0x3a3f52, { y: 0.025, ao: 0 });
    m.add(G.box(w, 0.035, d, 0.012), 0x3a3f52, { y: h - 0.018, ao: 0 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.box(0.025, h - 0.05, 0.025, 0.008), 0x3a3f52, { x: sx * (w / 2 - 0.013), y: h / 2, z: sz * (d / 2 - 0.013), ao: 0 });
    m.add(G.box(w - 0.05, 0.05, d - 0.05, 0.01), 0xf1dfa6, { y: 0.07, ao: 0 });
    m.add(G.cyl(0.01, 0.014, 0.2, 5), 0x3ecf8e, { x: -w * 0.28, y: 0.19, rz: 0.15 }); m.add(G.cyl(0.01, 0.014, 0.15, 5), 0x2fb37a, { x: -w * 0.22, y: 0.16, rz: -0.2 });
    m.add(G.sphere(0.035, 8, 6), 0x9aa3b5, { x: w * 0.26, y: 0.105, z: 0.04, sy: 0.6, ao: 0 });
    // the goldfish
    m.add(G.sphere(0.06, 10, 8), 0xff8a3c, { x: 0.03, y: h * 0.5, sx: 1.4, sy: 0.9, sz: 0.6, ao: 0 });
    m.add(G.cone(0.05, 0.08, 4), 0xffa14a, { x: -0.09, y: h * 0.5, rz: -Math.PI / 2, sz: 0.3, ao: 0 });
    m.add(G.sphere(0.012, 6, 4), 0x222233, { x: 0.085, y: h * 0.52, z: 0.03, ao: 0 });
    B.glass.add(G.box(w - 0.03, (h - 0.1) * 0.82, d - 0.03, 0.01), 0x56c8f0, { y: 0.05 + (h - 0.1) * 0.41, ao: 0.2 });
    B.glass.add(G.box(w - 0.01, h - 0.06, d - 0.01, 0.01), 0xdff6ff, { y: h / 2, ao: 0 });
  },
  gnome: (B, p) => {
    const m = B.matte, h = p.h;
    m.add(G.lathe("gnomebody", [[0, 0], [0.9, 0], [1, 0.3], [0.8, 0.8], [0.5, 1]], 14), 0x3b82d8, { sx: 0.17, sz: 0.17, sy: 0.3, ao: 0.3 });
    m.add(G.sphere(0.07, 8, 6), 0x5b4033, { x: -0.08, y: 0.035, z: 0.1, sy: 0.5 }); m.add(G.sphere(0.07, 8, 6), 0x5b4033, { x: 0.08, y: 0.035, z: 0.1, sy: 0.5 });
    m.add(G.sphere(0.11, 12, 8), 0xf2c8a2, { y: 0.34, ao: 0 });
    m.add(G.cone(0.12, 0.2, 10), WHITE, { y: 0.24, z: 0.07, rx: Math.PI + 0.25, ao: 0 });
    m.add(G.sphere(0.03, 8, 6), 0xf0a487, { y: 0.34, z: 0.11, ao: 0 });
    m.add(G.cone(0.125, h - 0.36, 12), RED, { y: 0.38 + (h - 0.36) / 2, ao: 0.25 });
    m.add(G.cyl(0.03, 0.03, 0.18, 6), 0x3b82d8, { x: 0.17, y: 0.2, rz: 0.5 }); m.add(G.cyl(0.03, 0.03, 0.18, 6), 0x3b82d8, { x: -0.17, y: 0.2, rz: -0.5 });
  },
  tv: (B, p) => {
    const m = B.matte, w = p.w, h = p.h - 0.12, d = w * 0.78;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.add(G.cyl(0.02, 0.014, 0.07, 6), 0x3a2a20, { x: sx * w * 0.36, y: 0.035, z: sz * d * 0.36, ao: 0 });
    m.add(G.box(w, h, d, 0.06, 2), 0xb5713c, { y: 0.07 + h / 2, ao: 0.3 });
    m.add(G.box(w * 0.66, h * 0.72, 0.03, 0.05, 2), 0xe8dcc4, { x: -w * 0.12, y: 0.07 + h / 2, z: d / 2 });
    B.gloss.add(G.box(w * 0.56, h * 0.6, 0.03, 0.06, 2), 0x2b4a5a, { x: -w * 0.12, y: 0.07 + h / 2, z: d / 2 + 0.012, ao: 0, top: 0x4f8ba0 });
    m.add(G.cyl(0.035, 0.035, 0.03, 10), 0xe8dcc4, { x: w * 0.34, y: 0.07 + h * 0.68, z: d / 2 + 0.01, rx: Math.PI / 2, ao: 0 });
    m.add(G.cyl(0.035, 0.035, 0.03, 10), 0xe8dcc4, { x: w * 0.34, y: 0.07 + h * 0.42, z: d / 2 + 0.01, rx: Math.PI / 2, ao: 0 });
    for (let i = 0; i < 3; i++) m.add(G.hard(0.09, 0.012, 0.01), 0x6b4424, { x: w * 0.34, y: 0.07 + h * (0.14 + i * 0.06), z: d / 2 + 0.005, ao: 0 });
    // the aerial folds flat so the next parcel can sit on top
    m.add(G.cyl(0.03, 0.04, 0.05, 8), 0x3a3f52, { y: p.h - 0.03, ao: 0 });
    m.add(G.cyl(0.006, 0.006, 0.3, 5), 0xc9ced8, { x: 0.13, y: p.h - 0.012, rz: Math.PI / 2 - 0.05, ao: 0 });
    m.add(G.cyl(0.006, 0.006, 0.3, 5), 0xc9ced8, { x: -0.13, y: p.h - 0.012, rz: Math.PI / 2 + 0.05, ry: 0.5, ao: 0 });
  },
  cat: (B, p) => {
    const m = B.matte, w = p.w, h = p.h, d = w * 0.8;
    m.add(G.box(w, h * 0.86, d, 0.07, 2), 0xb79cf0, { y: h * 0.43, ao: 0.3 });
    m.add(G.box(w * 0.9, h * 0.12, d * 0.9, 0.04, 2), 0x9a7ee0, { y: h * 0.9 });
    m.add(G.box(w * 0.34, 0.03, 0.07, 0.012), 0x6f58b8, { y: h - 0.015, ao: 0 });
    // the door, and who is behind it
    m.add(G.box(w * 0.62, h * 0.56, 0.02, 0.03), 0x2e2a3d, { y: h * 0.42, z: d / 2 - 0.004, ao: 0 });
    m.add(G.sphere(0.115, 12, 8), 0xf2a65a, { y: h * 0.38, z: d / 2 - 0.03, sz: 0.6, ao: 0 });
    m.add(G.cone(0.04, 0.07, 4), 0xf2a65a, { x: -0.07, y: h * 0.38 + 0.11, z: d / 2 - 0.02, ao: 0 }); m.add(G.cone(0.04, 0.07, 4), 0xf2a65a, { x: 0.07, y: h * 0.38 + 0.11, z: d / 2 - 0.02, ao: 0 });
    B.glow.add(G.sphere(0.022, 8, 6), 0xd9ff8a, { x: -0.045, y: h * 0.4, z: d / 2 + 0.032, sz: 0.4 }); B.glow.add(G.sphere(0.022, 8, 6), 0xd9ff8a, { x: 0.045, y: h * 0.4, z: d / 2 + 0.032, sz: 0.4 });
    m.add(G.sphere(0.01, 6, 4), 0x222233, { x: -0.045, y: h * 0.4, z: d / 2 + 0.042, sy: 1.6, ao: 0 }); m.add(G.sphere(0.01, 6, 4), 0x222233, { x: 0.045, y: h * 0.4, z: d / 2 + 0.042, sy: 1.6, ao: 0 });
    m.add(G.sphere(0.014, 6, 4), 0xff7eb6, { y: h * 0.34, z: d / 2 + 0.04, ao: 0 });
    for (const i of [-2, -1.15, 1.15, 2]) m.add(G.cyl(0.008, 0.008, h * 0.56, 5), 0xe6e0f5, { x: i * w * 0.125, y: h * 0.42, z: d / 2 + 0.014, ao: 0 });
  },
  cake: (B, p) => {
    const m = B.matte, cream = 0xfff6ea, pink = 0xff9ec4;
    m.add(G.cyl(0.32, 0.32, 0.03, 20), 0xe9d8b4, { y: 0.015, ao: 0 });
    const tiers = [[0.29, 0.26, 0.03], [0.22, 0.22, 0.29], [0.15, 0.18, 0.51]];
    for (const [r, h, y] of tiers) {
      m.add(G.cyl(r, r, h, 22), cream, { y: y + h / 2, ao: 0.16 });
      m.add(G.torus(r, 0.022, 6, 22), pink, { y: y + h, rx: Math.PI / 2, ao: 0 });
      const n = Math.round(r * 44);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; m.add(G.sphere(0.02, 6, 4), i % 2 ? 0xff5d8f : 0xffd166, { x: Math.cos(a) * r, y: y + h * 0.45, z: Math.sin(a) * r, ao: 0 }); }
    }
    // the couple on top
    m.add(G.cone(0.045, 0.12, 8), WHITE, { x: -0.04, y: 0.75, ao: 0 }); m.add(G.sphere(0.028, 8, 6), 0xf2c8a2, { x: -0.04, y: 0.825, ao: 0 });
    m.add(G.cyl(0.03, 0.035, 0.11, 8), 0x2b2b3a, { x: 0.045, y: 0.745, ao: 0 }); m.add(G.sphere(0.028, 8, 6), 0xf2c8a2, { x: 0.045, y: 0.825, ao: 0 });
  },
  balloons: (B, p) => {
    const m = B.matte, w = p.w, h = p.h;
    m.add(G.box(w, h, w, 0.05, 2), 0xff7eb6, { y: h / 2, ao: 0.3 });
    m.add(G.box(w + 0.012, h + 0.012, w * 0.16, 0.01), 0xffe066, { y: h / 2, ao: 0 }); m.add(G.box(w * 0.16, h + 0.012, w + 0.012, 0.01), 0xffe066, { y: h / 2, ao: 0 });
    const cols = [RED, 0x3fa7e8, 0xffd166];
    cols.forEach((c, i) => {
      const a = (i / 3) * Math.PI * 2 + 0.5, bx = Math.cos(a) * 0.72, bz = Math.sin(a) * 0.5 - 0.1, by = h + 0.75 + i * 0.16;
      m.add(G.tube("bal" + i, [[Math.cos(a) * w * 0.4, h * 0.9, Math.sin(a) * w * 0.4], [bx * 0.7, h + 0.25, bz * 0.7], [bx, by - 0.2, bz]], 0.006, 8, 4), 0xf5f3ee, { ao: 0 });
      B.gloss.add(G.sphere(0.2, 14, 10), c, { x: bx, y: by, z: bz, sy: 1.18, ao: 0.15 });
      B.gloss.add(G.cone(0.035, 0.05, 6), c, { x: bx, y: by - 0.245, z: bz, ao: 0 });
    });
  },
  tuba: (B, p) => {
    const b = B.metal, brass = 0xe9b949, h = p.h;
    b.add(G.lathe("tubabell", [[0.07, 0], [0.075, 0.5], [0.1, 0.7], [0.17, 0.86], [0.28, 0.97], [0.3, 1], [0.27, 0.98], [0.15, 0.86], [0.05, 0.6]], 18), brass, { y: h * 0.25, sy: h * 0.75, ao: 0.2 });
    b.add(G.torus(0.17, 0.05, 8, 20), brass, { y: 0.24, x: -0.03, rz: 0, ao: 0.1 });
    b.add(G.torus(0.11, 0.035, 8, 16), tint(brass, -0.1), { y: 0.2, x: 0.02, z: 0.07, ao: 0 });
    for (let i = 0; i < 3; i++) { b.add(G.cyl(0.022, 0.022, 0.16, 8), tint(brass, 0.2), { x: 0.14, y: 0.36, z: -0.07 + i * 0.07, ao: 0 }); b.add(G.cyl(0.03, 0.03, 0.015, 8), 0xf5f3ee, { x: 0.14, y: 0.45, z: -0.07 + i * 0.07, ao: 0 }); }
    b.add(G.cyl(0.02, 0.012, 0.16, 8), tint(brass, 0.15), { x: -0.2, y: 0.42, rz: 0.9, ao: 0 });
    B.matte.add(G.cyl(0.2, 0.22, 0.05, 14), 0x7b3f2a, { y: 0.025, ao: 0 });
  },
  jelly: (B, p) => {
    B.matte.add(G.cyl(0.3, 0.2, 0.04, 20), WHITE, { y: 0.02, ao: 0.1 });
    B.gloss.add(G.lathe("jelly", [[0, 0], [1, 0], [0.98, 0.3], [0.86, 0.62], [0.6, 0.9], [0.3, 1], [0, 1]], 20), 0xff4d6d, {
      y: 0.04, sx: 0.24, sz: 0.24, sy: p.h - 0.04, ao: 0.1,
      paint: (x, y, z) => (Math.sin(Math.atan2(x, z) * 10) > 0 ? 0xff4d6d : 0xff7a90),
    });
    B.matte.add(G.sphere(0.035, 8, 6), 0xfff6ea, { y: p.h, sy: 0.5, ao: 0 });
  },
  anvil: (B, p) => {
    const iron = 0x4a4f60;
    B.metal.add(G.slab("anvil", [[-0.3, 0], [0.3, 0], [0.26, 0.07], [0.13, 0.11], [0.11, 0.21], [0.22, 0.25], [0.36, 0.27], [0.36, 0.36], [-0.2, 0.36], [-0.44, 0.3], [-0.2, 0.25], [-0.11, 0.21], [-0.13, 0.11], [-0.26, 0.07]], 0.3, 0.02), iron, { ao: 0.3, top: 0x6a7086 });
  },
  clock: (B, p) => {
    const m = B.matte, h = p.h, w = 0.42;
    m.add(G.box(w + 0.08, 0.12, 0.36, 0.02), WOOD_D, { y: 0.06 });
    m.add(G.box(w, h - 0.62, 0.3, 0.025), 0xa5683a, { y: 0.12 + (h - 0.62) / 2, ao: 0.25 });
    m.add(G.box(w + 0.06, 0.44, 0.34, 0.03, 2), 0xb5713c, { y: h - 0.28 });
    m.add(G.box(w + 0.12, 0.06, 0.38, 0.02), WOOD_D, { y: h - 0.03, ao: 0 });
    m.add(G.cyl(0.15, 0.15, 0.02, 20), 0xfffaf0, { y: h - 0.28, z: 0.17, rx: Math.PI / 2, ao: 0 });
    m.add(G.torus(0.15, 0.014, 6, 20), 0xe9b949, { y: h - 0.28, z: 0.18, ao: 0 });
    m.add(G.hard(0.014, 0.1, 0.006), INK, { y: h - 0.24, z: 0.185, ao: 0 }); m.add(G.hard(0.012, 0.075, 0.006), INK, { x: 0.03, y: h - 0.29, z: 0.185, rz: -1.9, ao: 0 });
    m.add(G.box(w * 0.5, (h - 0.62) * 0.66, 0.02, 0.02), 0x3a2a20, { y: 0.12 + (h - 0.62) * 0.5, z: 0.15, ao: 0 });
    B.metal.add(G.cyl(0.008, 0.008, (h - 0.62) * 0.44, 5), 0xe9b949, { y: 0.12 + (h - 0.62) * 0.56, z: 0.165, ao: 0 });
    B.metal.add(G.cyl(0.055, 0.055, 0.015, 14), 0xe9b949, { y: 0.12 + (h - 0.62) * 0.3, z: 0.165, rx: Math.PI / 2, ao: 0 });
  },
  duck: (B, p) => {
    const g = B.gloss, y = 0xffd43b;
    g.add(G.sphere(0.33, 18, 12), y, { y: 0.26, sy: 0.78, sz: 1.08, ao: 0.25 });
    g.add(G.cone(0.14, 0.2, 8), y, { y: 0.34, z: -0.34, rx: -0.9, ao: 0 });
    g.add(G.sphere(0.2, 16, 12), y, { y: 0.56, z: 0.14, ao: 0.1 });
    g.add(G.sphere(0.07, 10, 6), 0xff8a3c, { y: 0.53, z: 0.33, sy: 0.45, sx: 1.2, ao: 0 });
    for (const s of [-1, 1]) { g.add(G.sphere(0.028, 8, 6), 0x222233, { x: s * 0.09, y: 0.62, z: 0.3, ao: 0 }); g.add(G.sphere(0.1, 8, 6), tint(y, -0.06), { x: s * 0.3, y: 0.26, z: -0.02, sx: 0.3, sy: 0.7, sz: 1.3, ao: 0 }); }
  },
  disco: (B, p) => {
    const flat = G.ico(0.25, 2).clone(); flat.computeVertexNormals(); flat.computeBoundingBox();
    B.metal.add(flat, 0xdfe6f5, { y: 0.26, ao: 0, paint: (x, y, z) => [0xdfe6f5, 0xbcd7ff, 0xffd6f0, 0xfff3c0][Math.abs(Math.floor(x * 31 + y * 17 + z * 13)) % 4] });
    B.matte.add(G.cyl(0.05, 0.05, 0.05, 10), 0x3a3f52, { y: p.h - 0.035, ao: 0 });
    B.matte.add(G.torus(0.14, 0.03, 6, 16), 0x3a3f52, { y: 0.03, rx: Math.PI / 2, ao: 0 });
  },
  lobster: (B, p) => {
    const m = B.matte, h = p.h, w = p.w, slat = 0xc9955c;
    m.add(G.box(w, 0.05, w * 0.8, 0.01), WOOD_D, { y: 0.025, ao: 0.2 });
    for (let i = 0; i < 6; i++) { const a = (i / 5) * Math.PI; m.add(G.box(w + 0.02, 0.04, 0.06, 0.01), i % 2 ? slat : tint(slat, -0.1), { y: 0.04 + Math.sin(a) * (h - 0.1), z: -Math.cos(a) * w * 0.38, rx: -a + Math.PI / 2, ao: 0 }); }
    for (const sx of [-1, 1]) m.add(G.cyl(w * 0.4, w * 0.4, 0.03, 16, false), 0x2e6f8a, { x: sx * w * 0.5, y: 0.05, ao: 0, rz: Math.PI / 2, sy: 1, sz: 1 });
    const L = 0xe8483f;
    m.add(G.sphere(0.12, 10, 8), L, { y: 0.17, sx: 1.6, sz: 0.8, ao: 0.1 });
    for (const sx of [-1, 1]) { m.add(G.sphere(0.06, 8, 6), L, { x: sx * 0.26, y: 0.2, z: 0.08, sx: 1.4, ao: 0 }); m.rod([sx * 0.14, 0.18, 0.04], [sx * 0.24, 0.2, 0.08], 0.022, L); }
    for (const sx of [-1, 1]) m.add(G.cyl(0.004, 0.004, 0.22, 4), L, { x: sx * 0.05, y: 0.3, z: 0.1, rx: -0.6, rz: sx * 0.4, ao: 0 });
    m.add(G.box(w * 0.5, 0.03, 0.02, 0.005), 0xfffaf0, { y: h - 0.02, ao: 0 });
  },
  fish: (B, p) => {
    const m = B.matte, h = p.h, w = p.w;
    m.add(G.box(w, h * 0.8, w * 0.7, 0.03, 2), 0xf5f7fa, { y: h * 0.4, ao: 0.25 });
    m.add(G.box(w * 0.9, 0.04, w * 0.6, 0.02), 0xbfe6f5, { y: h * 0.8, ao: 0 });
    for (let i = 0; i < 3; i++) {
      const z = -w * 0.2 + i * w * 0.2, c = [0x9fb3c8, 0xc8d4e0, 0x8fa3b8][i];
      B.gloss.add(G.sphere(0.08, 10, 6), c, { x: -0.03 * i, y: h * 0.86, z, sx: 2.6, sy: 0.6, ao: 0 });
      B.gloss.add(G.cone(0.06, 0.1, 4), c, { x: 0.24 - 0.03 * i, y: h * 0.86, z, rz: Math.PI / 2, sz: 0.3, ao: 0 });
      m.add(G.sphere(0.012, 6, 4), 0x222233, { x: -0.18 - 0.03 * i, y: h * 0.88, z: z + 0.035, ao: 0 });
    }
    for (let i = 0; i < 8; i++) B.gloss.add(G.box(0.05, 0.04, 0.05, 0.01), 0xe6f6ff, { x: -w * 0.4 + (i % 4) * w * 0.26, y: h * 0.84, z: (i < 4 ? -1 : 1) * w * 0.27, ry: i, ao: 0 });
    m.add(G.box(w * 0.4, 0.1, 0.01, 0.004), 0x3fa7e8, { y: h * 0.45, z: w * 0.35 + 0.005, ao: 0 });
  },
  bricks: (B, p) => {
    const m = B.matte, w = p.w;
    m.add(G.box(w, 0.08, w * 0.9, 0.01), WOOD, { y: 0.04, ao: 0.2 });
    for (let l = 0; l < 4; l++) for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) {
      const rot = l % 2 ? Math.PI / 2 : 0, c = [0xc8553d, 0xb5473a, 0xd06446][(l + i + k) % 3];
      m.push({ ry: rot, y: 0.08 + l * 0.08 });
      m.add(G.box(w * 0.48, 0.075, w * 0.22, 0.01), c, { x: (i - 0.5) * w * 0.49, y: 0.0375, z: (k - 0.5) * w * 0.44, ao: 0.1 });
      m.pop();
    }
    m.add(G.box(w + 0.01, 0.3, 0.02, 0.005), 0xf3e2b8, { y: 0.24, ao: 0 });
  },
  cone: (B, p) => {
    const m = B.matte, h = p.h;
    m.add(G.box(0.48, 0.05, 0.48, 0.02), 0x2e2f3a, { y: 0.025, ao: 0.2 });
    m.add(G.cone(0.19, h - 0.05, 16), 0xff6a2a, { y: 0.05 + (h - 0.05) / 2, ao: 0.15 });
    for (const y of [0.3, 0.5]) m.add(G.cyl(0.19 * (1 - (y - 0.05) / (h - 0.05)) + 0.006, 0.19 * (1 - (y - 0.11) / (h - 0.05)) + 0.006, 0.09, 16), 0xfbf7f0, { y, ao: 0 });
  },
  surfboard: (B, p) => {
    const h = p.h, c = 0x3fc6e0;
    B.matte.add(G.box(0.36, 0.06, 0.26, 0.02), WOOD_D, { y: 0.03, ao: 0.2 });
    B.gloss.add(G.sphere(1, 18, 12), c, { y: h / 2 + 0.02, sx: 0.24, sy: h / 2 - 0.01, sz: 0.045, ao: 0.15,
      paint: (x, y) => (Math.abs(x) < 0.12 ? 0xfbf7f0 : y > 0.55 ? 0xff7a3c : c) });
    B.matte.add(G.cone(0.04, 0.09, 3), 0x2e2f3a, { y: 0.32, z: -0.06, rx: Math.PI, sz: 0.3, ao: 0 });
  },
  sandcastle: (B, p) => {
    const m = B.matte, h = p.h, sand = 0xf0d49a, wet = 0xdcb878;
    m.add(G.cyl(0.3, 0.31, 0.08, 18), 0xe8483f, { y: 0.04, ao: 0.15 });
    m.add(G.cyl(0.26, 0.28, 0.2, 14), sand, { y: 0.18, ao: 0.2, top: tint(sand, 0.08) });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; m.add(G.cyl(0.07, 0.09, 0.2, 10), wet, { x: Math.cos(a) * 0.2, y: 0.38, z: Math.sin(a) * 0.2, ao: 0.1 }); }
    m.add(G.cyl(0.1, 0.13, 0.26, 12), sand, { y: 0.41, ao: 0.15 });
    m.add(G.cone(0.1, 0.06, 10), wet, { y: 0.57, ao: 0 });
    m.add(G.cyl(0.006, 0.006, 0.1, 4), 0xfbf7f0, { x: 0.14, y: h - 0.08, ao: 0 });
    m.add(G.box(0.06, 0.04, 0.005, 0.002), 0xe8483f, { x: 0.17, y: h - 0.05, ao: 0 });
    for (let i = 0; i < 3; i++) m.add(G.sphere(0.02, 6, 4), [0xfbf7f0, 0xff7eb6, 0xffd166][i], { x: -0.12 + i * 0.1, y: 0.29, z: 0.25, ao: 0 });
  },
  gold: (B, p) => {
    const g = B.metal, w = p.w, h = p.h;
    g.add(G.box(w, h, w, 0.05, 2), 0xf2c14e, { y: h / 2, ao: 0.2, top: 0xffe08a });
    B.gloss.add(G.box(w + 0.012, h + 0.012, w * 0.15, 0.01), RED, { y: h / 2, ao: 0 }); B.gloss.add(G.box(w * 0.15, h + 0.012, w + 0.012, 0.01), RED, { y: h / 2, ao: 0 });
    B.gloss.add(G.torus(0.06, 0.022, 6, 12), RED, { x: -0.06, y: h + 0.012, rx: Math.PI / 2, sz: 0.5, ao: 0 }); B.gloss.add(G.torus(0.06, 0.022, 6, 12), RED, { x: 0.06, y: h + 0.012, rx: Math.PI / 2, sz: 0.5, ao: 0 });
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
    mesh.receiveShadow = k === "matte";
    if (k === "glass") mesh.renderOrder = 2;
    g.add(mesh);
  }
  g.userData.id = id;
  return g;
}
