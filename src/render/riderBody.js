// The courier: a toy figure with a round head, a face that can smile, grit its teeth, squint and
// gasp, a jersey with a number on the back, a rack worn on the back, and (on the tandem) a dog.
// The body is one skinned mesh: every part follows one bone (thighs, arms, hands, feet ...).
import * as THREE from "three";
import { Builder, G, tint, mix } from "./builder.js";
import { SkinBuilder, capGeo, halfDisc, latheGeo, tubeGeo, slabGeo, bandGeo } from "./riderKit.js";

export const SKIN = 0xf2c8a2, HAIR = 0x7a4b2e, SHORTS = 0x39405a, WHITE = 0xfbfaf6, STRAP = 0x3a3f52, BUCKLE = 0xf2c14e;
const EYE = 0x2a2633, MOUTH = 0x8f3d40, TONGUE = 0xff8f8f, BROW = 0x5a3a26, BLUSH = 0xf5a08c, METAL = 0xcfd6e0, DARK = 0x3a3f52, WOOD = 0xd9a467;
const PI = Math.PI;
const lum = (c) => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.55 + (c & 255) * 0.15) / 255;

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

/** The accent colour that goes with a jersey (stripes, collar, hems). */
export function accentFor(jersey, paint) {
  if (lum(jersey) > 0.8) return lum(paint) > 0.75 ? 0x3b4f9c : paint;
  return WHITE;
}

