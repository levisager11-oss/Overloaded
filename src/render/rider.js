// The courier and the bike: a toy figure that pedals, steers, leans and ducks, with a carrier
// frame on the back where the parcels stand.
import * as THREE from "three";
import { Builder, G, tint } from "./builder.js";
import { BIKES, PAINTS, JERSEYS, cleanLook } from "../data/bikes.js";
import { BASE_Y, DUCK_PITCH, DUCK_DROP } from "../sim/stack.js";
import { clamp } from "../util.js";

const SKIN = 0xf2c8a2, TYRE = 0x2e2f3a, RIM = 0xe8ecf2, DARK = 0x3a3f52, SHORTS = 0x39405a, SHOE = 0xf5f3ee, GRIP = 0x2e2f3a, WOODC = 0xd9a467;

// Where things are on each bike (x: left, y: up, z: forwards). rf/rr: wheel sizes.
const SHAPES = {
  city:   { rf: 0.36, rr: 0.36, front: 0.6, rear: -0.52, seat: [0.96, -0.24], bar: [1.14, 0.36], crank: [0.34, 0.02] },
  bmx:    { rf: 0.29, rr: 0.29, front: 0.54, rear: -0.46, seat: [0.88, -0.22], bar: [1.08, 0.34], crank: [0.3, 0.02] },
  cargo:  { rf: 0.3, rr: 0.36, front: 1.12, rear: -0.52, seat: [0.96, -0.24], bar: [1.16, 0.34], crank: [0.34, 0.02] },
  racer:  { rf: 0.38, rr: 0.38, front: 0.62, rear: -0.52, seat: [1.0, -0.22], bar: [1.06, 0.42], crank: [0.34, 0.03] },
  penny:  { rf: 0.74, rr: 0.2, front: 0.2, rear: -0.72, seat: [1.51, -0.2], bar: [1.66, 0.22], crank: [0.74, 0.2] },
  tandem: { rf: 0.36, rr: 0.36, front: 1.36, rear: -0.52, seat: [0.96, -0.24], bar: [1.12, 0.3], crank: [0.34, 0.02] },
};

function wheelGeo(r) {
  const b = new Builder();
  b.add(G.torus(r - 0.045, 0.045, 8, 22), TYRE, { ry: Math.PI / 2, ao: 0 });
  b.add(G.torus(r - 0.09, 0.018, 6, 22), RIM, { ry: Math.PI / 2, ao: 0 });
  b.add(G.cyl(0.035, 0.035, 0.1, 8), RIM, { rz: Math.PI / 2, ao: 0 });
  const n = r > 0.5 ? 12 : 8;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.rod([0, 0, 0], [0, Math.cos(a) * (r - 0.09), Math.sin(a) * (r - 0.09)], 0.008, 0xcfd6e0, { seg: 4 }); }
  return b.build();
}

