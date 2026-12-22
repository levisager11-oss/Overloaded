// Builds toy-like models out of rounded shapes, with the colour baked into every corner point, so
// a whole street is one mesh and one draw call. Each part is a copy of a cached shape, moved,
// turned, scaled and tinted (a little darker towards its foot, which reads as soft shadow).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { KIND } from "./film.js";
export { KIND };

/** How smooth round shapes are made: 1 as designed, less for weaker devices (engine.setQuality). */
let SMOOTH = 1;
export const setShapes = (k) => { SMOOTH = k; };
/** Runs fn with another smoothness (the courier and the little pictures in the menus keep theirs). */
export function withShapes(k, fn) { const was = SMOOTH; SMOOTH = k; try { return fn(); } finally { SMOOTH = was; } }
const sg = (n, least = 6) => (n <= least ? n : Math.max(least, Math.round(n * SMOOTH)));
const lod = (d) => (SMOOTH > 0.7 || d < 1 ? d : d > 1 ? d - 1 : 1);

const cache = new Map();
function cached(key, make) {
  key = `${SMOOTH}|${key}`;
  let g = cache.get(key);
  if (!g) {
    g = make();
    g.computeBoundingBox();
    if (!g.attributes.normal) g.computeVertexNormals();
    cache.set(key, g);
  }
  return g;
}
const q = (v) => Math.round(v * 1000) / 1000;

