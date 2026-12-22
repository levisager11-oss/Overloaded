// Shapes and helpers for the courier and the bikes: a builder for skinned (bone-driven) models,
// tyres with tread, rims, gears, saddles and other parts that the shared builder has no shape for.
import * as THREE from "three";
import { Builder } from "./builder.js";

const cache = new Map();
/** A shape made once and shared (the builder copies it into each model). */
export function kc(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (!g.attributes.normal) g.computeVertexNormals();
    g.computeBoundingBox();
    cache.set(key, g);
  }
  return g;
}

/**
 * A builder where every part belongs to one bone: bone(i) before adding its parts. bone(i, j, y0, y1): the
 * parts go over softly from bone i to bone j between those heights (sleeves and legs that really bend).
 */
export class SkinBuilder extends Builder {
  constructor() { super(); this.marks = []; }
  bone(i, j = -1, y0 = 0, y1 = 1) { this.marks.push([this.count, i, j, y0, y1]); return this; }
  buildSkinned() {
    const g = this.build(), n = this.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), mk = this.marks;
    mk.forEach(([from, i, j, y0, y1], k) => {
      const end = k + 1 < mk.length ? mk[k + 1][0] : n;
      for (let v = from; v < end; v++) {
        let w = 0; if (j >= 0) { w = Math.min(1, Math.max(0, (this.pos[v * 3 + 1] - y0) / (y1 - y0))); w = w * w * (3 - 2 * w); }
        si[v * 4] = i; sw[v * 4] = 1 - w; if (j >= 0) { si[v * 4 + 1] = j; sw[v * 4 + 1] = w; }
      }
    });
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    return g;
  }
}

/**
 * A tyre lying in the x/y plane (axle along z): radius R to the middle of the tube.
 * tread: "block" (city), "knob" (bmx), "slick" (racer), "none" (solid rubber).
 */
export const tyreGeo = (R, tube, tread, n) => kc(`ty${R},${tube},${tread},${n}`, () => {
  const rs = tread === "knob" ? 10 : 8;
  const per = tread === "knob" || tread === "block" ? 2 : 1;
  const ts = n * per;
  const g = new THREE.TorusGeometry(R, tube, rs, ts);
  const p = g.attributes.position;
  const depth = tread === "knob" ? tube * 0.26 : tread === "block" ? tube * 0.14 : 0;
  if (depth) {
    for (let j = 0; j <= rs; j++) for (let i = 0; i <= ts; i++) {
      const v = (j / rs) * Math.PI * 2, u = (i / ts) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      if (cv < 0.1) continue;
      // knobs: every other ring, the shoulder knobs between the middle ones
      const up = (i + (Math.abs(sv) > 0.4 ? 1 : 0)) % 2 ? 0.1 : 1;
      const d = depth * up * Math.min(1, (cv - 0.1) / 0.3);
      const idx = j * (ts + 1) + i;
      p.setXYZ(idx, p.getX(idx) + cv * Math.cos(u) * d, p.getY(idx) + cv * Math.sin(u) * d, p.getZ(idx) + sv * d);
    }
    g.computeVertexNormals();
  }
  return g;
});

/** A rim: a box-section ring around the y axis. R: outer radius, d: depth, w: half width. */
export const rimGeo = (R, d, w, seg = 32) => kc(`rim${R},${d},${w},${seg}`, () => {
  const pts = [[R, -w], [R + 0.004, 0], [R, w], [R - d * 0.35, w * 0.95], [R - d, w * 0.4], [R - d, -w * 0.4], [R - d * 0.35, -w * 0.95], [R, -w]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
});

/** A gear or chainring in the x/y plane (axle along z), with spider holes if arms > 0. */
export const gearGeo = (R, teeth, h, thick, arms = 0) => kc(`gr${R},${teeth},${h},${thick},${arms}`, () => {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2, st = (Math.PI * 2) / teeth;
    const pts = [[R, a0], [R + h, a0 + st * 0.3], [R + h, a0 + st * 0.62], [R, a0 + st * 0.92]];
    pts.forEach(([r, a], k) => (i === 0 && k === 0 ? s.moveTo(Math.cos(a) * r, Math.sin(a) * r) : s.lineTo(Math.cos(a) * r, Math.sin(a) * r)));
  }
  s.closePath();
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * Math.PI * 2, span = (Math.PI * 2) / arms;
    const hp = new THREE.Path();
    const r1 = R * 0.38, r2 = R * 0.8, g = 0.2 + 0.25 / arms;
    hp.absarc(0, 0, r2, a + g, a + span - g, false);
    hp.absarc(0, 0, r1, a + span - g - 0.12, a + g + 0.12, true);
    hp.closePath();
    s.holes.push(hp);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -thick / 2);
  return g;
});

/** Half a disc (a "D"): flat side up, facing +z, r radius, t thick. */
export const halfDisc = (r, t, seg = 10) => kc(`hd${r},${t},${seg}`, () => {
  const g = new THREE.CylinderGeometry(r, r, t, seg, 1, false, -Math.PI / 2, Math.PI);
  g.rotateX(Math.PI / 2);
  return g;
});

/** A curved strip around the y axis (a mudguard, a hair band): radius R, half width w, thickness t, arc a. */
export const bandGeo = (R, w, t, a, seg = 16, start = 0) => kc(`bd${R},${w},${t},${a},${seg},${start}`, () => {
  const pts = [[R, -w], [R + t * 0.7, -w * 0.85], [R + t, 0], [R + t * 0.7, w * 0.85], [R, w], [R - t * 0.3, 0], [R, -w]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, start, a);
});

