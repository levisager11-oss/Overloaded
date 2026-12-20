// Toy houses for every district. Each is drawn around its own middle with its front towards +z
// (the street) and stands on y = 0. B: { matte, gloss, glow, glass, night }.
import { G, tint, mix } from "./builder.js";

// Small trim does not need rounded edges: a plain box is 12 triangles instead of 108.
const bx = (w, h, d, r = 0.06, seg = 1) => (seg === 1 && (r <= 0.04 || Math.min(w, h, d) <= 0.2) ? G.hard(w, h, d) : G.box(w, h, d, r, seg));

const PAL = {
  oldtown: { walls: [0xf6e7c8, 0xf2c9a0, 0xf7d98b, 0xe9b7a0, 0xcfe0c0, 0xf3efe6, 0xe8c9d8], roofs: [0xc8553d, 0xb5473a, 0xa85a3c, 0x8c4a3a], trim: 0xfffaf0, wood: 0x6b4a32 },
  market:  { walls: [0xff8f6b, 0x3cc7b5, 0xffc94d, 0xf7a8c4, 0x7fb7f0, 0xfff1d6, 0xb6e36a], roofs: [0xd9573f, 0x4a6fa5, 0xc24b6a, 0x8c4a3a], trim: 0xffffff, wood: 0x7a5236 },
  park:    { walls: [0xfff4dc, 0xd8ecc8, 0xf7d9c4], roofs: [0x5aa870, 0xc8553d, 0x8a6a45], trim: 0xffffff, wood: 0x8a6a45 },
  harbour: { walls: [0xd9614c, 0x4d8fd1, 0xf2f2ea, 0xf2b84b, 0x3a9d8f, 0xb85c4a], roofs: [0x5a6478, 0x39405a, 0x8c4a3a, 0x7b8798], trim: 0xffffff, wood: 0x7a5236 },
  hills:   { walls: [0xfbf5e6, 0xf5ead0, 0xf7e2c4], roofs: [0x8c4a3a, 0x6b3a2e, 0x7a5236], trim: 0xfffaf0, wood: 0x7a4a2c },
  night:   { walls: [0x4a4f8c, 0x5a4a8c, 0x3d5a8c, 0x6a4a7c, 0x3a4470, 0x7a4a6a], roofs: [0x2a2f5a, 0x3a2f5a, 0x26304a], trim: 0x9aa3d8, wood: 0x3a3050 },
  docks:   { walls: [0x8a95a6, 0x6f8fa8, 0xb85c4a, 0x5f7f78, 0x9a8a7a], roofs: [0x4a5466, 0x39405a, 0x5a6478], trim: 0xe6eaf0, wood: 0x6b5a48 },
  site:    { walls: [0xc4c2bd, 0xb4b6bb, 0xc8705a, 0xd6cfc2], roofs: [0x8f96a3, 0x7b8798], trim: 0xf4f1ea, wood: 0x9a7a52 },
  beach:   { walls: [0xff8f6b, 0x7fd3f0, 0xffd166, 0xb6e36a, 0xf7a8c4, 0xfffaf0], roofs: [0xfffaf0, 0xe8483f, 0x3fa7e8], trim: 0xffffff, wood: 0xb9864f },
};
const AWNINGS = [[0xe8483f, 0xfffaf0], [0x3fa7e8, 0xfffaf0], [0x3ecf8e, 0xfffaf0], [0xffb02e, 0xfffaf0], [0xff7eb6, 0xfffaf0]];
const NEON = [0xff4fa3, 0x4ff0ff, 0xffe14f, 0x7dff6b, 0xb07bff, 0xff7a3c];
const WARM = [0xffe9a8, 0xffd27a, 0xfff3cf, 0xffc46b];
const GLASS = 0x5b86b8;

/** A window: frame, glass (lit at night), and now and then shutters or a flower box. */
function windowAt(B, r, x, y, z, w, h, pal, opts = {}) {
  B.matte.add(bx(w + 0.16, h + 0.16, 0.1, 0.03), pal.trim, { x, y, z: z + 0.02, ao: 0 });
  B.matte.add(bx(w + 0.24, 0.07, 0.2, 0.02), tint(pal.trim, -0.08), { x, y: y - h / 2 - 0.1, z: z + 0.1, ao: 0 }); // sill
  const lit = B.night && r.chance(opts.litChance ?? 0.55);
  if (lit) B.glow.add(G.hard(w, h, 0.04), r.pick(WARM), { x, y, z: z + 0.065, ao: 0.25 });
  else B.gloss.add(G.hard(w, h, 0.04), B.night ? 0x1c2452 : GLASS, { x, y, z: z + 0.065, ao: 0, top: B.night ? 0x2a3470 : 0x9cc8e8 });
  B.matte.add(G.hard(0.05, h, 0.03), pal.trim, { x, y, z: z + 0.085, ao: 0 });
  if (opts.cross) B.matte.add(G.hard(w, 0.05, 0.03), pal.trim, { x, y: y + h * 0.12, z: z + 0.085, ao: 0 });
  if (opts.shutters) for (const s of [-1, 1]) B.matte.add(bx(w * 0.42, h + 0.1, 0.06, 0.02), opts.shutters, { x: x + s * (w * 0.5 + w * 0.24 + 0.06), y, z: z + 0.03, ao: 0.1 });
  if (opts.flowers) {
    B.matte.add(bx(w + 0.3, 0.16, 0.22, 0.04), pal.wood, { x, y: y - h / 2 - 0.12, z: z + 0.14, ao: 0.1 });
    for (let i = 0; i < 4; i++) B.matte.add(G.ico(0.11, 0), i % 2 ? opts.flowers : 0x4fb56a, { x: x - w / 2 + (i + 0.5) * (w / 4), y: y - h / 2 + 0.01, z: z + 0.15, ao: 0 });
  }
}