/** The body: torso, limbs, hands, shoes; the rack on the back; the dog. Returns a SkinBuilder. */
export function bodyParts({ jersey, paint, shelfY, shelfZ, legK = 1, number = 1, dog = false, spare = false }) {
  const b = new SkinBuilder();
  const acc = accentFor(jersey, paint), jd = tint(jersey, -0.18);
  // ---- pelvis: the seat of the shorts
  b.bone(B.pelvis);
  b.add(G.sphere(1, 12, 8), SHORTS, { y: 0.0, z: -0.012, sx: 0.162, sy: 0.11, sz: 0.15, ao: 0.3 });
  for (const s of [-1, 1]) b.add(G.sphere(1, 10, 7), SHORTS, { x: s * 0.094, y: -0.012, z: 0.022, s: 0.088, ao: 0.1 });

  // ---- torso (jersey, collar, harness)
  b.bone(B.torso);
  const prof = [[0.0, -0.03], [0.12, -0.025], [0.148, 0.0], [0.158, 0.06], [0.166, 0.13], [0.176, 0.21], [0.183, 0.28], [0.182, 0.33], [0.172, 0.38], [0.15, 0.42], [0.11, 0.45], [0.06, 0.47], [0.0, 0.475]];
  const rAt = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  const SX = 1.07, SZ = 0.8;
  b.add(latheGeo("torso", prof, 20), jersey, { sx: SX, sz: SZ, ao: 0.28 });
  // chest band, a pin stripe, the hem
  b.add(G.cyl(rAt(0.29) + 0.002, rAt(0.23) + 0.002, 0.06, 20, true), acc, { y: 0.26, sx: SX, sz: SZ, ao: 0 });
  b.add(G.cyl(rAt(0.31) + 0.0025, rAt(0.3) + 0.0025, 0.01, 20, true), jd, { y: 0.305, sx: SX, sz: SZ, ao: 0 });
  b.add(G.cyl(rAt(0.03) + 0.006, rAt(0.0) + 0.008, 0.04, 20, true), jd, { y: 0.015, sx: SX, sz: SZ, ao: 0 });
  // shoulders, collar and zip
  for (const s of [-1, 1]) b.add(G.sphere(0.071, 10, 7), jersey, { x: s * BODY.shoulder[0], y: BODY.shoulder[1], z: 0, ao: 0.05 });
  b.add(G.torus(0.068, 0.02, 5, 16), acc, { y: 0.455, z: 0.006, rx: PI / 2, sx: 1.08, sy: 0.92, ao: 0 });
  b.add(tubeGeo("zip", [[0, 0.06, 0.8 * 0.159 + 0.003], [0, 0.2, 0.8 * 0.174 + 0.003], [0, 0.32, 0.8 * 0.182 + 0.003], [0, 0.4, 0.8 * 0.164 + 0.002], [0, 0.445, 0.8 * 0.115 + 0.004]], 0.0042, 10, 3), jd, { ao: 0 });
  b.add(G.hard(0.012, 0.024, 0.008), METAL, { y: 0.425, z: 0.8 * 0.155 + 0.008, ao: 0 });
  // the number on the back, readable from behind (its right is the bike's -x)
  b.add(G.sphere(1, 12, 5), WHITE, { y: 0.35, z: -0.8 * 0.182 + 0.006, sx: 0.072, sy: 0.068, sz: 0.012, ao: 0 });
  digit(b, number, 0, 0.35, -0.8 * 0.182 - 0.006, 0.07, lum(jersey) > 0.8 ? acc : jersey);
  // padded shoulder straps over the jersey, a chest strap, a hip belt, buckles
  const strapPath = [[0, 0.11, 0.125], [0, 0.25, 0.139], [0, 0.35, 0.139], [0, 0.42, 0.108], [0, 0.456, 0.058], [0, 0.472, 0.0], [0, 0.456, -0.058], [0, 0.42, -0.108], [0, 0.35, -0.138], [0, 0.25, -0.137], [0, 0.17, -0.128]];
  for (const s of [-1, 1]) {
    b.add(tubeGeo("strap", strapPath, 0.0135, 18, 5), STRAP, { x: s * 0.105, sx: 1.9, ao: 0 });
    b.add(tubeGeo("strapline", strapPath.slice(0, 5), 0.0042, 10, 3), 0xd8dde6, { x: s * 0.105, ao: 0 });
  }
  b.add(tubeGeo("chest", [[-0.1, 0.3, 0.131], [-0.05, 0.3, 0.143], [0, 0.3, 0.147], [0.05, 0.3, 0.143], [0.1, 0.3, 0.131]], 0.0075, 8, 4), STRAP, { sy: 1.6, ao: 0 });
  b.add(G.hard(0.042, 0.026, 0.014), BUCKLE, { y: 0.3, z: 0.152, ao: 0 });
  b.add(G.torus(0.162, 0.013, 4, 22), STRAP, { y: 0.075, rx: PI / 2, sx: SX, sy: SZ, ao: 0 });
  b.add(G.hard(0.05, 0.034, 0.014), BUCKLE, { y: 0.075, z: 0.8 * 0.162 + 0.012, ao: 0 });
  for (const s of [-1, 1]) b.add(G.hard(0.03, 0.03, 0.016), METAL, { x: s * 0.105, y: 0.17, z: -0.132, ao: 0 });

  // ---- arms: sleeve with a hem, bare forearm, a glove cuff
  const U = BODY.upper, F = BODY.fore;
  for (const side of [1, -1]) {
    b.bone(side > 0 ? B.upperL : B.upperR);
    b.add(G.sphere(0.07, 8, 6), jersey, { ao: 0 });
    b.add(G.cyl(0.063, 0.069, 0.17, 12), jersey, { y: 0.07, ao: 0.1 });
    b.add(G.cyl(0.066, 0.066, 0.026, 12, true), acc, { y: 0.15, ao: 0 });
    b.add(G.cyl(0.043, 0.047, U - 0.12, 10, true), SKIN, { y: 0.12 + (U - 0.12) / 2, ao: 0 });
    b.add(G.sphere(0.045, 8, 6), SKIN, { y: U, ao: 0 });
    b.bone(side > 0 ? B.foreL : B.foreR);
    b.add(G.cyl(0.036, 0.044, F - 0.03, 10, true), SKIN, { y: (F - 0.03) / 2, ao: 0 });
    b.add(G.cyl(0.039, 0.037, 0.026, 10), STRAP, { y: F - 0.012, ao: 0 });
    b.bone(side > 0 ? B.handL : B.handR);
    hand(b, side);
  }

  // ---- legs: shorts with a hem, a knee, a calf, socks, chunky sneakers on the pedals
  const L1 = BODY.thigh * legK, L2 = BODY.shin * legK;
  for (const side of [1, -1]) {
    b.bone(side > 0 ? B.thighL : B.thighR);
    b.add(G.cyl(0.075, 0.088, L1 * 0.6, 12, true), SHORTS, { y: L1 * 0.3, ao: 0.12 });
    b.add(G.cyl(0.078, 0.078, 0.024, 12), tint(SHORTS, 0.18), { y: L1 * 0.6, ao: 0 });
    b.add(G.cyl(0.0785, 0.0785, 0.012, 12, true), acc, { y: L1 * 0.52, ao: 0 });
    b.add(G.cyl(0.058, 0.066, L1 * 0.45, 10, true), SKIN, { y: L1 * 0.77, ao: 0 });
    b.add(G.sphere(0.06, 9, 7), SKIN, { y: L1, z: 0.006, ao: 0 });
    b.bone(side > 0 ? B.shinL : B.shinR);
    b.add(latheGeo("shin", [[0.0, 0.0], [0.054, 0.01], [0.058, 0.12], [0.056, 0.22], [0.047, 0.34], [0.042, 0.42], [0.0, 0.43]], 10), SKIN, { sy: L2 / 0.43, ao: 0 });
    b.add(G.sphere(1, 8, 6), SKIN, { y: L2 * 0.3, z: -0.016, sx: 0.05, sy: 0.12, sz: 0.045, ao: 0 });   // calf
    b.add(G.cyl(0.047, 0.05, L2 * 0.26, 10, true), WHITE, { y: L2 * 0.86, ao: 0 });
    for (const k of [0.75, 0.79]) b.add(G.cyl(0.0505, 0.0505, 0.012, 10, true), acc, { y: L2 * k, ao: 0 });
    b.add(G.sphere(0.047, 7, 5), WHITE, { y: L2, ao: 0 });
    b.bone(side > 0 ? B.footL : B.footR);
    shoe(b, side, paint, jersey);
  }

  // ---- the rack on the back (follows the carrier)
  b.bone(B.rack);
  rack(b, shelfY, shelfZ, jersey);
  // rubber straps from the harness to the rack (unit long, stretched every frame)
  for (const s of [-1, 1]) {
    b.bone(s > 0 ? B.strapL : B.strapR);
    b.add(G.hard(0.036, 1, 0.012), 0xffb020, { y: 0.5, ao: 0 });
  }
  if (spare) for (const s of [-1, 1]) { b.bone(s > 0 ? B.spareL : B.spareR); pedal(b, s); }
  if (dog) puppy(b, jersey, paint);
  return b;
}