/** Part of a sphere: theta from the top (0) down to t1 (pi = the whole sphere). */
export const capGeo = (r, t1, ws = 18, hs = 10, phi0 = 0, phiL = Math.PI * 2) => kc(`cp${r},${t1},${ws},${hs},${phi0},${phiL}`, () =>
  new THREE.SphereGeometry(r, ws, hs, phi0, phiL, 0, t1));

/** A shape turned around the y axis, cached by key. */
export const latheGeo = (key, pts, seg = 16) => kc(`la${key},${seg}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));

/** A round bar along a path (open), cached by key. */
export const tubeGeo = (key, pts, r, seg = 16, rs = 6, closed = false) => kc(`tu${key},${r},${seg},${rs}`, () =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed));

/** A flat outline [[x, y], ...] pulled d deep along z, with a soft edge. */
export const slabGeo = (key, pts, d, bevel = 0, curve = 4) => kc(`sl${key},${d},${bevel}`, () => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, bevel ? { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve } : { depth: d, bevelEnabled: false });
  g.translate(0, 0, -(bevel ? Math.max(0.001, d - bevel * 2) : d) / 2);
  return g;
});

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/**
 * Points a bone from a to b (its y axis), with its z axis turned towards hint.
 * len: the bone's length at rest; stretch: allow it to stretch to reach b.
 */
export function aimBone(bone, a, b, hint, len = 1, stretch = false) {
  _y.subVectors(b, a);
  const d = _y.length();
  _y.multiplyScalar(1 / (d || 1));
  _z.copy(hint).addScaledVector(_y, -hint.dot(_y));
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize();
  _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z);
  bone.quaternion.setFromRotationMatrix(_m);
  bone.position.copy(a);
  bone.scale.set(1, stretch ? Math.max(1, d / len) : 1, 1);
}

const _d = new THREE.Vector3(), _p = new THREE.Vector3();
/** Two-bone reach: where the middle joint (knee, elbow) goes from a towards b, bending towards pole. */
export function bend(a, b, l1, l2, pole, out) {
  _d.subVectors(b, a);
  const full = _d.length() || 1e-4;
  const dist = Math.min(full, l1 + l2 - 0.002);
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  _d.multiplyScalar(1 / full);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_p.lengthSq() < 1e-8) _p.set(0, 1, 0);
  _p.normalize();
  return out.copy(a).addScaledVector(_d, along).addScaledVector(_p, off);
}

/** Eases a value towards a target: rate per second. */
export const ease = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);

const _t = new THREE.Vector3(), _nn = new THREE.Vector3(), _bb = new THREE.Vector3(), _q = new THREE.Vector3();
/**
 * A soft strand along points: hair, brows, lips, fingers. w(t), h(t): half width and half height along
 * the way (0..1); out(p): which way is "up" there (default: away from the origin).
 */
export function strand(pts, w, h, { seg = 12, rs = 8, out = null, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed), W = typeof w === "function" ? w : () => w, H = typeof h === "function" ? h : () => h;
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPoint(t, _q); curve.getTangent(t, _t);
    if (out) _nn.copy(out(_q)); else _nn.copy(_q);
    _nn.addScaledVector(_t, -_nn.dot(_t)).normalize(); _bb.crossVectors(_t, _nn);
    const a = Math.max(1e-4, W(t)), b = Math.max(1e-4, H(t));
    for (let j = 0; j < rs; j++) {
      const u = (j / rs) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u);
      pos.push(_q.x + _bb.x * c * a + _nn.x * s * b, _q.y + _bb.y * c * a + _nn.y * s * b, _q.z + _bb.z * c * a + _nn.z * s * b);
      const nx = _bb.x * c / a + _nn.x * s / b, ny = _bb.y * c / a + _nn.y * s / b, nz = _bb.z * c / a + _nn.z * s / b, l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l);
      if (i < seg) { const j2 = (j + 1) % rs, p = i * rs; idx.push(p + j, p + j2, p + rs + j, p + j2, p + rs + j2, p + rs + j); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingBox();
  return g;
}
/** A body from cross-sections along z: rings [{ z, w (half width), y0, y1 }], flat below, round above. For shoes. */
export const loft = (key, rings, rs = 14, pow = 0.8) => kc(`lo${key},${rs}`, () => {
  const pos = [], idx = [], n = rings.length;
  rings.forEach((r) => { for (let j = 0; j < rs; j++) { const u = (j / rs) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u), f = (v) => Math.sign(v) * Math.abs(v) ** pow, m = (r.y0 + r.y1) / 2; pos.push(f(c) * r.w, m + f(s) * (r.y1 - r.y0) / 2, r.z); } });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < rs; j++) { const j2 = (j + 1) % rs, p = i * rs; idx.push(p + j, p + j2, p + rs + j, p + j2, p + rs + j2, p + rs + j); }
  for (const [i, turn] of [[0, 1], [n - 1, 0]]) { const c = pos.length / 3, r = rings[i]; pos.push(0, (r.y0 + r.y1) / 2, r.z); for (let j = 0; j < rs; j++) { const a = i * rs + j, b = i * rs + ((j + 1) % rs); if (turn) idx.push(c, b, a); else idx.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
});
