// The courier's body: clothes in six cuts, arms and legs in one piece that bend softly at the elbow and
// the knee, hands that hold the bars, shoes, the rack worn on the back, and (on the tandem) a dog.
// The body is one skinned mesh; every part follows one bone or goes over from one to the next.
import * as THREE from "three";
import { G, KIND as K, tint, mix } from "./builder.js";
import { SkinBuilder, tubeGeo, slabGeo, strand, loft } from "./riderKit.js";
import { SKINS } from "../data/bikes.js";
export { headGeometry, propellerGeometry, FACE } from "./riderHead.js";

export const WHITE = 0xfbfaf6, STRAP = 0x4a3a34, BUCKLE = 0xe8b545;
const TONGUE = 0xff8f8f, BLUSH = 0xf5a08c, METAL = 0xb9c2ce, DARK = 0x3a3f52, WOOD = 0xc98f55;
const PI = Math.PI;
const lum = (c) => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.55 + (c & 255) * 0.15) / 255;
const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// Sizes of the figure (metres).
export const BODY = {
  shoulder: [0.172, 0.392, 0.0],   // in the torso, from the hips
  neck: [0, 0.452, 0.012],         // where the head turns
  hip: [0.094, -0.012, 0.022],     // leg joints, from the hips
  upper: 0.275, fore: 0.255,       // arm bones
  thigh: 0.49, shin: 0.47,         // leg bones
  wrist: [0, 0.032, -0.046],       // from the middle of the fist (on the grip)
  ankle: [0, 0.098, -0.072],       // from the pedal under the shoe
  headC: [0, 0.215, 0.03],         // middle of the head, from the neck
};

// Bones of the body mesh.
export const B = { pelvis: 0, torso: 1, thighL: 2, thighR: 3, shinL: 4, shinR: 5, footL: 6, footR: 7, upperL: 8, upperR: 9, foreL: 10, foreR: 11, handL: 12, handR: 13, rack: 14, strapL: 15, strapR: 16, spareL: 17, spareR: 18, dog: 19, dogHead: 20, dogEarL: 21, dogEarR: 22, dogTail: 23, dogTongue: 24 };
export const BONES = 25;
/** Where each bone sits in the parts as they are built: forearms and shins go on where the upper part ends. */
export function boneRest(legK = 1) {
  return Array.from({ length: BONES }, (_, i) => new THREE.Matrix4().makeTranslation(0, i === B.foreL || i === B.foreR ? -BODY.upper : i === B.shinL || i === B.shinR ? -BODY.thigh * legK : 0, 0));
}

/** The accent colour that goes with a jersey (stripes, collar, hems). */
export function accentFor(jersey, paint) {
  if (lum(jersey) > 0.8) return lum(paint) > 0.75 ? 0x3b4f9c : paint;
  return WHITE;
}

/** How each cut is made: bulk (how far it stands off the body), sleeves to the wrist, trousers and their colour. */
const CUT = {
  jersey: { bulk: 1, long: false, legs: "shorts", cloth: 0x3d4460 },
  hoodie: { bulk: 1.09, long: true, legs: "cuffed", cloth: 0x4a5f82 },
  puffer: { bulk: 1.17, long: true, legs: "cuffed", cloth: 0x54504c },
  rain: { bulk: 1.09, long: true, legs: "long", cloth: 0x3f4a4c },
  knit: { bulk: 1.08, long: true, legs: "cuffed", cloth: 0x7a5a3f },
  vest: { bulk: 1.03, long: true, legs: "long", cloth: 0x4b4a5a },
};