function awning(B, r, x, y, z, w, depth, cols) {
  const n = Math.max(3, Math.round(w / 0.45));
  const sw = w / n;
  for (let i = 0; i < n; i++) B.matte.add(bx(sw + 0.005, 0.06, depth, 0.02), cols[i % 2], { x: x - w / 2 + sw * (i + 0.5), y, z: z + depth / 2 - 0.05, rx: 0.32, ao: 0 });
  B.matte.add(bx(w, 0.14, 0.04, 0.015), cols[0], { x, y: y - 0.2, z: z + depth - 0.1, ao: 0 });
}

function door(B, r, x, z, pal, color) {
  B.matte.add(bx(1.25, 2.3, 0.12, 0.05), pal.trim, { x, y: 1.15, z: z + 0.02, ao: 0.1 });
  B.matte.add(bx(1.0, 2.1, 0.1, 0.06, 2), color, { x, y: 1.07, z: z + 0.06, ao: 0.25 });
  for (const py of [0.62, 1.5]) B.matte.add(bx(0.66, py < 1 ? 0.7 : 0.62, 0.04, 0.03), tint(color, -0.14), { x, y: py, z: z + 0.11, ao: 0 });
  B.metal.add(G.sphere(0.06, 6, 4), 0xe9b949, { x: x + 0.36, y: 1.05, z: z + 0.14, ao: 0 });
  B.matte.add(bx(1.5, 0.14, 0.5, 0.04), tint(pal.trim, -0.18), { x, y: 0.07, z: z + 0.2, ao: 0 });
  // a lantern beside it
  B.matte.add(bx(0.06, 0.06, 0.26, 0.02), 0x3a3f52, { x: x + 0.86, y: 2.12, z: z + 0.12, ao: 0 });
  B.matte.add(G.cone(0.14, 0.12, 4), 0x3a3f52, { x: x + 0.86, y: 2.1, z: z + 0.24, ry: 0.785, ao: 0 });
  (B.night ? B.glow : B.gloss).add(bx(0.15, 0.2, 0.15, 0.04), B.night ? 0xffe9a8 : 0xfff3cf, { x: x + 0.86, y: 1.94, z: z + 0.24, ao: 0 });
}

function chimney(B, x, y, z, c) {
  B.matte.add(bx(0.55, 1.3, 0.55, 0.05), c, { x, y: y + 0.6, z, ao: 0.25 });
  B.matte.add(bx(0.7, 0.16, 0.7, 0.04), tint(c, -0.25), { x, y: y + 1.28, z, ao: 0 });
  B.matte.add(G.cyl(0.13, 0.15, 0.34, 8), 0xb5603f, { x, y: y + 1.5, z, ao: 0.3 });
}

/** Rows of tiles on a sloping roof: w wide, the slope runs from the ridge down to run metres out (along +z or -z). */
function tiles(B, w, rh, run, y, c, side = 1) {
  const a = Math.atan2(rh, run), n = Math.max(3, Math.round(Math.hypot(rh, run) / 0.62));
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n;
    B.matte.add(bx(w, 0.07, 0.16, 0.03), k % 2 ? tint(c, -0.1) : tint(c, 0.08), { y: y + rh * (1 - t) + 0.02, z: side * run * t, rx: side * a, ao: 0 }); }
}


/** Windows on the two side walls, so a gap between houses (or a bend) never shows a blank wall. */
function sideWindows(B, r, w, d, floors, fh, pal, o = {}) {
  const sill0 = o.y0 ?? 1.75;
  for (const sd of [-1, 1]) {
    B.push({ ry: sd * Math.PI / 2 });
    for (let f = 0; f < floors; f++) {
      const y = f ? f * fh + 1.55 : sill0;
      for (const x of [-d * 0.2, d * 0.2]) {
        if (f === 0 && r.chance(0.3)) continue;
        windowAt(B, r, x, y, w / 2, 0.8, f ? 1.2 : 1.05, pal, { cross: true, litChance: 0.4, shutters: o.shutters });
      }
    }
    B.pop();
  }
}

/**
 * A house. o: { theme, w (along the street), d (deep), floors, r (random) }.
 * Returns its height.
 */