/** A box that looks rounded: its edges are cut once, and light runs smoothly over the cut (24 corners, 44 triangles). */
function softBox(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], at = {};
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const p = [0, 0, 0], n = [0, 0, 0], b = (ax + 1) % 3, c = (ax + 2) % 3;
    p[ax] = s * H[ax]; p[b] = u * (H[b] - r); p[c] = v * (H[c] - r); n[ax] = s;
    const sg = [0, 0, 0]; sg[ax] = s; sg[b] = u; sg[c] = v;
    at[ax + sg.join()] = pos.length / 3; pos.push(...p); nor.push(...n);
  }
  const id = (ax, sx, sy, sz) => at[ax + [sx, sy, sz].join()];
  const tri = (a, b, c) => { // turned so that it faces outwards
    const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), B = P(b), C = P(c);
    const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0];
    idx.push(...(nx * (A[0] + B[0] + C[0]) + ny * (A[1] + B[1] + C[1]) + nz * (A[2] + B[2] + C[2]) >= 0 ? [a, b, c] : [a, c, b]));
  };
  const S = (o) => id(o.ax, o[0], o[1], o[2]);
  for (let ax = 0; ax < 3; ax++) { const b = (ax + 1) % 3, c = (ax + 2) % 3;
    for (const s of [-1, 1]) { const k = (u, v) => S({ ax, [ax]: s, [b]: u, [c]: v }); tri(k(-1, -1), k(1, -1), k(1, 1)); tri(k(-1, -1), k(1, 1), k(-1, 1)); }
    // the four edges along this axis, between the two faces beside it
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const e = (f, t) => S({ ax: f, [ax]: t, [b]: u, [c]: v }); tri(e(b, -1), e(b, 1), e(c, 1)); tri(e(b, -1), e(c, 1), e(c, -1)); }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, x, y, z), id(2, x, y, z));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Shapes, cached by size. */
export const G = {
  /** A box with rounded edges. r: the rounding, seg: how smooth (1 = cheap). */
  box: (w, h, d, r = 0.06, seg = 1) => SMOOTH < 0.7 && Math.max(w, h, d) < 0.3 ? G.hard(w, h, d) : cached(`b${q(w)},${q(h)},${q(d)},${q(r)},${seg}`, () => {
    const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    return seg === 1 || SMOOTH < 0.7 ? softBox(w, h, d, rr) : new RoundedBoxGeometry(w, h, d, seg, rr);
  }),
  hard: (w, h, d) => cached(`h${q(w)},${q(h)},${q(d)}`, () => new THREE.BoxGeometry(w, h, d)),
  cyl: (rt, rb, h, seg = 12, open = false) => cached(`c${q(rt)},${q(rb)},${q(h)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, sg(seg), 1, open)),
  sphere: (r, ws = 12, hs = 8) => cached(`s${q(r)},${ws},${hs}`, () => new THREE.SphereGeometry(r, sg(ws), sg(hs, 4))),
  dome: (r, ws = 12, hs = 6) => cached(`d${q(r)},${ws},${hs}`, () => new THREE.SphereGeometry(r, sg(ws), sg(hs, 3), 0, Math.PI * 2, 0, Math.PI / 2)),
  ico: (r, detail = 1) => cached(`i${q(r)},${detail}`, () => new THREE.IcosahedronGeometry(r, SMOOTH > 0.7 ? detail : Math.max(0, detail - 1))),
  cone: (r, h, seg = 12) => cached(`k${q(r)},${q(h)},${seg}`, () => new THREE.ConeGeometry(r, h, sg(seg))),
  torus: (r, tube, rs = 8, ts = 18, arc = Math.PI * 2) => cached(`t${q(r)},${q(tube)},${rs},${ts},${q(arc)}`, () => new THREE.TorusGeometry(r, tube, sg(rs, 3), sg(ts, 8), arc)),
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
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: sg(seg, 8) });
    g.translate(0, 0, -d / 2);
    return g;
  }),
  /** A round lump with dents, for leaves, stones and heaps. */
  lump: (key, detail = 2, rough = 0.18) => cached(`lump${key},${detail},${rough}`, () => {
    const g = new THREE.IcosahedronGeometry(1, lod(detail)), p = g.attributes.position, m = new Map(), v = new THREE.Vector3(), idx = [], pos = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      let at = m.get(k);
      if (at === undefined) {
        const n = Math.sin(v.x * 4.1 + key * 1.7) * Math.sin(v.y * 3.7 + key * 2.3) * Math.sin(v.z * 4.3 + key) + 0.55 * Math.sin(v.x * 8.3 + key * 3.1) * Math.sin(v.y * 7.9 + key) * Math.sin(v.z * 9.1 + key * 0.7);
        v.multiplyScalar(1 + n * rough); at = pos.length / 3; pos.push(v.x, v.y, v.z); m.set(k, at);
      }
      idx.push(at);
    }
    const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals();
    return o;
  }),
  /** A sheet in the x/y plane, w wide and h high, hanging from its upper edge, that bulges by sag. */
  sheet: (w, h, nx = 4, ny = 4, sag = 0.12) => cached(`sh${q(w)},${q(h)},${nx},${ny},${q(sag)}`, () => {
    const pos = [], idx = [];
    for (const back of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; pos.push((u - 0.5) * w, -v * h + Math.sin(u * Math.PI) * -sag * 0.3, Math.sin(v * Math.PI * 0.9) * sag * Math.sin(u * 7 + 0.6) - back * 0.012); }
    const n = nx + 1, tot = n * (ny + 1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); const b = a + tot; idx.push(b, b + 1, b + n, b + 1, b + n + 1, b + n); }
    const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals();
    return o;
  }),
  /**
   * One slope of a tiled roof, falling from the ridge (y = rise, z = 0) to the eaves (y = 0, z = run) and
   * flaring out at the foot, w wide along x. The ridge sags a little. Its uv are metres along and down it.
   */
  slope: (w, rise, run, thick = 0.16, flare = 0.35, sag = 0.12) => cached(`sl${q(w)},${q(rise)},${q(run)},${q(thick)},${q(flare)},${q(sag)}`, () => {
    const nx = 6, ny = 5, pos = [], uv = [], idx = [], L = Math.hypot(rise, run);
    const at = (u, v, t) => { // v: 0 ridge .. 1 eaves
      const z = v * run, drop = v + flare * (v - v * v), s = sag * (1 - (2 * u - 1) ** 2) * (1 - v * 0.6);
      return [(u - 0.5) * w, rise * (1 - drop) - s - t, z];
    };
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; pos.push(...at(u, v, 0)); uv.push(u * w, v * L); }
    const n = nx + 1;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const quad = (a, b, c, d) => { const k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(0, 0, 0.2, 0, 0.2, 0.02, 0, 0.02); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 0; i < nx; i++) { const u = i / nx, u1 = (i + 1) / nx; quad(at(u, 1, thick), at(u1, 1, thick), at(u1, 1, 0), at(u, 1, 0)); }
    for (let j = 0; j < ny; j++) { const v = j / ny, v1 = (j + 1) / ny; quad(at(0, v, 0), at(0, v, thick), at(0, v1, thick), at(0, v1, 0)); quad(at(1, v, thick), at(1, v, 0), at(1, v1, 0), at(1, v1, thick)); quad(at(0, v, thick), at(1, v, thick), at(1, v1, thick), at(0, v1, thick)); }
    const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); o.computeVertexNormals();
    return o;
  }),
  /** A shape turned around the y axis: points [[radius, y], …] from bottom to top. */
  lathe: (key, pts, seg = 14) => cached(`l${key},${seg}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), sg(seg, 8))),
  /** A round bar along a path of points [[x, y, z], …]. */
  tube: (key, pts, r, seg = 12, rs = 6) => cached(`u${key},${q(r)}`, () =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), sg(seg), r, sg(rs, 4), false)),
};

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler(), _qt = new THREE.Quaternion(), _sc = new THREE.Vector3(), _ps = new THREE.Vector3();

