// The houses of the city, drawn like the sets of an animated film: nothing is quite straight, roofs sag
// and flare, walls bulge a little, every window has a room behind it. Each house is drawn around its own
// middle with its front towards +z (the street) and stands on y = 0. B: a Kit.
import { Vector3 } from "three";
import { G, KIND as K, tint, mix } from "./builder.js";

const PI = Math.PI;
const bx = (w, h, d, r = 0.06) => (r <= 0.02 || Math.min(w, h, d) <= 0.07 ? G.hard(w, h, d) : G.box(w, h, d, r));

const PAL = {
  oldtown: { walls: [0xf7dfae, 0xf3b98a, 0xf6cf74, 0xe79c86, 0xb9cda0, 0xf4e9d6, 0xd9a8b4, 0xa9c0cf], roofs: [0xc9502f, 0xb8452c, 0xa9502e, 0xd0663a], trim: 0xfff6e4, wood: 0x6a4129, plinth: 0xb9a48c, k: K.plaster, roofK: K.tiles },
  market:  { walls: [0xf58f64, 0x4fbfae, 0xf6be4e, 0xf09ab4, 0x7fb1e2, 0xfbe9c8, 0xa9d06a, 0xd8735a], roofs: [0xc94f34, 0x54759e, 0xb84a5e, 0x9c4c34], trim: 0xfffaf0, wood: 0x7a4a2c, plinth: 0xc2ac94, k: K.plaster, roofK: K.tiles },
  park:    { walls: [0xfff0d0, 0xe4e6c0, 0xf5d3b8], roofs: [0xc9a05c, 0xb98a4a, 0x8f6a3c], trim: 0xffffff, wood: 0x80562f, plinth: 0xb3a792, k: K.plaster, roofK: K.thatch },
  harbour: { walls: [0xc9543f, 0x4583bd, 0xf1ede0, 0xeeae45, 0x3b938a, 0x8fb4c4], roofs: [0x55627a, 0x47506a, 0x8a4a3a, 0x6f7d92], trim: 0xffffff, wood: 0x74492c, plinth: 0x9aa0a8, k: K.planks, roofK: K.slate },
  hills:   { walls: [0xfdf4e2, 0xf6e6c6, 0xf3d8b4], roofs: [0x8b4a36, 0x74402e, 0x6d4a34], trim: 0xfff8ea, wood: 0x86502c, plinth: 0xa9a39c, k: K.plaster, roofK: K.slate },
  night:   { walls: [0x565a9c, 0x6a4f94, 0x40608f, 0x7c4a78, 0x43507e, 0x8a4f66], roofs: [0x2c3166, 0x3c3064, 0x283454], trim: 0xaab2ea, wood: 0x3d3158, plinth: 0x35376a, k: K.brick, roofK: K.slate },
  docks:   { walls: [0x7f8c9e, 0x5f86a4, 0xa85640, 0x567a72, 0x94826e], roofs: [0x4a5568, 0x3e4860, 0x5c6880], trim: 0xe2e8ee, wood: 0x6b5236, plinth: 0x8a9098, k: K.brick, roofK: K.ribs },
  site:    { walls: [0xc9c4bb, 0xb7b7ba, 0xc26a50, 0xd8cdb8], roofs: [0x8f96a3, 0x7b8798], trim: 0xf4f1ea, wood: 0xb0824e, plinth: 0xa5a29b, k: K.plain, roofK: K.slate },
  beach:   { walls: [0xf98b66, 0x79cdea, 0xffcf62, 0xaed968, 0xf29cb8, 0xfff6e6], roofs: [0xc9a25e, 0xd8b26a, 0xe8604a, 0x3f9fd8], trim: 0xffffff, wood: 0xb98048, plinth: 0xc9955c, k: K.planks, roofK: K.thatch },
};
const AWNINGS = [[0xe2473a, 0xfff6e8], [0x2f8fce, 0xfff6e8], [0x35a878, 0xfff6e8], [0xf2a22c, 0xfff6e8], [0xec6f9e, 0xfff6e8], [0x7a5ac0, 0xfff6e8]];
const NEON = [0xff4fa3, 0x4ff0ff, 0xffe14f, 0x7dff6b, 0xb07bff, 0xff7a3c];
const WARM = [0xffe9a8, 0xffd27a, 0xfff3cf, 0xffc46b];
const DOORS = [0x2f6a9e, 0xa33d34, 0x34805e, 0x7c4c2c, 0xe0a838, 0x6a4a96, 0x1f7f86];
const FLOWERS = [0xff4f7e, 0xffc23c, 0xff7038, 0xb06cf4, 0xffffff, 0xe83a46];
const LEAFS = [0x4f9a3c, 0x5fae42, 0x3f8a3e, 0x74b84a];
const IRON = 0x2e3344;

/** A plant hanging or standing: a few leaf lumps with flowers on them. */
function blooms(B, r, x, y, z, w, col, o = {}) {
  const n = Math.max(2, Math.round(w / 0.34)), m = B.matte;
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + (i + 0.5) * (w / n);
    m.add(G.lump(1 + (i % 3), 1, 0.2), LEAFS[(i + r.int(0, 3)) % 4], { x: px, y: y + r.range(-0.03, 0.05), z, sx: 0.2, sy: o.tall ?? 0.17, sz: 0.17, ao: 0.3, k: K.leaf, sway: 0.03 });
    for (let j = 0; j < 3; j++) B.fine.add(G.ico(0.055, 0), j === 2 && r.chance(0.4) ? 0xfff2c8 : col, { x: px + r.range(-0.14, 0.14), y: y + r.range(0.02, 0.17), z: z + r.range(0.05, 0.17), ao: 0, sway: 0.03 });
  }
}

/** A window that sits in a thick frame, with the room behind it. o: { arch, shutters, flowers, cross, lit, simple }. */
function win(B, r, x, y, z, w, h, pal, o = {}) {
  const m = B.matte, t = 0.11, tr = o.trim ?? pal.trim, lit = r.chance(o.litChance ?? (B.night ? 0.62 : 0.16));
  m.pane(x, y, z + 0.035, w, h, { id: r.int(0, 255), lit });
  for (const s of [-1, 1]) m.add(G.hard(t, h + t, 0.13), tr, { x: x + s * (w / 2 + t / 2), y, z: z + 0.055, ao: 0.12 });
  m.add(bx(w + t * 2 + 0.06, 0.15, 0.18, 0.03), o.lintel ?? tr, { x, y: y + h / 2 + 0.075, z: z + 0.07, ao: 0 });
  m.add(bx(w + 0.34, 0.1, 0.27, 0.03), tint(tr, -0.1), { x, y: y - h / 2 - 0.05, z: z + 0.12, ao: 0 });
  if (o.simple) return lit;
  const f = B.fine;
  f.add(G.hard(0.055, h, 0.05), tr, { x, y, z: z + 0.06, ao: 0 });
  if (o.cross !== false) f.add(G.hard(w, 0.05, 0.05), tr, { x, y: y + h * 0.14, z: z + 0.06, ao: 0 });
  if (o.arch) m.add(G.torus(w / 2 + 0.05, 0.07, 4, 10, PI), tr, { x, y: y + h / 2 + 0.08, z: z + 0.07, sy: 0.34, ao: 0 });
  if (o.shutters) for (const s of [-1, 1]) {
    const a = r.chance(0.12) ? 0.9 : r.range(0.05, 0.24), sw = w * 0.5;
    B.push({ x: x + s * (w / 2 + t + 0.02), y, z: z + 0.07, ry: -s * a });
    m.add(bx(sw, h + 0.08, 0.06, 0.02), o.shutters, { x: s * sw / 2, ao: 0.14, k: K.boards });
    for (const q of [-1, 1]) f.add(G.hard(sw - 0.05, 0.08, 0.04), tint(o.shutters, -0.2), { x: s * sw / 2, y: q * h * 0.3, z: 0.04, ao: 0 });
    B.pop();
  }
  if (o.flowers) {
    m.add(bx(w + 0.32, 0.2, 0.26, 0.04), pal.wood, { x, y: y - h / 2 - 0.12, z: z + 0.24, ao: 0.2, k: K.planks });
    blooms(B, r, x, y - h / 2 + 0.06, z + 0.26, w + 0.26, o.flowers);
  }
  return lit;
}

/** A striped awning with a scalloped edge that moves a little in the wind. */
function awning(B, r, x, y, z, w, depth, cols) {
  const m = B.matte, n = Math.max(4, Math.round(w / 0.42)), sw = w / n, a = 0.42;
  B.push({ x, y, z, rx: a });
  for (let i = 0; i < n; i++) {
    const c = cols[i % 2], px = -w / 2 + sw * (i + 0.5);
    m.add(bx(sw + 0.004, 0.05, depth, 0.02), c, { x: px, y: -0.03 * Math.sin(((i + 0.5) / n) * PI), z: depth / 2, ao: 0, k: K.cloth });
  }
  B.pop();
  const ey = y - Math.sin(a) * depth, ez = z + Math.cos(a) * depth;
  for (let i = 0; i < n; i++) m.add(G.slab("scallop", [[-0.5, 0], [-0.46, -0.55], [-0.28, -0.88], [0, -1], [0.28, -0.88], [0.46, -0.55], [0.5, 0]], 0.1), cols[i % 2], { x: x - w / 2 + sw * (i + 0.5), y: ey + 0.03, z: ez - 0.02, sx: sw, sy: 0.24, sz: 0.35, ao: 0, k: K.cloth, sway: (px, py) => Math.max(0, -py) * 0.05 });
  for (const s of [-1, 1]) B.fine.rod([x + s * (w / 2 - 0.05), ey + 0.02, ez - 0.06], [x + s * (w / 2 - 0.05), ey - 0.12, z], 0.022, IRON, { seg: 5 });
}