export function house(B, o) {
  const r = o.r, pal = PAL[o.theme] ?? PAL.oldtown;
  const w = o.w, d = o.d, floors = o.floors, fh = 2.75;
  const wall = r.pick(pal.walls), roofC = r.pick(pal.roofs);
  const h = floors * fh + 0.3;
  const z0 = d / 2; // the front
  if (o.theme === "night") return tower(B, o, pal, wall);
  if (o.theme === "harbour" && r.chance(0.45)) return warehouse(B, o, pal, wall);
  if (o.theme === "docks") return warehouse(B, o, pal, wall);
  if (o.theme === "site") return shell(B, o, pal, wall);
  if (o.theme === "beach") return hut(B, o, pal, wall);
  if (o.theme === "hills") return chalet(B, o, pal, wall, roofC);
  // body and plinth
  B.matte.add(bx(w, h, d, 0.16, 1), wall, { y: h / 2, ao: 0.16, top: tint(wall, 0.05) });
  B.matte.add(bx(w + 0.12, 0.5, d + 0.12, 0.08), tint(wall, -0.22), { y: 0.25, ao: 0.2 });
  sideWindows(B, r, w, d, floors, fh, pal, { shutters: o.theme === "oldtown" && r.chance(0.5) ? 0x6b4a32 : null });
  // the ground floor: a shop or a door with windows
  const shop = o.theme === "market" ? r.chance(0.85) : r.chance(0.45);
  const doorC = r.pick([0x3b6ea5, 0x9c3d3d, 0x3d8c6a, 0x7a5236, 0xe9b949, 0x5a4a8c]);
  if (shop && w > 5) {
    const sw = w - 2.6, sx = 0.75;
    B.matte.add(bx(sw + 0.3, 1.9, 0.12, 0.04), pal.trim, { x: sx, y: 1.45, z: z0 + 0.02, ao: 0.1 });
    if (B.night) B.glow.add(G.hard(sw, 1.6, 0.05), r.pick(WARM), { x: sx, y: 1.45, z: z0 + 0.07, ao: 0.3 });
    else B.gloss.add(G.hard(sw, 1.6, 0.05), 0x7fb0d8, { x: sx, y: 1.45, z: z0 + 0.07, ao: 0, top: 0xc8e6f5 });
    awning(B, r, sx, 2.7, z0, sw + 0.5, 1.2, r.pick(AWNINGS));
    door(B, r, -w / 2 + 1.0, z0, pal, doorC);
    if (r.chance(0.6)) B.matte.add(bx(1.5, 0.5, 0.1, 0.05), r.pick([0x39405a, 0xfffaf0, 0xe8483f]), { x: sx, y: 3.25, z: z0 + 0.5, ao: 0 });
  } else {
    const n = Math.max(2, Math.floor(w / 1.9)), at = r.int(0, n - 1);
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); if (i === at) door(B, r, x - 0.2, z0, pal, doorC); else windowAt(B, r, x, 1.75, z0, 0.95, 1.2, pal, { cross: true, shutters: o.theme === "oldtown" ? 0x6b4a32 : null }); }
  }
  // a downpipe at one corner
  B.matte.add(G.cyl(0.055, 0.055, h - 0.3, 6), tint(wall, -0.3), { x: (w / 2 - 0.16) * (r.chance(0.5) ? 1 : -1), y: h / 2, z: z0 + 0.07, ao: 0 });
  // upper floors
  const shut = o.theme === "oldtown" && r.chance(0.7) ? r.pick([0x4d7a5a, 0x8c4a3a, 0x3b6ea5, 0x6b4a32]) : null;
  const flow = r.chance(0.4) ? r.pick([0xff5d8f, 0xffd166, 0xff7a3c, 0xb07bff]) : null;
  const cols = Math.max(2, Math.floor(w / 2.3));
  for (let f = 1; f < floors; f++) for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (i + 0.5) * (w / cols), y = f * fh + 1.55;
    windowAt(B, r, x, y, z0, 0.9, 1.3, pal, { cross: true, shutters: shut, flowers: flow && f === 1 ? flow : null });
  }
  // timber on some old houses
  if (o.theme === "oldtown" && floors > 1 && r.chance(0.35)) {
    for (let f = 1; f <= floors; f++) B.matte.add(bx(w + 0.06, 0.16, 0.08, 0.02), pal.wood, { y: f * fh + 0.25, z: z0 + 0.02, ao: 0 });
    for (const s of [-1, 1]) B.matte.add(bx(0.16, h - fh, 0.08, 0.02), pal.wood, { x: s * (w / 2 - 0.1), y: fh + (h - fh) / 2, z: z0 + 0.02, ao: 0 });
  }
  // roof
  const style = o.theme === "market" && r.chance(0.5) ? "flat" : r.pick(["gable", "gable", "front", "flat"]);
  let top = h;
  if (style === "gable") {
    const rh = Math.min(3.2, d * 0.42);
    B.matte.add(G.roof(d + 0.7, rh, w + 0.5), roofC, { y: h - 0.02, ry: Math.PI / 2, ao: 0.12, top: tint(roofC, 0.12) });
    for (const sd of [1, -1]) { tiles(B, w + 0.52, rh, (d + 0.7) / 2, h, roofC, sd); B.matte.add(bx(w + 0.56, 0.16, 0.14, 0.04), pal.trim, { y: h - 0.02, z: sd * (d / 2 + 0.32), ao: 0 }); }
    B.matte.add(bx(w + 0.6, 0.16, 0.3, 0.06), tint(roofC, -0.22), { y: h + rh - 0.02, ao: 0 });
    for (const sd of [-1, 1]) { // the gable ends: a wall under the roof edge and a round attic window
      B.matte.add(G.roof(d + 0.2, rh * 0.86, 0.1), wall, { x: sd * (w / 2 + 0.3), y: h + 0.02, ry: Math.PI / 2, ao: 0.1 });
      B.matte.add(G.cyl(0.3, 0.3, 0.06, 10), pal.trim, { x: sd * (w / 2 + 0.37), y: h + rh * 0.32, rz: Math.PI / 2, ao: 0 });
      B.gloss.add(G.cyl(0.22, 0.22, 0.05, 10), B.night ? 0x1c2452 : GLASS, { x: sd * (w / 2 + 0.4), y: h + rh * 0.32, rz: Math.PI / 2, ao: 0 });
    }
    if (r.chance(0.7)) chimney(B, r.range(-w / 3, w / 3), h + rh * 0.35, -d * 0.2, tint(wall, -0.15));
    if (floors > 1 && r.chance(0.4)) { // a dormer
      B.matte.add(bx(1.3, 1.1, 1.2, 0.06), wall, { y: h + 0.55, z: z0 - 1.0, ao: 0.1 });
      B.matte.add(G.roof(1.6, 0.6, 1.4), roofC, { y: h + 1.08, z: z0 - 1.0, ao: 0 });
      windowAt(B, r, 0, h + 0.6, z0 - 0.4, 0.6, 0.6, pal);
    }
    top = h + rh;
  } else if (style === "front") { // the gable faces the street
    const rh = Math.min(3.4, w * 0.4);
    B.matte.add(G.roof(w + 0.6, rh, d + 0.5), roofC, { y: h - 0.02, ao: 0.12, top: tint(roofC, 0.12) });
    for (const sd of [1, -1]) { B.push({ ry: Math.PI / 2 }); tiles(B, d + 0.52, rh, (w + 0.6) / 2, h, roofC, sd); B.pop(); }
    B.matte.add(bx(0.3, 0.16, d + 0.6, 0.06), tint(roofC, -0.22), { y: h + rh - 0.02, ao: 0 });
    for (const sd of [-1, 1]) B.matte.add(bx(Math.hypot(rh, (w + 0.6) / 2) + 0.1, 0.2, 0.14, 0.04), pal.trim, { x: sd * (w + 0.6) / 4, y: h + rh / 2 - 0.02, z: z0 + 0.26, rz: -sd * Math.atan2(rh, (w + 0.6) / 2), ao: 0 });
    if (r.chance(0.6)) chimney(B, w / 4, h + rh * 0.3, -d * 0.2, tint(wall, -0.15));
    B.matte.add(G.roof(w - 0.1, rh - 0.25, 0.1), wall, { y: h, z: z0 - 0.03, ao: 0 });
    windowAt(B, r, 0, h + rh * 0.3, z0, 0.7, 0.7, pal);
    top = h + rh;
  } else {
    B.matte.add(bx(w + 0.3, 0.3, d + 0.3, 0.08), tint(wall, -0.12), { y: h + 0.05, ao: 0 });
    B.matte.add(bx(w - 0.3, 0.1, d - 0.3, 0.02), 0x8a8f9c, { y: h + 0.2, ao: 0 });
    for (const sd of [-1, 1]) { B.matte.add(bx(w + 0.3, 0.5, 0.2, 0.06), tint(wall, -0.06), { y: h + 0.4, z: sd * (d / 2 + 0.05), ao: 0 }); B.matte.add(bx(0.2, 0.5, d + 0.3, 0.06), tint(wall, -0.06), { x: sd * (w / 2 + 0.05), y: h + 0.4, ao: 0 }); }
    if (r.chance(0.5)) { const ux = r.range(-w / 4, w / 4); for (let i = 0; i < 2; i++) { B.matte.add(G.cyl(0.03, 0.03, 1.2, 5), 0x8a6a45, { x: ux + i * 1.6, y: h + 0.8, z: -d / 4, ao: 0 }); } for (let i = 0; i < 3; i++) B.matte.add(bx(0.4, 0.5, 0.04, 0.02), [0xfffaf0, 0x3fa7e8, 0xff7eb6][i], { x: ux + 0.3 + i * 0.5, y: h + 1.05, z: -d / 4, ao: 0 }); }
    if (r.chance(0.5)) { B.matte.add(bx(1.2, 0.8, 1, 0.08), 0xcfd6e0, { x: r.range(-w / 4, w / 4), y: h + 0.6, z: -d / 5, ao: 0.2 }); }
    if (r.chance(0.4)) for (let i = 0; i < 3; i++) B.matte.add(G.ico(0.5, 1), 0x4fb56a, { x: -w / 2 + 0.9 + i * 0.8, y: h + 0.6, z: z0 - 0.8, sy: 0.8, ao: 0.2 });
    top = h + 0.4;
  }
  return top;
}

