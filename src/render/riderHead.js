// The courier's head, drawn like a character of an animated film: a soft skull with cheeks, round eyes
// with lids that open and close, brows, lips and teeth, eight ways to wear the hair, and all the hats.
// The face is made once per expression; the mesh blends between them.
import * as THREE from "three";
import { Builder, G, KIND as K, tint, mix } from "./builder.js";
import { capGeo, tubeGeo, slabGeo, strand, kc } from "./riderKit.js";
import { SKINS, HAIR_COLS, EYES } from "../data/bikes.js";

const PI = Math.PI, WHITE = 0xfbfaf6, DARK = 0x33343f;
const HR = 0.2, HSX = 1.04, HSY = 0.99;
export const HEAD_C = [0, 0.215, 0.03]; // middle of the head, from the neck
const sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/** From a direction (unit length) to the skin there; lift: metres above it. */
function skull(x, y, z, lift = 0, out = new THREE.Vector3()) {
  const lo = sm(-y * 1.15), f = z > 0 ? 1 : 0, g = (ax, ay, w) => f * Math.exp(-((Math.abs(x) - ax) ** 2 + (y - ay) ** 2) / (w * w));
  let bump = 0.012 * g(0.5, -0.36, 0.3) - 0.014 * g(0.36, 0.02, 0.21) + 0.006 * g(0, -0.5, 0.25) + 0.006 * g(0, -0.86, 0.2);
  bump += lift;
  return out.set(x * HR * HSX * (1 - 0.17 * lo), y * HR * HSY, z * HR + 0.014 * lo * f * z).addScaledVector(_d.set(x, y, z), bump);
}
/** A place on the face (x, y in metres, seen from the front) and the turn that faces outwards there. */
function onFace(x, y, lift = 0) {
  const at = (px, py, o) => { const X = px / (HR * HSX), Y = py / (HR * HSY); return skull(X, Y, Math.sqrt(Math.max(0.02, 1 - X * X - Y * Y)), 0, o); };
  const p = at(x, y, new THREE.Vector3()), e = 0.004;
  at(x + e, y, _a); at(x - e, y, _b); _a.sub(_b); at(x, y + e, _b); at(x, y - e, _c); _b.sub(_c); const n = _a.cross(_b).normalize();
  return { x: p.x + n.x * lift, y: p.y + n.y * lift, z: p.z + n.z * lift, ry: Math.atan2(n.x, n.z), rx: -Math.asin(n.y) };
}
const vec = (o) => new THREE.Vector3(o.x, o.y, o.z);
/** A sphere pulled into shape: fn(x, y, z) → Vector3. */
function shaped(ws, hs, fn, key) {
  const make = () => { const g = new THREE.SphereGeometry(1, ws, hs), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.copy(fn(p.getX(i), p.getY(i), p.getZ(i))); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    // the seam (left ear) and the poles get one common normal
    const n = g.attributes.normal; for (let j = 0; j <= hs; j++) { const a = j * (ws + 1), b = a + ws, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    g.computeBoundingBox(); return g; };
  return key ? kc(key, make) : make();
}

// ------------------------------------------------------------------ the face
// lid: how far up the upper lid sits (radians above the middle of the eye), low: the lower lid; tilt: the
// outer corner of the lid up or down; browY/T/C: height, tilt, bend; w: width of the mouth; cu: corners up;
// up/dn: how far the lips part; te: teeth; oo: round mouth; gx: where the eyes look; pu: size of the pupils.
const REST = { lid: 0.62, low: -0.86, tilt: 0, browY: 0, browT: 0.05, browC: 1, w: 0.056, cu: 0.022, up: 0.002, dn: 0.024, te: 0.011, gx: 0, gy: 0, pu: 1, ch: 0 };
export const EXPR = {
  base: REST,
  grit: { ...REST, lid: 0.8, low: -0.5, tilt: -0.22, browY: 0.004, browT: 0.5, browC: 0.5, w: 0.053, cu: -0.006, up: 0.013, dn: 0.017, te: 0.035, pu: 0.72 },
  squint: { ...REST, lid: 0.12, low: -0.28, tilt: -0.1, browY: -0.017, browT: 0.3, browC: 0.35, w: 0.046, cu: 0.013, up: 0.001, dn: 0.009, te: 0.008 },
  surprise: { ...REST, lid: 1.05, low: -1.02, browY: 0.03, browT: -0.12, browC: 1.4, w: 0.026, cu: -0.01, up: 0.022, dn: 0.034, te: 0.007, pu: 0.68 },
  blink: { ...REST, lid: -0.62, low: -0.66, browY: -0.004 },
  joy: { ...REST, lid: 0.5, low: -0.2, browY: 0.016, browT: -0.05, browC: 1.35, w: 0.07, cu: 0.032, up: 0.005, dn: 0.045, te: 0.015, ch: 1 },
  left: { ...REST, gx: 0.42 },
  right: { ...REST, gx: -0.42 },
};
const TARGETS = ["grit", "squint", "surprise", "blink", "joy", "left", "right"];
export const FACE = Object.fromEntries(TARGETS.map((k, i) => [k, i]));

const ER = 0.0545; // size of the eyes
/** A strip of skin-tight patches between two curves over the face (inside of the mouth, teeth, tongue). */
function strip(top, bot, lift, n = 16, m = 4) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, a = top(u), b = Math.min(a, bot(u)); for (let j = 0; j <= m; j++) { pos.push(u, a + (b - a) * (j / m), 0); if (i < n && j < m) { const p = i * (m + 1) + j; idx.push(p, p + 1, p + m + 2, p, p + m + 2, p + m + 1); } } }
  return { pos, idx, lift };
}
function sheet(b, s, w, col, k) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(s.pos.length); 
  for (let i = 0; i < s.pos.length; i += 3) { const p = onFace(s.pos[i] * w, s.pos[i + 1], s.lift); pos[i] = p.x; pos[i + 1] = p.y; pos[i + 2] = p.z; }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(s.idx); g.computeVertexNormals(); g.computeBoundingBox();
  b.add(g, col, { ao: 0, k });
}
/** Eyes, brows and mouth for one expression. Same parts in the same order every time. */
function face(b, e, o) {
  const { skin, hair, eye, lashes } = o, lidCol = tint(mix(skin, 0xc06a5a, 0.12), -0.03), line = mix(tint(skin, -0.72), 0x2a1a18, 0.6), brow = tint(hair, -0.18);
  for (const s of [-1, 1]) {
    b.push({ x: s * 0.0725, y: 0.002, z: 0.143, ry: s * 0.16, sx: 0.98, sy: 1.12, sz: 0.86 });
    b.add(G.sphere(ER, 22, 16), WHITE, { ao: 0, k: K.eye, paint: (x, y) => mix(0xfdfbf6, 0xb9b4c4, sm((y / ER - 0.35) * 1.6)) });
    const yaw = -s * 0.1 + e.gx, pit = -e.gy + 0.02, iris = (g, c, sz, lift, extra) => b.add(g, c, { ry: yaw, rx: PI / 2 + pit, s: lift, sx: sz, sz, ao: 0, k: K.eye, ...extra });
    iris(capGeo(ER, 0.56, 26, 6), eye, 1, 1.012, { paint: (x, y, z) => { const r = Math.hypot(x, z) / (ER * 0.53); return r > 0.86 ? tint(eye, -0.6) : mix(tint(eye, 0.28), tint(eye, -0.25), sm(r)); } });
    iris(capGeo(ER, 0.3, 20, 4), 0x14101a, e.pu, 1.022);
    for (const [hx, hy, r] of [[0.017, 0.021, 0.0088], [-0.015, -0.014, 0.0045]]) { const v = new THREE.Vector3(hx + Math.sin(yaw) * ER * 0.7, hy - pit * ER, 0); v.z = Math.sqrt(Math.max(0, (ER * 1.02) ** 2 - v.x * v.x - v.y * v.y)); b.add(G.sphere(r, 9, 7), 0xffffff, { x: v.x, y: v.y, z: v.z, ao: 0, k: K.eye }); }
    // the lids: two half shells that turn over the eye
    const lid = (a, r, up) => ({ rx: up ? -a : PI - a, rz: up ? s * e.tilt : -s * e.tilt * 0.3, s: r, ao: 0 });
    b.add(capGeo(ER, PI / 2, 22, 9), lidCol, { ...lid(e.lid, 1.075, true), k: K.skin });
    b.add(G.torus(ER * 1.08, lashes ? 0.0052 : 0.0034, 6, 24, PI), line, { rx: PI / 2 - e.lid, rz: s * e.tilt, ao: 0 });
    b.add(capGeo(ER, PI / 2, 22, 9), lidCol, { ...lid(e.low, 1.06, false), k: K.skin });
    if (lashes) for (let i = 0; i < 4; i++) { const a = 0.32 + i * 0.27, r = ER * 1.08, up = 0.45 + i * 0.05; b.push({ rx: -e.lid, rz: s * e.tilt }); b.rod([s * Math.cos(a) * r, 0, Math.sin(a) * r], [s * Math.cos(a) * (r + 0.017), 0.011 * up * 2, Math.sin(a) * (r + 0.013)], 0.0024, line, { seg: 5, taper: 0.3 }); b.pop(); }
    b.pop();
    // brow: a soft stroke of hair
    const pts = []; for (let i = 0; i <= 4; i++) { const u = i / 4, dx = 0.034 + u * 0.075, v = (u - 0.45) * 0.075; pts.push(vec(onFace(s * dx, 0.079 + e.browY + v * Math.sin(e.browT) + (0.0145 * e.browC) * (1 - (2 * u - 0.9) ** 2), 0.007))); }
    b.add(strand(pts, (t) => 0.0098 * sm(t * 5 + 0.35) * (1 - t * 0.62), (t) => 0.0075 * (1 - t * 0.6), { seg: 10, rs: 7 }), brow, { ao: 0, k: K.hair });
  }
  // mouth: lips round an opening that can smile, grit its teeth or gasp
  const y0 = -0.098, top = (u) => y0 + e.cu * u * u + e.up * (1 - u * u), bot = (u) => y0 + e.cu * u * u - e.dn * (1 - u * u) ** 0.8, lip = mix(tint(skin, -0.16), 0xc2484c, 0.42);
  sheet(b, strip(top, bot, 0.0012), e.w, 0x6a2028);
  sheet(b, strip((u) => Math.max(bot(u), y0 + e.cu * u * u - e.dn * 0.45), (u) => bot(u), 0.002, 12, 2), e.w * 0.62, 0xe8747a, K.eye);
  sheet(b, strip(top, (u) => Math.max(bot(u), top(u) - e.te), 0.0028, 16, 2), e.w * 0.95, 0xfffdf6, K.eye);
  sheet(b, strip((u) => (e.te > 0.03 ? (top(u) + bot(u)) / 2 + 0.001 : top(u) + 0.0), (u) => (e.te > 0.03 ? (top(u) + bot(u)) / 2 - 0.001 : top(u) - 0.0002), 0.0034, 12, 1), e.w * 0.9, 0x8a5a58);
  const ring = []; for (let i = 0; i <= 12; i++) { const u = (i / 12) * 2 - 1; ring.push(vec(onFace(u * e.w, top(u), 0.002))); } for (let i = 11; i >= 1; i--) { const u = (i / 12) * 2 - 1; ring.push(vec(onFace(u * e.w, bot(u), 0.002))); }
  b.add(strand(ring, (t) => (t > 0.55 && t < 0.98 ? 0.0052 : 0.0038), 0.0036, { seg: 46, rs: 6, closed: true }), lip, { ao: 0, k: K.skin });
  // little folds at the corners of the smile
  for (const s of [-1, 1]) { const c = [0.004, 0.0, -0.004].map((d, i) => vec(onFace(s * (e.w + 0.005 + (i === 1 ? 0.0025 : 0)), y0 + e.cu + d * 2.2, 0.001))); b.add(strand(c, 0.0021, 0.0016, { seg: 5, rs: 5 }), tint(skin, -0.2), { ao: 0, k: K.skin }); }
}