/** A seven-segment digit facing backwards (-z), h tall. Right = -x. */
function digit(b, n, x, y, z, h, col) {
  const segs = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"][n % 10];
  const w = h * 0.55, t = h * 0.16;
  const at = { a: [0, h / 2, 1], g: [0, 0, 1], d: [0, -h / 2, 1], f: [w / 2, h / 4, 0], b: [-w / 2, h / 4, 0], e: [w / 2, -h / 4, 0], c: [-w / 2, -h / 4, 0] };
  for (const s of segs) {
    const [sx, sy, hor] = at[s];
    b.add(G.hard(hor ? w + t * 0.4 : t, hor ? t : h / 2 + t * 0.4, 0.008), col, { x: x + sx, y: y + sy, z, ao: 0 });
  }
}

/** A fist around a grip. Frame: x along the grip (to the bike's left), y up, z forwards. */
function hand(b, side) {
  const inner = -side; // the thumb is on the inner side
  b.add(G.box(0.074, 0.068, 0.07, 0.03), SKIN, { y: 0.012, z: -0.014, ao: 0.12 });
  b.add(G.cyl(0.022, 0.022, 0.06, 10), SKIN, { y: -0.003, z: 0.022, rz: PI / 2, ao: 0 });   // curled fingers
  for (let i = 0; i < 4; i++) b.add(G.sphere(0.0135, 5, 4), tint(SKIN, -0.04), { x: -0.027 + i * 0.018, y: 0.004, z: 0.036, ao: 0 });
  b.rod([inner * 0.036, 0.024, -0.024], [inner * 0.033, 0.016, 0.028], 0.0135, SKIN, { seg: 6 });
  b.add(G.sphere(0.0135, 6, 5), SKIN, { x: inner * 0.033, y: 0.016, z: 0.028, ao: 0 });
  b.add(G.hard(0.064, 0.014, 0.05), STRAP, { y: 0.045, z: -0.016, ao: 0 });   // fingerless glove back
}