function chalet(B, o, pal, wall, roofC) {
  const r = o.r, w = o.w, d = o.d, floors = Math.min(o.floors, 3), fh = 2.6, h = floors * fh + 0.2, z0 = d / 2;
  B.matte.add(bx(w, fh + 0.2, d, 0.14), wall, { y: (fh + 0.2) / 2, ao: 0.18 });
  if (floors > 1) B.matte.add(bx(w + 0.1, h - fh, d + 0.1, 0.1), pal.wood, { y: fh + (h - fh) / 2 + 0.1, ao: 0.12, top: tint(pal.wood, 0.14) });
  sideWindows(B, r, w, d, floors, fh, pal, { y0: 1.6, shutters: 0x4d7a5a });
  door(B, r, -w / 4, z0, pal, 0x4d7a5a);
  windowAt(B, r, w / 4, 1.6, z0, 0.95, 1.1, pal, { cross: true, shutters: 0x4d7a5a });
  const cols = Math.max(2, Math.floor(w / 2.6));
  for (let f = 1; f < floors; f++) {
    for (let i = 0; i < cols; i++) windowAt(B, r, -w / 2 + (i + 0.5) * (w / cols), f * fh + 1.5, z0 + 0.05, 0.85, 1.05, pal, { cross: true, shutters: 0x9c3d3d });
    // a balcony full of flowers
    B.matte.add(bx(w + 0.3, 0.12, 0.9, 0.03), tint(pal.wood, -0.15), { y: f * fh + 0.55, z: z0 + 0.4, ao: 0 });
    B.matte.add(bx(w + 0.3, 0.5, 0.08, 0.03), tint(pal.wood, 0.08), { y: f * fh + 0.88, z: z0 + 0.82, ao: 0.1 });
    for (let i = 0; i < Math.floor(w / 0.7); i++) B.matte.add(G.ico(0.16, 0), i % 2 ? 0xe8483f : 0xff7eb6, { x: -w / 2 + 0.3 + i * 0.7, y: f * fh + 1.2, z: z0 + 0.84, ao: 0 });
  }
  const rh = Math.min(3, w * 0.3);
  B.matte.add(G.roof(w + 2.0, rh, d + 1.6), roofC, { y: h, ao: 0.12, top: tint(roofC, 0.15) });
  B.matte.add(G.roof(w, rh * (w / (w + 2)), 0.1), floors > 1 ? pal.wood : wall, { y: h, z: z0 - 0.02, ao: 0 });
  for (const sd of [1, -1]) { B.push({ ry: Math.PI / 2 }); tiles(B, d + 1.62, rh, (w + 2) / 2, h, roofC, sd); B.pop(); }
  for (const sd of [-1, 1]) B.matte.add(bx(Math.hypot(rh, (w + 2) / 2) + 0.1, 0.22, 0.14, 0.04), tint(pal.wood, -0.2), { x: sd * (w + 2) / 4, y: h + rh / 2 - 0.04, z: z0 + 0.82, rz: -sd * Math.atan2(rh, (w + 2) / 2), ao: 0 });
  B.matte.add(bx(1.2, 0.5, 0.6, 0.08), 0x8a6a45, { x: -w / 4 - 1.3, y: 0.25, z: z0 + 0.45, ao: 0.2 }); // a stack of firewood
  for (let i = 0; i < 4; i++) B.matte.add(G.cyl(0.1, 0.1, 0.62, 6), 0xd8b88a, { x: -w / 4 - 1.7 + i * 0.26, y: 0.6, z: z0 + 0.45, rx: Math.PI / 2, ao: 0 });
  chimney(B, w / 4, h + rh * 0.3, -d / 5, 0xcfc6b8);
  return h + rh;
}

