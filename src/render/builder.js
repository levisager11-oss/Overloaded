// Builds toy-like models out of rounded shapes, with the colour baked into every corner point, so
// a whole street is one mesh and one draw call. Each part is a copy of a cached shape, moved,
// turned, scaled and tinted (a little darker towards its foot, which reads as soft shadow).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const cache = new Map();
function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    g.computeBoundingBox();
    if (!g.attributes.normal) g.computeVertexNormals();
    cache.set(key, g);
  }
  return g;
}
const q = (v) => Math.round(v * 100) / 100;

/** Shapes, cached by size. */
export const G = {
  /** A box with rounded edges. r: the rounding, seg: how smooth (1 = cheap). */
  box: (w, h, d, r = 0.06, seg = 1) => cached(`b${q(w)},${q(h)},${q(d)},${q(r)},${seg}`, () =>
    new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))),
  hard: (w, h, d) => cached(`h${q(w)},${q(h)},${q(d)}`, () => new THREE.BoxGeometry(w, h, d)),
  cyl: (rt, rb, h, seg = 12, open = false) => cached(`c${q(rt)},${q(rb)},${q(h)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)),
  sphere: (r, ws = 12, hs = 8) => cached(`s${q(r)},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  dome: (r, ws = 12, hs = 6) => cached(`d${q(r)},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, Math.PI / 2)),
  ico: (r, detail = 1) => cached(`i${q(r)},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)),
  cone: (r, h, seg = 12) => cached(`k${q(r)},${q(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg)),
  torus: (r, tube, rs = 8, ts = 18, arc = Math.PI * 2) => cached(`t${q(r)},${q(tube)},${rs},${ts},${q(arc)}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc)),
  /** A gable roof: a triangle w wide and h high, pulled d long (along z). */
  roof: (w, h, d) => cached(`r${q(w)},${q(h)},${q(d)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  }),
  /** A flat shape from points [[x, y], …], pulled d deep (along z), with a soft edge. */
  slab: (key, pts, d, bevel = 0) => cached(`x${key},${q(d)},${q(bevel)}`, () => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, bevel ? { depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 } : { depth: d, bevelEnabled: false });
    g.translate(0, 0, -(bevel ? d - bevel * 2 : d) / 2);
    return g;
  }),
  /** An arch: a half ring in the x/y plane, opening downwards. inner/outer radius, d deep. */
  arch: (ri, ro, d, seg = 14) => cached(`a${q(ri)},${q(ro)},${q(d)},${seg}`, () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, ro, 0, Math.PI, false);
    s.absarc(0, 0, ri, Math.PI, 0, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: seg });
    g.translate(0, 0, -d / 2);
    return g;
  }),
  /** A shape turned around the y axis: points [[radius, y], …] from bottom to top. */
  lathe: (key, pts, seg = 14) => cached(`l${key},${seg}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)),
  /** A round bar along a path of points [[x, y, z], …]. */
  tube: (key, pts, r, seg = 12, rs = 6) => cached(`u${key},${q(r)}`, () =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs, false)),
};

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler(), _qt = new THREE.Quaternion(), _sc = new THREE.Vector3(), _ps = new THREE.Vector3();