/** A front door with a step, a small window, a lantern and now and then a pot beside it. */
function door(B, r, x, z, pal, color, o = {}) {
  const m = B.matte, w = 1.0, h = 2.05, tr = o.trim ?? pal.trim;
  for (const s of [-1, 1]) m.add(bx(0.17, h + 0.14, 0.2, 0.04), tr, { x: x + s * (w / 2 + 0.09), y: 0.14 + h / 2, z: z + 0.07, ao: 0.2 });
  m.add(G.slab("doorarch", [[-0.68, 0], [-0.64, 0.24], [-0.4, 0.44], [0, 0.52], [0.4, 0.44], [0.64, 0.24], [0.68, 0]], 0.2, 0.02), tr, { x, y: h + 0.1, z: z + 0.07, ao: 0 });
  m.pane(x, h + 0.29, z + 0.185, 0.78, 0.2, { id: r.int(0, 255), lit: B.night || r.chance(0.3) });
  m.add(bx(w, h, 0.1, 0.04), color, { x, y: 0.14 + h / 2, z: z + 0.04, ao: 0.3, k: K.boards });
  for (const py of [0.55, 1.98]) B.fine.add(G.hard(w * 0.92, 0.07, 0.03), IRON, { x, y: py, z: z + 0.1, ao: 0 });
  m.add(bx(0.46, 0.5, 0.05, 0.03), tint(color, -0.25), { x, y: 1.56, z: z + 0.08, ao: 0 });
  m.pane(x, 1.56, z + 0.11, 0.36, 0.4, { id: r.int(0, 255), lit: B.night || r.chance(0.3) });
  B.metal.add(G.sphere(0.055, 7, 5), 0xe9b949, { x: x + 0.36, y: 1.08, z: z + 0.13, ao: 0 });
  m.add(bx(1.5, 0.16, 0.62, 0.05), pal.plinth, { x, y: 0.07, z: z + 0.24, ao: 0.2, k: K.stone });
  B.fine.add(G.hard(0.8, 0.03, 0.42), r.pick([0x8a5a34, 0x7a3a34, 0x4a5a44]), { x, y: 0.165, z: z + 0.3, ao: 0, k: K.cloth });
  lantern(B, x + 0.88, 2.2, z);
  if (!o.bare && r.chance(0.6)) pot(B, r, x - 0.98, z + 0.34);
}
function lantern(B, x, y, z) {
  B.fine.add(G.tube("lantarm", [[0, 0, 0], [0, 0.14, 0.12], [0, 0.12, 0.3]], 0.02, 6, 4), IRON, { x, y, z, ao: 0 });
  B.matte.add(G.cone(0.13, 0.13, 6), IRON, { x, y: y + 0.03, z: z + 0.3, ao: 0 });
  (B.night ? B.glow : B.gloss).add(G.cyl(0.09, 0.065, 0.2, 6), B.night ? 0xffdf96 : 0xfff0c4, { x, y: y - 0.12, z: z + 0.3, ao: 0 });
  B.fine.add(G.cyl(0.07, 0.05, 0.03, 6), IRON, { x, y: y - 0.23, z: z + 0.3, ao: 0 });
}
function pot(B, r, x, z, s = 1) {
  const c = r.pick([0xc4643c, 0xb8543a, 0x3f7f9a, 0xd8c8a8]);
  B.matte.add(G.lathe("pot", [[0.0, 0.0], [0.15, 0.0], [0.21, 0.3], [0.25, 0.33], [0.25, 0.4], [0.2, 0.4], [0.18, 0.36], [0, 0.36]], 12), c, { x, z, s, ao: 0.3 });
  const kind = r.int(0, 2);
  if (kind === 0) { B.matte.add(G.lump(4, 2, 0.1), r.pick(LEAFS), { x, y: 0.72 * s, z, s: 0.33 * s, ao: 0.4, k: K.leaf, sway: 0.02 }); }
  else if (kind === 1) for (let i = 0; i < 3; i++) B.matte.add(G.lump(2 + i, 1, 0.12), r.pick(LEAFS), { x, y: (0.55 + i * 0.26) * s, z, s: (0.27 - i * 0.07) * s, ao: 0.35, k: K.leaf, sway: 0.02 });
  else blooms(B, r, x, 0.46 * s, z, 0.4 * s, r.pick(FLOWERS), { tall: 0.2 });
}

/** A sign on an iron arm over the pavement: what the shop sells, cut out of wood. */
function hangSign(B, r, x, y, z) {
  const m = B.matte, c = r.pick([0x2f5a78, 0x7a2f34, 0x2f6a4a, 0x5a3a72, 0x8a5a24]), gold = 0xf2c14e;
  B.push({ x, y, z });
  m.add(G.tube("signarm", [[0, 0, 0], [0, 0.02, 0.5], [0, 0, 1.0], [0, -0.1, 1.06]], 0.025, 10, 5), IRON, { ao: 0 });
  B.fine.add(G.tube("signcurl", [[0, -0.42, 0], [0, -0.22, 0.12], [0, -0.05, 0.42], [0, -0.16, 0.5], [0, -0.2, 0.4]], 0.016, 14, 4), IRON, { ao: 0 });
  B.push({ y: -0.48, z: 0.62 });
  for (const s of [-1, 1]) B.fine.add(G.hard(0.012, 0.16, 0.012), IRON, { y: 0.42, z: s * 0.2, ao: 0 });
  m.add(G.cyl(0.36, 0.36, 0.07, 18), c, { rz: PI / 2, ao: 0, k: K.boards });
  m.add(G.torus(0.35, 0.03, 5, 20), gold, { ry: PI / 2, ao: 0 });
  const glyph = r.int(0, 5);
  for (const s of [-1, 1]) {
    B.push({ x: s * 0.045, ry: s * PI / 2 });
    if (glyph === 0) { for (const q of [-1, 1]) m.add(G.torus(0.09, 0.028, 5, 12), 0xd98a3c, { x: q * 0.085, y: 0.02, ao: 0 }); m.add(G.torus(0.1, 0.028, 5, 12, PI), 0xd98a3c, { y: -0.03, rz: PI, ao: 0 }); }
    else if (glyph === 1) { m.add(G.sphere(1, 12, 8), 0xf0f4f8, { sx: 0.17, sy: 0.09, sz: 0.03, ao: 0 }); m.add(G.cone(0.09, 0.13, 3), 0xf0f4f8, { x: -0.2, rz: -PI / 2, sz: 0.3, ao: 0 }); m.add(G.sphere(0.017, 6, 4), IRON, { x: 0.09, y: 0.02, z: 0.03, ao: 0 }); }
    else if (glyph === 2) { m.add(G.cyl(0.12, 0.08, 0.17, 12), 0xfff6e4, { y: -0.03, sz: 0.3, ao: 0 }); m.add(G.torus(0.055, 0.018, 5, 10), 0xfff6e4, { x: 0.13, y: -0.02, ao: 0 }); for (const q of [-1, 0, 1]) m.add(G.hard(0.014, 0.08, 0.014), 0xfff6e4, { x: q * 0.05, y: 0.14, ao: 0 }); }
    else if (glyph === 3) { for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; m.add(G.sphere(1, 8, 6), 0xff7eb0, { x: Math.cos(a) * 0.1, y: Math.sin(a) * 0.1, sx: 0.075, sy: 0.075, sz: 0.025, ao: 0 }); } m.add(G.sphere(1, 8, 6), gold, { sx: 0.065, sy: 0.065, sz: 0.04, ao: 0 }); }
    else if (glyph === 4) { m.add(G.torus(0.075, 0.026, 6, 14), gold, { x: -0.13, ao: 0 }); m.add(G.hard(0.24, 0.045, 0.03), gold, { x: 0.05, ao: 0 }); for (const q of [0.08, 0.15]) m.add(G.hard(0.03, 0.09, 0.03), gold, { x: q, y: -0.05, ao: 0 }); }
    else { m.add(G.slab("cheese", [[-0.18, -0.08], [0.18, -0.08], [0.18, 0.05], [-0.18, 0.0]], 0.04, 0.01), 0xffcc3c, { ao: 0 }); for (const [a, b] of [[-0.05, -0.04], [0.07, 0], [0.12, -0.05]]) m.add(G.sphere(1, 6, 4), 0xd89a1c, { x: a, y: b, z: 0.02, sx: 0.022, sy: 0.022, sz: 0.01, ao: 0 }); }
    B.pop();
  }
  B.pop(); B.pop();
}

function chimney(B, r, x, y, z, c) {
  const m = B.matte, h = r.range(1.1, 1.8), a = r.range(-0.05, 0.05);
  B.push({ x, y, z, rz: a });
  if (B.smoke && r.chance(0.6)) { const e = m.stack[m.stack.length - 1]; B.smoke.push(new Vector3(0, h + 0.45, 0).applyMatrix4(e)); }
  m.add(bx(0.62, h + 0.8, 0.56, 0.04), mix(c, 0xb0583c, 0.55), { y: h / 2 - 0.4, ao: 0.2, k: K.brick });
  m.add(bx(0.8, 0.13, 0.72, 0.04), 0xb9a894, { y: h, ao: 0, k: K.stone });
  const n = r.int(1, 2);
  for (let i = 0; i < n; i++) m.add(G.cyl(0.12, 0.15, 0.4, 9), 0xc2643c, { x: n > 1 ? (i - 0.5) * 0.32 : 0, y: h + 0.24, ao: 0.3 });
  B.pop();
}

/** How high a roof stands v of the way from the ridge (0) to the eaves (1), as a share of its rise. */
const roofAt = (v, flare) => 1 - v - flare * (v - v * v);
/**
 * A pitched roof on a body w wide and d deep whose walls end at y = h. along: "x" (ridge along the
 * street) or "z" (the gable faces the street). Returns { top, rise, wallY(v) }.
 */