/** The body: torso, limbs, hands, shoes; the rack on the back; the dog. Returns a SkinBuilder. */
export function bodyParts({ jersey, paint, look, shelfY, shelfZ, legK = 1, number = 1, dog = false, spare = false }) {
  const b = new SkinBuilder(), cut = CUT[look.wear] ?? CUT.jersey, wear = look.wear, skin = SKINS[look.skin].hex;
  const acc = accentFor(jersey, paint), jd = tint(jersey, -0.2), Q = cut.bulk, cloth = cut.cloth;
  // ---- pelvis: the seat of the trousers
  b.bone(B.pelvis);
  b.add(G.sphere(1, 22, 14), cloth, { y: 0.0, z: -0.012, sx: 0.164, sy: 0.112, sz: 0.152, ao: 0.3, k: K.cloth });
  for (const s of [-1, 1]) b.add(G.sphere(1, 16, 12), cloth, { x: s * 0.094, y: -0.012, z: 0.022, s: 0.0905, ao: 0.1, k: K.cloth });

  // ---- torso
  b.bone(B.torso);
  const prof = [[0.0, -0.03], [0.12, -0.025], [0.148, 0.0], [0.156, 0.06], [0.163, 0.13], [0.175, 0.21], [0.183, 0.28], [0.182, 0.33], [0.17, 0.38], [0.146, 0.42], [0.106, 0.45], [0.06, 0.47], [0.0, 0.475]];
  const rAt = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  const SX = 1.07, SZ = 0.8, cuts = [], N = 40;
  const puff = wear === "puffer", hem = wear === "rain" ? -0.13 : wear === "jersey" || wear === "vest" ? -0.012 : -0.035;
  for (let i = 0; i <= N; i++) { // the cut, from the hem up to the collar
    const y = hem + (0.468 - hem) * (i / N), base = rAt(Math.max(0.0, y)); let r = base * Q;
    if (puff) r = base * (Q - 0.075 + 0.085 * Math.sqrt(Math.abs(Math.sin(((y + 0.035) / 0.078) * PI))));
    if (wear === "rain" && y < 0.12) r += (0.12 - y) * 0.42;
    if (wear === "hoodie" || wear === "knit") r += 0.012 * Math.exp(-(((y - 0.035) / 0.03) ** 2));
    cuts.push([r, y]);
  }
  cuts.unshift([cuts[0][0] - 0.016, hem + 0.012]); cuts.push([0, 0.472]);
  const TW = wear === "rain" || puff ? K.rubber : K.cloth, main = wear === "vest" ? 0xf6f1e6 : jersey;
  const zig = (x, y, z) => { const a = Math.atan2(x, z), t = (((a * 8) / PI + 80) % 1), u = Math.abs(t - 0.5) * 2; if (y > 0.3 && y < 0.335) return acc; if (y > 0.2 && y < 0.285) return (y - 0.2) / 0.085 > u * 0.75 + 0.02 && (y - 0.2) / 0.085 < u * 0.75 + 0.42 ? acc : jd; if (y > 0.155 && y < 0.175) return acc; return jersey; };
  b.add(G.lathe(`cut${wear}`, cuts, wear === "knit" ? 72 : 40), main, { sx: SX, sz: SZ, ao: 0.25, k: TW, paint: wear === "knit" ? zig : undefined });
  b.add(G.lathe("belly", [[0, -0.03], [0.12, -0.025], [0.148, 0], [0.15, 0.05]], 28), cloth, { sx: SX, sz: SZ, ao: 0, k: K.cloth });
  const front = (y) => rAt(y) * SZ * (puff ? Q + 0.0 : Q), ring = (y, h, c, off = 0.003, k = K.cloth) => b.add(G.cyl(rAt(y + h / 2) * Q + off, rAt(y - h / 2) * Q + off, h, 40, true), c, { y, sx: SX, sz: SZ, ao: 0, k });
  // shoulders under the sleeves
  for (const s of [-1, 1]) b.add(G.sphere(0.069 * (0.6 + 0.4 * Q) * (puff ? 1.1 : 1), 18, 12), wear === "vest" ? main : jersey, { x: s * (BODY.shoulder[0] - 0.012), y: BODY.shoulder[1], z: 0, ao: 0.05, k: TW });
  if (wear === "jersey") {
    ring(0.265, 0.062, acc); ring(0.31, 0.009, jd); ring(0.012, 0.03, jd, 0.004);
    b.add(G.lathe("collar", [[0.074, 0.435], [0.082, 0.45], [0.078, 0.482], [0.07, 0.486], [0.064, 0.47]], 28), acc, { z: 0.006, sz: 0.95, ao: 0, k: K.cloth });
    zip(b, front, 0.05, 0.44, jd);
    for (const s of [-1, 0, 1]) b.add(G.box(0.082, 0.085, 0.016, 0.006), jd, { x: s * 0.086, y: 0.05, z: -front(0.05) + 0.004 + Math.abs(s) * 0.022, ry: s * 0.42, ao: 0.1, k: K.cloth }); // pockets
  } else if (wear === "hoodie") {
    b.add(slabGeo("kanga", [[-0.105, 0], [0.105, 0], [0.105, 0.05], [0.068, 0.105], [-0.068, 0.105], [-0.105, 0.05]], 0.02, 0.007), tint(jersey, -0.07), { y: 0.045, z: front(0.09) + 0.0, ao: 0.1, k: K.cloth });
    // the hood lies on the back, its edge round the neck
    b.add(G.lump(3, 3, 0.05), jersey, { y: 0.44, z: -0.105, sx: 0.135, sy: 0.075, sz: 0.09, rx: -0.45, ao: 0.2, k: K.cloth }); b.add(G.torus(0.094, 0.034, 10, 32), tint(jersey, -0.08), { y: 0.452, z: -0.012, rx: PI / 2 - 0.28, sx: 1.08, ao: 0, k: K.cloth });
    for (const s of [-1, 1]) { b.add(strand([[s * 0.035, 0.44, front(0.44) + 0.045], [s * 0.04, 0.38, front(0.38) + 0.012], [s * 0.042, 0.3, front(0.3) + 0.008]], 0.0042, 0.0042, { seg: 8, rs: 6 }), WHITE, { ao: 0 }); b.add(G.cyl(0.0055, 0.0055, 0.018, 8), METAL, { x: s * 0.042, y: 0.293, z: front(0.3) + 0.008, ao: 0 }); }
    b.add(G.box(0.07, 0.05, 0.01, 0.004), acc, { x: 0, y: 0.23, z: front(0.23) + 0.001, ao: 0, k: K.cloth }); digit(b, number, 0, 0.23, front(0.23) + 0.008, 0.032, jersey, -1);
  } else if (puff) {
    b.add(G.lathe("puffcollar", [[0.085, 0.42], [0.112, 0.435], [0.118, 0.46], [0.108, 0.478], [0.114, 0.5], [0.1, 0.516], [0.08, 0.51], [0.07, 0.47]], 32), jersey, { z: 0.004, sz: 0.95, ao: 0, k: K.rubber });
    zip(b, (y) => front(y) + 0.004, -0.02, 0.45, DARK); for (const s of [-1, 1]) b.add(G.box(0.05, 0.012, 0.012, 0.004), acc, { x: s * 0.1, y: 0.09, z: front(0.09) + 0.0, rz: s * 0.5, ry: s * 0.5, ao: 0 });
  } else if (wear === "rain") {
    flapOn(b, front, tint(jersey, -0.07));
    for (let i = 0; i < 4; i++) { const y = 0.36 - i * 0.105; b.add(G.cyl(0.0125, 0.0125, 0.008, 16), BUCKLE, { x: 0, y, z: front(y) + 0.015 + Math.max(0, 0.12 - y) * 0.33, rx: PI / 2, ao: 0, k: K.rubber }); }
    b.add(G.lump(2, 3, 0.04), jersey, { y: 0.45, z: -0.1, sx: 0.125, sy: 0.07, sz: 0.085, rx: -0.45, ao: 0.2, k: K.rubber }); b.add(G.torus(0.09, 0.03, 10, 32), tint(jersey, -0.08), { y: 0.455, z: -0.008, rx: PI / 2 - 0.22, sx: 1.08, ao: 0, k: K.rubber });
    for (const s of [-1, 1]) b.add(G.box(0.075, 0.022, 0.012, 0.005), tint(jersey, -0.12), { x: s * 0.105, y: 0.085, z: front(0.085) - 0.004, ry: s * 0.55, ao: 0, k: K.rubber });
    b.add(G.torus((rAt(0) * Q + 0.105) , 0.004, 5, 44), acc, { y: -0.105, rx: PI / 2, sx: SX, sy: SZ, ao: 0 });
  } else if (wear === "knit") {
    b.add(G.lathe("roll", [[0.07, 0.43], [0.092, 0.44], [0.098, 0.465], [0.09, 0.49], [0.072, 0.492], [0.064, 0.47]], 32), acc, { z: 0.004, sz: 0.95, ao: 0, k: K.cloth }); b.add(G.torus(0.158 * Q, 0.014, 9, 40), jd, { y: -0.018, rx: PI / 2, sx: SX, sy: SZ, sz: 1.8, ao: 0, k: K.cloth });
  } else { // waistcoat over a shirt, with a bow tie
    const v = cuts.slice(1, -9).map(([r, y]) => [r + 0.008, y]); v.unshift([v[0][0] - 0.02, v[0][1] + 0.01]);
    b.add(waistcoat(v), jersey, { sx: SX, sz: SZ, ao: 0.15, k: K.cloth });
    for (const s of [-1, 1]) { b.add(strand([[s * 0.13, 0.432, 0.03], [s * 0.095, 0.36, front(0.36) + 0.002], [s * 0.012, 0.225, front(0.225) + 0.012]], 0.019, 0.007, { seg: 10, rs: 8 }), jd, { ao: 0, k: K.cloth }); b.add(G.box(0.05, 0.014, 0.01, 0.004), jd, { x: s * 0.09, y: 0.105, z: front(0.1) - 0.002, ry: s * 0.5, ao: 0, k: K.cloth }); }
    for (let i = 0; i < 4; i++) { const y = 0.195 - i * 0.05; b.add(G.sphere(1, 12, 8), BUCKLE, { x: 0, y, z: front(y) + 0.013, sx: 0.0095, sy: 0.0095, sz: 0.005, ao: 0, k: K.rubber }); }
    b.add(G.lathe("shirtcollar", [[0.07, 0.43], [0.09, 0.442], [0.084, 0.482], [0.074, 0.485], [0.066, 0.47]], 28), 0xfffaf0, { z: 0.006, sz: 0.95, ao: 0, k: K.cloth });
    for (const s of [-1, 1]) b.add(G.lump(1, 2, 0.05), paint, { x: s * 0.034, y: 0.432, z: front(0.43) + 0.052, sx: 0.034, sy: 0.022, sz: 0.013, rz: s * 0.15, ao: 0.1, k: K.cloth }); b.add(G.sphere(0.0125, 10, 8), tint(paint, -0.15), { y: 0.432, z: front(0.43) + 0.056, ao: 0, k: K.cloth });
  }
  // the number on the back, readable from behind
  const zb = -front(0.34); b.add(G.sphere(1, 24, 8), WHITE, { y: 0.345, z: zb + 0.004, sx: 0.068, sy: 0.064, sz: 0.012 + (puff ? 0.008 : 0), ao: 0, k: K.cloth });
  digit(b, number, 0, 0.345, zb - 0.008 - (puff ? 0.008 : 0), 0.068, lum(jersey) > 0.8 ? acc : jersey);
  // leather shoulder straps, a chest strap, a hip belt, buckles
  const off = (Q - 1) * 0.14 + 0.002, zf = (y, z) => z + Math.sign(z) * off, path = [[0.11, 0.125], [0.18, 0.136], [0.25, 0.1425], [0.35, 0.14], [0.42, 0.11], [0.456, 0.06], [0.47, 0.0], [0.456, -0.06], [0.42, -0.11], [0.35, -0.14], [0.25, -0.139], [0.17, -0.13]].map(([y, z]) => [0, y + (y > 0.4 ? off * 0.9 : 0), zf(y, z)]);
  for (const s of [-1, 1]) {
    b.add(strand(path.map(([, y, z]) => [s * 0.105, y, z]), 0.0225, 0.0085, { seg: 30, rs: 8, out: (p) => new THREE.Vector3(0, p.y - 0.25, p.z * 2.2) }), STRAP, { ao: 0, k: K.rubber });
    for (const q of [-1, 1]) b.add(strand(path.map(([, y, z]) => [s * 0.105 + q * 0.016, y + (y > 0.4 ? 0.0075 : 0), z + Math.sign(z) * 0.0075]), 0.0017, 0.0017, { seg: 26, rs: 4, out: (p) => new THREE.Vector3(0, p.y - 0.25, p.z * 2.2) }), 0xd9b98c, { ao: 0 });
    b.add(G.box(0.056, 0.03, 0.016, 0.005), BUCKLE, { x: s * 0.105, y: 0.215, z: zf(0, 0.141), rx: -0.12, ao: 0, k: K.rubber });
    b.add(G.box(0.05, 0.05, 0.018, 0.006), STRAP, { x: s * 0.105, y: 0.17, z: zf(0, -0.132), ao: 0, k: K.rubber });
  }
  b.add(strand([[-0.1, 0.3, 0.139 + off], [-0.05, 0.3, 0.148 + off], [0, 0.3, 0.151 + off], [0.05, 0.3, 0.148 + off], [0.1, 0.3, 0.139 + off]], 0.012, 0.0055, { seg: 10, rs: 8 }), STRAP, { ao: 0, k: K.rubber });
  b.add(G.box(0.044, 0.032, 0.015, 0.005), BUCKLE, { y: 0.3, z: 0.156 + off, ao: 0, k: K.rubber });
  const belt = wear === "rain" ? 0.13 : 0.075; b.add(G.torus(rAt(belt) * Q + 0.004, 0.0095, 8, 44), STRAP, { y: belt, rx: PI / 2, sx: SX, sy: SZ, sz: 2, ao: 0, k: K.rubber });
  b.add(G.box(0.052, 0.04, 0.016, 0.005), BUCKLE, { y: belt, z: front(belt) + 0.012, ao: 0, k: K.rubber });

  // ---- arms, each in one piece from the shoulder to the wrist
  const U = BODY.upper, F = BODY.fore, L = U + F - 0.022;
  const arm = [[0, -0.035], [0.035, -0.03], [0.052, 0], [0.05, 0.06], [0.047, 0.13], [0.045, 0.2], [0.0445, U - 0.02], [0.0455, U + 0.02], [0.046, U + 0.07], [0.042, U + 0.13], [0.0365, U + 0.19], [0.0345, L], [0, L + 0.002]];
  const dense = (pts, n) => { const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); return c.getPoints(n).map((p) => [Math.max(0, p.x), p.y]); };
  for (const side of [1, -1]) {
    const up = side > 0 ? B.upperL : B.upperR, fo = side > 0 ? B.foreL : B.foreR;
    b.bone(up, fo, U - 0.055, U + 0.055);
    if (!cut.long) {
      b.add(G.lathe("armskin", dense(arm, 34), 18), skin, { ao: 0, k: K.skin });
      b.add(G.lathe("sleeve", [[0.05, 0.168], [0.0655, 0.172], [0.068, 0.165], [0.067, 0.1], [0.07, 0.03], [0.066, -0.03], [0.045, -0.06], [0, -0.07]], 24), jersey, { ao: 0, k: K.cloth });
      b.add(G.cyl(0.0695, 0.0685, 0.02, 24, true), acc, { y: 0.148, ao: 0, k: K.cloth });
    } else {
      const slv = [], main2 = wear === "vest" ? 0xf6f1e6 : jersey;
      for (let i = 0; i <= 44; i++) { const y = -0.055 + (L + 0.03) * (i / 44), t = i / 44; let r = 0.0665 * sm((y + 0.075) / 0.055) * (1 - 0.24 * t) * (0.55 + 0.45 * Q); if (puff) r *= 0.93 + 0.17 * Math.sqrt(Math.abs(Math.sin(((y + 0.02) / 0.072) * PI))); else r += 0.0028 * Math.sin(y * 95 + 1) * Math.exp(-(((y - U) / 0.07) ** 2)) + 0.007 * Math.exp(-(((y - (L - 0.055)) / 0.03) ** 2)); slv.push([r, y]); }
      slv.push([slv[slv.length - 1][0] - 0.014, L - 0.03]);
      b.add(G.lathe(`slv${wear}`, slv, 22), main2, { ao: 0, k: TW });
      const cuffC = wear === "vest" ? 0xfffaf0 : wear === "rain" ? tint(jersey, -0.1) : wear === "knit" ? acc : jd; b.add(G.lathe("cuffR", [[0.04, L - 0.05], [0.0475, L - 0.045], [0.0465, L - 0.012], [0.0405, L - 0.004], [0.03, L - 0.01]], 20), cuffC, { ao: 0, k: K.cloth });
      if (wear === "knit") for (const y of [0.09, 0.125]) b.add(G.cyl(0.0665, 0.067, 0.014, 22, true), acc, { y, ao: 0, k: K.cloth });
    }
    b.bone(side > 0 ? B.handL : B.handR);
    hand(b, side, skin, paint);
  }

  // ---- legs, each in one piece from the hip to the ankle
  const L1 = BODY.thigh * legK, L2 = BODY.shin * legK, E = L1 + L2;
  const leg = [[0, -0.01], [0.075, 0.0], [0.083, L1 * 0.3], [0.073, L1 * 0.7], [0.0615, L1 - 0.03], [0.0625, L1 + 0.01], [0.0585, L1 + 0.06], [0.0615, L1 + L2 * 0.27], [0.058, L1 + L2 * 0.42], [0.046, L1 + L2 * 0.68], [0.041, L1 + L2 * 0.86], [0.043, E], [0, E + 0.01]];
  for (const side of [1, -1]) {
    b.bone(side > 0 ? B.thighL : B.thighR, side > 0 ? B.shinL : B.shinR, L1 - 0.075, L1 + 0.075);
    if (cut.legs === "shorts") {
      b.add(G.lathe(`legskin${legK.toFixed(3)}`, dense(leg, 46), 20), skin, { ao: 0, k: K.skin });
      b.add(G.sphere(1, 14, 10), mix(skin, 0xe07060, 0.1), { y: L1 - 0.004, z: 0.022, sx: 0.045, sy: 0.05, sz: 0.044, ao: 0, k: K.skin }); // kneecap
      b.add(G.lathe(`shortsB${legK.toFixed(3)}`, [[0.066, L1 * 0.63], [0.0885, L1 * 0.64], [0.0915, L1 * 0.625], [0.091, L1 * 0.4], [0.0925, L1 * 0.2], [0.09, 0.02], [0.07, -0.05], [0, -0.07]].reverse().map(([x, y]) => [x, y]), 24), cloth, { ao: 0.1, k: K.cloth });
      b.add(G.cyl(0.093, 0.0925, 0.014, 24, true), acc, { y: L1 * 0.57, ao: 0, k: K.cloth });
    } else {
      const end = cut.legs === "cuffed" ? L1 + L2 * 0.76 : L1 + L2 * 0.93, tr = [[0, -0.07], [0.07, -0.05]];
      for (let i = 0; i <= 44; i++) { const y = 0.0 + end * (i / 44), t = i / 44, r = (0.0925 - 0.026 * t) + 0.0032 * Math.sin(y * 70) * Math.exp(-(((y - L1) / 0.09) ** 2)) + 0.004 * Math.sin(y * 55 + 1) * Math.exp(-(((y - end) / 0.07) ** 2)); tr.push([r, y]); }
      tr.push([0.05, end - 0.004]);
      b.add(G.lathe(`trous${cut.legs}${legK.toFixed(3)}`, tr, 22), cloth, { ao: 0.06, k: K.cloth });
      if (cut.legs === "cuffed") b.add(G.lathe(`turnup${legK.toFixed(3)}`, [[0.062, end - 0.045], [0.0745, end - 0.042], [0.0755, end - 0.002], [0.071, end + 0.004], [0.056, end - 0.004]], 22), tint(cloth, 0.28), { ao: 0, k: K.cloth });
      b.add(G.lathe(`ankleS${legK.toFixed(3)}`, [[0.046, L1 + L2 * 0.66], [0.041, L1 + L2 * 0.86], [0.043, E], [0, E + 0.01]], 16), cut.legs === "cuffed" ? skin : tint(cloth, -0.2), { ao: 0, k: cut.legs === "cuffed" ? K.skin : K.cloth });
      if (wear === "vest") b.add(strand([[side * 0.0935, 0.02, 0], [side * 0.081, L1, 0], [side * 0.0675, end, 0]], 0.005, 0.002, { seg: 24, rs: 5, out: () => new THREE.Vector3(side, 0, 0) }), acc, { ao: 0 });
    }
    b.add(G.lathe(`sockR${legK.toFixed(3)}`, [[0.047, L1 + L2 * 0.72], [0.0525, L1 + L2 * 0.73], [0.0525, L1 + L2 * 0.755], [0.0475, L1 + L2 * 0.77], [0.047, L1 + L2 * 0.88], [0.0485, E], [0, E + 0.015]], 20), wear === "jersey" ? WHITE : acc === WHITE ? tint(jersey, 0.35) : acc, { ao: 0, k: K.cloth, paint: wear === "jersey" ? (x, y) => (Math.abs(y - (L1 + L2 * 0.82)) < L2 * 0.052 ? jersey : WHITE) : undefined });
    b.bone(side > 0 ? B.footL : B.footR);
    shoe(b, side, paint, jersey);
  }

  // ---- the rack on the back (follows the carrier)
  b.bone(B.rack);
  rack(b, shelfY, shelfZ, jersey);
  // rubber straps from the harness to the rack (unit long, stretched every frame)
  for (const s of [-1, 1]) {
    b.bone(s > 0 ? B.strapL : B.strapR);
    b.add(G.box(0.036, 1, 0.012, 0.004), 0xf2a63c, { y: 0.5, ao: 0, k: K.cloth });
  }
  if (spare) for (const s of [-1, 1]) { b.bone(s > 0 ? B.spareL : B.spareR); pedal(b, s); }
  if (dog) puppy(b, jersey, paint);
  return b;
}
function zip(b, front, y0, y1, c) {
  const p = []; for (let i = 0; i <= 8; i++) { const y = y0 + (y1 - y0) * (i / 8); p.push([0, y, front(y) + 0.004]); }
  b.add(strand(p, 0.0062, 0.0034, { seg: 18, rs: 6, out: () => new THREE.Vector3(0, 0, 1) }), c, { ao: 0 });
  b.add(G.box(0.012, 0.028, 0.007, 0.003), BUCKLE, { y: y1 - 0.03, z: front(y1 - 0.03) + 0.01, rx: -0.2, ao: 0, k: K.rubber });
}
/** The strip over the buttons of the raincoat, following its front. */
function flapOn(b, front, c) {
  const p = []; for (let i = 0; i <= 12; i++) { const y = -0.12 + (0.55) * (i / 12); p.push([0, y, front(Math.max(0, y)) + 0.002 + Math.max(0, 0.12 - y) * 0.33]); }
  b.add(strand(p, 0.03, 0.009, { seg: 24, rs: 8, out: () => new THREE.Vector3(0, 0, 1) }), c, { ao: 0, k: K.rubber });
}
/** The waistcoat: a turned shape with a neck line cut in a V at the front. */
function waistcoat(pts) {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.abs(Math.atan2(x, z)), lim = 0.215 + 0.33 * Math.min(1, a / 0.85); if (y > lim) { p.setY(i, lim); const k = 0.985; p.setX(i, x * k); p.setZ(i, z * k); } }
  g.computeVertexNormals(); g.computeBoundingBox(); return g;
}