export class Builder {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.idx = [];
    this.count = 0;
    this.stack = [new THREE.Matrix4()];
  }
  get empty() { return this.count === 0; }
  /** Everything added until pop() is moved along: push({ x, y, z, ry, … }). */
  push(t) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrixOf(t))); return this; }
  pop() { this.stack.pop(); return this; }
  /**
   * Adds a shape. color: 0xrrggbb. t: { x, y, z, rx, ry, rz, s (scale) or sx/sy/sz,
   * ao: how much darker the foot is (0..1), top: a second colour to fade to at the top,
   * paint: (x, y, z, u) => colour, for stripes and dots }.
   */
  add(geo, color, t = {}) {
    _m.copy(this.stack[this.stack.length - 1]).multiply(matrixOf(t));
    _n.getNormalMatrix(_m);
    const p = geo.attributes.position, nrm = geo.attributes.normal;
    const bb = geo.boundingBox, y0 = bb.min.y, yh = Math.max(1e-5, bb.max.y - bb.min.y);
    const ao = t.ao ?? 0.22;
    _c.setHex(color);
    const hasTop = t.top !== undefined;
    if (hasTop) _c2.setHex(t.top);
    const base = this.count;
    const { pos, nor, col } = this;
    if (t.flat && t.paint) { // one colour per face: crisp stripes and patches
      const ix = geo.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i += 3) {
        const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
        const cy = (p.getY(a) + p.getY(b) + p.getY(c)) / 3;
        _c.setHex(t.paint((p.getX(a) + p.getX(b) + p.getX(c)) / 3, cy, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3, (cy - y0) / yh));
        for (const v of [a, b, c]) {
          const ly = p.getY(v);
          _v.set(p.getX(v), ly, p.getZ(v)).applyMatrix4(_m); pos.push(_v.x, _v.y, _v.z);
          _v.set(nrm.getX(v), nrm.getY(v), nrm.getZ(v)).applyMatrix3(_n).normalize(); nor.push(_v.x, _v.y, _v.z);
          const u = (ly - y0) / yh, k = 1 - ao * (1 - u) * (1 - u);
          col.push(_c.r * k, _c.g * k, _c.b * k);
          this.idx.push(this.count++);
        }
      }
      return this;
    }
    for (let i = 0; i < p.count; i++) {
      const ly = p.getY(i);
      _v.set(p.getX(i), ly, p.getZ(i)).applyMatrix4(_m);
      pos.push(_v.x, _v.y, _v.z);
      _v.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i)).applyMatrix3(_n).normalize();
      nor.push(_v.x, _v.y, _v.z);
      const u = (ly - y0) / yh;
      const k = 1 - ao * (1 - u) * (1 - u);
      if (t.paint) { _c.setHex(t.paint(p.getX(i), ly, p.getZ(i), u)); col.push(_c.r * k, _c.g * k, _c.b * k); }
      else if (hasTop) col.push((_c.r + (_c2.r - _c.r) * u) * k, (_c.g + (_c2.g - _c.g) * u) * k, (_c.b + (_c2.b - _c.b) * u) * k);
      else col.push(_c.r * k, _c.g * k, _c.b * k);
    }
    const ix = geo.index;
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    this.count += p.count;
    return this;
  }
  /** A round bar from point a to point b. */
  rod(a, b, r, color, opts = {}) {
    _ps.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _v.length();
    _qt.setFromUnitVectors(UP, _v.normalize());
    _sc.set(r, len, r);
    const m = new THREE.Matrix4().compose(_ps, _qt, _sc);
    const geo = G.cyl(1, opts.taper ?? 1, 1, opts.seg ?? 8);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    this.add(geo, color, { ao: opts.ao ?? 0 });
    this.stack.pop();
    if (opts.caps) { this.add(G.sphere(1, 8, 6), color, { x: a[0], y: a[1], z: a[2], s: r, ao: 0 }); this.add(G.sphere(1, 8, 6), color, { x: b[0], y: b[1], z: b[2], s: r * (opts.taper ?? 1), ao: 0 }); }
    return this;
  }
  /** A flat four-cornered face from world points a, b, c, d (counter-clockwise), one colour. */
  quad(a, b, c, d, color, shade = 1) {
    _c.setHex(color);
    const m = this.stack[this.stack.length - 1];
    const base = this.count;
    const pts = [a, b, c, d].map((p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(m));
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    for (const p of pts) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(_c.r * shade, _c.g * shade, _c.b * shade); }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.count += 4;
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

function matrixOf(t) {
  if (t.isMatrix4) return t;
  _e.set(t.rx || 0, t.ry || 0, t.rz || 0, "YXZ");
  _qt.setFromEuler(_e);
  const s = t.s ?? 1;
  _sc.set((t.sx ?? 1) * s, (t.sy ?? 1) * s, (t.sz ?? 1) * s);
  _ps.set(t.x || 0, t.y || 0, t.z || 0);
  return new THREE.Matrix4().compose(_ps, _qt, _sc);
}

/** Mixes two 0xrrggbb colours. */
export function mix(a, b, t) {
  _c.setHex(a, THREE.LinearSRGBColorSpace); _c2.setHex(b, THREE.LinearSRGBColorSpace);
  _c.lerp(_c2, t);
  return _c.getHex(THREE.LinearSRGBColorSpace);
}
/** A colour made lighter (t > 0) or darker (t < 0). */
export const tint = (c, t) => (t >= 0 ? mix(c, 0xffffff, t) : mix(c, 0x000000, -t));

/** One builder per material, moved together: what a model made of several materials is drawn into. */
export class Kit {
  constructor({ night = false, light = false } = {}) {
    this.matte = new Builder(); this.gloss = new Builder(); this.metal = new Builder();
    this.glass = new Builder(); this.glow = new Builder();
    this.light = light ? new Builder() : null;
    this.night = night;
    this.all = [this.matte, this.gloss, this.metal, this.glass, this.glow];
    if (this.light) this.all.push(this.light);
  }
  push(t) { for (const b of this.all) b.push(t); return this; }
  pop() { for (const b of this.all) b.pop(); return this; }
}