function warehouse(B, o, pal, wall) {
  const r = o.r, w = o.w, d = o.d, h = 5.2, z0 = d / 2;
  B.matte.add(bx(w, h, d, 0.12), wall, { y: h / 2, ao: 0.2 });
  for (let i = 0; i < Math.floor(w / 0.8); i++) B.matte.add(G.hard(0.06, h - 0.6, 0.04), tint(wall, -0.12), { x: -w / 2 + 0.4 + i * 0.8, y: h / 2, z: z0 + 0.01, ao: 0 });
  B.matte.add(bx(3, 3.2, 0.14, 0.05), tint(0x5a6478, 0.1), { y: 1.6, z: z0 + 0.03, ao: 0.25 });
  for (let i = 0; i < 6; i++) B.matte.add(G.hard(2.8, 0.05, 0.03), 0x39405a, { y: 0.4 + i * 0.5, z: z0 + 0.11, ao: 0 });
  for (const sd of [-1, 1]) { B.push({ ry: sd * Math.PI / 2 }); for (const x of [-d * 0.28, 0, d * 0.28]) { B.matte.add(bx(1.0, 0.8, 0.1, 0.03), pal.trim, { x, y: 3.6, z: w / 2 + 0.02, ao: 0 }); B.gloss.add(G.hard(0.8, 0.6, 0.04), GLASS, { x, y: 3.6, z: w / 2 + 0.06, ao: 0, top: 0x9cc8e8 }); } B.pop(); }
  const wr = r.pick(pal.roofs);
  B.matte.add(G.roof(w + 0.4, 1.3, d + 0.4), wr, { y: h, ao: 0.1, top: tint(wr, 0.12) });
  for (const sd of [1, -1]) { B.push({ ry: Math.PI / 2 }); tiles(B, d + 0.42, 1.3, (w + 0.4) / 2, h, wr, sd); B.pop(); }
  B.matte.add(bx(3.4, 0.3, 0.3, 0.05), 0x39405a, { y: 3.4, z: z0 + 0.1, ao: 0 });
  for (const sd of [-1, 1]) { B.matte.add(bx(0.12, 0.5, 0.3, 0.03), 0xffd43b, { x: sd * 1.7, y: 0.25, z: z0 + 0.12, ao: 0 }); B.matte.add(bx(0.6, 0.6, 0.6, 0.05), 0xb9864f, { x: sd * (w / 2 - 0.7), y: 0.3, z: z0 + 0.5, ry: 0.3 * sd, ao: 0.2 }); }
  B.matte.add(G.cyl(0.12, 0.12, 0.3, 8), 0x3a3f52, { x: w / 2 - 0.5, y: 4.2, z: z0 + 0.15, rx: Math.PI / 2, ao: 0 });
  (B.night ? B.glow : B.gloss).add(G.sphere(0.16, 8, 6), 0xfff3cf, { x: w / 2 - 0.5, y: 4.2, z: z0 + 0.34, ao: 0 });
  B.matte.add(G.cyl(0.9, 0.9, 0.08, 18), 0xfffaf0, { y: h - 1.0, z: z0 + 0.03, rx: Math.PI / 2, ao: 0 });
  B.matte.add(G.torus(0.55, 0.13, 6, 16), r.pick([0xe8483f, 0x3fa7e8]), { y: h - 1.0, z: z0 + 0.09, ao: 0 });
  return h + 1.3;
}