function pitched(B, r, w, d, h, o) {
  const m = B.matte, { roofC, wall, pal, along = "x", over = 0.42, end = 0.32, flare = 0.36, thick = 0.17, gable = true } = o;
  const span = along === "x" ? d : w, len = (along === "x" ? w : d) + end * 2, run = span / 2 + over, rise = o.rise, vw = span / 2 / run, sag = Math.min(0.16, len * 0.014) * (o.sag ?? 1);
  const y0 = h - rise * roofAt(vw, flare) + thick * 0.6, id = r.int(0, 255), rk = o.roofK ?? pal.roofK, turn = along === "x" ? 0 : PI / 2;
  B.push({ y: y0, ry: turn });
  for (const s of [0, PI]) m.add(G.slope(len, rise, run, thick, flare, sag), roofC, { ry: s, ao: 0, own: true, k: rk, id });
  // the ridge, sagging along with the roof
  const rp = []; for (let i = 0; i <= 6; i++) { const u = i / 6; rp.push([(u - 0.5) * (len + 0.06), rise - sag * (1 - (2 * u - 1) ** 2) + 0.02, 0]); }
  m.add(G.tube(`ridge${len.toFixed(2)},${rise.toFixed(2)},${sag.toFixed(3)}`, rp, rk === K.thatch ? 0.2 : 0.13, 10, 7), tint(roofC, rk === K.thatch ? 0.12 : -0.16), { ao: 0, k: rk === K.thatch ? K.thatch : 0 });
  // boards along the gable ends, and the wall under them
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) { const bp = []; for (let i = 0; i <= 5; i++) { const v = i / 5; bp.push([0, rise * roofAt(v, flare) - thick * 0.62, q * run * v]); } m.add(G.tube(`barge${rise.toFixed(2)},${run.toFixed(2)},${flare},${q}`, bp, 0.085, 7, 5), o.barge ?? pal.trim, { x: s * (len / 2 - 0.03), ao: 0 }); }
    if (!gable) continue;
    const gp = [], hw = span / 2; for (let i = -6; i <= 6; i++) { const v = (Math.abs(i) / 6) * vw; gp.push([(i / 6) * hw, rise * roofAt(v, flare) - thick * 0.8]); } gp.push([hw, rise * roofAt(vw, flare) - 0.3], [-hw, rise * roofAt(vw, flare) - 0.3]);
    m.add(G.slab(`gab${span.toFixed(2)},${rise.toFixed(2)},${run.toFixed(2)}`, gp, 0.12), o.gableC ?? wall, { x: s * ((len / 2 - end) - 0.07), ry: PI / 2, ao: 0.08, k: o.gableK ?? pal.k, id });
  }
  // the gutter
  for (const s of [-1, 1]) if (o.gutter !== false) B.fine.add(G.hard(len - 0.1, 0.09, 0.1), tint(roofC, -0.45), { y: -thick * 0.7, z: s * (run + 0.02), ao: 0 });
  B.pop();
  return { top: y0 + rise, rise, y0, run, at: (v) => y0 + rise * roofAt(v, flare) };
}

/** A small window house on the roof slope, facing the street. */
function dormer(B, r, x, R, z, pal, wall, roofC, rk) {
  const m = B.matte, v = z / R.run, y = R.at(Math.min(1, v)) - 0.2;
  B.push({ x, y, z });
  m.add(bx(1.2, 1.25, 1.7, 0.05), wall, { y: 0.5, z: -0.86, ao: 0.1, k: pal.k });
  win(B, r, 0, 0.62, 0, 0.66, 0.72, pal);
  B.push({ y: 1.05, z: -0.72 });
  for (const s of [-1, 1]) m.add(G.slope(2.0, 0.55, 0.86, 0.1, 0.3, 0.02), roofC, { ry: s * PI / 2, ao: 0, own: true, k: rk, id: 9 });
  m.add(G.slab("dormgab", [[-0.62, 0], [0.62, 0], [0.3, 0.26], [0, 0.48], [-0.3, 0.26]], 0.1), wall, { y: 0.0, z: 0.68, ao: 0, k: pal.k });
  B.pop(); B.pop();
}

/** Ivy that climbed up a corner of the house. */
function ivy(B, r, w, h, z) {
  const s = r.sign(), n = Math.round(h * 2.3), c = r.pick([0x3f8a3a, 0x568f34, 0xa8482e, 0x4c9444]);
  for (let i = 0; i < n; i++) {
    const t = i / n, spread = 1.5 * (1 - t * 0.75), x = s * (w / 2 - 0.25 - r() * spread), rr = r.range(0.24, 0.42) * (1 - t * 0.35);
    B.matte.add(G.lump(1 + (i % 4), 1, 0.25), i % 3 ? c : tint(c, 0.14), { x, y: 0.2 + t * h * 0.92, z: z + 0.05, sx: rr, sy: rr * 0.95, sz: 0.17, rz: r() * 3, ao: 0.25, k: K.leaf, sway: 0.012 });
  }
}

/** Half-timbering on a floor: posts, rails and slanting braces, all a little crooked. */
function timber(B, r, w, y0, fh, z, wood) {
  const m = B.matte, n = Math.max(3, Math.round(w / 1.7)), t = 0.17;
  for (const y of [y0 + 0.09, y0 + fh - 0.09]) m.add(bx(w + 0.05, t, 0.12, 0.03), wood, { y, z: z + 0.03, ao: 0, k: K.planks });
  for (let i = 0; i <= n; i++) m.add(bx(t, fh - 0.3, 0.1, 0.03), wood, { x: -w / 2 + 0.09 + (i / n) * (w - 0.18), y: y0 + fh / 2, z: z + 0.025, rz: r.range(-0.02, 0.02), ao: 0, k: K.boards });
  for (const s of [-1, 1]) { const L = Math.hypot(w / n - 0.2, fh - 0.35); m.add(bx(0.13, L, 0.08, 0.02), wood, { x: s * (w / 2 - 0.09 - w / n / 2), y: y0 + fh / 2, z: z + 0.012, rz: s * Math.atan2(w / n - 0.2, fh - 0.35), ao: 0, k: K.boards }); }
}

function balcony(B, r, x, y, z, w, pal) {
  const m = B.matte;
  m.add(bx(w, 0.12, 0.85, 0.03), pal.plinth, { x, y, z: z + 0.42, ao: 0, k: K.stone });
  for (const s of [-1, 1]) m.add(G.slab("corbel", [[0, 0], [0.6, 0], [0.12, -0.42], [0, -0.42]], 0.14, 0.02), pal.plinth, { x: x + s * (w / 2 - 0.2), y: y - 0.05, z, ry: -PI / 2, ao: 0 });
  const rail = (a, b) => m.rod(a, b, 0.028, IRON, { seg: 5 });
  rail([x - w / 2 + 0.05, y + 0.9, z + 0.8], [x + w / 2 - 0.05, y + 0.9, z + 0.8]);
  for (const s of [-1, 1]) rail([x + s * (w / 2 - 0.05), y + 0.9, z], [x + s * (w / 2 - 0.05), y + 0.9, z + 0.8]);
  const n = Math.round(w / 0.17);
  for (let i = 0; i <= n; i++) B.fine.add(G.hard(0.022, 0.86, 0.022), IRON, { x: x - w / 2 + 0.05 + (i / n) * (w - 0.1), y: y + 0.46, z: z + 0.8, ao: 0 });
  if (r.chance(0.75)) blooms(B, r, x, y + 0.86, z + 0.88, w * 0.8, r.pick(FLOWERS), { tall: 0.22 });
}

/** Windows on the two side walls, so a gap between houses (or a bend) never shows a blank wall. */
function sideWindows(B, r, w, d, floors, fh, pal, o = {}) {
  for (const sd of [-1, 1]) {
    B.push({ ry: sd * PI / 2 });
    for (let f = 0; f < floors; f++) for (const x of [-d * 0.22, d * 0.22]) {
      if (r.chance(f ? 0.12 : 0.35)) continue;
      win(B, r, x, f ? f * fh + 1.55 : (o.y0 ?? 1.75), w / 2, 0.8, f ? 1.2 : 1.05, pal, { litChance: B.night ? 0.45 : 0.1, simple: true });
    }
    B.pop();
  }
}

/** What a house of this one leans and bulges like. h: its height. */
function crooked(r, h, k = 1) {
  const lean = r.range(-0.022, 0.022) * k, wide = r.range(-0.004, 0.02) * k, bulge = r.range(-0.012, 0.02) * k, nod = r.range(-0.004, 0.014) * k, ph = r() * 6;
  return (p) => {
    const t = Math.max(0, p.y / h), y = p.y;
    p.x = p.x * (1 + wide * t + bulge * Math.sin(Math.min(1, t) * PI)) + lean * h * t * t + Math.sin(y * 0.9 + ph) * 0.02 * k * Math.min(1, y);
    p.z += nod * h * t * t;
    p.y += Math.sin(p.x * 0.55 + ph) * 0.03 * k * Math.min(1, t * 2);
  };
}

/** Goods and boxes in front of a shop. */
function crateOfFruit(B, r, x, z) {
  const c = r.pick([0xe8483f, 0xffa62e, 0x8cc63f, 0xffd43b, 0x9a4fb0]);
  B.push({ x, z, ry: r.range(-0.12, 0.12) });
  B.matte.add(bx(0.62, 0.5, 0.42, 0.02), 0xc08a4e, { y: 0.25, ao: 0.35, k: K.planks });
  B.matte.add(bx(0.66, 0.16, 0.46, 0.02), 0xcf9a5c, { y: 0.56, rx: 0.2, ao: 0.1, k: K.planks });
  for (let i = 0; i < 12; i++) B.fine.add(G.ico(0.075, 1), r.chance(0.2) ? tint(c, 0.25) : c, { x: -0.24 + (i % 4) * 0.16, y: 0.66 - Math.floor(i / 4) * 0.028, z: -0.13 + Math.floor(i / 4) * 0.13, ao: 0.2 });
  B.pop();
}

/**
 * A house. o: { theme, w (along the street), d (deep), floors, r (random) }.
 * Returns its height.
 */
export function house(B, o) {
  const r = o.r, pal = PAL[o.theme] ?? PAL.oldtown;
  const wall = r.pick(pal.walls), roofC = r.pick(pal.roofs);
  o = { ...o, w: Math.round(o.w * 4) / 4, d: Math.round(o.d * 2) / 2 };   // in steps, so houses can share shapes
  let top = 0;
  const kind = o.theme === "night" ? tower : o.theme === "docks" || (o.theme === "harbour" && r.chance(0.4)) ? warehouse : o.theme === "site" ? shell : o.theme === "beach" ? hut : o.theme === "hills" ? chalet : o.theme === "park" ? cottage : town;
  B.bent(crooked(r, o.floors * 2.75 + 2, kind === tower || kind === shell ? 0.25 : kind === warehouse ? 0.5 : 1), () => { top = kind(B, o, pal, wall, roofC); });
  return top;
}