/** A chunky sneaker over a pedal. Frame: origin on the pedal axle, z to the toe. */
const SHOE_SIDE = [[-0.128, 0.026], [-0.134, 0.062], [-0.124, 0.104], [-0.096, 0.114], [-0.064, 0.102], [-0.024, 0.094], [0.026, 0.078], [0.07, 0.06], [0.1, 0.047], [0.118, 0.032], [0.12, 0.022], [-0.128, 0.022]];
const SOLE_SIDE = [[-0.138, 0.0], [0.122, 0.0], [0.132, 0.012], [0.126, 0.032], [-0.138, 0.032]];
function shoe(b, side, paint, jersey) {
  pedal(b, side);
  const sole = tint(paint, -0.05), up = WHITE;
  b.add(slabGeo("sole", SOLE_SIDE, 0.104, 0.01), sole, { ry: -PI / 2, ao: 0 });
  b.add(G.hard(0.1, 0.006, 0.25), tint(sole, -0.4), { y: 0.001, z: -0.008, ao: 0 });
  b.add(slabGeo("shoe", SHOE_SIDE, 0.092, 0.024, 3), up, { ry: -PI / 2, ao: 0.15 });
  b.add(G.sphere(1, 8, 5), tint(paint, 0.2), { y: 0.03, z: 0.093, sx: 0.043, sy: 0.022, sz: 0.032, ao: 0 });   // toe cap
  b.add(G.torus(0.036, 0.011, 4, 10), tint(jersey, -0.1), { y: 0.106, z: -0.083, rx: PI / 2 - 0.12, sx: 1.15, ao: 0 });   // collar
  b.add(G.hard(0.03, 0.04, 0.025), tint(paint, -0.05), { y: 0.1, z: -0.126, rx: -0.25, ao: 0 });   // heel tab
  b.add(G.hard(0.05, 0.012, 0.11), tint(up, -0.07), { y: 0.091, z: -0.0, rx: 0.36, ao: 0 });   // tongue
  for (let i = 0; i < 3; i++) b.add(G.hard(0.056, 0.008, 0.012), jersey, { y: 0.1 - i * 0.0145, z: -0.03 + i * 0.033, rx: 0.36, ao: 0 });
  for (const s of [-1, 1]) b.add(slabGeo("swoosh", [[-0.08, 0.0], [0.02, 0.01], [0.075, 0.036], [0.03, 0.026], [-0.07, 0.018]], 0.006), jersey, { x: s * 0.047, y: 0.036, z: -0.03, ry: s * PI / 2, ao: 0 });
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
  const bar = (a, c, r) => b.rod(a, c, r, METAL, { seg: 6 });
  const knob = (p, r) => b.add(G.sphere(r, 6, 4), METAL, { x: p[0], y: p[1], z: p[2], ao: 0 });
  b.add(G.box(W * 2, 0.04, 0.52, 0.012), WOOD, { y: Y - 0.02, z: Z, ao: 0.35 });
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
  b.add(G.box(0.27, 0.13, 0.04, 0.018), STRAP, { y: lowY + 0.12, z: lowZ + 0.012, rx: -0.25, ao: 0.15 });
  b.add(G.hard(0.2, 0.09, 0.012), tint(jersey, -0.1), { y: lowY + 0.122, z: lowZ + 0.033, rx: -0.25, ao: 0 });
}

