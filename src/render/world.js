// The city around a route: the road, pavements, the ground, and everything standing on it.
// It is built in pieces of 40 m, each a handful of meshes.
import * as THREE from "three";
import { Builder, Kit, G, tint } from "./builder.js";
import { roadMaterials } from "./textures.js";
import { createWater, toyPatch } from "./engine.js";
import { house } from "./houses.js";
import * as P from "./props.js";
import { THEMES } from "../data/routes.js";
import { SURF } from "../sim/track.js";
import { rng, clamp } from "../util.js";

export const CHUNK = 40;
const CURB = 0.14, FLAT = 21;
const WALK_COL = [0xe6d9c3, 0xf0d9b8, 0x7cc85a, 0xc9ced8, 0xd8d2c4, 0x3a3f6a];
const GROUND_COL = [0xd9ccb4, 0xe8cfa6, 0x66bb4e, 0xbfc5d0, 0x7fbf52, 0x2c3458];
const FAR_COL = [0x7cc85a, 0x86cc5e, 0x66bb4e, 0x8fd0a0, 0x7fbf52, 0x2a4450];
const LAMP_STYLE = ["classic", "classic", "classic", "modern", "classic", "modern"];
let roadMats = null;

/**
 * opts: { eng, mats, track, seed, lazy (build pieces as the rider gets near: the endless shift) }
 */