function town(B, o, pal, wall, roofC) {
  const r = o.r, w = o.w, d = o.d, floors = o.floors, m = B.matte, old = o.theme === "oldtown", market = o.theme === "market", id = r.int(0, 255);
  const fh = 2.75, gh = 3.0, h = gh + (floors - 1) * fh, z0 = d / 2;
  const timbered = old && floors > 1 && r.chance(0.36), jet = (old || market) && floors > 1 && (timbered || r.chance(0.3)) ? 0.3 : 0;
  const k = market && r.chance(0.3) ? K.brick : pal.k, low = timbered || r.chance(0.3) ? K.stone : k, lowC = low === K.stone ? r.pick([0xcdb89a, 0xb9ab98, 0xd6c2a2]) : wall;
  // the walls: a plinth, the ground floor, and the floors above it that stick out a little
  m.add(bx(w + 0.14, 0.55, d + 0.14, 0.07), pal.plinth, { y: 0.2, ao: 0.25, k: K.stone, id });
  m.add(bx(w, gh, d, 0.12), lowC, { y: gh / 2, ao: 0.2, k: low, id });
  if (floors > 1) m.add(bx(w, h - gh, d + jet, 0.12), wall, { y: gh + (h - gh) / 2, z: jet / 2, ao: 0.05, top: tint(wall, 0.05), k: timbered ? K.plaster : k, id });
  const zu = z0 + jet;
  if (jet) { m.add(bx(w + 0.04, 0.2, 0.22, 0.04), pal.wood, { y: gh + 0.06, z: zu + 0.02, ao: 0, k: K.planks }); const n = Math.round(w / 1.1); for (let i = 0; i <= n; i++) m.add(bx(0.16, 0.18, 0.5, 0.03), tint(pal.wood, -0.1), { x: -w / 2 + 0.15 + (i / n) * (w - 0.3), y: gh - 0.1, z: z0 + 0.1, ao: 0 }); }
  else if (floors > 1) m.add(bx(w + 0.12, 0.16, 0.16, 0.04), pal.trim, { y: gh, z: z0 + 0.04, ao: 0 });
  sideWindows(B, r, w, d, floors, fh, pal);
  // the ground floor: a shop, or a door with windows
  const shop = w > 5 && r.chance(market ? 0.85 : 0.5), doorC = r.pick(DOORS);
  if (shop) {
    const sw = w - 2.75, sx = 0.78, sc = r.pick([0x2f6a5a, 0x8a3a34, 0x2f5a86, 0x7a4a2c, 0x5c3f7a, 0xc88a2a]);
    m.add(bx(sw + 0.5, 0.62, 0.34, 0.04), sc, { x: sx, y: 0.46, z: z0 + 0.1, ao: 0.25, k: K.boards });
    for (let i = 0, n = Math.max(2, Math.round(sw / 1.3)); i <= n; i++) m.add(bx(0.13, 1.75, 0.2, 0.03), sc, { x: sx - sw / 2 - 0.04 + (i / n) * (sw + 0.08), y: 1.6, z: z0 + 0.12, ao: 0.1 });
    m.pane(sx, 1.58, z0 + 0.1, sw, 1.62, { id: r.int(0, 255), lit: B.night || r.chance(0.6), shop: true });
    m.add(bx(sw + 0.6, 0.48, 0.3, 0.05), sc, { x: sx, y: 2.68, z: z0 + 0.12, ao: 0 });
    m.add(bx(sw + 0.72, 0.1, 0.44, 0.03), tint(sc, 0.2), { x: sx, y: 2.95, z: z0 + 0.16, ao: 0 });
    // gilded letters on the board: strokes of different heights
    let lx = sx - Math.min(sw * 0.36, 1.2); const le = sx + Math.min(sw * 0.36, 1.2);
    while (lx < le) { const lw = r.range(0.1, 0.17); if (r.chance(0.84)) { const t = r.int(0, 2); if (t === 0) B.fine.add(G.torus(0.075, 0.022, 4, 10), 0xf6d27a, { x: lx + lw / 2, y: 2.68, z: z0 + 0.28, ao: 0 }); else { B.fine.add(G.hard(0.035, 0.2, 0.03), 0xf6d27a, { x: lx + 0.03, y: 2.68, z: z0 + 0.28, ao: 0 }); B.fine.add(G.hard(lw * 0.75, 0.035, 0.03), 0xf6d27a, { x: lx + lw * 0.45, y: 2.68 + (t === 1 ? 0.08 : -0.08), z: z0 + 0.28, ao: 0 }); } } lx += lw + 0.05; }
    if (r.chance(0.8)) awning(B, r, sx, 2.62, z0 + 0.26, sw + 0.5, 1.15, r.pick(AWNINGS));
    door(B, r, -w / 2 + 1.0, z0, pal, doorC);
    if (r.chance(0.75)) hangSign(B, r, sx + sw / 2 + 0.1, gh + 0.95, zu);
    if (r.chance(market ? 0.75 : 0.45)) for (let i = 0, n = r.int(1, 3); i < n; i++) crateOfFruit(B, r, sx - sw / 2 + 0.5 + i * 0.74, z0 + 0.55);
  } else {
    const n = Math.max(2, Math.floor(w / 1.9)), at = r.int(0, n - 1), sh = r.chance(0.6) ? r.pick(DOORS) : null, fl = r.chance(0.5) ? r.pick(FLOWERS) : null;
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); if (i === at) door(B, r, x - 0.1, z0, pal, doorC); else win(B, r, x, 1.75, z0, 0.92, 1.2, pal, { shutters: sh && w / n > 2 ? sh : null, flowers: fl, arch: low === K.stone }); }
  }
  // the floors above
  const cols = Math.max(2, Math.floor(w / 2.35)), sh = !timbered && r.chance(0.72) ? r.pick([0x4a8060, 0x9a4632, 0x34729c, 0x7a5236, 0x5a8f9a, 0xb8743a]) : null, flow = r.chance(0.6) ? r.pick(FLOWERS) : null, balc = !timbered && r.chance(0.35) ? r.int(1, floors - 1) : 0, bi = r.int(0, cols - 1);
  for (let f = 1; f < floors; f++) {
    const y0 = gh + (f - 1) * fh;
    if (timbered) timber(B, r, w, y0, fh, zu, pal.wood);
    else if (f > 1) m.add(bx(w + 0.06, 0.1, 0.12, 0.03), tint(wall, 0.25), { y: y0, z: zu + 0.02, ao: 0 });
    for (let i = 0; i < cols; i++) {
      const x = -w / 2 + (i + 0.5) * (w / cols), y = y0 + 1.42;
      if (f === balc && i === bi) { win(B, r, x, y - 0.25, zu, 0.95, 1.75, pal, { shutters: sh }); balcony(B, r, x, y0 + 0.22, zu, Math.min(2.2, w / cols), pal); }
      else win(B, r, x, y, zu, 0.88, 1.3, pal, { shutters: sh, flowers: flow && (f === 1 || r.chance(0.4)) ? flow : null, arch: old && !timbered && r.chance(0.3) });
    }
  }
  if (r.chance(0.3)) ivy(B, r, w, Math.min(h, 6.5), z0 + jet * 0.5);
  m.add(G.cyl(0.055, 0.055, h - 0.3, 6), tint(roofC, -0.45), { x: (w / 2 - 0.12) * r.sign(), y: h / 2, z: zu + 0.08, ao: 0 });
  // the roof
  const flat = market && r.chance(0.28), along = r.chance(old ? 0.45 : 0.3) ? "z" : "x", ds = d + jet;
  if (flat) return roofTerrace(B, r, w, ds, h, wall, pal, jet / 2);
  B.push({ z: jet / 2 });
  const rise = along === "x" ? Math.min(4.2, ds * 0.46) : Math.min(4.4, w * 0.55);
  const R = pitched(B, r, w, ds, h, { roofC, wall, pal, along, rise, gableK: timbered ? K.plaster : k, over: along === "x" ? 0.5 : 0.3 });
  if (along === "x") {
    const n = floors > 1 || r.chance(0.5) ? r.int(0, w > 7.5 ? 2 : 1) : 0;
    for (let i = 0; i < n; i++) dormer(B, r, n > 1 ? (i - 0.5) * w * 0.44 : r.range(-0.8, 0.8), R, R.run * 0.66, pal, wall, tint(roofC, -0.06), pal.roofK);
  } else {
    win(B, r, 0, h + rise * 0.32, ds / 2, 0.75, 0.95, pal, { arch: true, shutters: sh });
    if (timbered) for (const s of [-1, 1]) m.add(bx(0.13, rise * 0.62, 0.08, 0.02), pal.wood, { x: s * w * 0.17, y: h + rise * 0.24, z: ds / 2 + 0.0, rz: s * 0.62, ao: 0, k: K.boards });
  }
  const cn = r.int(1, 2);
  for (let i = 0; i < cn; i++) { const cx = (i ? -1 : 1) * r.range(w * 0.18, w * 0.36), cz = -d * r.range(0.1, 0.2); chimney(B, r, cx, R.at(Math.abs(along === "x" ? cz : cx) / R.run), cz, wall); }
  if (r.chance(0.2)) weathervane(B, r, along === "x" ? r.sign() * w * 0.38 : 0, R.top - 0.05, along === "x" ? 0 : ds * 0.35);
  B.pop();
  return R.top;
}

function weathervane(B, r, x, y, z) {
  const m = B.matte, a = r() * 3; B.push({ x, y, z });
  m.add(G.hard(0.04, 1.2, 0.04), IRON, { y: 0.6, ao: 0 }); m.add(G.hard(0.7, 0.03, 0.03), IRON, { y: 0.72, ry: a, ao: 0 }); m.add(G.hard(0.03, 0.03, 0.7), IRON, { y: 0.72, ry: a, ao: 0 });
  m.add(G.slab("cock", [[-0.34, 0.02], [-0.44, 0.3], [-0.2, 0.2], [0.02, 0.16], [0.14, 0.36], [0.26, 0.34], [0.36, 0.26], [0.26, 0.22], [0.2, 0.0], [0, -0.1]], 0.03), 0xd8a23a, { y: 1.22, ry: a + 0.5, ao: 0 });
  B.pop();
}

