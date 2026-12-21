// What moves during a ride, apart from the courier: the tower on the carrier, parcels waiting
// on the road, parcels flying off, dust and confetti.
import * as THREE from "three";
import { makeParcel } from "./parcelModels.js";
import { Builder, G } from "./builder.js";
import { PARCELS } from "../data/parcels.js";
import { SHED_ANGLE } from "../sim/stack.js";
import { clamp, hashStr, TAU } from "../util.js";

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const elastic = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 9));

// ------------------------------------------------------------------ the stack on the carrier
/** root: the courier's stackRoot. sync() bends the tower the way the simulation says. */
export function createStackView(root, mats, shadows = true) {
  const group = new THREE.Group();
  root.add(group);
  const nodes = [];
  const jitter = (i, id, k) => ((hashStr(id + i * 7 + k) % 1000) / 1000 - 0.5);
  // only to look at: each parcel shuffles a little on the one below, hops on bumps and shivers
  // when the tower is about to go; a strap shows while the strap holds the tower
  let lastRoll = 0, lastPitch = 0, t = 0, thump = 0, thumpV = 0, strapK = 0;
  const jolts = [];
  return {
    group, nodes,
    /** A knock from below (a bump, a landing, a kerb): it runs up the tower. */
    jolt(power = 1) { jolts.push({ at: 0, power: clamp(power, 0, 1.5) }); thumpV -= 1.6 * power; },
    sync(stack, dt) {
      dt = Math.min(dt, 0.05);
      t += dt;
      const items = stack.items;
      let keep = 0;
      while (keep < nodes.length && keep < items.length && nodes[keep].item === items[keep]) keep++;
      while (nodes.length > keep) { const n = nodes.pop(); group.remove(n.g); }
      for (let i = keep; i < items.length; i++) {
        const it = items[i], g = new THREE.Group(), mesh = makeParcel(it.id, mats, shadows);
        mesh.rotation.y = jitter(i, it.id, 1) * 0.5; mesh.position.x = jitter(i, it.id, 2) * 0.07; mesh.position.z = jitter(i, it.id, 3) * 0.05;
        g.add(mesh); group.add(g);
        nodes.push({ item: it, g, mesh, pop: 0, sx: 0, svx: 0, sz: 0, svz: 0, hop: 0, hopV: 0, strap: null });
        if (dt > 0 && i === items.length - 1 && i > 0) thumpV -= 1.2; // a new parcel lands: the tower squats
      }
      // how fast the tower swings (drives the shuffle of each parcel)
      const rollV = dt > 0 ? clamp((stack.roll - lastRoll) / dt, -4, 4) : 0, pitchV = dt > 0 ? clamp((stack.pitch - lastPitch) / dt, -4, 4) : 0;
      lastRoll = stack.roll; lastPitch = stack.pitch;
      thumpV += (-220 * thump - 16 * thumpV) * dt; thump = clamp(thump + thumpV * dt, -0.12, 0.12);
      for (const j of jolts) j.at += dt;
      while (jolts.length && jolts[0].at > 1) jolts.shift();
      const lean = Math.hypot(stack.roll, stack.pitch) / SHED_ANGLE, danger = clamp((lean - 0.68) / 0.32, 0, 1);
      strapK = clamp(strapK + (stack.strap > 0 ? dt * 3 : -dt * 4), 0, 1);
      const H = Math.max(0.2, stack.H);
      let y = 0, px = 0, py = 0, pz = 0;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], it = n.item, p = PARCELS[it.id];
        const u = (y + p.h * 0.5) / H, k = Math.pow(u, 1.25);
        const rz = stack.roll * k * 1.15 + stack.flex * Math.sin(Math.PI * u) * 0.55;
        const rx = stack.pitch * k * 1.1 + stack.flex * Math.sin(Math.PI * u * 2) * 0.12;
        // the shuffle: a damped spring pushed by the tower's swing, more near the top, less when strapped
        const loose = (0.35 + 0.65 * u) * (1 - strapK * 0.75);
        n.svx += (-260 * n.sx - 13 * n.svx - rollV * 2.2 * loose) * dt; n.sx = clamp(n.sx + n.svx * dt, -0.05, 0.05);
        n.svz += (-260 * n.sz - 13 * n.svz + pitchV * 1.6 * loose) * dt; n.sz = clamp(n.sz + n.svz * dt, -0.04, 0.04);
        // knocks reach each parcel a little later the higher it sits
        for (const j of jolts) { const dl = 0.03 + u * 0.09; if (j.at >= dl && j.at - dt < dl) n.hopV += 1.5 * j.power * (0.5 + u); }
        n.hopV += (-320 * n.hop - 18 * n.hopV) * dt - 9.8 * dt * (n.hop > 0 ? 1 : 0); n.hop = clamp(n.hop + n.hopV * dt, 0, 0.06);
        if (n.hop <= 0 && n.hopV < 0) n.hopV = 0;
        // close to tipping, the top parcels creep towards the drop and shiver
        const creep = danger * u * u, shiver = danger * u * Math.sin(t * 47 + i * 2.1) * 0.012;
        const side = Math.sign(stack.roll) * Math.min(1, Math.abs(stack.roll) / Math.max(0.01, Math.hypot(stack.roll, stack.pitch)));
        const fwd = Math.sign(stack.pitch) * Math.min(1, Math.abs(stack.pitch) / Math.max(0.01, Math.hypot(stack.roll, stack.pitch)));
        n.g.position.set(px, py, pz);
        n.g.rotation.set(rx + n.sz * 0.8, 0, rz - n.sx * 1.1);
        n.pop = Math.min(1, n.pop + dt * 2.6);
        const e = elastic(n.pop), squash = 0.84 + 0.16 * clamp(it.cond, 0, 1), sq = 1 + thump * (0.4 + 0.6 * (1 - u));
        n.mesh.scale.set(e * (2 - squash) ** 0.5 / Math.sqrt(sq), e * squash * sq, e * (2 - squash) ** 0.5 / Math.sqrt(sq));
        n.mesh.position.y = n.hop;
        n.mesh.position.x = jitter(i, it.id, 2) * 0.07 + n.sx - (creep * 0.07 * side) + shiver;
        n.mesh.position.z = jitter(i, it.id, 3) * 0.05 + n.sz + creep * 0.05 * fwd;
        n.mesh.rotation.z = (1 - it.cond) * jitter(i, it.id, 4) * 0.5 + (it.slosh || 0) * 0.25 - creep * 0.12 * side;
        // the strap: two cords up the sides of every parcel, crossed over the top one
        // (it rides on the parcel itself, so it turns, hops and squashes with it)
        if (strapK > 0 && !n.strap) { n.strap = strapMesh(it.id, mats); n.mesh.add(n.strap); }
        if (n.strap) {
          n.strap.visible = strapK > 0.01;
          const s = elastic(strapK);
          n.strap.scale.set(s, 1, s);
          n.strap.children[0].visible = i === nodes.length - 1;
        }
        const h = p.h * squash * sq;
        px += -Math.sin(rz) * h; py += Math.cos(rz) * Math.cos(rx) * h; pz += Math.cos(rz) * Math.sin(rx) * h;
        y += p.h;
      }
      this.top.set(px, py, pz);
    },
    top: new THREE.Vector3(),
    /** Where the top of the tower is in the world. */
    topWorld(out) { return group.localToWorld(out.copy(this.top)); },
    clear() { while (nodes.length) group.remove(nodes.pop().g); },
  };
}