// ------------------------------------------------------------------------------------ the head
/** Expressions: the face is drawn once per expression; the mesh blends between them. */
export const EXPR = {
  base:     { eyeW: 1, eyeH: 1, pupil: 1, browY: 0, browT: 0.06, smile: 1, smileH: 1, teeth: 0, oh: 0 },
  grit:     { eyeW: 1.05, eyeH: 1.14, pupil: 0.78, browY: 0.016, browT: 0.42, smile: 0, smileH: 1, teeth: 1, oh: 0 },
  squint:   { eyeW: 1.04, eyeH: 0.3, pupil: 1, browY: -0.012, browT: -0.32, smile: 0.62, smileH: 0.35, teeth: 0, oh: 0 },
  surprise: { eyeW: 1.2, eyeH: 1.32, pupil: 0.6, browY: 0.032, browT: 0.12, smile: 0, smileH: 1, teeth: 0, oh: 1 },
  blink:    { eyeW: 1, eyeH: 0.07, pupil: 1, browY: -0.004, browT: 0.06, smile: 1, smileH: 1, teeth: 0, oh: 0 },
};
const HR = 0.2, HSX = 1.04, HSY = 0.98;
/** A point on the face and the turn that faces outwards there. */
function onFace(x, y, lift = 0) {
  const a = HR * HSX, c = HR * HSY;
  const z = HR * Math.sqrt(Math.max(0.02, 1 - (x / a) ** 2 - (y / c) ** 2));
  const nx = x / (a * a), ny = y / (c * c), nz = z / (HR * HR), nl = Math.hypot(nx, ny, nz);
  return { x: x + (nx / nl) * lift, y: y + (ny / nl) * lift, z: z + (nz / nl) * lift, ry: Math.atan2(nx, nz), rx: -Math.asin(ny / nl) };
}
const tiny = 0.0008;
/** Eyes, brows and mouth for one expression. Same parts in the same order every time. */
function face(b, e) {
  for (const s of [-1, 1]) {
    const w = e.eyeW, h = e.eyeH;
    const p = onFace(s * 0.074, -0.008, -0.004);
    b.add(G.sphere(1, 10, 7), WHITE, { ...p, sx: 0.04 * w, sy: 0.05 * w * h, sz: 0.018, ao: 0 });
    const q = onFace(s * 0.07, -0.012 * h, 0.006);
    b.add(G.sphere(1, 8, 6), EYE, { ...q, sx: 0.028 * w * e.pupil, sy: 0.035 * w * h * e.pupil, sz: 0.014, ao: 0 });
    const hl = onFace(s * 0.07 + 0.011 * w, 0.004 * h, 0.014);
    b.add(G.sphere(1, 5, 4), WHITE, { ...hl, s: 0.0095 * Math.min(1, h * 1.4) * (0.6 + 0.4 * e.pupil) });
    const br = onFace(s * 0.078, 0.07 + e.browY, 0.002);
    b.add(G.sphere(1, 8, 4), BROW, { ...br, rz: -s * e.browT + s * 0.04, sx: 0.03, sy: 0.0085, sz: 0.008, ao: 0 });
  }
  // the open smile: a "D" with teeth on top and a tongue
  const m = onFace(0, -0.088, -0.003), sm = Math.max(tiny, e.smile);
  b.add(halfDisc(1, 1, 12), MOUTH, { ...m, sx: 0.05 * sm, sy: 0.04 * sm * e.smileH, sz: 0.012, ao: 0 });
  const tt = onFace(0, -0.092, 0.002);
  b.add(G.hard(1, 1, 1), WHITE, { ...tt, sx: 0.06 * sm, sy: 0.011 * sm * Math.min(1, e.smileH * 1.4), sz: 0.006, y: tt.y + 0.002 - 0.004 * (1 - e.smileH) });
  const tg = onFace(0, -0.1 - 0.012 * e.smileH, 0.001);
  b.add(G.sphere(1, 7, 4), TONGUE, { ...tg, sx: 0.026 * sm, sy: 0.012 * sm * e.smileH, sz: 0.008 });
  // gritted teeth
  const g = onFace(0, -0.094, 0.0), gt = Math.max(tiny, e.teeth);
  b.add(G.box(1, 1, 1, 0.25), MOUTH, { ...g, sx: 0.084 * gt, sy: 0.04 * gt, sz: 0.01 });
  const g2 = onFace(0, -0.094, 0.004);
  b.add(G.hard(1, 1, 1), WHITE, { ...g2, sx: 0.074 * gt, sy: 0.03 * gt, sz: 0.008 });
  const g3 = onFace(0, -0.094, 0.009);
  b.add(G.hard(1, 1, 1), MOUTH, { ...g3, sx: 0.074 * gt, sy: 0.003 * gt, sz: 0.004 });
  for (const s of [-1, 1]) { const g4 = onFace(s * 0.019, -0.094, 0.009); b.add(G.hard(1, 1, 1), MOUTH, { ...g4, sx: 0.003 * gt, sy: 0.028 * gt, sz: 0.004 }); }
  // the "oh"
  const o = onFace(0, -0.1, 0.0), oh = Math.max(tiny, e.oh);
  b.add(G.sphere(1, 8, 6), MOUTH, { ...o, sx: 0.028 * oh, sy: 0.036 * oh, sz: 0.012 });
  const o2 = onFace(0, -0.114, 0.004);
  b.add(G.sphere(1, 6, 4), TONGUE, { ...o2, sx: 0.016 * oh, sy: 0.01 * oh, sz: 0.006 });
}