/** A seven-segment digit facing backwards (dir 1) or forwards (dir -1), h tall. */
function digit(b, n, x, y, z, h, col, dir = 1) {
  const segs = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"][n % 10];
  const w = h * 0.55, t = h * 0.17;
  const at = { a: [0, h / 2, 1], g: [0, 0, 1], d: [0, -h / 2, 1], f: [w / 2, h / 4, 0], b: [-w / 2, h / 4, 0], e: [w / 2, -h / 4, 0], c: [-w / 2, -h / 4, 0] };
  for (const s of segs) {
    const [sx, sy, hor] = at[s];
    b.add(G.box(hor ? w + t * 0.6 : t, hor ? t : h / 2 + t * 0.6, 0.006, 0.0025), col, { x: x + sx * dir, y: y + sy, z, ao: 0, k: K.cloth });
  }
}

/** A hand around a grip, in a fingerless glove. Frame: x along the grip (to the bike's left), y up, z forwards. */
function hand(b, side, skin, paint) {
  const inner = -side, glove = 0x3a3440; // the thumb is on the inner side
  b.add(G.box(0.078, 0.046, 0.07, 0.021), glove, { y: 0.024, z: -0.024, rx: -0.12, ao: 0.1, k: K.rubber });
  b.add(G.sphere(1, 14, 10), glove, { y: 0.026, z: -0.05, sx: 0.037, sy: 0.031, sz: 0.03, ao: 0, k: K.rubber });
  b.add(G.box(0.05, 0.008, 0.026, 0.003), paint, { y: 0.049, z: -0.03, rx: -0.12, ao: 0, k: K.cloth });
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0193, r = i === 0 || i === 3 ? 0.0112 : 0.0124, p = [[x, 0.036, -0.012], [x, 0.036, 0.012], [x, 0.02, 0.034], [x, -0.006, 0.037], [x, -0.026, 0.02], [x, -0.027, -0.002]], out = () => new THREE.Vector3(1, 0, 0);
    b.add(strand(p, (t) => r * (t > 0.93 ? 0.72 : 1), (t) => r * (t > 0.93 ? 0.72 : 1), { seg: 16, rs: 9, out }), skin, { ao: 0, k: K.skin }); b.add(strand(p.slice(0, 3), r + 0.0022, r + 0.0022, { seg: 7, rs: 9, out }), glove, { ao: 0, k: K.rubber });
    b.add(G.sphere(r * 0.74, 8, 6), skin, { x, y: -0.027, z: -0.003, ao: 0, k: K.skin });
  }
  const th = [[inner * 0.03, 0.02, -0.044], [inner * 0.043, 0.0, -0.028], [inner * 0.036, -0.022, -0.004], [inner * 0.016, -0.031, 0.012]];
  b.add(strand(th, (t) => 0.0142 * (1 - t * 0.25), (t) => 0.0142 * (1 - t * 0.25), { seg: 12, rs: 9, out: () => new THREE.Vector3(1, 0, 0) }), skin, { ao: 0, k: K.skin }); b.add(G.sphere(0.0106, 9, 7), skin, { x: th[3][0], y: th[3][1], z: th[3][2], ao: 0, k: K.skin });
}