/** A flat roof with a low wall round it, and what people keep up there. */
function roofTerrace(B, r, w, d, h, wall, pal, zc) {
  const m = B.matte;
  B.push({ z: zc });
  m.add(bx(w + 0.34, 0.24, d + 0.34, 0.06), pal.trim, { y: h + 0.04, ao: 0 });
  m.add(G.hard(w - 0.2, 0.1, d - 0.2), 0xb09a86, { y: h + 0.14, ao: 0, k: K.paving });
  for (const s of [-1, 1]) { m.add(bx(w + 0.2, 0.62, 0.22, 0.05), wall, { y: h + 0.42, z: s * (d / 2), ao: 0.1, k: pal.k }); m.add(bx(0.22, 0.62, d, 0.05), wall, { x: s * (w / 2), y: h + 0.42, ao: 0.1, k: pal.k }); m.add(bx(w + 0.36, 0.1, 0.34, 0.03), pal.trim, { y: h + 0.76, z: s * (d / 2), ao: 0 }); m.add(bx(0.34, 0.1, d + 0.1, 0.03), pal.trim, { x: s * (w / 2), y: h + 0.76, ao: 0 }); }
  const kind = r.int(0, 2);
  if (kind === 0) { // washing
    const x0 = -w * 0.3, x1 = w * 0.3; for (const x of [x0, x1]) m.add(G.cyl(0.04, 0.04, 1.8, 6), 0x8a6240, { x, y: h + 1.0, z: d * 0.2, ao: 0 });
    line(B, r, [x0, h + 1.85, d * 0.2], [x1, h + 1.85, d * 0.2], 0.12);
  } else if (kind === 1) { // a parasol and pots
    m.add(G.cyl(0.03, 0.03, 2.1, 6), 0xf5f0e4, { x: 0.4, y: h + 1.2, z: d * 0.22, ao: 0 }); const c = r.pick(AWNINGS);
    m.add(G.cone(1.25, 0.55, 12), c[0], { x: 0.4, y: h + 2.3, z: d * 0.22, ao: 0, flat: true, paint: (x, y, z) => c[Math.floor((Math.atan2(x, z) / PI + 1) * 6) % 2], k: K.cloth });
    B.push({ y: h + 0.18 }); for (let i = 0; i < 3; i++) pot(B, r, -w * 0.36 + i * 0.7, d * 0.36, 1.2); B.pop();
  } else { m.add(bx(1.5, 1.7, 1.4, 0.06), tint(wall, -0.08), { x: -w * 0.22, y: h + 0.9, z: -d * 0.1, ao: 0.15, k: pal.k }); m.add(bx(1.8, 0.12, 1.7, 0.03), pal.trim, { x: -w * 0.22, y: h + 1.8, z: -d * 0.1, ao: 0 }); m.add(G.cyl(0.03, 0.03, 1.7, 5), 0x9aa2b2, { x: w * 0.25, y: h + 1.0, ao: 0 }); for (let i = 0; i < 4; i++) m.add(G.hard(0.8 - i * 0.14, 0.025, 0.025), 0x9aa2b2, { x: w * 0.25, y: h + 1.72 - i * 0.14, ao: 0 }); }
  blooms(B, r, 0, h + 0.86, d / 2 + 0.02, w * 0.5, r.pick(FLOWERS));
  B.pop();
  return h + 1.4;
}

/** A washing line from a to b, sagging, with washing that moves in the wind. */
export function line(B, r, a, b, sag = 0.5, full = 0.85) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < 8; i++) B.matte.rod(at(i / 8), at((i + 1) / 8), 0.012, 0xe8e2d4, { seg: 4 });
  const cols = [0xfffaf0, 0x5aa9dc, 0xf47c9a, 0xffcf5a, 0xe8584a, 0x76c08a, 0xb49be4, 0xfffaf0];
  for (let x = L * 0.08; x < L * 0.92;) {
    const w = r.range(0.34, 0.8), t = (x + w / 2) / L; if (t > 0.95) break;
    const p = at(t), c = r.pick(cols), kind = r.int(0, 3);
    if (r.chance(full)) {
      const S = (px, py) => Math.min(0.24, Math.max(0, -py) * 0.16);
      if (kind === 0) { // a shirt
        B.matte.add(G.sheet(0.5, 0.6, 3, 4, 0.1), c, { x: p[0], y: p[1], z: p[2], ry, ao: 0, k: K.cloth, sway: S }); for (const s of [-1, 1]) B.matte.add(G.sheet(0.18, 0.34, 1, 2, 0.04), c, { x: p[0] + Math.cos(ry) * s * 0.3, y: p[1] - 0.02, z: p[2] - Math.sin(ry) * s * 0.3, ry, rz: s * 0.4, ao: 0, k: K.cloth, sway: S });
      } else if (kind === 1) for (const s of [-1, 1]) B.matte.add(G.sheet(0.17, 0.75, 2, 4, 0.06), c === 0xfffaf0 ? 0x3f5f96 : c, { x: p[0] + Math.cos(ry) * s * 0.1, y: p[1], z: p[2] - Math.sin(ry) * s * 0.1, ry, ao: 0, k: K.cloth, sway: S });
      else B.matte.add(G.sheet(w, kind === 2 ? 0.9 : 0.55, 4, 4, 0.14), c, { x: p[0], y: p[1], z: p[2], ry, ao: 0, k: K.cloth, sway: S });
    }
    x += w + r.range(0.08, 0.3);
  }
}

/** A cottage by the park: thatched, low, with roses round the door and a picket fence. */
function cottage(B, o, pal, wall, roofC) {
  const r = o.r, w = Math.min(o.w, 7.5), d = Math.min(o.d, 6), h = 2.7, z0 = d / 2, m = B.matte;
  m.add(bx(w, h, d, 0.2), wall, { y: h / 2, ao: 0.2, k: K.plaster, id: r.int(0, 255) });
  m.add(bx(w + 0.16, 0.6, d + 0.16, 0.1), pal.plinth, { y: 0.2, ao: 0.25, k: K.stone });
  sideWindows(B, r, w, d, 1, h, pal);
  door(B, r, 0, z0, pal, r.pick(DOORS));
  for (const s of [-1, 1]) win(B, r, s * w * 0.32, 1.6, z0, 1.0, 1.05, pal, { shutters: 0x4a8060, flowers: r.pick(FLOWERS) });
  const R = pitched(B, r, w, d, h, { roofC, wall, pal, rise: 3.0, over: 0.7, end: 0.5, thick: 0.38, flare: 0.3, gutter: false, barge: tint(roofC, -0.2) });
  dormer(B, r, 0, R, R.run * 0.62, pal, wall, tint(roofC, 0.06), K.thatch);
  chimney(B, r, w * 0.3, R.at(0.2), -0.4, wall);
  ivy(B, r, w, 2.6, z0);
  for (const s of [-1, 1]) for (let i = 0; i < Math.floor((w / 2 - 0.8) / 0.24); i++) m.add(G.slab("picket", [[-0.06, 0], [0.06, 0], [0.06, 0.62], [0, 0.72], [-0.06, 0.62]], 0.04), 0xffffff, { x: s * (0.85 + i * 0.24), z: z0 + 1.5, ao: 0.2 });
  for (const s of [-1, 1]) for (const y of [0.2, 0.5]) m.add(G.hard(w / 2 - 0.8, 0.05, 0.03), 0xffffff, { x: s * (0.8 + (w / 2 - 0.8) / 2), y, z: z0 + 1.46, ao: 0 });
  return R.top;
}

function chalet(B, o, pal, wall, roofC) {
  const r = o.r, w = o.w, d = o.d, floors = Math.min(o.floors, 3), fh = 2.65, h = 2.9 + (floors - 1) * fh, z0 = d / 2, m = B.matte, id = r.int(0, 255), wood = pal.wood;
  m.add(bx(w, 2.9, d, 0.14), wall, { y: 1.45, ao: 0.2, k: K.plaster, id });
  m.add(bx(w + 0.16, 0.8, d + 0.16, 0.08), pal.plinth, { y: 0.25, ao: 0.25, k: K.stone });
  if (floors > 1) m.add(bx(w + 0.2, h - 2.9, d + 0.3, 0.06), wood, { y: 2.9 + (h - 2.9) / 2, z: 0.05, ao: 0.1, top: tint(wood, 0.14), k: K.planks, id });
  sideWindows(B, r, w, d, floors, fh, pal, { y0: 1.7 });
  door(B, r, -w / 4, z0, pal, 0x4a8060);
  win(B, r, w / 4, 1.7, z0, 1.0, 1.15, pal, { shutters: 0x4a8060, flowers: 0xe83a46 });
  const cols = Math.max(2, Math.floor(w / 2.6));
  for (let f = 1; f < floors; f++) {
    const y0 = 2.9 + (f - 1) * fh, zf = z0 + 0.2;
    for (let i = 0; i < cols; i++) win(B, r, -w / 2 + (i + 0.5) * (w / cols), y0 + 1.5, zf, 0.85, 1.1, pal, { shutters: 0xb8402f });
    // the balcony, carved and full of flowers
    m.add(bx(w + 0.5, 0.14, 1.0, 0.03), tint(wood, -0.15), { y: y0 + 0.2, z: zf + 0.46, ao: 0, k: K.planks });
    m.add(bx(w + 0.5, 0.12, 0.12, 0.03), tint(wood, 0.1), { y: y0 + 1.05, z: zf + 0.92, ao: 0, k: K.planks });
    for (let i = 0, n = Math.round(w / 0.3); i <= n; i++) m.add(G.slab("baluster", [[-0.1, 0], [0.1, 0], [0.06, 0.2], [0.11, 0.42], [0.06, 0.62], [0.1, 0.8], [-0.1, 0.8], [-0.06, 0.62], [-0.11, 0.42], [-0.06, 0.2]], 0.04), tint(wood, 0.16), { x: -w / 2 - 0.1 + (i / n) * (w + 0.2), y: y0 + 0.25, z: zf + 0.92, ao: 0.1 });
    blooms(B, r, 0, y0 + 1.14, zf + 1.04, w * 0.94, f % 2 ? 0xe83a46 : 0xff7eb0, { tall: 0.2 });
  }
  const rise = Math.min(3.6, w * 0.36), R = pitched(B, r, w, d, h, { roofC, wall: floors > 1 ? wood : wall, gableK: floors > 1 ? K.boards : K.plaster, pal, along: "z", rise, over: 1.1, end: 1.0, flare: 0.16, barge: tint(wood, -0.2) });
  win(B, r, 0, h + rise * 0.3, z0 + 0.0, 0.8, 0.8, pal, { shutters: 0xb8402f });
  // firewood under the eaves, stones on the roof, a bell over the gable
  for (let i = 0; i < 18; i++) { const row = Math.floor(i / 6); B.matte.add(G.cyl(0.11, 0.11, 0.55, 7), i % 3 ? 0xb98a56 : 0xa8764a, { x: w / 2 - 0.35 - (i % 6) * 0.23 - (row % 2) * 0.1, y: 0.14 + row * 0.2, z: z0 + 0.36, rx: PI / 2, ao: 0.1, k: K.bark }); }
  chimney(B, r, w / 4, R.at(w / 4 / R.run), -d / 5, 0xcfc6b8);
  return R.top;
}