/** The head: neck, face, ears, hair and a hat, with expressions as morph targets. */
export function headGeometry(hat, paint, jersey) {
  const b = new Builder();
  b.add(G.cyl(0.056, 0.062, 0.15, 12, true), SKIN, { y: 0.045, ao: 0.35 });
  const C = BODY.headC;
  b.push({ x: C[0], y: C[1], z: C[2] });
  b.add(G.sphere(HR, 20, 13), SKIN, { sx: HSX, sy: HSY, ao: 0.16 });
  b.add(G.sphere(1, 10, 7), SKIN, { y: -0.075, z: 0.05, sx: 0.15, sy: 0.12, sz: 0.13, ao: 0.1 });   // cheeks and chin
  for (const s of [-1, 1]) {
    b.add(G.sphere(1, 8, 6), SKIN, { x: s * 0.203, y: -0.012, z: -0.008, sx: 0.026, sy: 0.05, sz: 0.04, ao: 0.1 });
    b.add(G.sphere(1, 6, 5), tint(SKIN, -0.13), { x: s * 0.222, y: -0.012, z: -0.002, sx: 0.008, sy: 0.032, sz: 0.024, ao: 0 });
    const ck = onFace(s * 0.124, -0.058, -0.004);
    b.add(G.sphere(1, 8, 5), BLUSH, { ...ck, sx: 0.04, sy: 0.026, sz: 0.012, ao: 0 });
  }
  const n = onFace(0, -0.04, -0.008);
  b.add(G.sphere(1, 8, 6), tint(SKIN, -0.07), { ...n, sx: 0.028, sy: 0.023, sz: 0.024, ao: 0 });
  // hair: a cap tilted back, a fringe and sideburns
  b.add(capGeo(0.209, PI * 0.5, 18, 7), HAIR, { rx: -0.6, ao: 0.1 });
  for (let i = -2; i <= 2; i++) { const f = onFace(i * 0.042, 0.105 - Math.abs(i) * 0.01, 0.004); b.add(G.sphere(1, 6, 4), HAIR, { ...f, sx: 0.036, sy: 0.024, sz: 0.018, rz: i * 0.15, ao: 0 }); }
  for (const s of [-1, 1]) b.add(G.sphere(1, 6, 5), HAIR, { x: s * 0.188, y: 0.0, z: 0.05, sx: 0.016, sy: 0.05, sz: 0.026, ry: s * 0.4, ao: 0 });
  (HATS[hat] ?? HATS.helmet)(b, hat === "helmet" ? paint : hat === "cap" || hat === "beanie" ? jersey : 0xffffff, paint, jersey);
  const f0 = b.count;
  face(b, EXPR.base);
  const f1 = b.count;
  b.pop();
  const geo = b.build();
  const targets = ["grit", "squint", "surprise", "blink"].map((k) => {
    const t = new Builder();
    t.push({ x: C[0], y: C[1], z: C[2] });
    face(t, EXPR[k]);
    const arr = new Float32Array(b.count * 3);
    for (let i = 0; i < (f1 - f0) * 3; i++) arr[f0 * 3 + i] = t.pos[i] - b.pos[f0 * 3 + i];
    return new THREE.Float32BufferAttribute(arr, 3);
  });
  geo.morphAttributes.position = targets;
  geo.morphTargetsRelative = true;
  return geo;
}

/** Spinning propeller blades for the propeller hat (centre at its stem). */
export function propellerGeometry() {
  const b = new Builder();
  b.add(G.sphere(0.018, 8, 6), 0xf5f3ee, { ao: 0 });
  for (const s of [-1, 1]) b.add(G.box(0.15, 0.008, 0.05, 0.004), s > 0 ? 0xffd43b : 0x3fa7e8, { x: s * 0.085, rx: s * 0.25, ao: 0 });
  return b.build();
}
export const PROP_AT = [0, 0.33, 0.0];   // in the head frame (from the neck), after the hat's tilt