const STRAP = 0xff7a2e, strapGeos = new Map();
/** Orange cords beside a parcel (and, as the first child, a cross over its top). */
function strapMesh(id, mats) {
  let g = strapGeos.get(id);
  if (!g) {
    const p = PARCELS[id], half = p.w / 2 + 0.02, side = new Builder(), top = new Builder();
    for (const s of [-1, 1]) side.add(G.box(0.035, p.h, 0.05, 0.012), STRAP, { x: s * half, y: p.h / 2, ao: 0 });
    top.add(G.box(half * 2 + 0.035, 0.03, 0.05, 0.012), STRAP, { y: p.h + 0.012, ao: 0 });
    top.add(G.box(0.05, 0.03, half * 2, 0.012), STRAP, { y: p.h + 0.014, ao: 0 });
    top.add(G.cyl(0.04, 0.04, 0.035, 10), 0xffd43b, { y: p.h + 0.02, ao: 0 });
    g = { side: side.build(), top: top.build() };
    g.side.userData.shared = true; g.top.userData.shared = true;
    strapGeos.set(id, g);
  }
  const m = new THREE.Mesh(g.side, mats.matte), t = new THREE.Mesh(g.top, mats.matte);
  m.add(t);
  return m;
}

// ------------------------------------------------------------------ dust, sparks, confetti
export function createParticles(scene, max = 520) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("pcolor", new THREE.BufferAttribute(col, 4));
  geo.setAttribute("psize", new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: 500 } },
    vertexShader: `attribute vec4 pcolor; attribute float psize; uniform float scale; varying vec4 vC;
      void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = psize * scale / max(0.5, -mv.z); }`,
    fragmentShader: `varying vec4 vC;
      void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p);
        float a = vC.a >= 2.0 ? step(max(abs(p.x), abs(p.y)), 0.42) : smoothstep(0.5, 0.25, d);
        if (a < 0.02) discard; gl_FragColor = vec4(vC.rgb, a * min(1.0, vC.a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 5;
  scene.add(points);
  const P = [];
  for (let i = 0; i < max; i++) P.push({ life: 0 });
  let next = 0;
  const c = new THREE.Color();
  function spawn(o) {
    const p = P[next]; next = (next + 1) % max;
    p.life = p.max = o.life; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.g = o.g ?? 0; p.drag = o.drag ?? 1.5; p.s0 = o.s0 ?? 0.3; p.s1 = o.s1 ?? p.s0; p.sq = o.square ? 2 : 0; p.a = o.a ?? 1; p.floor = o.floor ?? -1e9;
    c.setHex(o.color); p.r = c.r; p.gc = c.g; p.b = c.b;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  return {
    points, spawn,
    dust(x, y, z, n = 4, color = 0xd8c9ae, power = 1) { for (let i = 0; i < n; i++) spawn({ x: x + rnd(-0.2, 0.2), y: y + 0.1, z: z + rnd(-0.2, 0.2), vx: rnd(-1, 1) * power, vy: rnd(0.4, 1.4) * power, vz: rnd(-1, 1) * power, life: rnd(0.45, 0.9), s0: 0.25, s1: 0.9 * power, color, a: 0.55 }); },
    burst(x, y, z, n = 14, colors = [0xffe14f, 0xffffff, 0xffb02e], power = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), e = rnd(-0.3, 1.2), v = rnd(2, 5) * power; spawn({ x, y, z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + 1.5, vz: Math.sin(a) * Math.cos(e) * v, g: 7, life: rnd(0.4, 0.8), s0: rnd(0.16, 0.3), s1: 0.02, color: colors[i % colors.length], drag: 2.2 }); } },
    confetti(x, y, z, n = 60, spread = 3) { const cols = [0xe8483f, 0xffd43b, 0x3fa7e8, 0x3ecf8e, 0xff7eb6, 0x8e6cf0, 0xffffff]; for (let i = 0; i < n; i++) spawn({ x: x + rnd(-spread, spread), y: y + rnd(0, 1.5), z: z + rnd(-spread, spread), vx: rnd(-2.5, 2.5), vy: rnd(3, 8), vz: rnd(-2.5, 2.5), g: 5, drag: 1.6, life: rnd(1.8, 3.4), s0: rnd(0.16, 0.3), s1: 0.14, color: cols[i % cols.length], square: true, floor: y - 0.4 }); },
    update(dt, camera, viewH) {
      mat.uniforms.scale.value = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
      let any = false;
      for (let i = 0; i < max; i++) {
        const p = P[i];
        if (p.life <= 0) { size[i] = 0; continue; }
        any = true;
        p.life -= dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.6; p.vz *= 0.6; }
        const u = 1 - Math.max(0, p.life) / p.max;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        col[i * 4] = p.r; col[i * 4 + 1] = p.gc; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.sq + p.a * Math.min(1, (1 - u) * 3);
        size[i] = p.life > 0 ? p.s0 + (p.s1 - p.s0) * u : 0;
      }
      // nothing in the air (most of a ride): nothing to send to the graphics chip, nothing to draw
      points.visible = any;
      if (any) geo.attributes.position.needsUpdate = geo.attributes.pcolor.needsUpdate = geo.attributes.psize.needsUpdate = true;
    },
    dispose() { scene.remove(points); geo.dispose(); mat.dispose(); },
  };
}

// ------------------------------------------------------------------ things on the road
let ringGeo = null, strapGeo = null, beamGeo = null;
function shared() {
  if (ringGeo) return;
  ringGeo = new THREE.RingGeometry(0.62, 0.82, 28); ringGeo.rotateX(-Math.PI / 2);
  beamGeo = new THREE.CylinderGeometry(0.5, 0.62, 2.4, 16, 1, true); beamGeo.translate(0, 1.2, 0);
  const b = new Builder();
  b.add(G.torus(0.36, 0.09, 8, 20), 0xff8a3c, { ao: 0 });
  b.add(G.box(0.26, 0.3, 0.2, 0.05), 0xcfd6e0, { x: 0.36, ao: 0 });
  b.add(G.box(0.12, 0.18, 0.22, 0.03), 0x39405a, { x: 0.36, ao: 0 });
  strapGeo = b.build();
}

/** Parcels and straps waiting on the road, and the ones that fell. */
export function createItems(scene, mats, run, shadows = true) {
  shared();
  const group = new THREE.Group();
  scene.add(group);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
  const goldMat = ringMat.clone(); goldMat.color.setHex(0xffd43b);
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color(0xfff3c4) } },
    vertexShader: `varying float vY; void main(){ vY = position.y / 2.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 tint; varying float vY; void main(){ gl_FragColor = vec4(tint, (1.0 - vY) * (1.0 - vY) * 0.28); }` });
  const live = new Map();   // pick → view
  const debris = [];
  let t = 0;
  function showPick(p, kind) {
    const g = new THREE.Group();
    const spin = new THREE.Group();
    if (kind === "strap") { const m = new THREE.Mesh(strapGeo, mats.gloss); m.castShadow = shadows; m.scale.setScalar(1.25); spin.add(m); }
    else { const m = makeParcel(p.id, mats, shadows); m.position.y = -PARCELS[p.id].h / 2; spin.add(m); spin.scale.setScalar(1.12); }
    spin.position.y = 1.05;
    const rare = kind === "strap" || PARCELS[p.id]?.silly;
    const ring = new THREE.Mesh(ringGeo, rare ? goldMat : ringMat); ring.position.y = 0.06; ring.renderOrder = 2;
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.renderOrder = 3;
    g.add(spin, ring, beam);
    g.position.set(p.x, p.y, p.z);
    group.add(g);
    const v = { g, spin, ring, beam, out: 0, phase: (p.s * 0.37) % TAU, kind };
    live.set(p, v);
    return v;
  }
  return {
    group, debris,
    update(dt, bikeS) {
      t += dt;
      for (const [list, kind] of [[run.picks, "pick"], [run.straps, "strap"]]) for (const p of list) {
        let v = live.get(p);
        const ahead = p.s - bikeS;
        if (!v) { if (!p.got && ahead > -12 && ahead < 150) v = showPick(p, kind); else continue; }
        if (p.got) { // it jumps up and is gone
          v.out += dt * 5;
          v.spin.scale.setScalar(Math.max(0.001, 1.15 * (1 - v.out)));
          v.spin.position.y += dt * 6; v.ring.scale.setScalar(1 + v.out * 1.6); v.ring.material = v.ring.material; v.beam.visible = false;
          if (v.out >= 1) { group.remove(v.g); live.delete(p); }
          continue;
        }
        if (ahead < -14) { group.remove(v.g); live.delete(p); continue; }
        v.spin.rotation.y = t * 1.6 + v.phase;
        v.spin.position.y = 1.05 + Math.sin(t * 2.4 + v.phase) * 0.12;
        v.spin.rotation.z = kind === "strap" ? 0.5 : Math.sin(t * 1.3 + v.phase) * 0.08;
        v.ring.scale.setScalar(1 + Math.sin(t * 4 + v.phase) * 0.08);
      }
      // parcels that fell: they fly, bounce, lie about for a moment and shrink away
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.life -= dt;
        d.vy -= 16 * dt;
        d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt;
        if (d.m.position.y < d.floor) { d.m.position.y = d.floor; if (d.vy < -1.5) d.bounce?.(d.m.position, -d.vy); d.vy = d.vy < -1.5 ? -d.vy * 0.38 : 0; d.vx *= 0.55; d.vz *= 0.55; d.wx *= 0.4; d.wz *= 0.4; d.wy *= 0.6; }
        d.m.rotation.x += d.wx * dt; d.m.rotation.y += d.wy * dt; d.m.rotation.z += d.wz * dt;
        if (d.life < 0.4) d.m.scale.setScalar(Math.max(0.001, d.life / 0.4));
        if (d.life <= 0) { group.remove(d.m); debris.splice(i, 1); }
      }
    },
    /** A parcel leaves the tower. from: world point, dir: unit sideways vector, speed: the bike's. */
    fling(id, from, vx, vy, vz, floor, bounce) {
      if (debris.length > 24) { const old = debris.shift(); group.remove(old.m); }
      const m = makeParcel(id, mats, shadows);
      m.position.copy(from);
      group.add(m);
      debris.push({ m, vx, vy, vz, wx: (Math.random() - 0.5) * 9, wy: (Math.random() - 0.5) * 6, wz: (Math.random() - 0.5) * 9, life: 3.2, floor, bounce });
    },
    dispose() { scene.remove(group); ringMat.dispose(); goldMat.dispose(); beamMat.dispose(); },
  };
}