function warehouse(B, o, pal, wall) {
  const r = o.r, w = o.w, d = o.d, m = B.matte, z0 = d / 2, id = r.int(0, 255), tin = o.theme === "docks" ? r.chance(0.5) : r.chance(0.25), h = tin ? 5.0 : 6.6;
  m.add(bx(w, h, d, 0.08), wall, { y: h / 2, ao: 0.2, k: tin ? K.ribs : K.brick, id });
  m.add(bx(w + 0.12, 0.7, d + 0.12, 0.06), pal.plinth, { y: 0.25, ao: 0.25, k: K.stone });
  const gate = r.pick([0x2f6a5a, 0x9c4a34, 0x3a5f86, 0x8a6a3a]);
  // a sliding gate on a rail, boards with crossed braces
  m.add(bx(3.3, 3.3, 0.14, 0.03), tint(pal.trim, -0.2), { y: 1.75, z: z0 + 0.02, ao: 0.2 });
  for (const s of [-1, 1]) { m.add(bx(1.5, 3.0, 0.12, 0.03), gate, { x: s * 0.77, y: 1.65, z: z0 + 0.1, ao: 0.25, k: K.boards }); for (const q of [-1, 1]) m.add(G.hard(0.13, 3.1, 0.05), tint(gate, 0.2), { x: s * 0.77, y: 1.65, z: z0 + 0.18, rz: q * 0.44, ao: 0 }); }
  m.add(bx(3.9, 0.12, 0.16, 0.03), IRON, { y: 3.36, z: z0 + 0.16, ao: 0 });
  for (const s of [-1, 1]) if (w > 7) win(B, r, s * (w / 2 - 1.1), 2.0, z0, 1.05, 1.3, pal, { arch: !tin, trim: tint(pal.trim, -0.08) });
  if (!tin) { for (const s of [-1, 0, 1]) win(B, r, s * w * 0.3, 5.0, z0, 0.9, 1.3, pal, { arch: true }); m.add(bx(w + 0.1, 0.18, 0.14, 0.03), tint(wall, 0.2), { y: 3.95, z: z0 + 0.03, ao: 0 }); }
  sideWindows(B, r, w, d, tin ? 1 : 2, 3.4, pal, { y0: 2.6 });
  const rise = tin ? 1.9 : 2.6, R = pitched(B, r, w, d, h, { roofC: r.pick(pal.roofs), wall, pal, along: "z", rise, flare: 0.02, sag: 0.4, roofK: tin ? K.ribs : K.slate, gableK: tin ? K.ribs : K.brick, barge: tint(pal.trim, -0.1), over: 0.35 });
  // a hoist beam under the gable, or the lifebelt of the harbour
  if (!tin) { m.add(bx(0.2, 0.24, 1.9, 0.03), pal.wood, { y: h + 1.0, z: z0 + 0.7, ao: 0, k: K.planks }); m.add(G.cyl(0.17, 0.17, 0.1, 10), IRON, { y: h + 0.76, z: z0 + 1.45, rz: PI / 2, ao: 0 }); m.rod([0, h + 0.7, z0 + 1.55], [0, 4.6, z0 + 1.55], 0.018, 0xd8c8a0, { seg: 4 }); m.add(bx(0.7, 0.6, 0.6, 0.03), 0xc08a4e, { y: 4.3, z: z0 + 1.55, ry: 0.3, ao: 0.2, k: K.planks }); }
  else { m.add(G.cyl(0.85, 0.85, 0.07, 20), 0xfffaf0, { y: h + 0.45, z: z0 + 0.03, rx: PI / 2, ao: 0 }); m.add(G.torus(0.52, 0.14, 7, 20), r.pick([0xe2473a, 0x2f8fce]), { y: h + 0.45, z: z0 + 0.1, ao: 0 }); for (let i = 0; i < 4; i++) m.add(G.torus(0.52, 0.146, 7, 5, 0.45), 0xffffff, { y: h + 0.45, z: z0 + 0.1, rz: i * PI / 2 + 0.55, ao: 0 }); }
  // lamps with tin shades, crates and sacks by the gate
  for (const s of [-1, 1]) { B.fine.add(G.tube("shedarm", [[0, 0, 0], [0, 0.18, 0.14], [0, 0.14, 0.4]], 0.025, 7, 5), IRON, { x: s * 2.2, y: 3.6, z: z0, ao: 0 }); m.add(G.cone(0.24, 0.18, 12), 0x3f7a62, { x: s * 2.2, y: 3.68, z: z0 + 0.42, ao: 0 }); (B.night ? B.glow : B.gloss).add(G.sphere(0.09, 8, 6), 0xfff0c4, { x: s * 2.2, y: 3.57, z: z0 + 0.42, ao: 0 }); }
  const cz = z0 + 0.55; m.add(bx(0.8, 0.8, 0.8, 0.03), 0xc08a4e, { x: w / 2 - 0.8, y: 0.4, z: cz, ry: 0.2, ao: 0.3, k: K.planks }); m.add(bx(0.55, 0.55, 0.55, 0.03), 0xcf9a5c, { x: w / 2 - 0.75, y: 1.07, z: cz, ry: -0.25, ao: 0.2, k: K.planks });
  for (let i = 0; i < 3; i++) m.add(G.lump(3 + i, 2, 0.08), 0xd8c49a, { x: -w / 2 + 0.6 + i * 0.42, y: i === 1 ? 0.52 : 0.22, z: cz, sx: 0.32, sy: 0.24, sz: 0.4, ao: 0.3, k: K.cloth });
  return R.top;
}

/** A house still being built: brick walls going up floor by floor, scaffolding on the front, a net. */
function shell(B, o, pal, wall) {
  const r = o.r, w = o.w, d = o.d, floors = o.floors, fh = 2.9, z0 = d / 2, m = B.matte, done = r.int(1, floors), brick = 0xc2644a;
  for (let f = 0; f <= floors; f++) m.add(bx(w, 0.26, d, 0.04), f === 0 ? tint(wall, -0.1) : wall, { y: f * fh + 0.13, ao: 0.2, k: K.plaster });
  for (let f = 0; f < floors; f++) {
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) m.add(bx(0.4, fh - 0.26, 0.4, 0.04), tint(wall, -0.06), { x: sx * (w / 2 - 0.3), y: f * fh + fh / 2 + 0.13, z: sz * (d / 2 - 0.3), ao: 0.15, k: K.plaster });
    if (f < done) { // brick between the posts, with holes for windows still to come
      const y = f * fh + 0.26, H = fh - 0.26;
      m.add(bx(w - 0.2, H, 0.2, 0.02), brick, { y: y + H / 2, z: -d / 2 + 0.2, ao: 0.2, k: K.brick });
      for (const s of [-1, 1]) { const cx = s * (w / 4 - 0.05), bw = w / 2 - 0.5; m.add(bx(bw, 0.9, 0.2, 0.02), brick, { x: cx, y: y + 0.45, z: z0 - 0.3, ao: 0.1, k: K.brick }); m.add(bx(bw, 0.35, 0.2, 0.02), brick, { x: cx, y: y + H - 0.17, z: z0 - 0.3, ao: 0, k: K.brick }); for (const q of [-1, 1]) m.add(bx((bw - 1.2) / 2, H - 1.25, 0.2, 0.02), brick, { x: cx + q * (0.6 + (bw - 1.2) / 4), y: y + 0.9 + (H - 1.25) / 2, z: z0 - 0.3, ao: 0, k: K.brick }); }
      for (const s of [-1, 1]) m.add(bx(0.2, H, d - 1, 0.02), brick, { x: s * (w / 2 - 0.2), y: y + H / 2, ao: 0.1, k: K.brick });
    }
  }
  for (let i = 0; i < 9; i++) B.fine.add(G.hard(0.03, 0.9, 0.03), 0x8a4a30, { x: r.range(-w / 2 + 0.3, w / 2 - 0.3), y: floors * fh + 0.6, z: r.range(-d / 2 + 0.3, d / 2 - 0.3), ao: 0 });
  // scaffolding on the street side
  const sz = z0 + 0.62, top = floors * fh + 1.2, n = Math.max(2, Math.round(w / 2.4));
  for (let i = 0; i <= n; i++) for (const z of [sz, sz - 0.5]) B.metal.add(G.cyl(0.045, 0.045, top, 6), 0xaab2c2, { x: -w / 2 + (i / n) * w, y: top / 2, z, ao: 0 });
  for (let f = 1; f <= floors; f++) { m.add(bx(w + 0.3, 0.07, 0.62, 0.02), pal.wood, { y: f * fh, z: sz - 0.25, ao: 0.1, k: K.planks }); for (const y of [0.5, 1.0]) B.metal.add(G.cyl(0.035, 0.035, w + 0.3, 5), 0xaab2c2, { y: f * fh + y, z: sz + 0.06, rz: PI / 2, ao: 0 }); }
  for (let i = 0; i < n; i++) if (r.chance(0.6)) B.metal.rod([-w / 2 + (i / n) * w, 0.2, sz + 0.06], [-w / 2 + ((i + 1) / n) * w, fh, sz + 0.06], 0.03, 0xaab2c2, { seg: 5 });
  if (r.chance(0.7)) { const nw = w * 0.5, s = r.sign(); m.add(G.sheet(nw, top - 1.6, 6, 6, 0.3), r.pick([0x3f9a5e, 0x2f7fb8, 0xe88a2c]), { x: s * w * 0.25, y: top - 0.2, z: sz + 0.14, ao: 0, k: K.cloth, sway: (x, y) => 0.02 + Math.abs(y) * 0.012 }); }
  m.add(bx(1.5, 0.8, 0.05, 0.02), 0xffcf3a, { x: -w * 0.2, y: 1.7, z: sz + 0.12, ao: 0 }); m.add(G.cone(0.24, 0.42, 3), IRON, { x: -w * 0.2, y: 1.7, z: sz + 0.16, sz: 0.1, ao: 0 });
  // bricks on a pallet and a bucket on a rope
  for (let i = 0; i < 3; i++) m.add(bx(0.9 - i * 0.06, 0.26, 0.6, 0.02), brick, { x: w * 0.3, y: 0.2 + i * 0.27, z: sz + 0.55, ao: 0.2, k: K.brick });
  const bxx = w * 0.42, by = r.range(2, top - 2); m.rod([bxx, top, sz + 0.3], [bxx, by, sz + 0.3], 0.014, 0xd8c8a0, { seg: 4 }); m.add(G.cyl(0.17, 0.13, 0.26, 10), 0x3f6f9a, { x: bxx, y: by - 0.12, z: sz + 0.3, ao: 0.2 });
  return top;
}