/** A sneaker over a pedal. Frame: origin on the pedal axle, z to the toe. */
const UPPER = [[-0.128, 0.018, 0.03, 0.075], [-0.124, 0.034, 0.02, 0.105], [-0.108, 0.044, 0.018, 0.124], [-0.08, 0.047, 0.018, 0.128], [-0.05, 0.0465, 0.018, 0.117], [-0.02, 0.047, 0.018, 0.1], [0.012, 0.05, 0.018, 0.084], [0.045, 0.052, 0.018, 0.071], [0.074, 0.05, 0.018, 0.061], [0.097, 0.042, 0.018, 0.051], [0.112, 0.028, 0.02, 0.041], [0.119, 0.01, 0.024, 0.032]].map(([z, w, y0, y1]) => ({ z, w, y0, y1 }));
const SOLE = [[-0.139, 0.018], [-0.134, 0.036], [-0.112, 0.05], [-0.07, 0.0525], [-0.02, 0.051], [0.03, 0.057], [0.07, 0.056], [0.1, 0.047], [0.12, 0.03], [0.129, 0.012]].map(([z, w]) => ({ z, w, y0: 0.0 + Math.max(0, z - 0.07) * 0.12, y1: 0.031 + Math.max(0, z - 0.09) * 0.1 }));
function shoe(b, side, paint, jersey) {
  pedal(b, side);
  const up = WHITE;
  b.add(loft("sole2", SOLE, 24, 0.42), 0xf6f0e4, { ao: 0.15, k: K.rubber });
  b.add(loft("sole3", SOLE.map((r) => ({ ...r, w: r.w + 0.0012, y0: r.y0 + 0.012, y1: r.y0 + 0.019 })), 24, 0.42), paint, { ao: 0, k: K.rubber });
  b.add(loft("upper2", UPPER, 24, 0.72), up, { ao: 0.12, k: K.cloth, paint: (x, y, z) => (z < -0.098 ? paint : z > 0.082 ? tint(up, -0.05) : up) });
  b.add(G.torus(0.037, 0.0125, 9, 26), tint(paint, -0.12), { y: 0.123, z: -0.079, rx: PI / 2 - 0.16, sx: 1.06, sy: 1.12, ao: 0, k: K.cloth });
  b.add(strand([[0, 0.142, -0.036], [0, 0.118, -0.024], [0, 0.099, 0.004], [0, 0.081, 0.036]], (t) => 0.024 - t * 0.004, 0.0065, { seg: 10, rs: 8, out: () => new THREE.Vector3(0, 1, 0.6) }), tint(up, -0.06), { ao: 0, k: K.cloth });
  for (let i = 0; i < 4; i++) { const z = -0.018 + i * 0.0165, y = 0.113 - i * 0.0098; b.add(strand([[-0.031, y - 0.013, z - 0.002], [0, y + 0.001, z], [0.031, y - 0.013, z - 0.002]], 0.0036, 0.003, { seg: 8, rs: 6, out: () => new THREE.Vector3(0, 1, 0.3) }), jersey, { ao: 0 }); }
  for (const s of [-1, 1]) b.add(strand([[s * 0.0465, 0.04, -0.09], [s * 0.05, 0.045, -0.03], [s * 0.0525, 0.056, 0.02], [s * 0.047, 0.078, 0.034]], (t) => 0.011 * (1 - t * 0.8), 0.0032, { seg: 14, rs: 6, out: () => new THREE.Vector3(s, 0, 0) }), jersey, { ao: 0, k: K.cloth });
}

