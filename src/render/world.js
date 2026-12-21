// The city around a route: the road, pavements, the ground, and everything standing on it.
// It is built in pieces of 40 m, each a handful of meshes.
import * as THREE from "three";
import { Builder, Kit, G, tint } from "./builder.js";
import { roadMaterials } from "./textures.js";
import { createWater, toyPatch } from "./engine.js";
import { house } from "./houses.js";
import * as P from "./props.js";
import { THEMES, SEA_THEMES } from "../data/routes.js";
import { SURF } from "../sim/track.js";
import { rng, clamp } from "../util.js";

export const CHUNK = 40;
const CURB = 0.14, FLAT = 21, VERGE = 5.5, TC = 4, LAND_R = 100, NEAR_R = 28;
const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const WALK_COL = [0xe6d9c3, 0xf0d9b8, 0x7cc85a, 0xc9ced8, 0xd8d2c4, 0x3a3f6a, 0xa9b0bb, 0xd9cfb8, 0xf6ead0];
const GROUND_COL = [0xd9ccb4, 0xe8cfa6, 0x66bb4e, 0xbfc5d0, 0x7fbf52, 0x2c3458, 0x8f99a5, 0xc9b48a, 0xf0dca4];
const FAR_COL = [0x7cc85a, 0x86cc5e, 0x66bb4e, 0x8fd0a0, 0x7fbf52, 0x2a4450, 0x7d9a8e, 0xa6b26a, 0x9fcf7c];
const LAMP_STYLE = ["classic", "classic", "classic", "modern", "classic", "modern", "modern", "modern", "classic"];
const BEACH = 8, SAND = 0xf0dca4;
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
  const hasSea = track.theme.some((t) => SEA_THEMES.has(t));
  const night = (ti) => THEMES[ti] === "night";

  // where the road is, to keep houses off it (cells of 12 m)
  const CELL = 12, grid = new Map();
  const key = (x, z) => Math.floor(x / CELL) * 73856093 ^ Math.floor(z / CELL) * 19349663;
  for (let i = 0; i < track.n; i += 2) { const k = key(track.x[i], track.z[i]); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i); }
  const placed = new Map(); // footprints of what stands already
  function roadClear(x, z, rad) {
    let ia = -1, da = Infinity;
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const a = grid.get(key(x + gx * CELL, z + gz * CELL));
      if (!a) continue;
      for (const i of a) {
        const dx = x - track.x[i], dz = z - track.z[i], d2 = dx * dx + dz * dz, need = track.hw[i] + track.walk[i] + rad;
        if (d2 < need * need) return false;
        if (d2 < da) { da = d2; ia = i; }
      }
    }
    // not on the slope between two stretches of road at different heights (the land is not flat there)
    if (ia >= 0) {
      const leg = 30 / track.ds, near = Math.sqrt(da) + 7 + rad;
      for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
        const a = grid.get(key(x + gx * CELL, z + gz * CELL));
        if (!a) continue;
        for (const i of a) if (Math.abs(i - ia) > leg && Math.abs(track.y[i] - track.y[ia]) > 0.25 && Math.hypot(x - track.x[i], z - track.z[i]) < near) return false;
      }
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

  // ---- the land beyond the verges: a height field on a 4 m grid. Every corner takes its height
  // from the nearest road (flat beside it, then falling away), blended with the next road over
  // where two stretches pass each other, so the land of a high stretch never covers a lower
  // one. Each cell belongs to the piece whose road is nearest; corners under the road and its
  // pavements sink out of sight below the kerb, pavement and verge strips.
  const chunkStart = (ci) => Math.round((ci * CHUNK) / track.ds);
  // the piece every sample belongs to, and the theme each piece is built in (its middle sample, as buildChunk picks it)
  const sampleChunk = new Int32Array(track.n);
  for (let j = 0, c = 0; j < track.n; j++) { while (c + 1 < nChunks && chunkStart(c + 1) <= j) c++; sampleChunk[j] = c; }
  const pieceTheme = new Uint8Array(nChunks);
  for (let c = 0; c < nChunks; c++) pieceTheme[c] = track.theme[Math.min(track.n - 1, Math.round((chunkStart(c) + Math.min(track.n - 1, chunkStart(c + 1))) / 2))];
  const themeCols = THEMES.map((_, t) => [new THREE.Color(GROUND_COL[t]), new THREE.Color(FAR_COL[t])]);
  // the road's height beside sample j, al metres along it (corners take the nearest of every
  // second sample, so on a climb the height is carried forward along the slope)
  const roadY = (j, al) => {
    const a = Math.max(0, j - 1), b = Math.min(track.n - 1, j + 1);
    return track.y[j] + clamp(al, -4, 4) * (b > a ? (track.y[b] - track.y[a]) / ((b - a) * track.ds) : 0);
  };
  const flatTo = (j) => Math.max(FLAT, track.hw[j] + track.walk[j] + 18);
  function landHeight(j, d, al) {
    const top = roadY(j, al) + CURB - 0.12, flat = flatTo(j);
    const fall = clamp((top - baseY) * 1.6, 8, LAND_R - 4 - flat);
    return top + (baseY - top) * smooth01((d - flat) / fall);
  }
  function ground(ci) {
    const i0 = chunkStart(ci), i1 = Math.min(track.n - 1, chunkStart(ci + 1));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = i0; i <= i1; i++) { x0 = Math.min(x0, track.x[i]); x1 = Math.max(x1, track.x[i]); z0 = Math.min(z0, track.z[i]); z1 = Math.max(z1, track.z[i]); }
    x0 = Math.floor((x0 - LAND_R) / TC) * TC; z0 = Math.floor((z0 - LAND_R) / TC) * TC;
    const nx = Math.ceil((x1 + LAND_R - x0) / TC) + 1, nz = Math.ceil((z1 + LAND_R - z0) / TC) + 1, N = nx * nz;
    const d1 = new Float32Array(N).fill(Infinity), d2 = new Float32Array(N).fill(Infinity);
    const j1 = new Int32Array(N).fill(-1), j2 = new Int32Array(N).fill(-1);
    const leg = Math.round(30 / track.ds), xe = x0 + (nx - 1) * TC, ze = z0 + (nz - 1) * TC;
    // the nearest road point to every corner (and the nearest of another stretch): every sixth
    // sample out to LAND_R, then every second one close to the road, where it matters (a third
    // of the work, so pieces built during the endless shift don't stall a phone)
    const splat = (step, rad) => {
      const r2 = rad * rad;
      for (let j = 0; j < track.n; j += step) {
        const sx = track.x[j], sz = track.z[j];
        if (sx < x0 - rad || sx > xe + rad || sz < z0 - rad || sz > ze + rad) continue;
        const az = Math.max(0, Math.ceil((sz - rad - z0) / TC)), bz = Math.min(nz - 1, Math.floor((sz + rad - z0) / TC));
        for (let iz = az; iz <= bz; iz++) {
          const dz = z0 + iz * TC - sz, dz2 = dz * dz, wx = Math.sqrt(Math.max(0, r2 - dz2));
          const ax = Math.max(0, Math.ceil((sx - wx - x0) / TC)), bx = Math.min(nx - 1, Math.floor((sx + wx - x0) / TC));
          for (let ix = ax; ix <= bx; ix++) {
            const dx = x0 + ix * TC - sx, d = dx * dx + dz2;
            const k = iz * nx + ix;
            if (d < d1[k]) {
              if (j1[k] >= 0 && Math.abs(j - j1[k]) > leg) { d2[k] = d1[k]; j2[k] = j1[k]; }
              d1[k] = d; j1[k] = j;
            } else if (d < d2[k] && Math.abs(j - j1[k]) > leg) { d2[k] = d; j2[k] = j; }
          }
        }
      }
    };
    splat(6, LAND_R);
    splat(2, NEAR_R);
    // the cells this piece owns (the road nearest to the cell is in this piece), and the corners
    // it needs: theirs (1) and the next ones round them, for the slope of the land (2)
    const own = new Uint8Array(N), need = new Uint8Array(N);
    for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix, b = a + 1, c = a + nx, d = c + 1;
      let o = a;
      if (d1[b] < d1[o]) o = b;
      if (d1[c] < d1[o]) o = c;
      if (d1[d] < d1[o]) o = d;
      if (j1[o] < 0 || sampleChunk[j1[o]] !== ci) continue;
      own[a] = 1; need[a] = need[b] = need[c] = need[d] = 1;
    }
    for (let k = 0; k < N; k++) if (need[k] & 1) {
      const ix = k % nx;
      if (ix > 0) need[k - 1] |= 2;
      if (ix < nx - 1) need[k + 1] |= 2;
      if (k >= nx) need[k - nx] |= 2;
      if (k + nx < N) need[k + nx] |= 2;
    }
    // heights, colours and which corners are by the road or over the sea
    const hgt = new Float32Array(N), flag = new Uint8Array(N); // 1: by the road, 2: sea, 4: no road near
    const col = new Float32Array(N * 3);
    const alongOf = (i, vx, vz) => (vx - track.x[i]) * Math.sin(track.h[i]) + (vz - track.z[i]) * Math.cos(track.h[i]);
    for (let k = 0; k < N; k++) {
      if (!need[k]) continue;
      const j = j1[k];
      if (j < 0) { hgt[k] = baseY; flag[k] = 4; continue; }
      const vx = x0 + (k % nx) * TC, vz = z0 + Math.floor(k / nx) * TC;
      const da = Math.sqrt(d1[k]), e = track.hw[j] + track.walk[j];
      const th = track.h[j], side = (vx - track.x[j]) * -Math.cos(th) + (vz - track.z[j]) * Math.sin(th);
      const along = alongOf(j, vx, vz), theme = pieceTheme[sampleChunk[j]];
      let h = landHeight(j, da, along);
      if (j2[k] >= 0) {
        const db = Math.sqrt(d2[k]);
        const t = smooth01(0.5 + (da - db) / 14) * smooth01((da - e - VERGE - 1) / 3);
        if (t > 0) h += (landHeight(j2[k], db, alongOf(j2[k], vx, vz)) - h) * t;
      }
      // a corner under the road, kerb or pavement sinks below them, so the land reaches right
      // under the verge and no gap opens at its outer edge
      const pastEnd = (j < 2 && along < 0) || (j > track.n - 3 && along > 0);
      if (da < e + 0.5 && !pastEnd) { h = roadY(j, along) - 0.4; flag[k] |= 1; }
      hgt[k] = h;
      if (SEA_THEMES.has(theme) && side > 0) flag[k] |= 2;
      const gc = themeCols[theme][0], fc = themeCols[theme][1];
      const n = 1 + Math.sin(vx * 0.11 + vz * 0.07) * Math.sin(vz * 0.13 - vx * 0.05) * 0.05, f = smooth01((da - flatTo(j)) / 5);
      col[k * 3] = (gc.r + (fc.r - gc.r) * f) * n; col[k * 3 + 1] = (gc.g + (fc.g - gc.g) * f) * n; col[k * 3 + 2] = (gc.b + (fc.b - gc.b) * f) * n;
    }
    // the cells this piece owns
    const pos = [], nor = [], cols = [], idx = [], map = new Int32Array(N).fill(-1);
    const vert = (k) => {
      if (map[k] >= 0) return map[k];
      const ix = k % nx, iz = Math.floor(k / nx);
      const hl = hgt[iz * nx + Math.max(0, ix - 1)], hr = hgt[iz * nx + Math.min(nx - 1, ix + 1)];
      const hd = hgt[Math.max(0, iz - 1) * nx + ix], hu = hgt[Math.min(nz - 1, iz + 1) * nx + ix];
      const gx = (hr - hl) / (2 * TC), gz = (hu - hd) / (2 * TC), il = 1 / Math.hypot(gx, 1, gz);
      map[k] = pos.length / 3;
      pos.push(x0 + ix * TC, hgt[k], z0 + iz * TC); nor.push(-gx * il, il, -gz * il); cols.push(col[k * 3], col[k * 3 + 1], col[k * 3 + 2]);
      return map[k];
    };
    for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix, b = a + 1, c = a + nx, d = c + 1;
      if (!own[a] || ((flag[a] | flag[b] | flag[c] | flag[d]) & 6) !== 0 || (flag[a] & flag[b] & flag[c] & flag[d] & 1)) continue;
      const va = vert(a), vb = vert(b), vc = vert(c), vd = vert(d);
      idx.push(va, vc, vb, vb, vc, vd);
    }
    if (!idx.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mats.matte);
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Builds piece ci at once. */
  function buildChunk(ci) {
    const it = chunkSteps(ci);
    for (;;) { const r = it.next(); if (r.done) return r.value; }
  }
  // the same in small steps (it pauses after each part and each house or tree), so the endless
  // shift can spread a piece over several frames instead of stalling one
  function* chunkSteps(ci) {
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

    yield;
    const land = ground(ci);
    if (land) g.add(land);
    yield;

    // ---- kerb, pavement and the ground beyond, both sides
    const m = B.matte;
    const walkC = WALK_COL[theme], groundC = GROUND_COL[theme], farC = FAR_COL[theme];
    for (let i = i0; i < i1; i += 2) {
      const a = at(i), b = at(Math.min(i + 2, i1));
      const slab = Math.floor(i / 2) % 2 ? 0.94 : 1;
      for (const side of [-1, 1]) {
        const sea = SEA_THEMES.has(theme) && side === 1;
        const pt = (p, d, y) => [p.x + p.rx * d * side, p.y + y, p.z + p.rz * d * side];
        // a strip from o0 to o1 metres past the kerb (w0/w1: plus the pavement), each end at its own road width
        const q = (o0, y0, o1, y1, col, sh = 1, w0 = 0, w1 = 0) => {
          const ea = (o, w) => a.hw + o + w * a.walk, eb = (o, w) => b.hw + o + w * b.walk;
          const A = pt(a, ea(o0, w0), y0), Bp = pt(b, eb(o0, w0), y0), C = pt(b, eb(o1, w1), y1), D = pt(a, ea(o1, w1), y1);
          if (side > 0) m.quad(A, D, C, Bp, col, sh); else m.quad(A, Bp, C, D, col, sh);
        };
        q(0, 0, 0, CURB, tint(walkC, -0.25));
        q(0, CURB, 0.3, CURB, tint(walkC, -0.12), 1);
        q(0.3, CURB, 0, CURB, walkC, slab, 0, 1);
        if (sea && theme === BEACH) { q(0, CURB, 0.6, CURB - 0.25, tint(SAND, 0.05), 1, 1, 1); q(0.6, CURB - 0.25, 13, -1.6, SAND, 1, 1, 1); continue; }
        if (sea) { q(0, CURB, 2.2, CURB, 0xb9bfc9, slab, 1, 1); q(2.2, CURB, 2.2, -2.5, 0x8f96a3, 1, 1, 1); continue; }
        // the verge; the land beyond it is one height field (ground() above)
        q(0, CURB, VERGE, CURB - 0.04, groundC, 1, 1, 1);
      }
      // the line down the middle of plain roads
      if ((a.surf === SURF.asphalt || a.surf === SURF.wet) && Math.floor(i / 2) % 3 === 0 && a.hw < 7) {
        const A = [a.x - a.rx * 0.09, a.y + 0.02, a.z - a.rz * 0.09], Bq = [a.x + a.rx * 0.09, a.y + 0.02, a.z + a.rz * 0.09];
        const C = [b.x + b.rx * 0.09, b.y + 0.02, b.z + b.rz * 0.09], D = [b.x - b.rx * 0.09, b.y + 0.02, b.z - b.rz * 0.09];
        m.quad(A, Bq, C, D, isNight ? 0xc9ceea : 0xf5f3ee);
      }
    }

    yield;
    // ---- road details: a zebra crossing now and then, manhole covers, a drain at the kerb
    {
      const mm = B.matte;
      const busy = (sa, rad) => track.feats.some((f) => (f.t === "obst" || f.t === "gate" || f.t === "bump" || f.t === "deliver") && Math.abs(f.s - sa) < rad + (f.t === "gate" ? 3 : 0));
      const dr = rng(seed * 53 + ci * 17 + 3);
      const crossAt = ci % 4 === 1 ? s0 + 14 + dr() * 10 : -1;
      // flat covers would stick out of a steep road at one edge, so they only go where it is fairly level
      const steep = (i) => Math.abs(track.y[Math.min(track.n - 1, i + 1)] - track.y[Math.max(0, i - 1)]) / (2 * track.ds) > 0.035;
      const okSurf = (a, i) => (a.surf === SURF.asphalt || a.surf === SURF.wet || a.surf === SURF.cobble || a.surf === SURF.bricks) && !steep(i);
      if (crossAt > 0 && crossAt + 4 < s1) {
        const i = Math.round(crossAt / track.ds), a = at(i), b = at(i + 3);
        if (a.surf === SURF.asphalt || a.surf === SURF.wet) if (Math.abs(a.k) < 0.006 && !busy(crossAt, 7) && a.hw < 7) {
          const n = Math.floor(a.hw * 2 / 0.9), c = isNight ? 0xc9ceea : 0xf5f3ee;
          for (let j = 0; j < n; j++) {
            const d = -a.hw + 0.45 + (j + 0.5) * ((a.hw * 2 - 0.9) / n), w = 0.24;
            const P = (p, dd) => [p.x + p.rx * dd, p.y + 0.02, p.z + p.rz * dd];
            mm.quad(P(a, d - w), P(a, d + w), P(b, d + w), P(b, d - w), c);
          }
        }
      }
      for (let k = 0; k < 2; k++) {
        const sm = s0 + 6 + dr() * (CHUNK - 12);
        const a = at(Math.round(sm / track.ds));
        if (!okSurf(a, Math.round(sm / track.ds)) || busy(sm, 5) || dr() < 0.35) continue;
        const dd = (dr() - 0.5) * a.hw * 1.0;
        const x = a.x + a.rx * dd, z = a.z + a.rz * dd;
        mm.add(G.cyl(0.4, 0.4, 0.03, 12), isNight ? 0x39405a : 0x666b7e, { x, y: a.y + 0.02, z, ao: 0 });
        mm.add(G.cyl(0.3, 0.3, 0.035, 12), isNight ? 0x2a3048 : 0x555a6c, { x, y: a.y + 0.03, z, ao: 0 });
      }
      for (let sm = s0 + 9 + dr() * 14; sm < s1 - 2; sm += 30 + dr() * 20) {
        const a = at(Math.round(sm / track.ds)); if (!okSurf(a, Math.round(sm / track.ds)) || busy(sm, 4)) continue;
        const side = dr() < 0.5 ? -1 : 1, d = (a.hw - 0.22) * side;
        const t = { x: a.x + a.rx * d, y: a.y + 0.025, z: a.z + a.rz * d, ry: a.h };
        mm.add(G.hard(0.3, 0.02, 0.7), isNight ? 0x1e2340 : 0x4a4f62, { ...t, ao: 0 });
        for (let j = -1; j <= 1; j++) mm.add(G.hard(0.04, 0.025, 0.6), isNight ? 0x39405a : 0x777d90, { x: t.x + (a.rx * j * 0.08), y: t.y + 0.012, z: t.z + a.rz * j * 0.08, ry: a.h, ao: 0 });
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
      else if (f.t === "puddle") { B.push(T(f.d, 0.012)); P.puddle(B, fr, f.r); B.pop(); }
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
    for (const side of [-1, 1]) yield* scenery(B, r, i0, i1, side, theme);

    for (const k of ["matte", "gloss", "metal", "glass", "glow", "light"]) {
      const b = B[k];
      if (!b || b.empty) continue;
      const mesh = new THREE.Mesh(b.build(), k === "light" ? lightMat : mats[k]);
      mesh.castShadow = k === "matte" || k === "gloss" || k === "metal";
      mesh.receiveShadow = k === "matte";
      if (k === "glass" || k === "light") mesh.renderOrder = 1;
      g.add(mesh);
      yield;
    }
    group.add(g);
    return g;
  }
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: true, toneMapped: false });

  function* scenery(B, r, i0, i1, side, theme) {
    const name = THEMES[theme];
    const dens = Q.scenery;
    const sea = SEA_THEMES.has(theme) && side === 1;
    let s = i0 * track.ds + r.range(0, 3);
    const end = i1 * track.ds;
    let lampAt = Math.ceil(s / 24) * 24 + (side > 0 ? 12 : 0);
    while (s < end) {
      yield;
      const i = Math.round(s / track.ds), p = at(i);
      const e = p.hw + p.walk;
      // how much room there is on this side of a bend (the inside is squeezed)
      const squeeze = 1 + p.k * side * (e + 5);
      const put = (d, ry = p.h + side * Math.PI / 2, dy = CURB) => ({ x: p.x + p.rx * side * d, y: p.y + dy, z: p.z + p.rz * side * d, ry });
      const tryPut = (d, rad) => { const x = p.x + p.rx * side * d, z = p.z + p.rz * side * d; if (!roadClear(x, z, rad * 0.55) || !spotFree(x, z, rad)) return null; take(x, z, rad); return { x, y: p.y + CURB, z, ry: p.h + side * Math.PI / 2 }; };
      if (sea && name === "beach") { // the beach: parasols, towels and people on the sand, boats further out
        const o = r.range(1.2, 5.5), y = CURB - 0.25 + ((o - 0.6) / 12.4) * (-1.6 - CURB + 0.25);
        if (r.chance(0.55 * dens)) { B.push({ ...put(e + o, p.h + r.range(-1, 1), y) }); r.chance(0.6) ? P.parasol(B, r) : P.person(B, r, r.chance(0.3)); B.pop(); }
        if (r.chance(0.12 * dens)) { const d = e + r.range(18, 32); B.push({ ...put(d, p.h + r.range(-0.4, 0.4), 0), y: -1.0 }); boat(B, r); B.pop(); }
        s += r.range(5, 9);
        continue;
      }
      if (sea) { // the quay: bollards, crates, boats
        if (r.chance(0.5)) { B.push(put(e + 1.2)); r.chance(0.5) ? P.bollard(B) : P.barrel(B); B.pop(); }
        if (r.chance(0.2 * dens)) { const d = e + r.range(8, 26); B.push({ ...put(d, p.h + r.range(-0.4, 0.4), 0), y: -1.0 }); boat(B, r); B.pop(); }
        s += r.range(7, 12);
        continue;
      }
      const builds = name === "park" ? 0.04 : name === "hills" ? 0.42 : name === "site" ? 0.55 : name === "beach" ? 0.6 : 1;
      if (r.chance(builds) && squeeze > 0.55) {
        let w = r.range(6, 10.5), d = r.range(7, 9.5);
        const floors = name === "hills" || name === "docks" ? r.int(1, 2) : name === "beach" ? 1 : name === "market" ? r.int(2, 3) : name === "harbour" ? r.int(1, 3) : r.int(2, 4);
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
          else if (name === "site" && r.chance(0.5 * dens)) { B.push({ x: sp.x + sp.rx * side * (sp.hw + sp.walk - 0.7), y: sp.y + CURB, z: sp.z + sp.rz * side * (sp.hw + sp.walk - 0.7), ry: sp.h + side * Math.PI / 2 }); r.chance(0.5) ? P.cones(B, r) : P.barrier(B, r); B.pop(); }
          else if (name === "docks" && r.chance(0.4 * dens)) { B.push({ x: sp.x + sp.rx * side * (sp.hw + sp.walk - 0.8), y: sp.y + CURB, z: sp.z + sp.rz * side * (sp.hw + sp.walk - 0.8), ry: sp.h + side * Math.PI / 2 + r.range(-0.3, 0.3) }); r.chance(0.5) ? P.barrel(B) : P.crates(B, r); B.pop(); }
          else if (r.chance(0.25 * dens) && name !== "night" && name !== "site" && name !== "docks") { B.push({ x: sp.x + sp.rx * side * (sp.hw + sp.walk - 0.7), y: sp.y + CURB, z: sp.z + sp.rz * side * (sp.hw + sp.walk - 0.7), ry: sp.h + side * Math.PI / 2 }); r.pick([P.planter, P.bench, P.mailbox, P.cafe, P.bin])(B, r); B.pop(); }
          s += w + (name === "hills" ? r.range(3, 9) : r.chance(0.12) ? r.range(2.5, 4.5) : 0.15);
          continue;
        }
      }
      // green things
      const kinds = name === "hills" ? ["pine", "pine", "round"] : name === "park" ? ["round", "round", "blossom", "autumn", "poplar"] : name === "harbour" || name === "docks" ? ["poplar", "round"] : name === "night" || name === "site" ? ["round"] : name === "beach" ? ["palm", "palm", "palm", "round"] : ["round", "poplar", "blossom"];
      const count = name === "park" || name === "hills" ? r.int(1, 3) : 1;
      for (let c = 0; c < count; c++) {
        const t = tryPut(e + r.range(1.8, name === "park" || name === "hills" ? 17 : 6), name === "docks" ? 2.2 : 1.6);
        if (!t) continue;
        B.push({ ...t, ry: r() * 6 });
        const roll = r();
        if (name === "site" && roll < 0.45) { r.chance(0.5) ? P.sandpile(B, r) : P.pipes(B, r); B.pop(); continue; }
        if (name === "docks" && roll < 0.4) { P.container(B, r); B.pop(); continue; }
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
      if (SEA_THEMES.has(theme) && side === 1 && THEMES[theme] !== "beach") continue;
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

  let waterY = 1e9, lastT = 0, job = null;
  const finishJob = () => { if (!job) return; for (;;) { const r = job.it.next(); if (r.done) { chunks[job.ci] = r.value; break; } } job = null; };
  // seconds since the last update, from the clock (update() is given no time step)
  const dtOf = () => { const t = performance.now() / 1000, d = lastT ? Math.min(0.1, t - lastT) : 0; lastT = t; return d; };
  const world = {
    group, baseY, base, chunks,
    /** Keeps the pieces near the rider built (and, in the endless shift, removes those far behind). */
    update(s, cam) {
      base.position.x = cam.x; base.position.z = cam.z;
      if (!lazy) return;
      const c = Math.floor(s / CHUNK);
      // the endless shift climbs and dips: the sea keeps a metre below the lowest road in sight
      if (hasSea) {
        const ia = clamp(Math.round((s - 40) / track.ds), 0, track.n - 1), ib = clamp(Math.round((s + 320) / track.ds), 0, track.n - 1);
        let lo = Infinity;
        for (let i = ia; i <= ib; i += 4) lo = Math.min(lo, track.y[i]);
        const want = Math.min(-1.0, lo - 1.0);
        base.position.y = waterY = waterY > 1e8 ? want : waterY + (want - waterY) * Math.min(1, dtOf() * 0.6);
      }
      // one piece at a time, a few milliseconds of it per frame
      if (!job) for (let i = Math.max(0, c - 2); i <= Math.min(nChunks - 1, c + 7); i++) if (!chunks[i]) { job = { ci: i, it: chunkSteps(i) }; break; }
      if (job) {
        const t0 = performance.now(), budget = job.ci <= c ? 40 : 3;
        for (;;) {
          const r = job.it.next();
          if (r.done) { chunks[job.ci] = r.value; job = null; break; }
          if (performance.now() - t0 > budget) break;
        }
      }
      for (let i = Math.max(0, c - 12); i < c - 3; i++) if (chunks[i]) { disposeGroup(chunks[i]); group.remove(chunks[i]); chunks[i] = null; }
    },
    /** Builds everything now (routes), or the first stretch (endless). */
    buildAll() { finishJob(); const n = lazy ? Math.min(nChunks, 8) : nChunks; for (let i = 0; i < n; i++) if (!chunks[i]) chunks[i] = buildChunk(i); },
    /** Builds one more piece; returns false when all are there. For a loading bar. */
    buildNext() { finishJob(); const n = lazy ? Math.min(nChunks, 8) : nChunks; for (let i = 0; i < n; i++) if (!chunks[i]) { chunks[i] = buildChunk(i); return i < n - 1; } return false; },
    /** Builds on in order for about ms milliseconds, leaving a piece half done if need be (the
     *  menu builds the rest of the district this way, so no picture waits for a whole piece).
     *  Returns false when everything is there. */
    buildSome(ms) {
      const n = lazy ? Math.min(nChunks, 8) : nChunks, t0 = performance.now();
      for (;;) {
        if (!job) {
          let i = 0;
          while (i < n && chunks[i]) i++;
          if (i >= n) return false;
          job = { ci: i, it: chunkSteps(i) };
        }
        const r = job.it.next();
        if (r.done) { chunks[job.ci] = r.value; job = null; }
        if (performance.now() - t0 > ms) return true;
      }
    },
    progress() { const n = lazy ? Math.min(nChunks, 8) : nChunks; let c = 0; for (let i = 0; i < n; i++) if (chunks[i]) c++; return c / n; },
    dispose() {
      job = null;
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