/** A house still being built: bare concrete floors on columns, scaffolding on the front, a net. */
function shell(B, o, pal, wall) {
  const r = o.r, w = o.w, d = o.d, floors = o.floors, fh = 2.9, z0 = d / 2, done = r.int(1, floors);
  for (let f = 0; f <= floors; f++) B.matte.add(bx(w, 0.3, d, 0.04), f === 0 ? tint(wall, -0.1) : wall, { y: f * fh + 0.15, ao: 0.2 });
  for (let f = 0; f < floors; f++) {
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) B.matte.add(bx(0.4, fh - 0.3, 0.4, 0.04), tint(wall, -0.06), { x: sx * (w / 2 - 0.3), y: f * fh + fh / 2 + 0.15, z: sz * (d / 2 - 0.3), ao: 0.15 });
    if (f < done) { B.matte.add(bx(w - 0.2, fh - 0.3, 0.2, 0.03), tint(wall, 0.06), { y: f * fh + fh / 2 + 0.15, z: -d / 2 + 0.2, ao: 0.2 }); for (const x of [-w * 0.25, w * 0.25]) B.gloss.add(G.hard(1.2, 1.2, 0.05), B.night ? 0x1c2452 : 0x5b86b8, { x, y: f * fh + 1.6, z: -d / 2 + 0.33, ao: 0 }); }
  }
  // scaffolding on the street side
  const sz = z0 + 0.7, top = floors * fh + 1.2;
  for (const x of [-w / 2, 0, w / 2]) B.metal.add(G.cyl(0.05, 0.05, top, 6), 0xaab2c2, { x, y: top / 2, z: sz, ao: 0 });
  for (let f = 1; f <= floors; f++) { B.matte.add(bx(w + 0.3, 0.08, 0.8, 0.02), pal.wood, { y: f * fh, z: sz - 0.2, ao: 0.1 }); B.metal.add(G.cyl(0.04, 0.04, w + 0.3, 5), 0xaab2c2, { y: f * fh + 1.0, z: sz + 0.15, rz: Math.PI / 2, ao: 0 }); }
  if (r.chance(0.6)) B.matte.add(bx(w * 0.5, top - 1.4, 0.04, 0.01), 0x3fa85a, { x: (r.chance(0.5) ? -1 : 1) * w * 0.25, y: (top - 1.4) / 2 + 1.2, z: sz + 0.3, ao: 0 });
  B.matte.add(bx(1.4, 0.7, 0.06, 0.03), 0xffd43b, { y: 1.6, z: sz + 0.32, ao: 0 });
  return top;
}