const HAT_MODELS = {
  helmet: (b, c) => {
    b.add(G.dome(0.215, 16, 8), c, { y: 0.02, sz: 1.12, ao: 0.1 });
    for (const x of [-0.09, 0, 0.09]) b.add(G.box(0.035, 0.03, 0.26, 0.012), tint(c, -0.35), { x, y: 0.2 - Math.abs(x) * 0.5, rx: -0.05, ao: 0 });
    b.add(G.box(0.3, 0.03, 0.1, 0.012), tint(c, -0.2), { y: 0.03, z: 0.2, ao: 0 });
  },
  cap: (b, c) => { b.add(G.dome(0.205, 16, 8), c, { y: 0.03, ao: 0.1 }); b.add(G.cyl(0.17, 0.17, 0.02, 14), tint(c, -0.2), { y: 0.05, z: 0.17, sx: 0.9, ao: 0 }); b.add(G.sphere(0.025, 6, 4), WHITEC, { y: 0.235, ao: 0 }); },
  beanie: (b, c) => { b.add(G.dome(0.21, 16, 8), c, { y: 0.02, sy: 1.15, ao: 0.1 }); b.add(G.torus(0.2, 0.035, 6, 16), tint(c, 0.3), { y: 0.04, rx: Math.PI / 2, ao: 0 }); b.add(G.sphere(0.06, 8, 6), WHITEC, { y: 0.29, ao: 0 }); },
  chef: (b) => { b.add(G.cyl(0.17, 0.19, 0.16, 14), WHITEC, { y: 0.12, ao: 0.1 }); b.add(G.sphere(0.21, 14, 10), WHITEC, { y: 0.3, sy: 0.7, ao: 0.05 }); },
  tophat: (b) => { b.add(G.cyl(0.27, 0.27, 0.02, 18), 0x26262f, { y: 0.07, ao: 0 }); b.add(G.cyl(0.17, 0.16, 0.26, 16), 0x26262f, { y: 0.2, ao: 0.1 }); b.add(G.cyl(0.165, 0.165, 0.05, 16), 0xe8483f, { y: 0.11, ao: 0 }); },
  viking: (b) => {
    b.add(G.dome(0.21, 16, 8), 0xaab2c2, { y: 0.02, ao: 0.1 }); b.add(G.torus(0.205, 0.022, 6, 16), 0xe9b949, { y: 0.04, rx: Math.PI / 2, ao: 0 });
    for (const s of [-1, 1]) b.add(G.cone(0.05, 0.22, 8), 0xfff6ea, { x: s * 0.23, y: 0.2, rz: -s * 0.9, ao: 0.2 });
  },
  propeller: (b) => {
    const cols = [0xe8483f, 0xffd43b, 0x3fa7e8, 0x3ecf8e];
    b.add(G.dome(0.205, 16, 8), 0xe8483f, { y: 0.03, ao: 0.05, paint: (x, y, z) => cols[(Math.floor((Math.atan2(x, z) / Math.PI + 1) * 2)) % 4] });
    b.add(G.cyl(0.012, 0.012, 0.09, 6), 0xf5f3ee, { y: 0.27, ao: 0 });
    b.add(G.box(0.3, 0.012, 0.05, 0.006), 0xffd43b, { y: 0.31, ry: 0.5, ao: 0 });
  },
  pirate: (b) => {
    b.add(G.dome(0.2, 14, 8), 0x26262f, { y: 0.03, ao: 0.1 });
    b.add(G.slab("tricorn", [[-0.34, 0], [0.34, 0], [0.2, 0.14], [0, 0.2], [-0.2, 0.14]], 0.06, 0.012), 0x26262f, { y: 0.06, z: 0.14, rx: -0.25, ao: 0 });
    b.add(G.slab("tricorn", [[-0.34, 0], [0.34, 0], [0.2, 0.14], [0, 0.2], [-0.2, 0.14]], 0.06, 0.012), 0x26262f, { y: 0.06, z: -0.14, rx: 0.25, ao: 0 });
    b.add(G.sphere(0.035, 8, 6), 0xf5f3ee, { y: 0.15, z: 0.18, sz: 0.4, ao: 0 });
  },
  crown: (b) => {
    b.add(G.cyl(0.17, 0.16, 0.1, 16, true), 0xf2c14e, { y: 0.14, ao: 0 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.add(G.cone(0.045, 0.1, 4), 0xf2c14e, { x: Math.cos(a) * 0.16, y: 0.24, z: Math.sin(a) * 0.16, ao: 0 }); b.add(G.sphere(0.02, 6, 4), i % 2 ? 0xe8483f : 0x3fa7e8, { x: Math.cos(a) * 0.17, y: 0.14, z: Math.sin(a) * 0.17, ao: 0 }); }
    b.add(G.dome(0.19, 14, 6), 0x7a4a2a, { y: 0.02, ao: 0 });
  },
};
const WHITEC = 0xf5f3ee;

/** Builds a courier. look: { bike, paint, jersey, hat, bell }. */
export function createRider(look, mats, { shadows = true } = {}) {
  look = cleanLook(look);
  const S = SHAPES[look.bike], stats = BIKES[look.bike];
  const paint = PAINTS[look.paint].hex, jersey = JERSEYS[look.jersey].hex;
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);
  const mesh = (builder, mat = mats.matte) => { const m = new THREE.Mesh(builder.build ? builder.build() : builder, mat); m.castShadow = shadows; m.receiveShadow = false; return m; };
  const seat = [0, S.seat[0], S.seat[1]], barC = [0, S.bar[0], S.bar[1]], crank = [0, S.crank[0], S.crank[1]];
  const rearAx = [0, S.rr, S.rear], frontAx = [0, S.rf, S.front];
  const headTop = [0, S.bar[0] - 0.14, S.bar[1] + 0.02];

  // ---- frame (does not move)
  const f = new Builder(), fm = new Builder();
  const T = 0.03;
  if (look.bike === "penny") {
    f.rod([0, S.rf * 2 + 0.06, S.front - 0.06], [0, S.rr + 0.1, S.rear + 0.05], T, paint, { caps: true });
    f.rod([0, S.rr + 0.1, S.rear + 0.05], rearAx, T * 0.8, paint);
    f.rod(seat, [0, S.rf * 2 + 0.05, S.front - 0.12], T * 0.7, paint);
  } else {
    const bb = crank;
    const seatTop = [0, seat[1] - 0.08, seat[2]];
    f.rod(bb, seatTop, T, paint, { caps: true });
    f.rod(bb, rearAx, T * 0.8, paint);
    f.rod(seatTop, rearAx, T * 0.7, paint);
    if (look.bike === "city") { f.rod(bb, headTop, T, paint, { caps: true }); f.rod([0, seat[1] - 0.3, seat[2] + 0.04], [0, headTop[1] - 0.16, headTop[2] - 0.05], T * 0.8, paint); }
    else if (look.bike === "cargo") {
      f.rod(bb, [0, 0.3, 0.5], T, paint, { caps: true }); f.rod([0, 0.3, 0.5], [0, 0.3, S.front - 0.1], T, paint);
      f.rod([0, 0.3, 0.44], [0, S.bar[0] - 0.1, S.bar[1]], T, paint, { caps: true }); f.rod(seatTop, [0, S.bar[0] - 0.24, S.bar[1] - 0.04], T * 0.8, paint);
      // the box in front
      fm.add(G.box(0.62, 0.34, 0.62, 0.04, 2), WOODC, { y: 0.52, z: 0.8, ao: 0.3 });
      fm.add(G.box(0.56, 0.04, 0.56, 0.01), tint(WOODC, -0.3), { y: 0.68, z: 0.8, ao: 0 });
      for (const s of [-1, 1]) fm.add(G.box(0.03, 0.3, 0.64, 0.01), tint(WOODC, 0.15), { x: s * 0.32, y: 0.52, z: 0.8, ao: 0 });
    } else if (look.bike === "tandem") {
      const bb2 = [0, 0.34, 0.76], seat2 = [0, seat[1] - 0.08, 0.5];
      f.rod(bb, bb2, T, paint, { caps: true }); f.rod(bb2, seat2, T, paint, { caps: true }); f.rod(seatTop, seat2, T * 0.8, paint);
      f.rod(bb2, [0, S.bar[0] - 0.14, S.front - 0.26], T, paint, { caps: true }); f.rod(seat2, [0, S.bar[0] - 0.14, S.front - 0.26], T * 0.8, paint);
      fm.add(G.box(0.2, 0.06, 0.26, 0.03, 2), DARK, { y: seat[1], z: 0.5, ao: 0 });
      f.rod([0, seat[1] + 0.1, 0.22], [0, seat2[1], 0.44], T * 0.6, paint);
      fm.add(G.box(0.36, 0.035, 0.035, 0.012), GRIP, { y: seat[1] + 0.1, z: 0.2, ao: 0 });
    } else { // bmx, racer: a classic diamond
      f.rod(bb, headTop, T * (look.bike === "bmx" ? 1.25 : 0.9), paint, { caps: true });
      f.rod(seatTop, [0, headTop[1] + 0.02, headTop[2] - 0.03], T * (look.bike === "bmx" ? 1.2 : 0.85), paint);
      if (look.bike === "bmx") for (const s of [-1, 1]) fm.add(G.cyl(0.03, 0.03, 0.1, 8), 0xcfd6e0, { x: s * 0.13, y: S.rr, z: S.rear, rz: Math.PI / 2, ao: 0 });
    }
  }
  fm.add(G.box(0.2, 0.06, 0.28, 0.03, 2), DARK, { y: seat[1], z: seat[2], ao: 0 });
  if (look.bike === "city" || look.bike === "cargo" || look.bike === "tandem") {
    // mudguard and chain guard
    fm.add(G.torus(S.rr + 0.03, 0.02, 4, 12, Math.PI * 0.6), tint(paint, 0.25), { y: S.rr, z: S.rear, ry: -Math.PI / 2, rz: 0, rx: 0, sx: 2.2, ao: 0 });
    f.add(G.box(0.03, 0.09, 0.4, 0.02), tint(paint, 0.25), { x: -0.07, y: crank[1] + 0.02, z: (crank[2] + S.rear) / 2, rx: Math.atan2(S.rr - crank[1], crank[2] - S.rear) * -1 + 0, ao: 0 });
  }
  tilt.add(mesh(f, mats.gloss));
  if (!fm.empty) tilt.add(mesh(fm));

  // ---- wheels
  const wheelR = mesh(wheelGeo(S.rr)); wheelR.position.set(0, S.rr, S.rear); tilt.add(wheelR);
  const wheels = [wheelR];

  // ---- front: fork, handlebar, wheel(s). Turns when steering.
  const front = new THREE.Group();
  const pivot = look.bike === "cargo" ? [0, 0.3, S.front - 0.1] : look.bike === "penny" ? [0, S.rf * 2 + 0.06, S.front - 0.06] : look.bike === "tandem" ? [0, S.bar[0] - 0.14, S.front - 0.26] : headTop;
  front.position.set(...pivot);
  const fb = new Builder();
  const rel = (p) => [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  if (look.bike === "cargo") {
    for (const s of [-1, 1]) fb.rod(rel([0, 0.3, S.front - 0.1]), rel([s * 0.36, S.rf, S.front]), T, paint, { caps: true });
  } else {
    for (const s of [-1, 1]) fb.rod(rel([s * 0.05, pivot[1], pivot[2]]), rel([s * 0.05, S.rf, S.front]), T * 0.8, paint, { caps: true });
  }
  tilt.add(front);
  const barY = S.bar[0], barZ = S.bar[1];
  // the handlebar stays with the frame on the cargo bike and tandem's rear seat (it steers by rods)
  const hb = look.bike === "cargo" || look.bike === "tandem" ? new Builder() : fb;
  const hrel = hb === fb ? rel : (p) => p;
  hb.rod(hrel([0, pivot[1] > barY ? barY - 0.2 : pivot[1], hb === fb ? pivot[2] : barZ]), hrel([0, barY, barZ]), T * 0.8, DARK);
  if (look.bike === "racer") {
    hb.rod(hrel([-0.2, barY, barZ]), hrel([0.2, barY, barZ]), 0.02, DARK, { caps: true });
    for (const s of [-1, 1]) hb.add(G.torus(0.06, 0.02, 6, 10, Math.PI), GRIP, { x: hrel([s * 0.2, 0, 0])[0], y: hrel([0, barY - 0.06, 0])[1], z: hrel([0, 0, barZ + 0.02])[2], ry: Math.PI / 2, rz: -Math.PI / 2, ao: 0 });
  } else {
    const wide = look.bike === "bmx" ? 0.3 : 0.27;
    hb.rod(hrel([-wide, barY, barZ - 0.04]), hrel([wide, barY, barZ - 0.04]), 0.02, look.bike === "bmx" ? 0xcfd6e0 : DARK, { caps: true });
    for (const s of [-1, 1]) hb.rod(hrel([s * (wide - 0.09), barY, barZ - 0.04]), hrel([s * wide, barY, barZ - 0.04]), 0.028, GRIP, { caps: true });
    // the bell
    hb.add(G.dome(0.035, 10, 5), 0xe9b949, { x: hrel([0.12, 0, 0])[0], y: hrel([0, barY + 0.02, 0])[1], z: hrel([0, 0, barZ - 0.04])[2], ao: 0 });
  }
  if (look.bike === "city") { // a basket
    fb.add(G.box(0.34, 0.2, 0.24, 0.03, 2), 0xd9b98a, { ...xyz(rel([0, barY - 0.18, barZ + 0.2])), ao: 0.3 });
    fb.add(G.box(0.3, 0.02, 0.2, 0.008), 0x8a6a45, { ...xyz(rel([0, barY - 0.085, barZ + 0.2])), ao: 0 });
  }
  if (hb !== fb) tilt.add(mesh(hb));
  front.add(mesh(fb, mats.gloss));
  if (look.bike === "cargo") {
    for (const s of [-1, 1]) { const w = mesh(wheelGeo(S.rf)); w.position.set(...rel([s * 0.4, S.rf, S.front])); front.add(w); wheels.push(w); }
  } else { const w = mesh(wheelGeo(S.rf)); w.position.set(...rel(frontAx)); front.add(w); wheels.push(w); }

  // ---- cranks and pedals
  const crankG = new THREE.Group();
  crankG.position.set(...crank);
  const cb = new Builder();
  const CR = look.bike === "penny" ? 0.2 : 0.16, PX = 0.13;
  cb.add(G.cyl(0.08, 0.08, 0.02, 14), 0xcfd6e0, { x: -0.06, rz: Math.PI / 2, ao: 0 });
  cb.rod([-PX + 0.03, 0, 0], [-PX + 0.03, CR, 0], 0.016, 0xcfd6e0); cb.rod([PX - 0.03, 0, 0], [PX - 0.03, -CR, 0], 0.016, 0xcfd6e0);
  cb.add(G.box(0.09, 0.025, 0.07, 0.01), DARK, { x: -PX - 0.02, y: CR, ao: 0 }); cb.add(G.box(0.09, 0.025, 0.07, 0.01), DARK, { x: PX + 0.02, y: -CR, ao: 0 });
  crankG.add(mesh(cb));
  tilt.add(crankG);

  // ---- the courier
  const body = new THREE.Group(); // pivots at the hips
  body.position.set(0, seat[1] + 0.06, seat[2]);
  tilt.add(body);
  const tb = new Builder();
  tb.add(G.box(0.34, 0.2, 0.26, 0.09, 2), SHORTS, { y: 0.04, ao: 0.1 });
  tb.add(G.box(0.38, 0.42, 0.26, 0.12, 3), jersey, { y: 0.32, ao: 0.2 });
  tb.add(G.box(0.385, 0.07, 0.265, 0.03), WHITEC, { y: 0.34, ao: 0 });
  tb.add(G.cyl(0.07, 0.08, 0.08, 10), SKIN, { y: 0.56, ao: 0 });
  const torso = mesh(tb);
  const torsoG = new THREE.Group(); torsoG.add(torso); body.add(torsoG);
  // head and hat
  const hd = new Builder();
  hd.add(G.sphere(0.2, 18, 14), SKIN, { ao: 0.12 });
  for (const s of [-1, 1]) { hd.add(G.sphere(0.026, 8, 6), 0x2b2b3a, { x: s * 0.075, y: 0.02, z: 0.182, sz: 0.5, ao: 0 }); hd.add(G.sphere(0.035, 8, 6), 0xf0a487, { x: s * 0.13, y: -0.05, z: 0.14, sz: 0.4, ao: 0 }); hd.add(G.sphere(0.04, 8, 6), SKIN, { x: s * 0.2, y: 0, z: 0, sx: 0.5, ao: 0 }); }
  hd.add(G.torus(0.05, 0.012, 5, 10, Math.PI), 0x8a4a3a, { y: -0.055, z: 0.185, rz: Math.PI, ao: 0 });
  (HAT_MODELS[look.hat] ?? HAT_MODELS.helmet)(hd, look.hat === "helmet" ? paint : look.hat === "cap" || look.hat === "beanie" ? jersey : 0xffffff);
  const head = mesh(hd); head.position.set(0, 0.78, 0.02);
  torsoG.add(head);
  // the carrier on the back: two rails up to a shelf, where the stack stands
  const carrier = new THREE.Group();
  body.add(carrier);
  const seatY = seat[1] + 0.06;
  const shelfY = BASE_Y + (stats.seat || 0) - seatY, shelfZ = -0.3;
  const kb = new Builder();
  for (const s of [-1, 1]) { kb.rod([s * 0.2, 0.02, -0.16], [s * 0.2, shelfY - 0.02, shelfZ + 0.04], 0.022, 0xcfd6e0, { caps: true }); kb.rod([s * 0.2, shelfY * 0.45, -0.2], [s * 0.2, shelfY - 0.03, shelfZ - 0.22], 0.016, 0xcfd6e0); }
  kb.add(G.box(0.62, 0.05, 0.6, 0.02, 2), 0xd9a467, { y: shelfY - 0.025, z: shelfZ, ao: 0.2 });
  kb.add(G.box(0.66, 0.07, 0.04, 0.015), 0xb9864f, { y: shelfY + 0.0, z: shelfZ + 0.3, ao: 0 }); kb.add(G.box(0.66, 0.07, 0.04, 0.015), 0xb9864f, { y: shelfY + 0.0, z: shelfZ - 0.3, ao: 0 });
  kb.add(G.box(0.36, 0.3, 0.14, 0.06, 2), tint(jersey, -0.25), { y: 0.3, z: -0.2, ao: 0.2 }); // the backpack
  for (const s of [-1, 1]) kb.add(G.box(0.05, 0.36, 0.03, 0.012), 0x2e2f3a, { x: s * 0.13, y: 0.34, z: 0.135, ao: 0 });
  carrier.add(mesh(kb));
  const stackRoot = new THREE.Group();
  stackRoot.position.set(0, shelfY, shelfZ);
  carrier.add(stackRoot);

  // limbs: plain capsules stretched between two points every frame
  const limbGeo = (c, r) => { const b = new Builder(); b.add(G.cyl(r * 0.85, r, 1, 8), c, { y: 0.5, ao: 0 }); b.add(G.sphere(r, 8, 6), c, { ao: 0 }); b.add(G.sphere(r * 0.85, 8, 6), c, { y: 1, ao: 0 }); return b.build(); };
  const mk = (c, r) => { const m = mesh(limbGeo(c, r)); tilt.add(m); return m; };
  const limbs = {
    thighL: mk(SHORTS, 0.075), thighR: mk(SHORTS, 0.075), shinL: mk(SKIN, 0.06), shinR: mk(SKIN, 0.06),
    armL: mk(jersey, 0.06), armR: mk(jersey, 0.06), foreL: mk(SKIN, 0.05), foreR: mk(SKIN, 0.05),
  };
  const shoeB = new Builder(); shoeB.add(G.box(0.1, 0.07, 0.2, 0.03, 2), SHOE, { z: 0.03, ao: 0.1 });
  const shoeGeo = shoeB.build();
  const shoeL = mesh(shoeGeo), shoeR = mesh(shoeGeo); tilt.add(shoeL, shoeR);

  let extra = null;
  if (look.bike === "tandem") { extra = teddy(mats, shadows); extra.position.set(0, seat[1] + 0.02, 0.5); tilt.add(extra); }

  const hip = new THREE.Vector3(), a = new THREE.Vector3(), b2 = new THREE.Vector3(), k = new THREE.Vector3();
  const handL = new THREE.Vector3(), handR = new THREE.Vector3(), sh = new THREE.Vector3();
  const state = { pedal: 0, bob: 0, fall: 0 };

  const rider = {
    root, tilt, stackRoot, carrier, look, stats, seatY,
    /**
     * Puts the figure into the pose of the simulation.
     * s: { x, y, z, h, lean, steer, pedal, duck, v, down (0..1 lying), air }
     */
    pose(s, dt = 0.016) {
      root.position.set(s.x, s.y, s.z);
      root.rotation.y = s.h;
      const fall = s.down > 0 ? Math.min(1, state.fall + dt * 5) : Math.max(0, state.fall - dt * 4);
      state.fall = fall;
      tilt.rotation.z = s.lean + fall * 1.35 * (s.fallSide || 1);
      tilt.position.y = -fall * 0.05;
      front.rotation.y = -s.steer * 0.5;
      const spin = s.pedal / S.rr;
      wheelR.rotation.x = spin;
      for (let i = 1; i < wheels.length; i++) wheels[i].rotation.x = s.pedal / S.rf;
      const ang = s.pedal * (look.bike === "penny" ? 1 / S.rf : 0.95);
      crankG.rotation.x = ang;
      // ducking: chest down on the bars, the carrier swings back and down
      const duck = s.duck;
      torsoG.rotation.x = 0.3 + duck * 0.85;
      torsoG.position.set(0, -duck * 0.1, 0);
      head.rotation.x = -0.25 - duck * 0.55;
      carrier.rotation.x = -duck * DUCK_PITCH;
      carrier.position.y = -duck * DUCK_DROP;
      carrier.position.z = -duck * 0.1;
      // legs: hip → knee → pedal
      const hy = seat[1] + 0.06, hz = seat[2] + 0.04;
      for (const side of [-1, 1]) {
        const phase = ang + (side < 0 ? 0 : Math.PI);
        const px = side * (PX + 0.02), py = crank[1] + Math.cos(phase) * CR, pz = crank[2] - Math.sin(phase) * CR;
        hip.set(side * 0.11, hy, hz); b2.set(px, py + 0.07, pz);
        knee(hip, b2, 0.5, 0.5, k, side);
        setLimb(side < 0 ? limbs.thighL : limbs.thighR, hip, k);
        setLimb(side < 0 ? limbs.shinL : limbs.shinR, k, b2);
        const shoe = side < 0 ? shoeL : shoeR;
        shoe.position.set(px, py + 0.045, pz);
      }
      // arms: shoulder → elbow → grip (the grips turn with the handlebar)
      const steerA = (hb === fb ? -s.steer * 0.5 : 0);
      for (const side of [-1, 1]) {
        const gx = side * (look.bike === "racer" ? 0.2 : 0.2), gz = barZ - 0.04 - pivot[2];
        // rotate the grip around the steering pivot
        const cx = Math.cos(steerA), sx = Math.sin(steerA);
        const wx = gx * cx + gz * sx, wz = -gx * sx + gz * cx;
        const hand = side < 0 ? handL : handR;
        hand.set(wx + pivot[0], barY + 0.03, wz + pivot[2]);
        // shoulder in body space → tilt space
        sh.set(side * 0.2, 0.46, 0.0).applyEuler(torsoG.rotation).add(body.position);
        sh.y -= duck * 0.1;
        knee(sh, hand, 0.34, 0.34, k, side, true);
        setLimb(side < 0 ? limbs.armL : limbs.armR, sh, k);
        setLimb(side < 0 ? limbs.foreL : limbs.foreR, k, hand);
      }
      if (extra) extra.rotation.z = Math.sin(s.pedal * 0.6) * 0.06;
    },
    dispose() {
      root.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    },
  };
  rider.pose({ x: 0, y: 0, z: 0, h: 0, lean: 0, steer: 0, pedal: 0, duck: 0, v: 0, down: 0 });
  return rider;
}

const xyz = (p) => ({ x: p[0], y: p[1], z: p[2] });
const _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _side = new THREE.Vector3(), _mid = new THREE.Vector3();
function setLimb(m, a, b) {
  _d.subVectors(b, a);
  const len = _d.length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(_up, _d.normalize());
  m.scale.set(1, len, 1);
}
/** Where the middle joint goes for a two-bone limb from a to b (forward for knees, down and out for elbows). */
function knee(a, b, l1, l2, out, side, arm = false) {
  _d.subVectors(b, a);
  const dist = Math.min(_d.length(), l1 + l2 - 0.001);
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  _d.normalize();
  // the bend direction: perpendicular to the limb, pointing forward-up (knee) or down-out (elbow)
  if (arm) _side.set(side * 0.5, -1, -0.2); else _side.set(side * 0.18, 0.5, 1);
  _side.addScaledVector(_d, -_side.dot(_d)).normalize();
  out.copy(a).addScaledVector(_d, along).addScaledVector(_side, off);
  return out;
}

function teddy(mats, shadows) {
  const b = new Builder(), fur = 0xc8935a;
  b.add(G.sphere(0.2, 12, 10), fur, { y: 0.22, sy: 1.1, ao: 0.2 });
  b.add(G.sphere(0.17, 12, 10), fur, { y: 0.55, ao: 0.1 });
  for (const s of [-1, 1]) { b.add(G.sphere(0.065, 8, 6), fur, { x: s * 0.13, y: 0.7, ao: 0 }); b.add(G.sphere(0.07, 8, 6), fur, { x: s * 0.2, y: 0.3, z: 0.14, sz: 1.8, ao: 0 }); b.add(G.sphere(0.08, 8, 6), fur, { x: s * 0.13, y: 0.02, z: 0.12, sy: 1.8, ao: 0 }); b.add(G.sphere(0.022, 6, 4), 0x2b2b3a, { x: s * 0.06, y: 0.58, z: 0.15, ao: 0 }); }
  b.add(G.sphere(0.07, 8, 6), 0xf1dcc0, { y: 0.52, z: 0.14, sz: 0.7, ao: 0 });
  b.add(G.sphere(0.025, 6, 4), 0x2b2b3a, { y: 0.54, z: 0.2, ao: 0 });
  b.add(G.torus(0.14, 0.03, 6, 12), 0xe8483f, { y: 0.4, rx: Math.PI / 2, ao: 0 });
  const m = new THREE.Mesh(b.build(), mats.matte);
  m.castShadow = shadows;
  return m;
}

/** Where the top of a bike's carrier is above the road (for other code that needs it). */
export const shelfHeight = (bikeId) => BASE_Y + (BIKES[bikeId]?.seat || 0);
export { clamp };