function pedal(b, side) {
  b.add(G.hard(0.1, 0.022, 0.088), DARK, { y: -0.014, ao: 0 });
  for (const z of [0.044, -0.044]) b.add(G.hard(0.11, 0.012, 0.012), METAL, { y: -0.014, z, ao: 0 });
  b.add(G.hard(0.012, 0.012, 0.04), 0xffa21a, { x: side * 0.053, y: -0.014, ao: 0 });   // reflector
  b.add(G.cyl(0.008, 0.008, 0.05, 6), METAL, { x: -side * 0.06, y: -0.014, rz: PI / 2, ao: 0 });
}

/** The rack: a wooden shelf with rails, braces down to the hips, a lumbar pad. */
function rack(b, Y, Z, jersey) {
  const F = Z + 0.26, Bk = Z - 0.26, W = 0.3;   // front and back edge, half width
  const bar = (a, c, r) => { const k = b.kind; b.kind = K.rubber; b.rod(a, c, r, METAL, { seg: 10 }); b.kind = k; };
  const knob = (p, r) => b.add(G.sphere(r, 12, 8), METAL, { x: p[0], y: p[1], z: p[2], ao: 0 });
  b.add(G.box(W * 2, 0.04, 0.52, 0.012), WOOD, { y: Y - 0.02, z: Z, ao: 0.35, k: K.planks });
  for (const x of [-0.15, 0, 0.15]) b.add(G.hard(0.006, 0.003, 0.5), tint(WOOD, -0.25), { x, y: Y - 0.0005, z: Z, ao: 0 });
  // a metal frame under the shelf and low rails around its back and sides
  const y0 = Y - 0.048, yr = Y + 0.035;
  for (const s of [-1, 1]) bar([s * W, y0, F], [s * W, y0, Bk], 0.012);
  bar([-W, y0, F], [W, y0, F], 0.012); bar([-W, y0, Bk], [W, y0, Bk], 0.012);
  for (const s of [-1, 1]) {
    bar([s * (W + 0.008), yr, F - 0.03], [s * (W + 0.008), yr, Bk - 0.008], 0.009);
    knob([s * (W + 0.008), yr, F - 0.03], 0.012);
    for (const z of [F - 0.03, Z]) bar([s * (W + 0.008), Y - 0.03, z], [s * (W + 0.008), yr, z], 0.007);
  }
  bar([-W - 0.008, yr, Bk - 0.008], [W + 0.008, yr, Bk - 0.008], 0.009);
  for (const x of [-W - 0.008, 0, W + 0.008]) bar([x, Y - 0.03, Bk - 0.008], [x, yr, Bk - 0.008], 0.007);
  for (const s of [-1, 1]) knob([s * (W + 0.008), yr, Bk - 0.008], 0.011);
  // two uprights from the front corners down to the hips, braced to the back corners
  const lowY = 0.02, lowZ = -0.175;
  for (const s of [-1, 1]) {
    bar([s * 0.16, Y - 0.05, F - 0.02], [s * 0.15, lowY, lowZ], 0.016);
    knob([s * 0.16, Y - 0.05, F - 0.02], 0.018);
    bar([s * 0.15, lowY + 0.02, lowZ - 0.005], [s * (W - 0.02), y0, Bk + 0.05], 0.011);
    b.add(G.box(0.05, 0.05, 0.03, 0.01), STRAP, { x: s * 0.15, y: lowY, z: lowZ + 0.008, ao: 0 });
    b.add(G.hard(0.03, 0.018, 0.012), BUCKLE, { x: s * 0.15, y: lowY, z: lowZ + 0.026, ao: 0 });
  }
  bar([-0.15, lowY + 0.08, lowZ - 0.012], [0.15, lowY + 0.08, lowZ - 0.012], 0.01);
  // a padded cushion against the lower back
  b.add(G.box(0.27, 0.13, 0.04, 0.018), STRAP, { y: lowY + 0.12, z: lowZ + 0.012, rx: -0.25, ao: 0.15, k: K.cloth });
  b.add(G.hard(0.2, 0.09, 0.012), tint(jersey, -0.1), { y: lowY + 0.122, z: lowZ + 0.033, rx: -0.25, ao: 0 });
}