/** A beach hut: small, bright, on stilts, with a porch, a striped door and boards by the steps. */
function hut(B, o, pal, wall, roofC) {
  const r = o.r, w = Math.min(o.w, 4.4 + r() * 1.8), d = Math.min(o.d, 4.6), h = 2.7, z0 = d / 2, m = B.matte, thatch = r.chance(0.55), Y = 0.55;
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) m.add(G.cyl(0.1, 0.12, Y + 0.3, 8), pal.wood, { x: sx * w * 0.44, y: Y / 2 - 0.1, z: sz > 0 ? z0 + 1.2 : -z0 + 0.2, ao: 0.3, k: K.bark });
  m.add(bx(w + 0.6, 0.14, d + 1.9, 0.03), 0xd6a868, { y: Y, z: 0.6, ao: 0, k: K.planks });
  for (let i = 0; i < 3; i++) m.add(bx(1.2, 0.1, 0.34, 0.02), 0xd6a868, { y: Y - 0.16 - i * 0.17, z: z0 + 1.72 + i * 0.28, ao: 0, k: K.planks });
  B.push({ y: Y + 0.06 });
  m.add(bx(w, h, d, 0.05), wall, { y: h / 2, ao: 0.16, k: K.planks, id: r.int(0, 255) });
  sideWindows(B, r, w, d, 1, h, pal, { y0: 1.5 });
  const dc = r.pick([0xe2473a, 0x2f8fce, 0x35a878, 0xf2a22c]);
  const shop = r.chance(0.5);
  if (shop) { // an ice cream or surf stand: a big hatch, a counter, a striped awning
    m.pane(0.3, 1.55, z0 + 0.04, w * 0.62, 1.1, { id: r.int(0, 255), lit: true, shop: true });
    m.add(bx(w * 0.7, 0.1, 0.6, 0.03), 0xfff4e0, { x: 0.3, y: 0.96, z: z0 + 0.22, ao: 0, k: K.planks }); awning(B, r, 0.3, 2.35, z0, w * 0.72, 0.95, [dc, 0xfffaf0]);
    B.push({ x: -w * 0.38, y: 1.7, z: z0 + 0.5 }); m.add(G.cone(0.16, 0.5, 10), 0xe0a050, { rx: PI, ao: 0 }); for (const [x, y, c] of [[-0.09, 0.3, 0xffb3c8], [0.1, 0.32, 0xfff2d0], [0, 0.46, 0x8c5a3c]]) m.add(G.lump(2, 2, 0.05), c, { x, y, s: 0.15, ao: 0.2 }); B.pop();
  } else {
    for (let i = 0; i < 5; i++) m.add(G.hard(0.22, 2.0, 0.08), i % 2 ? dc : 0xfffaf0, { x: -0.44 + i * 0.22 - w * 0.14, y: 1.02, z: z0 + 0.04, ao: 0.1, k: K.boards });
    win(B, r, w * 0.28, 1.5, z0, 0.8, 0.9, pal, { shutters: dc, flowers: r.pick(FLOWERS) });
  }
  // the porch roof stands on two posts, with lights strung between them
  for (const s of [-1, 1]) m.add(G.cyl(0.06, 0.07, 2.5, 7), 0xfff4e0, { x: s * (w / 2 + 0.1), y: 1.25, z: z0 + 1.3, ao: 0.1 });
  for (let i = 0; i < 9; i++) { const t = i / 8; (B.night ? B.glow : B.gloss).add(G.sphere(0.05, 6, 4), AWNINGS[i % 5][0], { x: (t - 0.5) * (w + 0.2), y: 2.36 - Math.sin(t * PI) * 0.25, z: z0 + 1.32, ao: 0 }); }
  const R = pitched(B, r, w, d + 1.4, h, { roofC: thatch ? r.pick([0xcfa458, 0xdcb468]) : roofC, wall, pal, along: r.chance(0.5) ? "z" : "x", rise: 1.7, over: 0.4, end: 0.35, thick: thatch ? 0.34 : 0.14, flare: 0.25, roofK: thatch ? K.thatch : K.ribs, gableK: K.boards, gutter: false });
  B.pop();
  // boards leaning on the porch, a ball, a flag
  if (r.chance(0.7)) for (let i = 0; i < 2; i++) { const c = r.pick([0xff7eb0, 0xffcf4a, 0x4fc3d9, 0xf26a4a]); m.add(G.sphere(1, 12, 10), c, { x: w / 2 + 0.55 + i * 0.35, y: 1.15, z: z0 + 0.8, rz: -0.12 - i * 0.05, sx: 0.24, sy: 1.1, sz: 0.045, ao: 0.1 }); m.add(G.hard(0.04, 1.9, 0.1), 0xffffff, { x: w / 2 + 0.55 + i * 0.35, y: 1.15, z: z0 + 0.8, rz: -0.12 - i * 0.05, ao: 0 }); }
  if (r.chance(0.5)) { m.add(G.cyl(0.03, 0.03, 2.4, 5), 0xfff4e0, { x: -w / 2, y: R.top + 0.7, z: z0 - 0.4, ao: 0 }); m.add(G.sheet(0.9, 0.5, 5, 2, 0.12), dc, { x: -w / 2 + 0.47, y: R.top + 1.85, z: z0 - 0.4, ao: 0, k: K.cloth, sway: (x) => (x + 0.45) * 0.16 }); }
  return R.top + Y;
}