export function createWorld({ eng, mats, track, seed = 1, lazy = false }) {
  const Q = eng.quality;
  roadMats ??= roadMaterials(Q.aniso);
  const group = new THREE.Group();
  const nChunks = Math.ceil(track.len / CHUNK);
  const chunks = new Array(nChunks).fill(null);
  let minY = Infinity;
  for (let i = 0; i < track.n; i++) if (track.y[i] < minY) minY = track.y[i];
  const baseY = minY - 1.4;
  const hasSea = track.theme.some((t) => t === 3);
  const night = (ti) => THEMES[ti] === "night";

  // where the road is, to keep houses off it (cells of 12 m)
  const CELL = 12, grid = new Map();
  const key = (x, z) => Math.floor(x / CELL) * 73856093 ^ Math.floor(z / CELL) * 19349663;
  for (let i = 0; i < track.n; i += 2) { const k = key(track.x[i], track.z[i]); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i); }
  const placed = new Map(); // footprints of what stands already
  function roadClear(x, z, rad) {
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const a = grid.get(key(x + gx * CELL, z + gz * CELL));
      if (!a) continue;
      for (const i of a) { const dx = x - track.x[i], dz = z - track.z[i], need = track.hw[i] + track.walk[i] + rad; if (dx * dx + dz * dz < need * need) return false; }
    }
    return true;
  }
  function spotFree(x, z, rad) {
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const a = placed.get(key(x + gx * CELL, z + gz * CELL));
      if (!a) continue;
      for (const p of a) { const dx = x - p[0], dz = z - p[1], need = (rad + p[2]) * 0.86; if (dx * dx + dz * dz < need * need) return false; }
    }
    return true;
  }
  function take(x, z, rad) { const k = key(x, z); let a = placed.get(k); if (!a) placed.set(k, (a = [])); a.push([x, z, rad]); }

  // the base everything stands on: grass, or the sea
  const baseMat = hasSea
    ? createWater(eng.look)
    : toyPatch(new THREE.MeshStandardMaterial({ color: FAR_COL[track.theme[0]], roughness: 0.95 }));
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), baseMat);
  base.rotation.x = -Math.PI / 2;
  base.position.y = hasSea ? -1.0 : baseY - 0.05;
  base.receiveShadow = !hasSea;
  group.add(base);

  // hills on the horizon, tinted towards the sky
  {
    let cx = 0, cz = 0;
    for (let i = 0; i < track.n; i += 20) { cx += track.x[i]; cz += track.z[i]; }
    const m = Math.ceil(track.n / 20); cx /= m; cz /= m;
    let rad = 0;
    for (let i = 0; i < track.n; i += 20) rad = Math.max(rad, Math.hypot(track.x[i] - cx, track.z[i] - cz));
    const r = rng(seed + 5), b = new Builder();
    const L = eng.look;
    const far = track.theme[0] === 5 ? 0x232a66 : tint(blend(FAR_COL[track.theme[0]], L.fog, 0.62), 0);
    const n = lazy ? 0 : 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.2, d = rad + 190 + r() * 120, h = 40 + r() * 70;
      b.add(G.cone(1, 1, 7), far, { x: cx + Math.cos(a) * d, y: baseY + h / 2 - 2, z: cz + Math.sin(a) * d, sx: h * r.range(1.3, 2.2), sz: h * r.range(1.3, 2.2), sy: h, ry: r() * 3, ao: 0.25, top: blend(far, track.theme[0] === 4 ? 0xffffff : L.fog, track.theme[0] === 4 ? 0.7 : 0.3) });
    }
    if (!b.empty) {
      const mesh = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }));
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  }

  const _s = {};
  function at(i) {
    i = clamp(i, 0, track.n - 1);
    const h = track.h[i];
    return { x: track.x[i], y: track.y[i], z: track.z[i], h, rx: -Math.cos(h), rz: Math.sin(h), fx: Math.sin(h), fz: Math.cos(h), hw: track.hw[i], walk: track.walk[i], k: track.k[i], theme: track.theme[i], surf: track.surf[i] };
  }

  function buildChunk(ci) {
    const i0 = Math.round((ci * CHUNK) / track.ds), i1 = Math.min(track.n - 1, Math.round(((ci + 1) * CHUNK) / track.ds));
    const s0 = i0 * track.ds, s1 = i1 * track.ds;
    const theme = track.theme[Math.min(track.n - 1, Math.round((i0 + i1) / 2))];
    const isNight = night(theme);
    const B = new Kit({ night: isNight, light: isNight });
    const g = new THREE.Group();
    const r = rng(seed * 977 + ci * 131 + 7);

    // ---- the road, one mesh per surface
    const roads = new Map();
    for (let i = i0; i < i1; i++) {
      const a = at(i), b = at(i + 1);
      let R = roads.get(a.surf);
      if (!R) roads.set(a.surf, (R = { pos: [], uv: [], nor: [], idx: [] }));
      const n = R.pos.length / 3;
      const va = (i * track.ds) / 4, vb = ((i + 1) * track.ds) / 4;
      R.pos.push(a.x - a.rx * a.hw, a.y, a.z - a.rz * a.hw, a.x + a.rx * a.hw, a.y, a.z + a.rz * a.hw, b.x - b.rx * b.hw, b.y, b.z - b.rz * b.hw, b.x + b.rx * b.hw, b.y, b.z + b.rz * b.hw);
      R.uv.push(-a.hw / 4, va, a.hw / 4, va, -b.hw / 4, vb, b.hw / 4, vb);
      R.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      R.idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    for (const [surf, R] of roads) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(R.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(R.nor, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(R.uv, 2));
      geo.setIndex(R.idx);
      const mesh = new THREE.Mesh(geo, roadMats[surf]);
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    // ---- kerb, pavement and the ground beyond, both sides
    const m = B.matte;
    const walkC = WALK_COL[theme], groundC = GROUND_COL[theme], farC = FAR_COL[theme];
    for (let i = i0; i < i1; i += 2) {
      const a = at(i), b = at(Math.min(i + 2, i1));
      const slab = Math.floor(i / 2) % 2 ? 0.94 : 1;
      for (const side of [-1, 1]) {
        const sea = theme === 3 && side === 1;
        const pt = (p, d, y) => [p.x + p.rx * d * side, p.y + y, p.z + p.rz * d * side];
        const q = (d0, y0, d1, y1, col, sh = 1) => {
          const A = pt(a, d0, y0), Bp = pt(b, d0, y0), C = pt(b, d1, y1), D = pt(a, d1, y1);
          if (side > 0) m.quad(A, D, C, Bp, col, sh); else m.quad(A, Bp, C, D, col, sh);
        };
        q(a.hw, 0, a.hw, CURB, tint(walkC, -0.25));
        q(a.hw, CURB, a.hw + 0.3, CURB, tint(walkC, -0.12), 1);
        q(a.hw + 0.3, CURB, a.hw + a.walk, CURB, walkC, slab);
        const e = a.hw + a.walk;
        if (sea) { q(e, CURB, e + 2.2, CURB, 0xb9bfc9, slab); q(e + 2.2, CURB, e + 2.2, -2.5, 0x8f96a3); continue; }
        const low = Math.max(baseY - a.y, -14);
        q(e, CURB, FLAT, CURB - 0.04, groundC);
        q(FLAT, CURB - 0.04, FLAT + 3, low, blend(groundC, farC, 0.5));
        q(FLAT + 3, low, 95, low - 0.2, farC);
      }
      // the line down the middle of plain roads
      if ((a.surf === SURF.asphalt || a.surf === SURF.wet) && Math.floor(i / 2) % 3 === 0 && a.hw < 7) {
        const A = [a.x - a.rx * 0.09, a.y + 0.02, a.z - a.rz * 0.09], Bq = [a.x + a.rx * 0.09, a.y + 0.02, a.z + a.rz * 0.09];
        const C = [b.x + b.rx * 0.09, b.y + 0.02, b.z + b.rz * 0.09], D = [b.x - b.rx * 0.09, b.y + 0.02, b.z - b.rz * 0.09];
        m.quad(A, D, C, Bq, isNight ? 0xc9ceea : 0xf5f3ee);
      }
    }

    // ---- what the route puts on the road
    for (const f of track.feats) {
      if (f.s < s0 || f.s >= s1) continue;
      const p = at(Math.round(f.s / track.ds));
      const T = (d = 0, dy = 0) => ({ x: p.x + p.rx * d, y: p.y + dy, z: p.z + p.rz * d, ry: p.h + Math.PI });
      const fr = rng(seed * 31 + Math.round(f.s * 10));
      if (f.t === "obst") { B.push(T(f.d)); P.obstacle(B, fr, f.kind); B.pop(); }
      else if (f.t === "gate") { B.push(T()); P.gate(B, fr, f.kind, f.clear, p.hw, f.from, f.to, p.walk); B.pop(); }
      else if (f.t === "bump") { B.push(T()); P.bump(B, f.kind, p.hw); B.pop(); }
      else if (f.t === "wind") {
        const dir = Math.sign(f.power);
        for (let s = f.s + 4; s < f.e; s += 26) {
          const pp = at(Math.round(s / track.ds));
          for (const side of [-1, 1]) { B.push({ x: pp.x + pp.rx * side * (pp.hw + 1.2), y: pp.y + CURB, z: pp.z + pp.rz * side * (pp.hw + 1.2), ry: pp.h + Math.PI }); P.windsock(B, dir); B.pop(); }
        }
      } else if (f.t === "deliver") {
        if (track.finish === f.s && !lazy) { B.push(T()); P.finishZone(B, fr, p.hw, p.walk); B.pop(); }
        else { B.push(T(f.d)); P.dropBay(B, fr); B.pop(); }
      } else if (f.t === "deco") {
        const d = f.side * (p.hw + p.walk + 9 + (f.off || 0));
        const x = p.x + p.rx * d, z = p.z + p.rz * d;
        take(x, z, 8);
        B.push({ x, y: p.y + (f.kind === "ship" ? -1.2 - p.y : CURB), z, ry: p.h + f.side * Math.PI / 2 }); P.landmark(B, fr, f.kind); B.pop();
      }
    }
    if (ci === 0 && !lazy) { const p = at(Math.round(9 / track.ds)); B.push({ x: p.x, y: p.y, z: p.z, ry: p.h + Math.PI }); P.startArch(B, p.hw, p.walk); B.pop(); }

    // ---- houses, trees and street furniture along both sides
    for (const side of [-1, 1]) scenery(B, r, i0, i1, side, theme);

    for (const k of ["matte", "gloss", "metal", "glass", "glow", "light"]) {
      const b = B[k];
      if (!b || b.empty) continue;
      const mesh = new THREE.Mesh(b.build(), k === "light" ? lightMat : mats[k]);
      mesh.castShadow = k === "matte" || k === "gloss" || k === "metal";
      mesh.receiveShadow = k === "matte";
      if (k === "glass" || k === "light") mesh.renderOrder = 1;
      g.add(mesh);
    }
    group.add(g);
    return g;
  }
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: true, toneMapped: false });

  function scenery(B, r, i0, i1, side, theme) {
    const name = THEMES[theme];
    const dens = Q.scenery;
    const sea = theme === 3 && side === 1;
    let s = i0 * track.ds + r.range(0, 3);
    const end = i1 * track.ds;
    let lampAt = Math.ceil(s / 24) * 24 + (side > 0 ? 12 : 0);
    while (s < end) {
      const i = Math.round(s / track.ds), p = at(i);
      const e = p.hw + p.walk;
      // how much room there is on this side of a bend (the inside is squeezed)
      const squeeze = 1 + p.k * side * (e + 5);
      const put = (d, ry = p.h + side * Math.PI / 2, dy = CURB) => ({ x: p.x + p.rx * side * d, y: p.y + dy, z: p.z + p.rz * side * d, ry });
      const tryPut = (d, rad) => { const x = p.x + p.rx * side * d, z = p.z + p.rz * side * d; if (!roadClear(x, z, rad * 0.55) || !spotFree(x, z, rad)) return null; take(x, z, rad); return { x, y: p.y + CURB, z, ry: p.h + side * Math.PI / 2 }; };
      if (sea) { // the quay: bollards, crates, boats
        if (r.chance(0.5)) { B.push(put(e + 1.2)); r.chance(0.5) ? P.bollard(B) : P.barrel(B); B.pop(); }
        if (r.chance(0.2 * dens)) { const d = e + r.range(8, 26); B.push({ ...put(d, p.h + r.range(-0.4, 0.4), 0), y: -1.0 }); boat(B, r); B.pop(); }
        s += r.range(7, 12);
        continue;
      }
      const builds = name === "park" ? 0.04 : name === "hills" ? 0.42 : 1;
      if (r.chance(builds) && squeeze > 0.55) {
        let w = r.range(6, 10.5), d = r.range(7, 9.5);
        const floors = name === "hills" ? r.int(1, 2) : name === "market" ? r.int(2, 3) : name === "harbour" ? r.int(1, 3) : r.int(2, 4);
        const wFit = w * clamp(squeeze, 0.6, 1.5);
        const set = name === "hills" ? r.range(1.5, 6) : name === "night" ? 0.3 : r.range(0.2, 1.1);
        const sp = at(Math.round((s + w / 2) / track.ds));
        const dd = sp.hw + sp.walk + set + d / 2;
        const x = sp.x + sp.rx * side * dd, z = sp.z + sp.rz * side * dd;
        const rad = Math.max(wFit, d) / 2;
        if (roadClear(x, z, d / 2 - 0.2) && spotFree(x, z, rad)) {
          take(x, z, rad);
          B.push({ x, y: sp.y + CURB - 0.1, z, ry: sp.h + side * Math.PI / 2 });
          house(B, { theme: name, w: wFit + 0.05, d, floors, r });
          B.pop();
          // small things in front of it
          if (name === "market" && r.chance(0.7 * dens)) { B.push({ ...put(sp.hw + 1.4 - sp.hw + p.hw, undefined), x: sp.x + sp.rx * side * (sp.hw + sp.walk - 0.75), z: sp.z + sp.rz * side * (sp.hw + sp.walk - 0.75), y: sp.y + CURB, ry: sp.h + side * Math.PI / 2 }); P.stall(B, r); B.pop(); }
          else if (r.chance(0.25 * dens) && name !== "night") { B.push({ x: sp.x + sp.rx * side * (sp.hw + sp.walk - 0.7), y: sp.y + CURB, z: sp.z + sp.rz * side * (sp.hw + sp.walk - 0.7), ry: sp.h + side * Math.PI / 2 }); r.pick([P.planter, P.bench, P.mailbox, P.cafe, P.bin])(B, r); B.pop(); }
          s += w + (name === "hills" ? r.range(3, 9) : r.chance(0.12) ? r.range(2.5, 4.5) : 0.15);
          continue;
        }
      }
      // green things
      const kinds = name === "hills" ? ["pine", "pine", "round"] : name === "park" ? ["round", "round", "blossom", "autumn", "poplar"] : name === "harbour" ? ["poplar", "round"] : name === "night" ? ["round"] : ["round", "poplar", "blossom"];
      const count = name === "park" || name === "hills" ? r.int(1, 3) : 1;
      for (let c = 0; c < count; c++) {
        const t = tryPut(e + r.range(1.8, name === "park" || name === "hills" ? 17 : 6), 1.6);
        if (!t) continue;
        B.push({ ...t, ry: r() * 6 });
        const roll = r();
        if (roll < 0.62) P.tree(B, r, r.pick(kinds));
        else if (roll < 0.8) P.bush(B, r);
        else if (roll < 0.9 && name !== "night") P.flowers(B, r, 7, 1.2);
        else P.rock(B, r, r.range(0.6, 1.3));
        B.pop();
      }
      if (name === "park" && r.chance(0.3 * dens)) { const t = tryPut(e + 1.3, 1); if (t) { B.push(t); P.bench(B, r); B.pop(); } }
      if (name === "park" && r.chance(0.25)) { const t = tryPut(e + 1.6, 2.2); if (t) { B.push({ ...t, ry: p.h }); P.hedge(B, r.range(3, 5)); B.pop(); } }
      s += r.range(4.5, 8) / (name === "park" || name === "hills" ? 1 : 0.8);
    }
    // lamps at the kerb, alternating sides
    for (; lampAt < end; lampAt += 48) {
      if (lampAt < i0 * track.ds) continue;
      const p = at(Math.round(lampAt / track.ds));
      if (theme === 3 && side === 1) continue;
      B.push({ x: p.x + p.rx * side * (p.hw + 0.55), y: p.y + CURB, z: p.z + p.rz * side * (p.hw + 0.55), ry: p.h - side * Math.PI / 2 });
      P.lamp(B, r, LAMP_STYLE[theme]);
      B.pop();
    }
  }

  function boat(B, r) {
    const c = r.pick([0xe8483f, 0x3fa7e8, 0xffffff, 0xffb02e, 0x3ecf8e]);
    B.matte.add(G.slab("boat", [[-2.2, 0.9], [-1.7, 0], [1.6, 0], [2.4, 1.0]], 1.6, 0.2), c, { ao: 0.3 });
    B.matte.add(G.box(3.6, 0.1, 1.5, 0.04), 0xf3e2b8, { y: 0.85, ao: 0 });
    if (r.chance(0.6)) { B.matte.add(G.cyl(0.05, 0.06, 4.4, 5), 0x7a5236, { y: 3.0, ao: 0 }); B.matte.add(G.slab("sail", [[0, 0], [1.9, 0], [0, 3.4]], 0.05), 0xfffaf0, { x: 0.1, y: 1.3, ao: 0.1 }); }
    else { B.matte.add(G.box(1.3, 0.9, 1.1, 0.12, 2), 0xfffaf0, { x: -0.5, y: 1.35, ao: 0.15 }); B.matte.add(G.box(1.5, 0.1, 1.3, 0.04), c, { x: -0.5, y: 1.85, ao: 0 }); }
  }

  const world = {
    group, baseY, base, chunks,
    /** Keeps the pieces near the rider built (and, in the endless shift, removes those far behind). */
    update(s, cam) {
      base.position.x = cam.x; base.position.z = cam.z;
      if (!lazy) return;
      const c = Math.floor(s / CHUNK);
      let built = 0;
      for (let i = Math.max(0, c - 2); i <= Math.min(nChunks - 1, c + 7); i++) if (!chunks[i] && built < 1) { chunks[i] = buildChunk(i); built++; }
      for (let i = Math.max(0, c - 12); i < c - 3; i++) if (chunks[i]) { disposeGroup(chunks[i]); group.remove(chunks[i]); chunks[i] = null; }
    },
    /** Builds everything now (routes), or the first stretch (endless). */
    buildAll() { const n = lazy ? Math.min(nChunks, 8) : nChunks; for (let i = 0; i < n; i++) if (!chunks[i]) chunks[i] = buildChunk(i); },
    /** Builds one more piece; returns false when all are there. For a loading bar. */
    buildNext() { const n = lazy ? Math.min(nChunks, 8) : nChunks; for (let i = 0; i < n; i++) if (!chunks[i]) { chunks[i] = buildChunk(i); return i < n - 1; } return false; },
    progress() { const n = lazy ? Math.min(nChunks, 8) : nChunks; let c = 0; for (let i = 0; i < n; i++) if (chunks[i]) c++; return c / n; },
    dispose() {
      for (const c of chunks) if (c) disposeGroup(c);
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      baseMat.dispose();
      group.removeFromParent();
    },
  };
  return world;
}

function disposeGroup(g) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
const _a = new THREE.Color(), _b = new THREE.Color();
function blend(a, b, t) { _a.setHex(a, THREE.LinearSRGBColorSpace); _b.setHex(b, THREE.LinearSRGBColorSpace); return _a.lerp(_b, t).getHex(THREE.LinearSRGBColorSpace); }