// ------------------------------------------------------------------------------------ the dog
export const DOG = { head: [0, 0.2, 0.035], earL: [0.068, 0.11, -0.012], earR: [-0.068, 0.11, -0.012], tail: [0, 0.03, -0.115], tongue: [0, 0.012, 0.11] };
const FUR = 0xe3a15f, FUR_D = 0xb7733e, CREAM = 0xfff4e4;
/** A puppy sitting in the basket, paws on the rim, a scarf round its neck. */
function puppy(b, jersey, paint) {
  const scarf = lum(jersey) > 0.8 ? paint : jersey, dots = lum(scarf) > 0.75 ? 0x3b4f9c : WHITE;
  b.bone(B.dog);
  b.add(G.sphere(1, 10, 8), FUR, { y: 0.095, z: -0.01, sx: 0.105, sy: 0.125, sz: 0.115, ao: 0.3 });
  b.add(G.sphere(1, 8, 6), CREAM, { y: 0.11, z: 0.055, sx: 0.072, sy: 0.09, sz: 0.06, ao: 0.1 });
  for (const s of [-1, 1]) {
    b.add(G.sphere(1, 8, 6), FUR, { x: s * 0.07, y: 0.045, z: -0.02, sx: 0.055, sy: 0.055, sz: 0.08, ao: 0.2 });
    b.rod([s * 0.042, 0.15, 0.06], [s * 0.05, 0.085, 0.15], 0.026, FUR, { seg: 7 });
    b.add(G.sphere(1, 8, 6), CREAM, { x: s * 0.05, y: 0.078, z: 0.165, sx: 0.03, sy: 0.024, sz: 0.034, ao: 0 });
    for (let i = -1; i <= 1; i++) b.add(G.sphere(0.006, 5, 4), FUR_D, { x: s * 0.05 + i * 0.011, y: 0.086, z: 0.195, ao: 0 });
  }
  // scarf: a band and a knot with a point hanging down the chest
  b.add(G.torus(0.068, 0.02, 5, 14), scarf, { y: 0.19, z: 0.02, rx: PI / 2 - 0.25, ao: 0 });
  b.add(G.cone(0.055, 0.1, 3), scarf, { y: 0.14, z: 0.09, rx: PI + 0.3, sz: 0.35, ao: 0 });
  for (const [dx, dy] of [[-0.03, 0.19], [0.03, 0.19], [0, 0.155], [0.02, 0.13]]) b.add(G.sphere(0.008, 5, 4), dots, { x: dx, y: dy, z: dx === 0 || dy < 0.15 ? 0.105 : 0.088, ao: 0 });
  // head
  b.bone(B.dogHead);
  b.add(G.sphere(1, 14, 10), FUR, { y: 0.05, sx: 0.1, sy: 0.092, sz: 0.095, ao: 0.15 });
  b.add(G.sphere(1, 9, 6), CREAM, { y: 0.02, z: 0.075, sx: 0.058, sy: 0.042, sz: 0.055, ao: 0 });
  b.add(G.sphere(1, 6, 4), CREAM, { y: 0.085, z: 0.08, rx: -0.4, sx: 0.013, sy: 0.04, sz: 0.018, ao: 0 });   // blaze
  b.add(G.sphere(1, 8, 6), 0x2a2633, { y: 0.04, z: 0.128, sx: 0.022, sy: 0.016, sz: 0.016, ao: 0 });
  b.add(G.sphere(0.005, 5, 4), WHITE, { x: 0.006, y: 0.048, z: 0.14, ao: 0 });
  for (const s of [-1, 1]) {
    b.add(G.sphere(1, 8, 7), 0x2a2633, { x: s * 0.042, y: 0.07, z: 0.08, sx: 0.016, sy: 0.019, sz: 0.012, ry: s * 0.4, ao: 0 });
    b.add(G.sphere(0.0055, 6, 4), WHITE, { x: s * 0.042 + 0.005, y: 0.078, z: 0.091, ao: 0 });
    b.add(G.sphere(1, 6, 4), BLUSH, { x: s * 0.062, y: 0.03, z: 0.07, sx: 0.016, sy: 0.01, sz: 0.008, ry: s * 0.6, ao: 0 });
    b.add(G.hard(0.022, 0.008, 0.008), FUR_D, { x: s * 0.042, y: 0.098, z: 0.078, rz: s * 0.25, ao: 0 });
  }
  b.add(G.torus(0.018, 0.0045, 4, 10, PI), 0x2a2633, { x: 0.016, y: 0.01, z: 0.123, rz: PI, ao: 0 });
  b.add(G.torus(0.018, 0.0045, 4, 10, PI), 0x2a2633, { x: -0.016, y: 0.01, z: 0.123, rz: PI, ao: 0 });
  for (const s of [-1, 1]) {
    b.bone(s > 0 ? B.dogEarL : B.dogEarR);
    b.add(G.sphere(1, 8, 6), FUR_D, { x: s * 0.012, y: -0.045, z: 0, sx: 0.022, sy: 0.062, sz: 0.04, rz: s * 0.2, ao: 0.1 });
  }
  b.bone(B.dogTail);
  b.add(G.sphere(1, 8, 6), FUR, { y: 0.05, sx: 0.022, sy: 0.06, sz: 0.022, ao: 0 });
  b.add(G.sphere(1, 6, 5), CREAM, { y: 0.1, sx: 0.018, sy: 0.022, sz: 0.018, ao: 0 });
  b.bone(B.dogTongue);
  b.add(G.sphere(1, 8, 5), TONGUE, { y: -0.026, z: 0.01, sx: 0.016, sy: 0.026, sz: 0.007, ao: 0 });
  b.add(G.hard(0.003, 0.03, 0.008), tint(TONGUE, -0.2), { y: -0.026, z: 0.016, ao: 0 });
}
