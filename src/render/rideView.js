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
/** root: the courier's stackRoot. sync() bends the tower the way the simulation says (fly: seconds a new parcel takes to arrive). */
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
    sync(stack, dt, fly = 0) {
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
        nodes.push({ item: it, g, mesh, wait: fly, pop: 0, sx: 0, svx: 0, sz: 0, svz: 0, hop: 0, hopV: 0, strap: null });
        if (dt > 0 && !fly && i === items.length - 1 && i > 0) thumpV -= 1.2; // a new parcel lands: the tower squats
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
        if (n.wait > 0) { n.wait -= dt; if (n.wait <= 0) { thumpV -= 1.5; n.pop = 0.05; } }   // still flying over from the road
        else n.pop = Math.min(1, n.pop + dt * 2.6);
        n.mesh.visible = n.wait <= 0;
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

// ------------------------------------------------------------------ dust, sparks, confetti, letters
const PUFF = 0, SPARK = 1, PAPER = 2, DROP = 3, LETTER = 4;
/** Everything small that flies about, in one draw call. Each bit is a point that draws its own little picture. */
export function createParticles(scene, max = 620) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max), info = new Float32Array(max * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("pcolor", new THREE.BufferAttribute(col, 4));
  geo.setAttribute("psize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("pinfo", new THREE.BufferAttribute(info, 3));   // kind, how far it has turned, its own number (0 to 1)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { scale: { value: 500 } },
    vertexShader: `attribute vec4 pcolor; attribute float psize; attribute vec3 pinfo; uniform float scale; varying vec4 vC; varying vec3 vI;
      void main(){ vC = pcolor; vI = pinfo; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(psize * scale / max(0.5, -mv.z), 420.0); }`,
    fragmentShader: `varying vec4 vC; varying vec3 vI;
      void main(){
        vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; vec3 c = vC.rgb; float a = 0.0, k = vI.x, s = sin(vI.y), o = cos(vI.y); vec2 q = vec2(p.x * o - p.y * s, p.x * s + p.y * o);
        if (k < 0.5) { // a puff of dust: a few soft balls, lit from above
          float d = 9.0; for (int i = 0; i < 5; i++) { float b = float(i) * 1.257 + vI.z * 6.283; d = min(d, length(q - vec2(cos(b), sin(b)) * (0.34 + 0.1 * sin(b * 3.0 + vI.z * 9.0))) - 0.34 - 0.1 * fract(vI.z * 7.0 + float(i) * 0.37)); }
          a = smoothstep(0.16, -0.22, d); c *= 0.86 + 0.24 * smoothstep(-0.6, 0.7, p.y); }
        else if (k < 1.5) { // a spark: a star with four points and a hot middle
          vec2 r = abs(q); float st = 1.0 - (sqrt(r.x) + sqrt(r.y)); a = smoothstep(0.0, 0.28, st) + smoothstep(0.34, 0.0, length(p)) * 0.9; a = min(a, 1.0); c = mix(c, vec3(1.0), smoothstep(0.3, 0.0, length(p)) * 0.7) * 1.7; }
        else if (k < 2.5) { // a bit of paper that tumbles: one side lighter than the other
          float f = cos(vI.y * 1.7 + vI.z * 6.283), w = max(abs(f), 0.12); a = step(abs(q.x), 0.62 * w) * step(abs(q.y), 0.42); c *= f > 0.0 ? 1.05 : 0.68; }
        else if (k < 3.5) { // a drop of water
          float d = length(p); a = smoothstep(0.62, 0.5, d); c = mix(c, vec3(1.4), smoothstep(0.24, 0.1, length(p - vec2(-0.2, 0.24)))); c *= 0.85 + 0.3 * smoothstep(0.5, -0.5, p.y); }
        else { // a letter: white, a flap and a red stamp
          float f = cos(vI.y * 1.3 + vI.z * 6.283), w = max(abs(f), 0.14); vec2 u = vec2(q.x / w, q.y); a = step(abs(u.x), 0.92) * step(abs(u.y), 0.6);
          if (f > 0.0) c = mix(c, c * 0.74, smoothstep(0.07, 0.03, abs(u.y - (abs(u.x) * 0.62 - 0.02))) * step(0.0, u.y + 0.05)); else c = mix(c * 0.9, vec3(0.85, 0.16, 0.12), step(abs(u.x - 0.6), 0.18) * step(abs(u.y - 0.26), 0.2)); }
        a *= vC.a; if (a < 0.02) discard; gl_FragColor = vec4(c, a);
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
    p.g = o.g ?? 0; p.drag = o.drag ?? 1.5; p.s0 = o.s0 ?? 0.3; p.s1 = o.s1 ?? p.s0; p.kind = o.kind ?? PUFF; p.a = o.a ?? 1; p.floor = o.floor ?? -1e9;
    p.turn = o.turn ?? Math.random() * TAU; p.spin = o.spin ?? 0; p.sway = o.sway ?? 0; p.id = Math.random();
    c.setHex(o.color); p.r = c.r; p.gc = c.g; p.b = c.b;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const PARTY = [0xe8483f, 0xffd43b, 0x3fa7e8, 0x3ecf8e, 0xff7eb6, 0x8e6cf0, 0xffffff];
  const fx = {
    points, spawn,
    dust(x, y, z, n = 4, color = 0xd8c9ae, power = 1) { for (let i = 0; i < n; i++) spawn({ x: x + rnd(-0.2, 0.2), y: y + 0.12, z: z + rnd(-0.2, 0.2), vx: rnd(-1, 1) * power, vy: rnd(0.3, 1.2) * power, vz: rnd(-1, 1) * power, life: rnd(0.5, 1.05), s0: 0.3, s1: rnd(0.8, 1.35) * power, color, a: 0.5, spin: rnd(-1.2, 1.2), drag: 2.4 }); },
    burst(x, y, z, n = 14, colors = [0xffe14f, 0xffffff, 0xffb02e], power = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), e = rnd(-0.3, 1.2), v = rnd(2, 5) * power; spawn({ kind: SPARK, x, y, z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + 1.5, vz: Math.sin(a) * Math.cos(e) * v, g: 7, life: rnd(0.4, 0.85), s0: rnd(0.26, 0.55), s1: 0.03, color: colors[i % colors.length], drag: 2.2, spin: rnd(-5, 5) }); } },
    /** Water thrown up: drops in a crown and a little mist. */
    splash(x, y, z, vx = 0, vz = 0, power = 1) {
      for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), v = rnd(1.2, 3.4) * power; spawn({ kind: DROP, x: x + Math.cos(a) * 0.3, y: y + 0.08, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * v + vx * 0.4, vy: rnd(2, 5.2) * power, vz: Math.sin(a) * v + vz * 0.4, g: 13, drag: 0.5, life: rnd(0.45, 0.8), s0: rnd(0.08, 0.2), s1: 0.06, color: i % 3 ? 0xbfe0f7 : 0xffffff, a: 0.9 }); }
      for (let i = 0; i < 5; i++) spawn({ x: x + rnd(-0.4, 0.4), y: y + 0.25, z: z + rnd(-0.4, 0.4), vx: vx * 0.3 + rnd(-1, 1), vy: rnd(0.6, 1.6), vz: vz * 0.3 + rnd(-1, 1), life: rnd(0.4, 0.7), s0: 0.4, s1: 1.3, color: 0xe4f1fa, a: 0.35 });
    },
    confetti(x, y, z, n = 60, spread = 3) {
      for (let i = 0; i < n; i++) { const mail = i % 9 === 0; spawn({ kind: mail ? LETTER : PAPER, x: x + rnd(-spread, spread), y: y + rnd(0, 1.5), z: z + rnd(-spread, spread), vx: rnd(-2.5, 2.5), vy: rnd(3, 8), vz: rnd(-2.5, 2.5), g: 4.2, drag: 1.7, life: rnd(2, 3.8), s0: mail ? rnd(0.42, 0.55) : rnd(0.2, 0.36), color: mail ? 0xfffaf0 : PARTY[i % PARTY.length], spin: rnd(-7, 7), sway: rnd(0.6, 1.8) }); }
    },
    /** A paper cannon: a jet of confetti in one direction. */
    cannon(x, y, z, dx, dz, n = 40) {
      for (let i = 0; i < n; i++) { const v = rnd(5, 13), mail = i % 11 === 0; spawn({ kind: mail ? LETTER : PAPER, x, y, z, vx: dx * v * 0.5 + rnd(-1.6, 1.6), vy: v * rnd(0.75, 1), vz: dz * v * 0.5 + rnd(-1.6, 1.6), g: 6, drag: 1.5, life: rnd(2.2, 4.2), s0: mail ? 0.5 : rnd(0.2, 0.34), color: mail ? 0xfffaf0 : PARTY[i % PARTY.length], spin: rnd(-8, 8), sway: rnd(0.6, 1.8) }); }
      fx.dust(x, y, z, 5, 0xffffff, 0.8);
    },
    update(dt, camera, viewH) {
      mat.uniforms.scale.value = viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
      let any = false;
      for (let i = 0; i < max; i++) {
        const p = P[i];
        if (p.life <= 0) { size[i] = 0; continue; }
        any = true;
        p.life -= dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.turn += p.spin * dt;
        const sw = p.sway && p.vy < 0 ? Math.sin(p.turn * 0.8 + p.id * 9) * p.sway : 0;   // paper sails from side to side on its way down
        p.x += (p.vx + sw) * dt; p.y += p.vy * dt; p.z += (p.vz + sw * 0.6) * dt;
        if (p.y < p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.6; p.vz *= 0.6; }
        const u = 1 - Math.max(0, p.life) / p.max;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        col[i * 4] = p.r; col[i * 4 + 1] = p.gc; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, (1 - u) * 3);
        info[i * 3] = p.kind; info[i * 3 + 1] = p.turn; info[i * 3 + 2] = p.id;
        size[i] = p.life > 0 ? p.s0 + (p.s1 - p.s0) * (p.kind === PUFF ? 1 - (1 - u) * (1 - u) : u) : 0;
      }
      // nothing in the air (most of a ride): nothing to send to the graphics chip, nothing to draw
      points.visible = any;
      if (any) geo.attributes.position.needsUpdate = geo.attributes.pcolor.needsUpdate = geo.attributes.psize.needsUpdate = geo.attributes.pinfo.needsUpdate = true;
    },
    dispose() { scene.remove(points); geo.dispose(); mat.dispose(); },
  };
  return fx;
}

// ------------------------------------------------------------------ air rushing past
/** White streaks beside the courier: along the road when riding fast, across it in a gust. One draw call. */
export function createAir(scene, n = 46) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) at[i] = Math.random();
  geo.setAttribute("at", new THREE.InstancedBufferAttribute(at, 4));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { mid: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3(0, 0, 1) }, run: { value: 0 }, power: { value: 0 }, len: { value: 3 }, tint: { value: new THREE.Color(0xffffff) }, clear: { value: 2.1 } },
    vertexShader: `attribute vec4 at; uniform vec3 mid, dir; uniform float run, len, clear; varying vec2 vU; varying float vK;
      void main(){ vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), dir)); float along = (fract(at.x - run * (0.8 + at.w * 0.4)) - 0.5) * 34.0;
        float across = (at.y - 0.5) * 15.0; across += sign(across) * clear; vec3 p = mid + dir * along + side * across + vec3(0.0, 0.35 + at.z * at.z * 5.5, 0.0);
        vec3 q = p + dir * (position.y - 0.5) * len * (0.6 + at.w); vec3 w = normalize(cross(dir, cameraPosition - q)); q += w * position.x * 0.017 * (0.5 + at.w);
        vU = position.xy; vK = smoothstep(0.5, 0.3, abs(along) / 34.0); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
    fragmentShader: `uniform float power; uniform vec3 tint; varying vec2 vU; varying float vK; void main(){ float a = (1.0 - vU.x * vU.x) * smoothstep(0.0, 0.35, vU.y) * smoothstep(1.0, 0.6, vU.y) * vK * power; if (a < 0.01) discard; gl_FragColor = vec4(tint, a); }` });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false;
  scene.add(mesh);
  let run = 0, power = 0;
  const to = new THREE.Vector3();
  return {
    mesh,
    /** pose: the bike's, speed: 0 to 1.3 of the usual top speed, wind: the gust (its sign is the side it blows to), night: darker air. */
    update(dt, pose, speed, wind, night) {
      const gust = Math.min(1, Math.max(0, (Math.abs(wind) - 0.4) / 1.2)), fast = Math.min(1, Math.max(0, (speed - 0.72) * 2.6));
      const u = mat.uniforms, across = gust > 0.15;
      // right of the courier is (-cos h, sin h)
      if (across) to.set(-Math.cos(pose.h) * Math.sign(wind), 0, Math.sin(pose.h) * Math.sign(wind)); else to.set(-Math.sin(pose.h), 0, -Math.cos(pose.h));
      u.dir.value.lerp(to, 1 - Math.exp(-6 * dt)); if (u.dir.value.lengthSq() < 0.01) u.dir.value.copy(to); u.dir.value.normalize();
      const want = Math.max(gust * 0.5, fast * 0.34) * (night ? 0.6 : 1);
      power += (want - power) * (1 - Math.exp(-4 * dt));
      run = (run + dt * (across ? 0.42 : 0.16 + speed * 0.4)) % 1000;
      mesh.visible = power > 0.02;
      u.mid.value.set(pose.x, pose.y, pose.z); u.run.value = -run; u.power.value = power; u.len.value = across ? 2.4 : 2 + speed * 2.4; u.clear.value = across ? 0 : 1.7;
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}

// ------------------------------------------------------------------ things on the road
let ringGeo = null, strapGeo = null, beamGeo = null;
function shared() {
  if (ringGeo) return;
  ringGeo = new THREE.PlaneGeometry(2.6, 2.6); ringGeo.rotateX(-Math.PI / 2);
  beamGeo = new THREE.CylinderGeometry(0.66, 0.7, 2.6, 24, 1, true); beamGeo.translate(0, 1.3, 0);
  const b = new Builder();
  b.add(G.torus(0.36, 0.09, 8, 20), 0xff8a3c, { ao: 0 });
  b.add(G.box(0.26, 0.3, 0.2, 0.05), 0xcfd6e0, { x: 0.36, ao: 0 });
  b.add(G.box(0.12, 0.18, 0.22, 0.03), 0x39405a, { x: 0.36, ao: 0 });
  strapGeo = b.build();
}

/** How long a picked parcel flies from the road to the top of the tower (only the picture: it counts at once). */
export const FLY = 0.24;
/** Parcels and straps waiting on the road, and the ones that fell. Set .top to a function that says where the tower's top is. */
export function createItems(scene, mats, run, shadows = true) {
  shared();
  const group = new THREE.Group();
  scene.add(group);
  // the mark on the road: a warm pool of light inside a turning ring of dashes, like stitches on a parcel
  const mark = (inner, outer, open = 0) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { a: { value: new THREE.Color(inner) }, b: { value: new THREE.Color(outer) }, open: { value: open } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    // seen from far away or flat along the road a pixel covers more than a line or a gap: then the lines are spread over the pixel
    // and the dashes run together into one calm ring, instead of breaking up into bright dots
    fragmentShader: `uniform vec3 a, b; uniform float open; varying vec2 vP;
      float line(float x, float w, float px){ return smoothstep(w + px, max(w - px, 0.0), abs(x)) * min(1.0, w * 2.2 / px); }
      void main(){ float d = length(vP), an = atan(vP.y, vP.x) / 6.2832 * 9.0, f = abs(fract(an) - 0.5);
        vec2 r = vP / max(d, 0.001), gx = dFdx(vP), gy = dFdy(vP);
        float px = max(length(vec2(dot(gx, r), dot(gy, r))) * 0.8, 0.012), pa = length(vec2(dot(gx, vec2(-r.y, r.x)), dot(gy, vec2(-r.y, r.x)))) / 6.2832 * 9.0 / max(d, 0.2);
        float far = smoothstep(0.05, 0.16, max(px, pa * 0.5));
        float gaps = mix(smoothstep(0.35 + max(pa, 0.012), 0.35 - max(pa, 0.012), f), 0.62, far);
        float dash = line((d - 0.86) * (1.0 + open * 2.2), 0.06, px) * gaps, thin = line(d - 0.68, 0.015, px) * 0.7 * (1.0 - far), pool = (1.0 - smoothstep(0.1, 1.25, d)) * mix(0.4, 0.5, far) * (1.0 - open);
        float o = max(max(dash, thin), pool) * (1.0 - open * open); if (o < 0.01) discard; gl_FragColor = vec4(mix(a, b, max(dash, thin)) * (1.0 + 0.5 * dash), o);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const ringMat = mark(0xffe9b8, 0xffffff), goldMat = mark(0xffc23a, 0xffd43b), burstMat = mark(0xffe9b8, 0xfff2cc, 0.01);
  const beamOf = (color, k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color(color) }, time: { value: 0 } },
    vertexShader: "varying vec3 vP; varying vec3 vN, vV; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * vec3(normal.x, 0.0, normal.z); vV = -m.xyz; gl_Position = projectionMatrix * m; }",
    fragmentShader: `uniform vec3 tint; uniform float time; varying vec3 vP, vN, vV; void main(){ float h = vP.y / 2.6, f = abs(dot(normalize(vN), normalize(vV))), an = atan(vP.z, vP.x);
      float far = smoothstep(16.0, 60.0, length(vV)), ray = mix(0.65 + 0.35 * sin(an * 7.0 + time * 1.3) * sin(an * 3.0 - time * 0.9), 0.65, far);
      // it rises softly out of the pool of light and thins out before it reaches the parcel
      gl_FragColor = vec4(tint, smoothstep(0.0, 0.16, h) * pow(1.0 - h, 2.2) * f * f * f * ray * ${k.toFixed(2)} * mix(1.0, 0.6, far)); }` });
  const beamMat = beamOf(0xffeec0, 0.34), goldBeam = beamOf(0xffc850, 0.6);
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
    const beam = new THREE.Mesh(beamGeo, rare ? goldBeam : beamMat); beam.renderOrder = 3;
    g.add(spin, ring, beam);
    g.position.set(p.x, p.y, p.z);
    group.add(g);
    const v = { g, spin, ring, beam, out: 0, phase: (p.s * 0.37) % TAU, kind };
    live.set(p, v);
    return v;
  }
  return {
    group, debris, top: null,
    update(dt, bikeS) {
      t += dt; beamMat.uniforms.time.value = goldBeam.uniforms.time.value = t;
      for (const [list, kind] of [[run.picks, "pick"], [run.straps, "strap"]]) for (const p of list) {
        let v = live.get(p);
        const ahead = p.s - bikeS;
        if (!v) { if (!p.got && ahead > -12 && ahead < 150) v = showPick(p, kind); else continue; }
        if (p.got) { // it hops up in an arc and lands on the tower; the ring on the road bursts open
          if (!v.out) { v.from = v.spin.position.clone(); v.turn = v.spin.rotation.y; v.tilt = v.spin.rotation.z; }
          v.out += dt;
          const u = Math.min(1, v.out / FLY), e = u * u * (3 - 2 * u);
          if (u < 1 && this.top) {
            this.top(_v).sub(v.g.position); if (kind === "strap") _v.y -= 0.3;
            v.spin.position.lerpVectors(v.from, _v, e); v.spin.position.y += Math.sin(Math.PI * u) * 0.75;
            v.spin.rotation.y = v.turn * (1 - e) + Math.round(v.turn / TAU) * TAU * e; v.spin.rotation.z = v.tilt * (1 - e) - Math.sin(Math.PI * u) * 0.5; v.spin.rotation.x = -Math.sin(Math.PI * u) * 0.6;
            const sq = 1 + Math.sin(Math.PI * u) * 0.16; v.spin.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
          } else v.spin.visible = false;
          const r = Math.min(1, v.out / 0.4); v.ring.scale.setScalar(1 + r * 1.5); v.beam.visible = r < 0.6; v.beam.scale.set(1 + r, 1 - r, 1 + r); v.ring.visible = r < 1; v.ring.material = burstMat; burstMat.uniforms.open.value = r;
          if (v.out > 0.45) { group.remove(v.g); live.delete(p); }
          continue;
        }
        if (ahead < -14) { group.remove(v.g); live.delete(p); continue; }
        v.spin.rotation.y = t * 1.6 + v.phase;
        v.spin.position.y = 1.05 + Math.sin(t * 2.4 + v.phase) * 0.12;
        v.spin.rotation.z = kind === "strap" ? 0.5 : Math.sin(t * 1.3 + v.phase) * 0.08;
        v.ring.rotation.y = -t * 0.7; v.ring.scale.setScalar(1 + Math.sin(t * 4 + v.phase) * 0.06);
      }
      // parcels that fell: they fly, bounce, lie about for a moment and shrink away
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.life -= dt;
        d.vy -= 16 * dt;
        d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt;
        if (d.m.position.y < d.floor) { d.m.position.y = d.floor; if (d.vy < -1.5) { d.bounce?.(d.m.position, -d.vy); d.sq = Math.min(0.32, -d.vy * 0.035); } d.vy = d.vy < -1.5 ? -d.vy * 0.38 : 0; d.vx *= 0.55; d.vz *= 0.55; d.wx *= 0.4; d.wz *= 0.4; d.wy *= 0.6; }
        d.m.rotation.x += d.wx * dt; d.m.rotation.y += d.wy * dt; d.m.rotation.z += d.wz * dt;
        d.sq = (d.sq || 0) * Math.exp(-9 * dt);
        if (d.life < 0.4) d.m.scale.setScalar(Math.max(0.001, d.life / 0.4)); else d.m.scale.set(1 + d.sq * 0.6, 1 - d.sq, 1 + d.sq * 0.6);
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
    dispose() { scene.remove(group); ringMat.dispose(); goldMat.dispose(); burstMat.dispose(); beamMat.dispose(); goldBeam.dispose(); },
  };
}