/** A beach hut: small, bright, with a striped door and a little porch. */
function hut(B, o, pal, wall) {
  const r = o.r, w = Math.min(o.w, 4.2 + r() * 1.6), d = Math.min(o.d, 4.5), h = 2.8, z0 = d / 2, roofC = r.pick(pal.roofs);
  B.matte.add(bx(w + 0.6, 0.3, d + 1.6, 0.04), 0xc9955c, { y: 0.15, z: 0.5, ao: 0.2 });
  B.matte.add(bx(w, h, d, 0.08), wall, { y: h / 2 + 0.3, ao: 0.18 });
  for (let i = 0; i < Math.floor(w / 0.35); i++) B.matte.add(G.hard(0.04, h - 0.2, 0.03), tint(wall, -0.1), { x: -w / 2 + 0.2 + i * 0.35, y: h / 2 + 0.3, z: z0 + 0.01, ao: 0 });
  const dc = r.pick([0xe8483f, 0x3fa7e8, 0xfffaf0, 0x3ecf8e]);
  for (let i = 0; i < 5; i++) B.matte.add(bx(0.24, 1.9, 0.08, 0.02), i % 2 ? dc : 0xfffaf0, { x: -0.48 + i * 0.24, y: 1.3, z: z0 + 0.05, ao: 0 });
  B.matte.add(G.roof(w + 0.5, 1.2, d + 0.6), roofC, { y: h + 0.3, ao: 0.1, top: tint(roofC, 0.1) });
  for (const sx of [-1, 1]) B.matte.add(bx(0.12, 2.6, 0.12, 0.03), 0xfffaf0, { x: sx * (w / 2 + 0.1), y: 1.6, z: z0 + 1.0, ao: 0.1 });
  if (r.chance(0.5)) { B.matte.add(bx(0.5, 0.05, 1.2, 0.01), r.pick([0xff7eb6, 0xffd166, 0x8e6cf0]), { x: w / 2 - 0.6, y: 0.32, z: z0 + 0.9, ao: 0 }); B.gloss.add(G.sphere(0.25, 12, 8), 0xff7a3c, { x: -w / 2 + 0.6, y: 0.55, z: z0 + 0.9, ao: 0.2 }); }
  return h + 1.5;
}