/**
 * The head: neck, face, ears, hair and a hat, with expressions as morph targets.
 * look: the courier's look (hat, skin, eyes, face, hair, hairCol); paint, jersey: colours.
 */
export function headGeometry(look, paint, jersey) {
  const b = new Builder(), skin = SKINS[look.skin].hex, hair = HAIR_COLS[look.hairCol].hex, eye = EYES[look.eyes].hex, hat = look.hat, bare = hat === "none";
  const rosy = mix(skin, 0xe8604e, 0.32), nose = mix(skin, 0xe07060, 0.18);
  b.add(G.lathe("neck", [[0.062, -0.04], [0.054, 0.02], [0.053, 0.08], [0.07, 0.13], [0, 0.13]], 18), skin, { ao: 0.3, k: K.skin });
  b.push({ x: HEAD_C[0], y: HEAD_C[1], z: HEAD_C[2] });
  const cheek = (x, y) => Math.exp(-((Math.abs(x) - 0.112) ** 2 / 0.0016 + (y + 0.055) ** 2 / 0.0010));
  b.add(shaped(56, 40, (x, y, z) => skull(x, y, z).clone(), "skull"), skin, { ao: 0.1, k: K.skin, paint: (x, y, z) => mix(skin, rosy, z > 0 ? cheek(x, y) * 0.62 : 0) });
  for (const s of [-1, 1]) { // ears with a fold inside
    b.push({ x: s * 0.2, y: -0.012, z: -0.012, ry: s * 0.5, rz: -s * 0.08 });
    b.add(G.sphere(1, 14, 10), skin, { sx: 0.022, sy: 0.05, sz: 0.036, ao: 0, k: K.skin }); b.add(G.torus(0.036, 0.0095, 7, 18, PI * 1.35), skin, { x: s * 0.013, y: 0.004, ry: PI / 2, rz: -0.6, sx: 0.8, sy: 1.12, ao: 0, k: K.skin });
    b.add(G.sphere(1, 10, 7), rosy, { x: s * 0.018, y: -0.002, sx: 0.006, sy: 0.026, sz: 0.018, ao: 0, k: K.skin }); b.add(G.sphere(1, 9, 7), skin, { x: s * 0.006, y: -0.044, z: 0.006, sx: 0.015, sy: 0.017, sz: 0.017, ao: 0, k: K.skin });
    b.pop();
  }
  // nose: a little bridge, a round tip, two wings
  b.add(strand([[0, 0.03, 0.194], [0, -0.004, 0.2], [0, -0.034, 0.216]], (t) => 0.012 + t * 0.008, (t) => 0.008 + t * 0.014, { seg: 8, rs: 10 }), skin, { ao: 0, k: K.skin });
  b.add(G.sphere(1, 16, 12), nose, { y: -0.041, z: 0.221, sx: 0.0265, sy: 0.0235, sz: 0.026, ao: 0, k: K.skin });
  for (const s of [-1, 1]) { b.add(G.sphere(1, 10, 8), nose, { x: s * 0.0215, y: -0.046, z: 0.208, sx: 0.0145, sy: 0.0135, sz: 0.017, ao: 0, k: K.skin }); b.add(G.sphere(1, 6, 5), tint(skin, -0.5), { x: s * 0.0125, y: -0.0585, z: 0.219, sx: 0.0052, sy: 0.003, sz: 0.0055, ao: 0 }); }
  if (look.face === "freckles") for (let i = 0; i < 17; i++) { const s = i % 2 ? 1 : -1, x = i === 16 ? 0.004 : s * (0.034 + ((i * 37) % 11) * 0.0088), y = i === 16 ? -0.024 : -0.036 - ((i * 53) % 13) * 0.0032; const p = onFace(x, y, 0.0002); b.add(G.sphere(1, 6, 4), tint(mix(skin, 0xa04a20, 0.4), -0.1), { ...p, sx: 0.0036 + (i % 3) * 0.0008, sy: 0.0034 + (i % 3) * 0.0007, sz: 0.0012, ao: 0, k: K.skin }); }
  HAIR[look.hair]?.(b, hair, bare, skin, paint);
  if (look.face === "glasses") spectacles(b, tint(paint, -0.35));
  if (look.face === "moustache" || look.face === "beard") for (const s of [-1, 1]) { const f = (x, y, l) => vec(onFace(s * x, y, l)); b.add(strand([f(0.002, -0.072, 0.012), f(0.026, -0.076, 0.016), f(0.05, -0.086, 0.011), f(0.074, look.face === "beard" ? -0.104 : -0.082, 0.007)], (t) => 0.0145 * sm(t * 6 + 0.5) * (1 - t * 0.75), (t) => 0.011 * (1 - t * 0.6), { seg: 12, rs: 8 }), tint(hair, -0.08), { ao: 0, k: K.hair }); }
  if (look.face === "beard") {
    // a full beard: a shell along the jaw, open round the mouth, with locks at the chin
    b.add(shaped(48, 34, (x, y, z) => { const ang = Math.abs(Math.atan2(x, z)), px = x * HR, py = y * HR, mouth = Math.hypot(px / 0.068, (py + 0.094) / 0.036), line = -0.18 - 0.22 * sm(1 - Math.abs(ang - 0.75) / 0.6) + 0.35 * sm((ang - 1.0) / 0.5), in1 = sm((line - y) / 0.12) * sm((2.0 - ang) / 0.25) * (z > 0 ? sm((mouth - 1) / 0.35) : 1); return skull(x, y, z, -0.012 + in1 * 0.03).clone(); }), hair, { ao: 0.1, k: K.hair });
    for (let i = -3; i <= 3; i++) b.add(strand([vec(onFace(i * 0.024, -0.148, 0.004)), vec(onFace(i * 0.022, -0.168, 0.016)), new THREE.Vector3(i * 0.014, -0.222 + Math.abs(i) * 0.008, 0.115 - Math.abs(i) * 0.006)], (t) => 0.02 * (1 - t * 0.75), (t) => 0.014 * (1 - t * 0.7), { seg: 8, rs: 7 }), i % 2 ? tint(hair, 0.06) : hair, { ao: 0, k: K.hair });
  }
  if (!bare) (HATS[hat] ?? HATS.helmet)(b, hat === "helmet" ? paint : hat === "cap" || hat === "beanie" ? jersey : 0xffffff, paint, jersey);
  const f0 = b.count, o = { skin, hair, eye, lashes: look.face === "lashes" };
  face(b, EXPR.base, o);
  const n = b.count - f0;
  b.pop();
  const geo = b.build(), pos = [], nor = [];
  for (const k of TARGETS) {
    const t = new Builder(); t.push({ x: HEAD_C[0], y: HEAD_C[1], z: HEAD_C[2] }); face(t, EXPR[k], o);
    const p = new Float32Array(b.count * 3), q = new Float32Array(b.count * 3);
    for (let i = 0; i < n * 3; i++) { p[f0 * 3 + i] = t.pos[i] - b.pos[f0 * 3 + i]; q[f0 * 3 + i] = t.nor[i] - b.nor[f0 * 3 + i]; }
    pos.push(new THREE.Float32BufferAttribute(p, 3)); nor.push(new THREE.Float32BufferAttribute(q, 3));
  }
  geo.morphAttributes.position = pos; geo.morphAttributes.normal = nor;
  geo.morphTargetsRelative = true;
  return geo;
}
function spectacles(b, c) {
  for (const s of [-1, 1]) {
    b.add(G.torus(0.058, 0.0058, 7, 30), c, { x: s * 0.0715, y: 0.0, z: 0.206, ry: s * 0.2, ao: 0, k: K.rubber });
    b.add(tubeGeo("temple", [[0.127, 0.006, 0.193], [0.196, 0.012, 0.12], [0.214, 0.014, 0.02], [0.212, 0.0, -0.03]], 0.0045, 14, 5), c, { sx: s, ao: 0, k: K.rubber });
  }
  b.add(tubeGeo("bridge", [[-0.017, 0.006, 0.217], [0, 0.014, 0.226], [0.017, 0.006, 0.217]], 0.0048, 8, 5), c, { ao: 0, k: K.rubber });
}