/** The night city: tall brick houses with neon, lit windows, fire stairs and things on the roof. */
function tower(B, o, pal, wall) {
  const r = o.r, w = o.w, d = o.d, floors = o.floors + r.int(2, 6), fh = 2.7, gh = 3.4, h = gh + (floors - 1) * fh, z0 = d / 2, m = B.matte, id = r.int(0, 255);
  const edge = tint(wall, 0.28), dark = tint(wall, -0.35), step = floors > 6 && r.chance(0.6) ? floors - 2 : 0, hs = step ? gh + (step - 1) * fh : h;
  m.add(bx(w, hs, d, 0.1), wall, { y: hs / 2, ao: 0.22, top: tint(wall, 0.1), k: K.brick, id });
  if (step) { m.add(bx(w - 1.2, h - hs, d - 1.2, 0.1), wall, { y: hs + (h - hs) / 2, ao: 0.15, k: K.brick, id }); m.add(bx(w + 0.24, 0.3, d + 0.24, 0.05), edge, { y: hs, ao: 0 }); }
  for (const s of [-1, 1]) m.add(bx(0.34, hs, 0.2, 0.05), edge, { x: s * (w / 2 - 0.17), y: hs / 2, z: z0 + 0.03, ao: 0.15, k: K.stone });
  // the crown: a cornice with teeth
  const wt = step ? w - 1.2 : w, dt = step ? d - 1.2 : d;
  m.add(bx(wt + 0.4, 0.26, dt + 0.4, 0.05), edge, { y: h, ao: 0 }); m.add(bx(wt + 0.16, 0.6, dt + 0.16, 0.05), dark, { y: h + 0.34, ao: 0 });
  for (let i = 0, n = Math.round(wt / 0.5); i <= n; i++) B.fine.add(G.hard(0.18, 0.2, 0.2), edge, { x: -wt / 2 + (i / n) * wt, y: h - 0.22, z: dt / 2 + 0.12, ao: 0 });
  const cols = Math.max(2, Math.floor(w / 1.75));
  for (let f = 1; f < floors; f++) {
    const y = gh + (f - 1) * fh + 1.35, up = step && f >= step, ww = up ? w - 1.2 : w, zz = up ? z0 - 0.6 : z0, c = up ? Math.max(2, cols - 1) : cols;
    if (!up && f % 2) m.add(bx(w + 0.08, 0.12, 0.18, 0.03), edge, { y: y - 1.2, z: zz + 0.03, ao: 0 });
    for (let i = 0; i < c; i++) win(B, r, -ww / 2 + (i + 0.5) * (ww / c), y, zz, 0.92, 1.4, pal, { trim: dark, litChance: 0.55, arch: f === floors - 1, flowers: r.chance(0.06) ? 0xff4f7e : null });
  }
  for (const sd of [-1, 1]) { B.push({ ry: sd * PI / 2 }); for (let f = 1; f < (step || floors); f++) for (const x of [-d * 0.22, d * 0.22]) win(B, r, x, gh + (f - 1) * fh + 1.35, w / 2, 0.85, 1.25, pal, { trim: dark, litChance: 0.45, simple: true }); B.pop(); }
  // a fire stair zigzags up some fronts
  if (r.chance(0.4) && floors > 3) { const sx = r.sign() * (w / 2 - 1.3); for (let f = 1; f < Math.min(step || floors, 6); f++) { const y = gh + (f - 1) * fh + 0.3; m.add(bx(1.9, 0.06, 0.8, 0.01), 0x2a2f52, { x: sx, y, z: z0 + 0.42, ao: 0 }); for (const q of [0.45, 0.9]) m.add(G.hard(1.9, 0.035, 0.035), 0x3a4070, { x: sx, y: y + q, z: z0 + 0.8, ao: 0 }); if (f > 1) m.rod([sx + (f % 2 ? 0.8 : -0.8), y - fh, z0 + 0.6], [sx + (f % 2 ? -0.8 : 0.8), y, z0 + 0.6], 0.05, 0x3a4070, { seg: 4 }); } }
  // the shop below: a big lit window, a canopy, a neon sign
  const sw = w - 2.7, sx = 0.7, cc = r.pick(NEON);
  m.add(bx(w + 0.06, 0.4, 0.3, 0.04), dark, { y: gh - 0.3, z: z0 + 0.1, ao: 0 });
  m.pane(sx, 1.5, z0 + 0.06, sw, 1.9, { id: r.int(0, 255), lit: true, shop: true });
  if (B.light) B.light.add(G.cyl(1, 1, 0.001, 20), 0xffc070, { x: sx, y: 0.17, z: z0 + 1.5, sx: sw * 0.75, sz: 2.4, ao: 0, paint: (px, py, pz) => (px * px + pz * pz < 0.01 ? 0x8a6238 : 0) });
  for (let i = 0; i <= 3; i++) m.add(bx(0.1, 2.0, 0.14, 0.02), dark, { x: sx - sw / 2 + (i / 3) * sw, y: 1.5, z: z0 + 0.1, ao: 0 });
  m.add(bx(sw + 0.3, 0.5, 0.24, 0.03), dark, { x: sx, y: 0.32, z: z0 + 0.1, ao: 0.1, k: K.stone });
  door(B, r, -w / 2 + 1.0, z0, pal, r.pick([0x7a2f5a, 0x2f4f8a, 0x2f6a6a]), { trim: edge, bare: true });
  awning(B, r, sx, 2.72, z0 + 0.12, sw + 0.3, 1.0, [mix(cc, 0x20204a, 0.45), 0x2c3068]);
  if (r.chance(0.85)) neon(B, r, r.range(-0.5, 0.5), gh + 0.62, z0 + 0.12, Math.min(3.6, w - 2), r.pick(NEON), r.pick(NEON));
  if (r.chance(0.55)) { // a sign down the side of the house
    const n = r.int(4, 7), px = (w / 2 - 0.4) * r.sign(), sc = r.pick(NEON), y0 = gh + 1.6;
    m.add(bx(0.14, n * 0.72 + 0.5, 0.95, 0.06), 0x191c44, { x: px, y: y0 + (n * 0.72) / 2, z: z0 + 0.7, ao: 0 });
    for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * 0.72, t = r.int(0, 2), g = i % 2 ? 0xffffff : sc; if (t === 0) B.glow.add(G.torus(0.2, 0.045, 5, 14), g, { x: px + s * 0.1, y, z: z0 + 0.7, ry: PI / 2, ao: 0 }); else { B.glow.add(G.hard(0.05, 0.46, 0.08), g, { x: px + s * 0.1, y, z: z0 + 0.7 - 0.14, ao: 0 }); B.glow.add(G.hard(0.05, 0.08, 0.36), g, { x: px + s * 0.1, y: y + (t === 1 ? 0.19 : 0), z: z0 + 0.7, ao: 0 }); } } }
    for (const z of [-0.44, 0.44]) B.glow.add(G.hard(0.17, n * 0.72 + 0.4, 0.03), sc, { x: px, y: y0 + (n * 0.72) / 2, z: z0 + 0.7 + z, ao: 0 });
  }
  const top = r.int(0, 3);
  if (top === 0) { m.add(G.cone(0.5, 3.2, 8), edge, { y: h + 2.1, ao: 0 }); B.glow.add(G.sphere(0.14, 8, 6), 0xff5a5a, { y: h + 3.8, ao: 0 }); }
  else if (top === 1) { // a water tank of boards on legs
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.add(G.cyl(0.06, 0.06, 1.3, 5), dark, { x: x * 0.6, y: h + 1.1, z: z * 0.6, ao: 0 });
    m.add(G.cyl(0.95, 1.0, 1.6, 16), 0x8a5f58, { y: h + 2.4, ao: 0.3, k: K.boards }); for (const y of [1.9, 2.9]) m.add(G.torus(1.0, 0.03, 4, 18), IRON, { y: h + y, rx: PI / 2, ao: 0 }); m.add(G.cone(1.12, 0.7, 16), dark, { y: h + 3.5, ao: 0 });
  } else if (top === 2) { // a glowing cup of tea
    for (const s of [-1, 1]) m.add(G.cyl(0.07, 0.07, 1.7, 5), dark, { x: s * 1.2, y: h + 1.4, z: dt / 2 - 0.6, ao: 0 });
    m.add(bx(3.4, 2.0, 0.14, 0.06), 0x191c44, { y: h + 2.9, z: dt / 2 - 0.6, ao: 0 }); const c = r.pick(NEON), z = dt / 2 - 0.5;
    for (const s of [-1, 1]) { B.glow.add(G.hard(3.3, 0.06, 0.06), c, { y: h + 2.9 + s * 0.94, z, ao: 0 }); B.glow.add(G.hard(0.06, 1.9, 0.06), c, { x: s * 1.63, y: h + 2.9, z, ao: 0 }); }
    B.glow.add(G.torus(0.45, 0.06, 5, 16, PI), 0xffffff, { x: -0.6, y: h + 2.95, z, rz: PI, ao: 0 }); B.glow.add(G.hard(0.96, 0.07, 0.06), 0xffffff, { x: -0.6, y: h + 2.95, z, ao: 0 }); B.glow.add(G.torus(0.16, 0.05, 5, 12), 0xffffff, { x: -0.02, y: h + 2.8, z, ao: 0 });
    for (const x of [-0.8, -0.6, -0.4]) B.glow.add(G.tube("steam", [[0, 0, 0], [0.06, 0.12, 0], [-0.05, 0.26, 0], [0.03, 0.4, 0]], 0.028, 8, 4), c, { x, y: h + 3.1, z, ao: 0 }); for (let i = 0; i < 3; i++) B.glow.add(G.hard(0.9 - i * 0.2, 0.09, 0.05), i ? 0xffffff : c, { x: 0.85 - i * 0.1, y: h + 3.3 - i * 0.36, z, ao: 0 });
  } else for (let i = 0; i < 2; i++) { m.add(bx(1.2, 0.8, 0.9, 0.05), 0x4c5488, { x: -1 + i * 2, y: h + 1.0, z: -d / 5, ao: 0.25, k: K.ribs }); m.add(G.cyl(0.32, 0.32, 0.08, 12), dark, { x: -1 + i * 2, y: h + 1.44, z: -d / 5, ao: 0 }); }
  return h + 0.6;
}

/** A neon sign: tubes in a frame that spell something in no particular language. */
function neon(B, r, x, y, z, w, c1, c2) {
  B.push({ x, y, z });
  B.matte.add(bx(w + 0.4, 0.98, 0.14, 0.08), 0x191c44, { ao: 0 });
  for (const s of [-1, 1]) { B.glow.add(G.hard(w + 0.24, 0.045, 0.05), c2, { y: s * 0.42, z: 0.09, ao: 0 }); B.glow.add(G.hard(0.045, 0.84, 0.05), c2, { x: s * (w / 2 + 0.1), z: 0.09, ao: 0 }); }
  const n = Math.max(3, Math.round(w / 0.52)), lw = w / n;
  for (let i = 0; i < n; i++) {
    const px = -w / 2 + lw * (i + 0.5), t = r.int(0, 4), W = lw * 0.62;
    if (t === 0) B.glow.add(G.torus(0.5, 0.09, 5, 16), c1, { x: px, z: 0.11, sx: W, sy: 0.46, sz: 0.5, ao: 0 });
    else if (t === 1) { for (const s of [-1, 1]) B.glow.add(G.hard(0.055, 0.5, 0.05), c1, { x: px + s * W * 0.42, z: 0.11, ao: 0 }); B.glow.add(G.hard(W * 0.8, 0.055, 0.05), c1, { x: px, z: 0.11, ao: 0 }); }
    else if (t === 2) { B.glow.add(G.hard(0.055, 0.5, 0.05), c1, { x: px - W * 0.4, z: 0.11, ao: 0 }); for (const q of [-0.22, 0, 0.22]) B.glow.add(G.hard(W * 0.8, 0.055, 0.05), c1, { x: px, y: q, z: 0.11, ao: 0 }); }
    else if (t === 3) for (const s of [-1, 1]) B.glow.add(G.hard(0.055, 0.54, 0.05), c1, { x: px + s * W * 0.22, rz: s * 0.42, z: 0.11, ao: 0 });
    else { B.glow.add(G.hard(0.055, 0.5, 0.05), c1, { x: px, z: 0.11, ao: 0 }); B.glow.add(G.hard(W * 0.9, 0.055, 0.05), c1, { x: px, y: 0.22, z: 0.11, ao: 0 }); }
  }
  B.pop();
}

export { PAL, NEON, WARM, AWNINGS, LEAFS, FLOWERS, IRON, blooms, pot, awning, crateOfFruit, win };
export const mixc = mix;