/** Colours that always stand for the same material: means(KIND.planks, 0xc08a4e, …). */
const MEANS = new Map();
export const means = (kind, ...colours) => { for (const c of colours) MEANS.set(c, kind); };

/** Parts smaller than this (metres, about half their width) belong to the next tier: big, medium, small, tiny. */
const TIERS = [0.6, 0.28, 0.12];
const _l = new THREE.Matrix4(), _ln = new THREE.Vector3(), _lp = new THREE.Vector3(), _wi = new THREE.Matrix4();
export class Builder {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.k = [];
    /** The triangles, by the size of the part they belong to (TIERS): from afar only the big ones are drawn. */
    this.tiers = [[], [], [], []]; this.idx = this.tiers[0];
    this.count = 0;
    this.stack = [new THREE.Matrix4()];
    /** What the next parts are made of, unless they say otherwise (t.k), and a number that varies the pattern. */
    this.kind = 0; this.id = 0;
    /** Bends everything added meanwhile: { base (matrix of the model), inv, fn(point) }. */
    this.warp = null;
  }
  get empty() { return this.count === 0; }
  /** Everything added until pop() is moved along: push({ x, y, z, ry, … }). */
  push(t) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrixOf(t))); return this; }
  pop() { this.stack.pop(); return this; }
  /**
   * Adds a shape. color: 0xrrggbb. t: { x, y, z, rx, ry, rz, s (scale) or sx/sy/sz,
   * ao: how much darker the foot is (0..1), top: a second colour to fade to at the top,
   * paint: (x, y, z, u) => colour, for stripes and dots, k: what it is made of (KIND), id: varies the
   * pattern (0..255), sway: how far the wind moves it (metres; a function of the height for plants) }.
   */
  add(geo, color, t = {}) {
    _l.copy(matrixOf(t));
    _m.copy(this.stack[this.stack.length - 1]).multiply(_l);
    _n.getNormalMatrix(_m);
    const p = geo.attributes.position, nrm = geo.attributes.normal, own = t.own && geo.attributes.uv;
    const bb = geo.boundingBox, y0 = bb.min.y, yh = Math.max(1e-5, bb.max.y - bb.min.y);
    const ao = t.ao ?? 0.22, kind = t.k ?? MEANS.get(color) ?? this.kind, id = Math.floor(t.id ?? this.id) & 255, sway = t.sway ? 1 : 0, W = this.warp;
    _c.setHex(color);
    const hasTop = t.top !== undefined;
    if (hasTop) _c2.setHex(t.top);
    const base = this.count;
    const { pos, nor, col, uv, k: ks } = this;
    const le = _l.elements, me = _m.elements;
    { // how large it looks: a long thin bar counts for little
      const sx = (bb.max.x - bb.min.x) * Math.hypot(me[0], me[1], me[2]), sy = (bb.max.y - bb.min.y) * Math.hypot(me[4], me[5], me[6]), sz = (bb.max.z - bb.min.z) * Math.hypot(me[8], me[9], me[10]);
      const size = Math.sqrt(Math.max(sx * sy, sy * sz, sz * sx)) / 2;
      let tier = 0; while (tier < 3 && size < TIERS[tier]) tier++;
      this.idx = this.tiers[tier];
    }
    const put = (i) => {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
      _v.set(x, y, z).applyMatrix4(_m);
      if (W) { _v.applyMatrix4(W.inv); W.fn(_v); _v.applyMatrix4(W.base); }
      pos.push(_v.x, _v.y, _v.z);
      _v.set(nx, ny, nz).applyMatrix3(_n).normalize(); nor.push(_v.x, _v.y, _v.z);
      // the pattern lies on the part like a wrap seen from the front, the side or above, in metres
      if (own) uv.push(own.getX(i), own.getY(i));
      else {
        const lx = le[0] * x + le[4] * y + le[8] * z + le[12], ly = le[1] * x + le[5] * y + le[9] * z + le[13], lz = le[2] * x + le[6] * y + le[10] * z + le[14];
        const ax = Math.abs(le[0] * nx + le[4] * ny + le[8] * nz), ay = Math.abs(le[1] * nx + le[5] * ny + le[9] * nz), az = Math.abs(le[2] * nx + le[6] * ny + le[10] * nz);
        if (ay > ax && ay > az) uv.push(lx, lz); else if (ax > az) uv.push(lz, ly); else uv.push(lx, ly);
      }
      ks.push(kind, sway ? Math.min(255, Math.max(0, Math.round((typeof t.sway === "function" ? t.sway(x, y, z, (y - y0) / yh) : t.sway) * 250))) : 0, id, t.w ?? 0);
      return y;
    };
    if (t.flat && t.paint) { // one colour per face: crisp stripes and patches
      const ix = geo.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i += 3) {
        const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
        const cy = (p.getY(a) + p.getY(b) + p.getY(c)) / 3;
        _c.setHex(t.paint((p.getX(a) + p.getX(b) + p.getX(c)) / 3, cy, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3, (cy - y0) / yh));
        for (const v of [a, b, c]) {
          const ly = put(v), u = (ly - y0) / yh, k = 1 - ao * (1 - u) * (1 - u);
          col.push(_c.r * k, _c.g * k, _c.b * k);
          this.idx.push(this.count++);
        }
      }
      this.idx = this.tiers[0];
      return this;
    }
    for (let i = 0; i < p.count; i++) {
      const ly = put(i), u = (ly - y0) / yh;
      const k = 1 - ao * (1 - u) * (1 - u);
      if (t.paint) { _c.setHex(t.paint(p.getX(i), ly, p.getZ(i), u)); col.push(_c.r * k, _c.g * k, _c.b * k); }
      else if (hasTop) col.push((_c.r + (_c2.r - _c.r) * u) * k, (_c.g + (_c2.g - _c.g) * u) * k, (_c.b + (_c2.b - _c.b) * u) * k);
      else col.push(_c.r * k, _c.g * k, _c.b * k);
    }
    const ix = geo.index;
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    this.count += p.count;
    this.idx = this.tiers[0];
    return this;
  }
  /**
   * A pane of glass with a room behind it (KIND.window) or a shop's display (KIND.shop), facing +z.
   * id picks the room, lit switches its lamp on.
   */
  pane(x, y, z, w, h, { id = 0, lit = false, shop = false, rx = 0 } = {}) {
    const m = this.stack[this.stack.length - 1], W = this.warp, n = new THREE.Vector3(0, 0, 1).transformDirection(m), base = this.count;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      _v.set(x + (u - 0.5) * w, y + (v - 0.5) * h, z).applyMatrix4(m);
      if (W) { _v.applyMatrix4(W.inv); W.fn(_v); _v.applyMatrix4(W.base); }
      this.pos.push(_v.x, _v.y, _v.z); this.nor.push(n.x, n.y, n.z); this.col.push(w / 4, h / 4, 0); this.uv.push(u, v);
      this.k.push(shop ? KIND.shop : KIND.window, 0, Math.floor(id) & 255, lit ? 1 : 0);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.count += 4;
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
  quad(a, b, c, d, color, shade = 1, { k = this.kind, uv = null, id = this.id } = {}) {
    _c.setHex(color);
    const m = this.stack[this.stack.length - 1];
    const base = this.count;
    const pts = [a, b, c, d].map((p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(m));
    const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    pts.forEach((p, i) => {
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(_c.r * shade, _c.g * shade, _c.b * shade);
      if (uv) this.uv.push(uv[i][0], uv[i][1]); else this.uv.push(p.x, Math.abs(n.y) > 0.5 ? p.z : p.y);
      this.k.push(k, 0, id, 0);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.count += 4;
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    // packed small: a street has a few hundred thousand corners
    const n = this.count, nor = new Int8Array(n * 4), col = new Uint16Array(n * 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { nor[i * 4 + j] = Math.round(this.nor[i * 3 + j] * 127); col[i * 3 + j] = Math.round(Math.min(1, Math.max(0, this.col[i * 3 + j])) * 65535); }
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3, true));
    g.setAttribute("aUv", new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute("aK", new THREE.BufferAttribute(new Uint8Array(this.k), 4));
    const ends = []; let total = 0; for (const t of this.tiers) ends.push(total += t.length);
    const index = n > 65535 ? new Uint32Array(total) : new Uint16Array(total);
    this.tiers.forEach((t, i) => index.set(t, i ? ends[i - 1] : 0));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    /** How many corners to draw for the big parts only, with the medium ones, the small ones, and everything (setDrawRange). */
    g.userData.ends = ends;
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
    /** Small things that are only drawn near the courier (window bars, door handles, pots, goods in a stall). */
    this.fine = new Builder();
    this.all = [this.matte, this.gloss, this.metal, this.glass, this.glow, this.fine];
    if (this.light) this.all.push(this.light);
  }
  push(t) { for (const b of this.all) b.push(t); return this; }
  pop() { for (const b of this.all) b.pop(); return this; }
  /** Bends everything drawn inside fn: the model stands in the current frame, bend(p) moves a point of it. */
  bent(bend, fn) {
    const base = this.matte.stack[this.matte.stack.length - 1].clone(), warp = { base, inv: base.clone().invert(), fn: bend };
    for (const b of this.all) b.warp = warp;
    fn();
    for (const b of this.all) b.warp = null;
    return this;
  }
}