// ------------------------------------------------------------------ hair
/** Where the hair begins, going round the head from the forehead (0) to the neck (PI): height, -1 to 1. */
const LINE = [[0, 0.56], [0.5, 0.55], [0.85, 0.46], [1.12, 0.3], [1.32, -0.02], [1.5, -0.12], [1.7, 0.16], [1.95, -0.1], [2.4, -0.5], [PI, -0.6]];
function hairline(a) { a = Math.abs(a); for (let i = 1; i < LINE.length; i++) if (a <= LINE[i][0]) { const [a0, y0] = LINE[i - 1], [a1, y1] = LINE[i]; return y0 + (y1 - y0) * sm((a - a0) / (a1 - a0)); } return -0.6; }
/** The hair close to the head. thick: metres; drop: how much lower it reaches; wave(a, y): extra. */
function shell(b, col, thick, { drop = 0, soft = 0.16, wave = null, front = 0 } = {}) {
  b.add(shaped(56, 36, (x, y, z) => { const a = Math.atan2(x, z), ln = hairline(a) - drop * sm((Math.abs(a) - 0.9) / 0.6) + front * sm(1 - Math.abs(a)), in1 = sm((y - ln) / soft); return skull(x, y, z, -0.012 + in1 * (thick + 0.012 + (wave ? wave(a, y) : 0))).clone(); }), col, { ao: 0.12, k: K.hair });
}
/** A point near the scalp: a = round the head from the front, y = height (-1..1), lift in metres. */
const at = (a, y, lift) => { const c = Math.sqrt(Math.max(0, 1 - y * y)); return skull(Math.sin(a) * c, y, Math.cos(a) * c, lift); };
/** A lock of hair over the scalp through [angle, height, lift] points; may leave the head: [x, y, z] vectors. */
const lock = (b, col, pts, w, h = w * 0.55, o = {}) => b.add(strand(pts.map((p) => (p.isVector3 ? p : at(p[0], p[1], p[2]))), (t) => w * sm(t * 4 + 0.25) * (1 - sm((t - (o.blunt ?? 0.35)) / (1 - (o.blunt ?? 0.35))) * 0.86), (t) => h * sm(t * 4 + 0.35) * (1 - sm((t - 0.45) / 0.55) * 0.85), { seg: o.seg ?? 12, rs: 7 }), col, { ao: 0, k: K.hair, id: o.id ?? 0, sway: o.sway });
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const tie = (b, p, r, c, o = {}) => b.add(G.torus(r, r * 0.42, 7, 16), c, { x: p[0], y: p[1], z: p[2], ao: 0, k: K.cloth, ...o });
/** A swept fringe: locks from a parting over the forehead. side: 1 to the left. */
function fringe(b, col, bare, side = 1, len = 0.5) {
  const n = 8;
  for (let i = 0; i < n; i++) { const u = i / (n - 1), a0 = side * (-0.62 + u * 0.42), a1 = side * (-0.72 + u * 1.75), up = bare ? 1 : 0.32, yS = bare ? 0.92 - u * 0.04 : 0.5, yE = len - Math.sin(u * PI) * 0.07 + (u > 0.8 ? -0.12 : 0);
    lock(b, i % 3 === 1 ? tint(col, 0.1) : i % 3 === 2 ? tint(col, -0.08) : col, [[a0, yS, 0.012 * up], [a0 + (a1 - a0) * 0.35, yS * 0.55 + yE * 0.45 + 0.09 * up, 0.036 * up + 0.006], [a0 + (a1 - a0) * 0.75, yE + 0.07, 0.026 * up + 0.007], [a1, yE - 0.05, 0.008]], 0.034, 0.016, { id: i }); }
}
const HAIR = {
  short(b, c, bare) {
    shell(b, c, bare ? 0.018 : 0.006, { wave: bare ? (a, y) => Math.max(0, y) * 0.01 : null });
    if (bare) for (let i = 0; i < 9; i++) { const u = i / 8, a = -0.9 + u * 1.8; lock(b, i % 2 ? tint(c, 0.08) : tint(c, -0.05), [[a * 1.8 + PI, 0.86, 0.016], [a * 0.7 - 0.2, 0.97, 0.034], [a * 0.8 + 0.1, 0.86, 0.036], [a * 1.0 + 0.25, 0.72, 0.018]], 0.034, 0.015, { id: i }); }
    fringe(b, c, bare);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lock(b, i % 2 ? c : tint(c, -0.1), [[s * (1.25 + i * 0.36), 0.3, 0.01], [s * (1.27 + i * 0.36), 0.0, 0.015], [s * (1.3 + i * 0.36), i === 0 ? -0.22 : i === 1 ? -0.02 : -0.5, 0.004]], i === 0 ? 0.018 : 0.03, 0.011, { id: i });
  },
  curly(b, c, bare) {
    shell(b, c, bare ? 0.03 : 0.008, { drop: 0.1 });
    for (let i = 0; i < 150; i++) { const y = 1 - (i + 0.5) / 75, a = i * 2.39996; if (y < -0.62) break; const w = Math.atan2(Math.sin(a), Math.cos(a)), ln = hairline(w); if (y < ln - 0.02 - (Math.abs(w) > 1.6 ? 0.12 : 0)) continue; if (!bare && y > 0.36) continue;
      const lift = bare ? 0.034 + sm(y) * 0.02 : 0.014, p = at(w, y, lift); b.add(G.lump(i % 6, 2, 0.13), i % 3 === 0 ? tint(c, 0.12) : i % 3 === 1 ? tint(c, -0.1) : c, { x: p.x, y: p.y, z: p.z, s: (bare ? 0.041 : 0.026) + ((i * 7) % 5) * 0.0018, rx: i, ry: i * 2, ao: 0.15, k: K.hair, id: i }); }
  },
  bob(b, c, bare) {
    shell(b, c, bare ? 0.022 : 0.007, { drop: 0.2 });
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = s * (1.0 + i * 0.3), l = bare ? 1 : 0.55, yT = bare ? 0.7 : 0.32; lock(b, i % 3 ? (i % 3 === 1 ? tint(c, 0.07) : c) : tint(c, -0.08), [[a, yT, 0.012], [a * 1.01, 0.2, 0.026 * l + 0.004], [a * 1.0, -0.42, 0.034 * l + 0.012], [a * 0.97, -0.86, 0.02 + (i < 2 ? 0.03 : 0.035)]], 0.05, 0.02, { id: i, blunt: 0.66 }); }
    for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; lock(b, i % 2 ? tint(c, 0.08) : c, [[u * 0.9, bare ? 0.93 : 0.5, 0.012], [u * 1.35, 0.72, bare ? 0.036 : 0.012], [u * 1.75, 0.4, 0.016]], 0.036, 0.015, { id: i }); }
  },
  long(b, c, bare) {
    shell(b, c, bare ? 0.022 : 0.007, { drop: 0.15 });
    fringe(b, c, bare, 1, 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = s * (1.05 + i * 0.34), k = i / 6, x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.19; lock(b, i % 3 ? (i % 3 === 1 ? tint(c, 0.08) : c) : tint(c, -0.08), [[a, bare ? 0.7 : 0.3, 0.012], [a, 0.05, 0.026], v3(x * 1.16, -0.16, z * 1.12 - 0.02), v3(x * (1.1 + 0.1 * Math.sin(i * 2)), -0.28 - k * 0.03, z * 0.95 - 0.055), v3(x * 0.95, -0.37 - k * 0.05, z * 0.8 - 0.075)], 0.052, 0.024, { seg: 16, blunt: 0.72, id: i, sway: (px, y) => Math.max(0, -y - 0.12) * 0.09 }); }
  },
  tail(b, c, bare, skin, paint) {
    shell(b, c, bare ? 0.015 : 0.006); fringe(b, c, bare, -1, 0.52);
    const y = bare ? 0.12 : -0.05, z = -0.23; tie(b, [0, y, z], 0.03, paint, { rx: 0.35 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, r = 0.03, x = Math.cos(a), yy = Math.sin(a); lock(b, i % 3 ? (i % 3 === 1 ? tint(c, 0.08) : c) : tint(c, -0.09), [v3(x * 0.012, y + yy * 0.012, z), v3(x * r * 1.7, y + 0.03 + yy * r, z - 0.07), v3(x * r * 1.9, y - 0.08 + yy * r, z - 0.12), v3(x * r * 1.4, y - 0.2, z - 0.1 + yy * 0.02), v3(x * r * 0.5 + 0.01, y - 0.3 - (i % 3) * 0.015, z - 0.055)], 0.03, 0.022, { seg: 16, id: i, sway: (px, py) => Math.max(0, y - py) * 0.12 }); }
    if (bare) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lock(b, i % 2 ? c : tint(c, 0.07), [[s * (0.95 + i * 0.4), 0.42 - i * 0.1, 0.008], [s * (1.5 + i * 0.35), 0.4, 0.016], [s * (2.3 + i * 0.2), 0.45, 0.014], v3(0, y, z + 0.015)], 0.036, 0.011, { id: i });
  },
  bun(b, c, bare, skin, paint) {
    shell(b, c, bare ? 0.015 : 0.006); fringe(b, c, bare, 1, 0.52);
    const p = bare ? [0, 0.235, -0.085] : [0, -0.1, -0.225], r = bare ? 0.082 : 0.062;
    b.add(G.sphere(r, 18, 13), c, { x: p[0], y: p[1], z: p[2], ao: 0.1, k: K.hair });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2, q = (t, k) => v3(p[0] + Math.cos(a + t) * r * k, p[1] + (t - 0.8) * r * 0.75, p[2] + Math.sin(a + t) * r * k); lock(b, i % 2 ? tint(c, 0.1) : tint(c, -0.07), [q(0, 0.75), q(0.7, 1.03), q(1.5, 0.95), q(2.2, 0.4)], r * 0.36, r * 0.2, { id: i }); }
    if (bare) { tie(b, [0, 0.178, -0.066], 0.052, paint, { rx: PI / 2 - 0.35 }); for (const s of [-1, 1]) lock(b, tint(c, 0.05), [[s * 1.12, 0.4, 0.008], [s * 1.18, 0.05, 0.02], [s * 1.16, -0.28, 0.022], [s * 1.1, -0.42, 0.012]], 0.012, 0.008); }
  },
  braids(b, c, bare, skin, paint) {
    shell(b, c, bare ? 0.016 : 0.006, { drop: 0.1 });
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) lock(b, i % 2 ? tint(c, 0.08) : c, [[s * 0.04, (bare ? 0.98 : 0.45) - i * 0.02, 0.01], [s * (0.5 + i * 0.25), bare ? 0.82 : 0.42, 0.018 + (bare ? 0.012 : 0)], [s * (0.95 + i * 0.22), 0.34, 0.016], [s * (1.55 + i * 0.12), -0.12, 0.016]], 0.036, 0.013, { id: i });
      for (let i = 0; i < 8; i++) { const y = -0.05 - i * 0.034, r = 0.03 - i * 0.0013; for (const q of [-1, 1]) b.add(G.sphere(1, 11, 8), i % 2 ? tint(c, 0.07) : c, { x: s * (0.196 - i * 0.003) + q * 0.012, y: y + q * 0.008, z: 0.012 + i * 0.004 + q * (i % 2 ? 0.01 : -0.01), sx: r * 0.8, sy: r * 0.86, sz: r * 0.85, rz: q * 0.6, ao: 0.1, k: K.hair, id: i, sway: () => 0.004 * i }); }
      tie(b, [s * 0.172, -0.318, 0.044], 0.018, paint, { rx: PI / 2 }); lock(b, c, [v3(s * 0.172, -0.31, 0.044), v3(s * 0.172, -0.345, 0.046), v3(s * 0.168, -0.38, 0.05)], 0.022, 0.018, { seg: 6 }); }
  },
  buzz(b, c, bare, skin) { shell(b, mix(skin, c, 0.72), 0.005, { soft: 0.1 }); },
};