// Hats, fitted over the hair. Each draws around the middle of the head.
const fitR = (y) => Math.sqrt(0.212 * 0.212 - y * y) + 0.008;
function hatDome(b, c, rimY, rise, o = {}) {
  const r = fitR(rimY);
  b.add(G.dome(1, 16, 6), c, { y: rimY, z: o.z ?? -0.008, sx: r * (o.sx ?? 1.02), sy: rise, sz: r * (o.sz ?? 1.08), ao: o.ao ?? 0.12, paint: o.paint });
  return r;
}
const HATS = {
  helmet: (b, c) => {
    b.push({ rx: -0.14 });
    const rim = 0.05, r = hatDome(b, c, rim, 0.21, { sz: 1.16, z: -0.016 });
    b.add(G.torus(1, 0.014, 4, 18), tint(c, -0.25), { y: rim + 0.004, z: -0.016, rx: PI / 2, sx: r * 1.02, sy: r * 1.16, ao: 0 });
    for (const x of [-0.07, 0, 0.07]) b.add(G.hard(0.026, 0.014, 0.2), tint(c, -0.45), { x, y: rim + 0.2 - Math.abs(x) * 0.6, z: -0.03, rx: 0.06, ao: 0 });
    b.add(halfDisc(1, 1, 16), tint(c, -0.15), { y: rim + 0.035, z: r * 1.1 - 0.01, rx: PI / 2 - 0.35, sx: 0.15, sy: 0.07, sz: 0.012, ao: 0 });
    b.pop();
    // chin straps and a buckle
    for (const s of [-1, 1]) b.add(tubeGeo("chin", [[0.19, 0.03, 0.01], [0.175, -0.07, 0.06], [0.12, -0.16, 0.1], [0.04, -0.2, 0.1]], 0.0055, 9, 3), DARK, { sx: s, ao: 0 });
    b.add(G.hard(0.03, 0.016, 0.014), DARK, { y: -0.2, z: 0.105, ao: 0 });
  },
  cap: (b, c) => {
    b.push({ rx: -0.12 });
    const rim = 0.06, r = hatDome(b, c, rim, 0.17, { paint: (x, y, z) => (Math.abs(Math.atan2(x, z)) % 0.9 < 0.03 ? tint(c, -0.2) : c) });
    b.add(halfDisc(1, 1, 16), tint(c, -0.2), { y: rim + 0.005, z: r * 1.04, rx: PI / 2 - 0.12, sx: 0.17, sy: 0.15, sz: 0.014, ao: 0 });
    b.add(G.sphere(0.022, 8, 6), tint(c, -0.2), { y: rim + 0.17, ao: 0 });
    b.add(G.sphere(1, 12, 8), WHITE, { y: rim + 0.08, z: r * 0.92, rx: -0.6, sx: 0.045, sy: 0.04, sz: 0.012, ao: 0 });
    b.add(G.sphere(1, 8, 6), c, { y: rim + 0.08, z: r * 0.92 + 0.006, rx: -0.6, sx: 0.022, sy: 0.022, sz: 0.01, ao: 0 });
    b.pop();
  },
  beanie: (b, c) => {
    b.push({ rx: -0.1 });
    const rim = 0.06, r = hatDome(b, c, rim + 0.03, 0.22, { sz: 1.06, paint: (x, y, z) => (Math.floor(Math.atan2(x, z) * 6) % 2 ? tint(c, -0.08) : c) });
    b.add(G.torus(1, 0.032, 6, 22), tint(c, 0.28), { y: rim + 0.04, z: -0.008, rx: PI / 2, sx: r * 1.02, sy: r * 1.08, ao: 0 });
    b.add(G.sphere(0.058, 10, 7), WHITE, { y: rim + 0.27, z: -0.01, ao: 0.1 });
    b.pop();
  },
  chef: (b) => {
    b.push({ rx: -0.08 });
    const rim = 0.08, r = fitR(rim);
    b.add(G.cyl(r * 1.02, r * 1.01, 0.13, 22, true), WHITE, { y: rim + 0.065, ao: 0.15 });
    b.add(G.cyl(r * 1.0, r * 1.0, 0.02, 22), WHITE, { y: rim + 0.12, ao: 0 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; b.add(G.sphere(0.09, 9, 6), WHITE, { x: Math.cos(a) * 0.1, y: rim + 0.2, z: Math.sin(a) * 0.1, ao: 0.05 }); }
    b.add(G.sphere(0.12, 12, 8), WHITE, { y: rim + 0.24, ao: 0.05 });
    b.add(G.cyl(r * 1.03, r * 1.03, 0.012, 22, true), 0xe8e4dc, { y: rim + 0.035, ao: 0 });
    b.pop();
  },
  tophat: (b) => {
    b.push({ rx: -0.1 });
    const rim = 0.1, r = fitR(rim);
    b.add(G.cyl(0.29, 0.29, 0.018, 26), 0x26262f, { y: rim + 0.008, sz: 0.92, ao: 0 });
    b.add(G.torus(0.285, 0.012, 5, 26), 0x26262f, { y: rim + 0.016, rx: PI / 2, sy: 0.92, ao: 0 });
    b.add(G.cyl(0.165, r * 0.95, 0.27, 22), 0x26262f, { y: rim + 0.15, sz: 0.94, ao: 0.1 });
    b.add(G.cyl(0.172, 0.177, 0.05, 22, true), 0xe8483f, { y: rim + 0.045, sz: 0.94, ao: 0 });
    b.add(G.box(0.04, 0.05, 0.016, 0.006), 0xf2c14e, { y: rim + 0.045, z: 0.165, ao: 0 });
    b.pop();
  },
  viking: (b) => {
    b.push({ rx: -0.08 });
    const rim = 0.06, r = hatDome(b, 0xaab2c2, rim, 0.18);
    b.add(G.torus(1, 0.024, 5, 20), 0xe9b949, { y: rim + 0.01, z: -0.008, rx: PI / 2, sx: r * 1.03, sy: r * 1.1, ao: 0 });
    b.add(G.box(0.03, 0.17, 0.02, 0.01), 0xe9b949, { y: rim + 0.11, z: r * 0.92, rx: -0.55, ao: 0 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; b.add(G.sphere(0.011, 6, 4), 0xfff1c0, { x: Math.sin(a) * r * 1.05, y: rim + 0.01, z: Math.cos(a) * r * 1.12 - 0.008, ao: 0 }); }
    b.add(G.box(0.03, 0.085, 0.022, 0.008), 0xaab2c2, { y: rim - 0.03, z: r * 1.02, rx: 0.1, ao: 0 });   // nose guard
    // horns out to the sides, curving up at the tips
    for (const s of [-1, 1]) b.add(tubeGeo("horn2", [[0.16, 0.1, 0], [0.26, 0.12, 0.01], [0.34, 0.17, 0.03], [0.38, 0.26, 0.05]], 0.034, 10, 7), 0xfff6ea, { sx: s, ao: 0.1 });
    for (const s of [-1, 1]) b.add(G.cone(0.034, 0.075, 8), 0xfff6ea, { x: s * 0.395, y: 0.296, z: 0.057, rz: -s * 0.42, ao: 0 });
    b.pop();
  },
  propeller: (b) => {
    const cols = [0xe8483f, 0xffd43b, 0x3fa7e8, 0x3ecf8e];
    b.push({ rx: -0.1 });
    const rim = 0.06;
    hatDome(b, 0xe8483f, rim, 0.18, { paint: (x, y, z) => cols[Math.floor((Math.atan2(x, z) / PI + 1) * 2) % 4] });
    b.add(halfDisc(1, 1, 14), 0x3fa7e8, { y: rim + 0.005, z: fitR(rim) * 1.04, rx: PI / 2 - 0.12, sx: 0.14, sy: 0.1, sz: 0.012, ao: 0 });
    b.add(G.cyl(0.01, 0.012, 0.09, 8), 0xf5f3ee, { y: rim + 0.21, ao: 0 });
    b.pop();
  },
  pirate: (b) => {
    b.push({ rx: -0.1 });
    const rim = 0.07;
    hatDome(b, 0x26262f, rim, 0.17);
    const tri = [[-0.34, 0], [0.34, 0], [0.22, 0.12], [0, 0.17], [-0.22, 0.12]];
    b.add(slabGeo("tricorn", tri, 0.03, 0.01), 0x26262f, { y: rim + 0.02, z: 0.12, rx: -0.35, ao: 0 });
    b.add(slabGeo("tricorn", tri, 0.03, 0.01), 0x26262f, { y: rim + 0.02, z: -0.12, rx: 0.35, ry: PI, ao: 0 });
    for (const s of [-1, 1]) b.add(slabGeo("tricorn2", [[-0.22, 0], [0.22, 0], [0.12, 0.13], [-0.12, 0.13]], 0.03, 0.01), 0x26262f, { x: s * 0.16, y: rim + 0.02, rx: -0.3, ry: s * PI / 2, ao: 0 });
    b.add(tubeGeo("trim", [[-0.32, 0.005, 0], [-0.15, 0.1, 0.013], [0, 0.155, 0.013], [0.15, 0.1, 0.013], [0.32, 0.005, 0]], 0.007, 16, 4), 0xe9b949, { y: rim + 0.02, z: 0.125, rx: -0.35, ao: 0 });
    b.add(G.sphere(0.034, 10, 8), WHITE, { y: rim + 0.1, z: 0.16, sz: 0.4, ao: 0 });
    for (const s of [-1, 1]) b.add(G.sphere(0.008, 6, 4), 0x26262f, { x: s * 0.012, y: rim + 0.105, z: 0.172, ao: 0 });
    for (const s of [-1, 1]) b.add(G.box(0.07, 0.012, 0.008, 0.004), WHITE, { y: rim + 0.06, z: 0.172, rz: s * 0.6, ao: 0 });
    b.pop();
  },
  crown: (b) => {
    b.push({ rx: -0.06 });
    const rim = 0.11, r = fitR(rim);
    b.add(G.dome(1, 14, 6), 0x9b2d4a, { y: rim, sx: r * 0.98, sy: 0.12, sz: r * 0.98, ao: 0.1 });
    b.add(G.cyl(r * 1.06, r * 1.0, 0.09, 20, true), 0xf2c14e, { y: rim + 0.045, ao: 0 });
    b.add(G.torus(r * 1.0, 0.012, 4, 20), 0xf7d77a, { y: rim, rx: PI / 2, ao: 0 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2, cx = Math.sin(a) * r * 1.05, cz = Math.cos(a) * r * 1.05;
      b.add(G.cone(0.04, 0.09, 4), 0xf2c14e, { x: cx, y: rim + 0.13, z: cz, ry: a, ao: 0 });
      b.add(G.sphere(0.014, 6, 4), 0xf7d77a, { x: Math.sin(a) * r * 1.03, y: rim + 0.18, z: Math.cos(a) * r * 1.03, ao: 0 });
      b.add(G.sphere(0.017, 6, 4), i % 2 ? 0xe8483f : 0x3fa7e8, { x: Math.sin(a) * r * 1.08, y: rim + 0.045, z: Math.cos(a) * r * 1.08, sz: 0.6, ry: a, ao: 0 });
    }
    b.add(G.sphere(0.024, 8, 6), 0xf2c14e, { y: rim + 0.13, ao: 0 });
    b.pop();
  },
};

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