function tower(B, o, pal, wall) {
  const r = o.r, w = o.w, d = o.d, floors = o.floors + r.int(2, 6), fh = 2.6, h = floors * fh + 0.4, z0 = d / 2;
  const edge = tint(wall, 0.2), dark = tint(wall, -0.3);
  B.matte.add(bx(w, h, d, 0.14), wall, { y: h / 2, ao: 0.22, top: tint(wall, 0.12) });
  for (const sd of [-1, 1]) B.matte.add(bx(0.32, h, 0.16, 0.05), edge, { x: sd * (w / 2 - 0.16), y: h / 2, z: z0 + 0.03, ao: 0.15 });
  for (let f = 1; f <= floors; f++) B.matte.add(bx(w + 0.08, 0.12, 0.2, 0.04), edge, { y: f * fh + 0.36, z: z0 + 0.03, ao: 0 });
  // a parapet and the things that live on roofs
  for (const sd of [-1, 1]) { B.matte.add(bx(w + 0.2, 0.6, 0.2, 0.06), dark, { y: h + 0.3, z: sd * d / 2, ao: 0 }); B.matte.add(bx(0.2, 0.6, d + 0.2, 0.06), dark, { x: sd * w / 2, y: h + 0.3, ao: 0 }); }
  const cols = Math.max(2, Math.floor(w / 1.7));
  for (let f = 1; f < floors; f++) for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (i + 0.5) * (w / cols), y = f * fh + 1.5;
    B.matte.add(bx(1.16, 1.46, 0.08, 0.03), dark, { x, y, z: z0 + 0.02, ao: 0 });
    if (r.chance(0.5)) { const c = r.pick(WARM.concat([0xa8d8ff, 0xffa8d8])); B.glow.add(G.hard(1.0, 1.3, 0.05), c, { x, y, z: z0 + 0.05, ao: 0.3 }); if (r.chance(0.35)) B.matte.add(G.hard(1.0, 0.5, 0.03), dark, { x, y: y + 0.4, z: z0 + 0.08, ao: 0 }); }
    else B.gloss.add(G.hard(1.0, 1.3, 0.05), 0x1a2150, { x, y, z: z0 + 0.05, ao: 0, top: 0x2f3a80 });
    B.matte.add(G.hard(0.05, 1.3, 0.03), dark, { x, y, z: z0 + 0.085, ao: 0 });
    B.matte.add(bx(1.24, 0.08, 0.16, 0.02), edge, { x, y: y - 0.72, z: z0 + 0.07, ao: 0 });
  }
  for (const sd of [-1, 1]) { B.push({ ry: sd * Math.PI / 2 }); for (let f = 1; f < floors; f++) for (const x of [-d * 0.22, d * 0.22]) {
    B.matte.add(bx(1.0, 1.3, 0.08, 0.03), dark, { x, y: f * fh + 1.5, z: w / 2 + 0.02, ao: 0 });
    if (r.chance(0.4)) B.glow.add(G.hard(0.82, 1.12, 0.05), r.pick(WARM), { x, y: f * fh + 1.5, z: w / 2 + 0.05, ao: 0.3 });
    else B.gloss.add(G.hard(0.82, 1.12, 0.05), 0x1a2150, { x, y: f * fh + 1.5, z: w / 2 + 0.05, ao: 0, top: 0x2f3a80 }); } B.pop(); }
  // shop front, a door and a striped canopy
  const shopW = w - 2.6, shopX = 0.6, cc = r.pick(NEON);
  B.glow.add(G.hard(shopW, 1.7, 0.05), r.pick(WARM), { x: shopX, y: 1.4, z: z0 + 0.03, ao: 0.35 });
  for (let i = 1; i < 3; i++) B.matte.add(G.hard(0.06, 1.7, 0.04), dark, { x: shopX - shopW / 2 + i * shopW / 3, y: 1.4, z: z0 + 0.06, ao: 0 });
  B.matte.add(bx(1.0, 2.1, 0.1, 0.05), dark, { x: -w / 2 + 0.9, y: 1.05, z: z0 + 0.04, ao: 0 });
  B.glow.add(G.hard(0.5, 0.5, 0.04), 0xffe9a8, { x: -w / 2 + 0.9, y: 1.55, z: z0 + 0.1, ao: 0 });
  const n = Math.max(3, Math.round((w - 1) / 0.5));
  for (let i = 0; i < n; i++) B.matte.add(bx((w - 1) / n + 0.005, 0.06, 0.9, 0.02), i % 2 ? tint(cc, -0.45) : 0x2a2f5a, { x: -(w - 1) / 2 + (i + 0.5) * (w - 1) / n, y: 2.62, z: z0 + 0.4, rx: 0.3, ao: 0 });
  const nc = r.pick(NEON);
  if (r.chance(0.8)) {
    const sw = r.range(1.6, Math.min(4, w - 1.5)), sx = r.range(-0.6, 0.6);
    B.matte.add(bx(sw + 0.36, 1.06, 0.12, 0.08), 0x161a3a, { x: sx, y: 3.6, z: z0 + 0.25, ao: 0 });
    B.glow.add(bx(sw, 0.7, 0.12, 0.2, 2), nc, { x: sx, y: 3.6, z: z0 + 0.34, ao: 0 });
    B.glow.add(bx(sw * 0.55, 0.16, 0.14, 0.05), 0xffffff, { x: sx, y: 3.6, z: z0 + 0.37, ao: 0 });
  }
  if (r.chance(0.5)) { // a sign down the side of the house
    const sh = r.range(3, 6), sx = (w / 2 - 0.5) * r.sign(), sc = r.pick(NEON);
    B.matte.add(bx(0.7, sh + 0.3, 0.16, 0.08), 0x161a3a, { x: sx, y: 5 + sh / 2, z: z0 + 0.5, ao: 0 });
    for (let i = 0; i < Math.floor(sh / 0.8); i++) B.glow.add(bx(0.44, 0.56, 0.2, 0.1), i % 2 ? sc : 0xffffff, { x: sx, y: 5.5 + i * 0.8 + (sh % 0.8) / 2, z: z0 + 0.52, ao: 0 });
  }
  const top = r.int(0, 3);
  if (top === 0) { B.matte.add(G.cyl(0.05, 0.05, 2.6, 5), 0x9aa3d8, { y: h + 1.9, ao: 0 }); B.glow.add(G.sphere(0.14, 6, 4), 0xff4f4f, { y: h + 3.2, ao: 0 }); }
  else if (top === 1) { // a water tank
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.matte.add(G.cyl(0.06, 0.06, 1.2, 5), dark, { x: sx * 0.6, y: h + 1.0, z: sz * 0.6, ao: 0 });
    B.matte.add(G.cyl(0.95, 0.95, 1.5, 12), 0x6a5a7c, { y: h + 2.3, ao: 0.3 }); B.matte.add(G.cone(1.05, 0.6, 12), dark, { y: h + 3.35, ao: 0 });
  } else if (top === 2) { // a glowing billboard
    for (const sx of [-1, 1]) B.matte.add(G.cyl(0.07, 0.07, 1.6, 5), dark, { x: sx * 1.2, y: h + 1.3, z: z0 - 0.5, ao: 0 });
    B.matte.add(bx(3.4, 1.7, 0.14, 0.06), 0x161a3a, { y: h + 2.6, z: z0 - 0.5, ao: 0 });
    B.glow.add(bx(3.1, 1.4, 0.1, 0.1), r.pick(NEON), { y: h + 2.6, z: z0 - 0.42, ao: 0.4 });
    B.glow.add(G.sphere(0.42, 10, 8), 0xffffff, { x: -0.7, y: h + 2.6, z: z0 - 0.36, sz: 0.2, ao: 0 });
    B.glow.add(bx(1.1, 0.2, 0.06, 0.05), 0xffffff, { x: 0.6, y: h + 2.8, z: z0 - 0.36, ao: 0 }); B.glow.add(bx(0.8, 0.2, 0.06, 0.05), 0xffffff, { x: 0.45, y: h + 2.4, z: z0 - 0.36, ao: 0 });
  } else for (let i = 0; i < 2; i++) B.matte.add(bx(1.1, 0.7, 0.9, 0.08), 0x4a5080, { x: -1 + i * 2, y: h + 0.95, z: -d / 5, ao: 0.25 });
  return h + 0.6;
}

export { PAL, NEON, WARM, AWNINGS };
export const mixc = mix;