// ------------------------------------------------------------------ hats, fitted over the hair
const fitR = (y) => Math.sqrt(0.216 * 0.216 - y * y) + 0.008;
function hatDome(b, c, rimY, rise, o = {}) {
  const r = fitR(rimY);
  b.add(G.dome(1, 28, 12), c, { y: rimY, z: o.z ?? -0.008, sx: r * (o.sx ?? 1.02), sy: rise, sz: r * (o.sz ?? 1.08), ao: o.ao ?? 0.12, paint: o.paint, k: o.k ?? K.cloth });
  return r;
}
const PEAK = Array.from({ length: 19 }, (_, i) => { const a = -1.15 + (i / 18) * 2.3; return [Math.sin(a) * 0.178, Math.cos(a) * 0.2 - 0.082]; });
const HATS = {
  helmet: (b, c) => {
    b.push({ rx: -0.14 });
    const rim = 0.05, r = hatDome(b, c, rim, 0.215, { sz: 1.16, z: -0.016, k: K.rubber });
    b.add(G.torus(1, 0.0135, 8, 32), tint(c, -0.45), { y: rim + 0.003, z: -0.016, rx: PI / 2, sx: r * 1.02, sy: r * 1.16, ao: 0, k: K.rubber });
    b.add(G.torus(1, 0.006, 6, 32), WHITE, { y: rim + 0.032, z: -0.016, rx: PI / 2, sx: r * 1.018, sy: r * 1.155, ao: 0 });
    // air slots with raised edges, and a ridge between them
    for (const [x, z, l] of [[-0.075, 0.045, 0.07], [0.075, 0.045, 0.07], [0, 0.03, 0.08], [-0.085, -0.095, 0.062], [0.085, -0.095, 0.062], [0, -0.12, 0.068]]) {
      const X = x / (r * 1.02), Z = (z + 0.016) / (r * 1.16), h = Math.sqrt(Math.max(0.05, 1 - X * X - Z * Z)), y = rim + 0.215 * h, rx = Math.atan2(Z / (r * 1.16), h / 0.215), rz = -Math.atan2(X / (r * 1.02), h / 0.215);
      b.push({ x, y, z, rx, rz }); b.add(G.sphere(1, 16, 8), tint(c, 0.14), { sx: 0.027, sy: 0.009, sz: l * 0.62, ao: 0, k: K.rubber }); b.add(G.sphere(1, 14, 8), 0x23242c, { y: 0.003, sx: 0.0185, sy: 0.0085, sz: l * 0.52, ao: 0 }); b.pop();
    }
    b.add(slabGeo("visor", Array.from({ length: 17 }, (_, i) => { const a = -1 + (i / 16) * 2; return [Math.sin(a) * 0.17, Math.cos(a) * 0.17 - 0.075]; }).concat(Array.from({ length: 9 }, (_, i) => { const a = 0.95 - (i / 8) * 1.9; return [Math.sin(a) * 0.16, Math.cos(a) * 0.115 - 0.06]; })), 0.011, 0.004), tint(c, -0.3), { y: rim + 0.028, z: r * 1.1 - 0.055, rx: PI / 2 - 0.18, ao: 0, k: K.rubber });
    b.pop();
    for (const s of [-1, 1]) b.add(tubeGeo("chin", [[0.205, 0.05, 0.03], [0.202, -0.03, 0.05], [0.165, -0.12, 0.07], [0.09, -0.187, 0.075], [0, -0.206, 0.07]], 0.0062, 18, 6), DARK, { sx: s, ao: 0 });
    b.add(G.box(0.032, 0.014, 0.02, 0.005), 0x5a5c68, { y: -0.207, z: 0.072, ao: 0 });
  },
  cap: (b, c) => {
    b.push({ rx: -0.12 });
    const rim = 0.06, r = hatDome(b, c, rim, 0.18, {});
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.52, p = []; for (let j = 0; j <= 6; j++) { const t = (j / 6) * PI / 2; p.push(v3(Math.sin(a) * Math.cos(t) * r * 1.022, rim + Math.sin(t) * 0.181, Math.cos(a) * Math.cos(t) * r * 1.082 - 0.008)); } b.add(strand(p, 0.0026, 0.0022, { seg: 12, rs: 5 }), tint(c, -0.25), { ao: 0 }); }
    b.add(slabGeo("peak", PEAK, 0.014, 0.005), tint(c, -0.16), { y: rim + 0.012, z: r * 1.0 - 0.04, rx: PI / 2 + 0.1, ao: 0, k: K.cloth });
    b.add(G.sphere(0.016, 12, 8), tint(c, -0.2), { y: rim + 0.182, z: -0.008, sy: 0.7, ao: 0 });
    b.add(G.sphere(1, 20, 10), WHITE, { y: rim + 0.082, z: r * 0.965, rx: -0.52, sx: 0.045, sy: 0.04, sz: 0.01, ao: 0, k: K.cloth });
    b.add(G.box(0.036, 0.03, 0.012, 0.005), c, { y: rim + 0.082, z: r * 0.965 + 0.006, rx: -0.52, ao: 0, k: K.cloth });
    b.pop();
  },
  beanie: (b, c) => {
    b.push({ rx: -0.12 });
    const rim = 0.06, r = fitR(rim);
    b.add(G.lathe("beanie", [[1.0, 0], [1.02, 0.04], [1.0, 0.1], [0.92, 0.17], [0.72, 0.225], [0.42, 0.25], [0.1, 0.256], [0, 0.254]], 44), c, { y: rim, z: -0.008, sx: r * 1.03, sz: r * 1.08, ao: 0.12, k: K.cloth, paint: (x, y, z, u) => { const a = Math.atan2(x, z); return u > 0.36 && u < 0.56 ? (Math.abs(((a * 7) / PI + 40) % 1 - 0.5) * 2 > (u - 0.36) / 0.2 ? WHITE : c) : Math.sin(a * 22) > 0 ? c : tint(c, -0.1); } });
    b.add(G.torus(1, 0.03, 9, 44), tint(c, 0.3), { y: rim + 0.022, z: -0.008, rx: PI / 2, sx: r * 1.02, sy: r * 1.07, sz: 1.35, ao: 0, k: K.cloth, paint: (x, y) => (Math.sin(Math.atan2(y, x) * 26) > 0 ? tint(c, 0.34) : tint(c, 0.16)) });
    b.add(G.lump(2, 3, 0.16), WHITE, { y: rim + 0.285, z: -0.01, s: 0.06, ao: 0.15, k: K.cloth });
    b.pop();
  },
  chef: (b) => {
    b.push({ rx: -0.08 });
    const rim = 0.08, r = fitR(rim);
    b.add(G.cyl(r * 1.03, r * 1.01, 0.1, 32, true), WHITE, { y: rim + 0.05, ao: 0.15, k: K.cloth });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; b.add(G.lump(i % 5, 3, 0.05), WHITE, { x: Math.cos(a) * 0.125, y: rim + 0.175, z: Math.sin(a) * 0.125, sx: 0.085, sy: 0.1, sz: 0.085, ao: 0.2, k: K.cloth }); }
    b.add(G.lump(4, 3, 0.04), WHITE, { y: rim + 0.23, sx: 0.16, sy: 0.085, sz: 0.16, ao: 0.1, k: K.cloth });
    b.pop();
  },
  tophat: (b) => {
    b.push({ rx: -0.1 });
    const rim = 0.1, r = fitR(rim), c = 0x2b2a34;
    b.add(G.lathe("tophat", [[0.0, 0.3], [0.168, 0.3], [0.18, 0.294], [0.182, 0.285], [0.165, 0.18], [0.168, 0.06], [r * 0.99, 0.012], [0.25, 0.01], [0.292, 0.026], [0.3, 0.022], [0.29, 0.006], [0.24, -0.004], [r * 0.95, -0.002]].reverse(), 40), c, { y: rim, sz: 0.94, ao: 0.1, k: K.cloth });
    b.add(G.cyl(0.171, 0.178, 0.055, 36, true), 0xe8483f, { y: rim + 0.058, sz: 0.94, ao: 0, k: K.cloth });
    b.add(G.torus(0.02, 0.005, 6, 18), 0xf2c14e, { y: rim + 0.058, z: 0.169, sx: 1.2, ao: 0 });
    b.pop();
  },
  viking: (b) => {
    b.push({ rx: -0.08 });
    const rim = 0.06, r = hatDome(b, 0x9aa3b4, rim, 0.19, { k: K.rubber });
    b.add(G.torus(1, 0.023, 9, 36), 0xe0a93c, { y: rim + 0.01, z: -0.008, rx: PI / 2, sx: r * 1.03, sy: r * 1.1, ao: 0, k: K.rubber });
    for (const q of [0, PI / 2]) { const p = []; for (let j = 0; j <= 10; j++) { const t = (j / 10) * PI; p.push(v3(Math.sin(q) * Math.cos(t) * r * 1.03, rim + Math.sin(t) * 0.195, Math.cos(q) * Math.cos(t) * r * 1.1 - 0.008)); } b.add(strand(p, 0.014, 0.007, { seg: 20, rs: 7, out: (v) => _a.copy(v).setY(v.y - rim + 0.05) }), 0xe0a93c, { ao: 0, k: K.rubber }); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + 0.3; b.add(G.sphere(0.0115, 10, 7), 0xfff1c0, { x: Math.sin(a) * r * 1.09, y: rim + 0.01, z: Math.cos(a) * r * 1.16 - 0.008, ao: 0, k: K.rubber }); }
    for (const s of [-1, 1]) { b.add(strand([v3(s * 0.17, 0.13, 0), v3(s * 0.26, 0.135, 0.01), v3(s * 0.34, 0.19, 0.03), v3(s * 0.372, 0.29, 0.05), v3(s * 0.36, 0.36, 0.055)], (t) => 0.04 * (1 - t * 0.92), (t) => 0.04 * (1 - t * 0.92), { seg: 16, rs: 12, out: () => _a.set(0, 0, 1) }), 0xfff2dc, { ao: 0.15, top: 0xc9a878, k: K.eye }); b.add(G.torus(0.04, 0.012, 7, 18), 0xe0a93c, { x: s * 0.186, y: 0.131, ry: PI / 2, ao: 0, k: K.rubber }); }
    b.pop();
  },
  propeller: (b) => {
    const cols = [0xe8483f, 0xffd43b, 0x3fa7e8, 0x3ecf8e];
    b.push({ rx: -0.1 });
    const rim = 0.06, r = fitR(rim);
    for (let i = 0; i < 4; i++) b.add(kc(`beanq${i}`, () => new THREE.SphereGeometry(1, 9, 11, (i / 4) * PI * 2, PI / 2, 0, PI / 2)), cols[i], { y: rim, z: -0.008, sx: r * 1.02, sy: 0.185, sz: r * 1.08, ao: 0.1, k: K.cloth });
    b.add(slabGeo("peak", PEAK, 0.014, 0.005), 0x3fa7e8, { y: rim + 0.012, z: r * 1.0 - 0.045, rx: PI / 2 + 0.08, s: 0.92, ao: 0, k: K.cloth });
    b.add(G.cyl(0.008, 0.012, 0.09, 12), 0xf5f3ee, { y: rim + 0.21, ao: 0, k: K.rubber });
    b.pop();
  },
  pirate: (b) => {
    b.push({ rx: -0.1 });
    const rim = 0.07, c = 0x2e2a35, gold = 0xe0a93c, r = fitR(rim);
    hatDome(b, c, rim, 0.175);
    // a brim turned up on three sides
    const brim = (a) => { const f = Math.abs(Math.cos(a * 1.5)); return { R: 0.27 + 0.075 * (1 - f), up: 0.13 * f + 0.0 }; };
    const pos = [], idx = [], N = 72, M = 6; for (let i = 0; i <= N; i++) { const a = (i / N) * PI * 2, q = brim(a); for (let j = 0; j <= M; j++) { const t = j / M, R = r * 0.99 + (q.R - r) * sm(t) * (1 - 0.35 * q.up / 0.13 * t), y = q.up * t * t * 1.15; pos.push(Math.sin(a) * R, y, Math.cos(a) * R); if (i < N && j < M) { const p = i * (M + 1) + j; idx.push(p, p + 1, p + M + 2, p, p + M + 2, p + M + 1); } } }
    const n = pos.length / 3, all = pos.concat(pos.map((v, i) => (i % 3 === 1 ? v - 0.008 : v))), ix = idx.concat(...Array.from({ length: idx.length / 3 }, (_, i) => [idx[i * 3 + 2] + n, idx[i * 3 + 1] + n, idx[i * 3] + n])), g = kc("tricorne", () => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(all, 3)); q.setIndex(ix); return q; });
    b.add(g, c, { y: rim, ao: 0, k: K.cloth });
    b.add(strand(Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * PI * 2, q = brim(a), R = r * 0.99 + (q.R - r) * (1 - 0.35 * q.up / 0.13); return v3(Math.sin(a) * R, rim + q.up * 1.15, Math.cos(a) * R); }), 0.0068, 0.0068, { seg: 108, rs: 6, closed: true, out: () => _a.set(0, 1, 0) }), gold, { ao: 0, k: K.rubber });
    b.push({ y: rim + 0.085, z: 0.226, rx: -0.42 }); b.add(G.sphere(1, 16, 12), WHITE, { sx: 0.03, sy: 0.028, sz: 0.012, ao: 0 }); b.add(G.box(0.03, 0.018, 0.014, 0.006), WHITE, { y: -0.026, ao: 0 }); for (const s of [-1, 1]) { b.add(G.sphere(1, 9, 7), 0x1c1a22, { x: s * 0.0115, y: 0.001, z: 0.009, sx: 0.0078, sy: 0.009, sz: 0.005, ao: 0 }); b.rod([-0.045, -0.034 * s - 0.02, -0.002], [0.045, 0.034 * s - 0.02, -0.002], 0.0058, WHITE, { seg: 7, caps: true }); } b.pop();
    lock(b, 0xe8483f, [v3(0.17, rim + 0.09, -0.1), v3(0.22, rim + 0.2, -0.16), v3(0.21, rim + 0.26, -0.26), v3(0.15, rim + 0.22, -0.34)], 0.045, 0.012, { sway: (x, y) => Math.max(0, y - 0.16) * 0.12 });
    b.pop();
  },
  crown: (b) => {
    b.push({ rx: -0.06 });
    const rim = 0.11, r = fitR(rim), gold = 0xf0b83a;
    b.add(G.dome(1, 28, 10), 0x9b2d4a, { y: rim, sx: r * 0.98, sy: 0.135, sz: r * 0.98, ao: 0.1, k: K.cloth });
    b.add(G.torus(r * 1.02, 0.021, 10, 40), 0xfffaf2, { y: rim, rx: PI / 2, ao: 0, k: K.cloth, paint: (x, y) => (Math.sin(Math.atan2(y, x) * 14) > 0.86 ? 0x2a2633 : 0xfffaf2) });
    b.add(kc("crownband", () => { const p = [], ix = [], n = 80; for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2, u = Math.abs(((i / n) * 8) % 1 - 0.5) * 2, h = 0.055 + 0.075 * u ** 1.6; for (const [R, y] of [[1.0, 0], [1.07, h], [1.035, h], [0.965, 0]]) p.push(Math.sin(a) * R, y, Math.cos(a) * R); if (i < n) for (let j = 0; j < 3; j++) { const q = i * 4 + j; ix.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }), gold, { y: rim + 0.012, sx: r, sz: r, ao: 0, k: K.rubber });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, R = r * 1.055; b.add(G.sphere(0.0155, 12, 9), 0xfff0c0, { x: Math.sin(a) * R, y: rim + 0.152, z: Math.cos(a) * R, ao: 0, k: K.rubber }); const a2 = a + PI / 8, R2 = r * 1.03; b.add(G.sphere(1, 12, 9), [0xe8483f, 0x3fa7e8, 0x3ecf8e][i % 3], { x: Math.sin(a2) * R2, y: rim + 0.046, z: Math.cos(a2) * R2, sx: 0.017, sy: 0.021, sz: 0.011, ry: a2, ao: 0, k: K.eye }); }
    b.add(G.sphere(0.026, 14, 10), gold, { y: rim + 0.148, ao: 0, k: K.rubber });
    b.pop();
  },
};

/** Spinning propeller blades for the propeller hat (centre at its stem). */
export function propellerGeometry() {
  const b = new Builder();
  b.add(G.sphere(0.018, 12, 9), 0xf5f3ee, { ao: 0, k: K.rubber });
  for (const s of [-1, 1]) b.add(G.sphere(1, 16, 8), s > 0 ? 0xffd43b : 0x3fa7e8, { x: s * 0.085, rx: s * 0.35, sx: 0.08, sy: 0.006, sz: 0.029, ao: 0, k: K.rubber });
  return b.build();
}
