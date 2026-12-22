import * as THREE from "three";
import { createRider } from "../src/render/rider.js";
import { BIKE_IDS } from "../src/data/bikes.js";
import { makeParcel } from "../src/render/parcelModels.js";
import { PARCELS } from "../src/data/parcels.js";

export async function setup(eng, mats, q) {
  const what = q.get("what");
  if (what === "riders") {
    // all six bikes, or one close up: &bike=city. Pose: duck, lean, steer, h, crank (radians), v,
    // brake, roll, pitch, danger, down, side, air, t (seconds of easing). Look: hat, paint, jersey.
    const hats = ["helmet", "cap", "beanie", "chef", "tophat", "viking", "propeller", "pirate", "crown"];
    const paints = ["red", "sky", "sun", "mint", "pink", "violet", "cream", "night", "gold"], jerseys = ["orange", "teal", "berry", "lime", "navy", "white", "black"];
    const num = (k, d = 0) => (q.get(k) === null ? d : Number(q.get(k)));
    const one = q.get("bike");
    const list = one ? [one] : BIKE_IDS;
    const stats = { tris: {}, meshes: {} };
    list.forEach((bike, i) => {
      const k = BIKE_IDS.indexOf(bike);
      const look = { bike, paint: q.get("paint") || paints[k % paints.length], jersey: q.get("jersey") || jerseys[k % jerseys.length], hat: q.get("hatId") || hats[(k + num("hat")) % hats.length] };
      const r = createRider(look, mats);
      const crank = num("crank", k * 0.9);
      const pedal = crank / (bike === "penny" ? 1 / 0.74 : 0.95);
      const s = { x: one ? 0 : i * 2.2, y: num("air"), z: 0, h: num("h", 0.6), lean: num("lean"), steer: num("steer"), pedal, duck: num("duck"), v: num("v", 5),
        down: num("down"), fallSide: num("side", 1), brake: num("brake"), roll: num("roll"), pitch: num("pitch"), danger: num("danger"), air: num("air") };
      const steps = Math.round(num("t", 3) * 60);
      for (let j = 0; j < steps; j++) r.pose(s, 1 / 60);
      let tris = 0, meshes = 0;
      r.root.traverse((o) => { if (o.isMesh && o.visible) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
      stats.tris[bike] = Math.round(tris); stats.meshes[bike] = meshes;
      let y = 0;
      for (const id of ["box_m", "tank", "cake"].slice(0, num("n", 3))) { const p = makeParcel(id, mats); p.position.y = y; y += PARCELS[id].h; r.stackRoot.add(p); }
      eng.scene.add(r.root);
    });
    window.__riderStats = stats;
    if (one) return { cx: num("cx"), cz: num("cz"), dist: num("d", 3.6), cy: num("cy", 1.0) };
    return { cx: 5.5, cz: 0, dist: num("d", 11), cy: 1.2 };
  }
  if (what === "cast") { // couriers side by side: every hair style, face, jacket ... (&vary=hair), without the rack's load
    const { SHOP } = await import("../src/data/bikes.js");
    const num = (k, d = 0) => (q.get(k) === null ? d : Number(q.get(k))), vary = q.get("vary") || "hair", ids = (q.get("ids") || Object.keys(SHOP[vary]).join(",")).split(","), gap = num("gap", 0.62), pick = (o, i) => Object.keys(o)[i % Object.keys(o).length];
    ids.forEach((id, i) => {
      const look = { bike: q.get("bike") || "city", paint: pick(SHOP.paint, i), jersey: pick(SHOP.jersey, i), hat: q.get("hatId") || "none", skin: pick(SHOP.skin, i * 5 + 1), eyes: pick(SHOP.eyes, i), face: pick(SHOP.face, 0), hair: pick(SHOP.hair, i * 3), hairCol: pick(SHOP.hairCol, i), wear: pick(SHOP.wear, 0) };
      for (const k in look) if (q.get(k)) look[k] = q.get(k); look[vary] = id;
      const r = createRider(look, mats), s = { x: i * gap, y: 0, z: 0, h: num("h", 0.35), lean: 0, steer: num("steer"), pedal: num("crank", 1), duck: num("duck"), v: num("v", 0), down: num("down"), danger: num("danger"), joy: num("joy"), air: num("air"), gaze: num("gaze") };
      for (let j = 0; j < 90; j++) r.pose(s, 1 / 60); eng.scene.add(r.root);
      if (q.has("tris")) { let n = 0; r.root.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; }); console.log("rider tris", Math.round(n)); }
    });
    return { cx: num("cx", (ids.length - 1) * gap / 2), cz: num("cz"), dist: num("d", 4), cy: num("cy", 1.35) };
  }
  return { cx: 0, cz: 0, dist: 8, cy: 1 };
}

// A route to fly over: ?what=world&route=oldtown&s=120 (camera behind a point at s metres)
import { createWorld } from "../src/render/world.js";
import { routeTrack, routeById, THEMES } from "../src/data/routes.js";
import { sampleAt } from "../src/sim/track.js";
export async function setupWorld(eng, mats, q) {
  const id = q.get("route") || "oldtown";
  const track = routeTrack(id);
  eng.setLook(THEMES[routeById(id).theme]);
  const t0 = performance.now();
  const world = createWorld({ eng, mats, track, seed: 3 });
  world.buildAll();
  eng.scene.add(world.group);
  window.__buildMs = Math.round(performance.now() - t0);
  const look = { ...DEFAULT_LOOK, bike: q.get("bike") || "city" }; for (const k in look) if (q.get("l_" + k)) look[k] = q.get("l_" + k);
  const r = createRider(look, mats);
  let y = 0;
  for (const pid of (q.get("stack") || "box_m,box_l,crate,tank,box_s").split(",")) { const m = makeParcel(pid, mats); m.position.y = y; y += PARCELS[pid].h; r.stackRoot.add(m); }
  eng.scene.add(r.root);
  // &friends=1: two more couriers beside this one (pictures for "Race friends")
  const pals = (q.get("friends") ? [[2.1, -1.4, { bike: "racer", paint: "mint", jersey: "berry", hat: "none", hair: "tail", hairCol: "ginger", skin: "rose", wear: "hoodie", eyes: "green" }, ["box_m", "tank", "duck"]], [-1.9, -2.6, { bike: "bmx", paint: "sun", jersey: "navy", hat: "cap", hair: "curly", hairCol: "black", skin: "deep", wear: "vest" }, ["box_l", "melon", "box_s", "cone"]]] : []).map(([d, ds, lk, st]) => { const f = createRider({ ...DEFAULT_LOOK, ...lk }, mats); let fy = 0; for (const pid of st) { const m = makeParcel(pid, mats); m.position.y = fy; fy += PARCELS[pid].h; f.stackRoot.add(m); } eng.scene.add(f.root); return { f, d, ds }; });
  // s: metres along the route; back/up/fov/side: where the camera is; turn: look to the side (radians)
  window.__world = world;
  window.__place = (o = {}) => {
    const num = (k, d) => Number(o[k] ?? q.get(k) ?? d);
    const s = num("s", 60), p = sampleAt(track, s, {}), side = num("side", 0), turn = num("turn", 0), h = p.h + turn;
    r.pose({ x: p.x, y: p.y, z: p.z, h: p.h, lean: num("lean", 0), steer: num("steer", 0), pedal: num("pedal", 1 + s), duck: num("duck", 0), v: 8, down: 0, joy: num("joy", 0), cheer: num("cheer", 0), danger: num("danger", 0) }, 1);
    r.stackRoot.rotation.z = num("tip", 0);
    r.root.visible = num("rider", 1) > 0;
    pals.forEach(({ f, d, ds }, i) => { const a = sampleAt(track, s + ds, {}); f.pose({ x: a.x - Math.cos(a.h) * d, y: a.y, z: a.z + Math.sin(a.h) * d, h: a.h, lean: i ? -0.1 : 0.12, steer: 0, pedal: 2 + i, duck: 0, v: 8, down: 0, joy: i ? 1 : 0.4, danger: i ? 0 : 0.6 }, 1); f.stackRoot.rotation.z = i ? 0.07 : -0.1; });
    const back = num("back", 9), up = num("up", 4.2), rx = -Math.cos(p.h), rz = Math.sin(p.h);
    eng.camera.fov = num("fov", 60); eng.camera.updateProjectionMatrix();
    eng.camera.position.set(p.x - Math.sin(h) * back + rx * side, p.y + up, p.z - Math.cos(h) * back + rz * side);
    const to = num("to", 6), pan = num("pan", 0);
    eng.camera.lookAt(p.x + Math.sin(h) * to + rx * side + Math.cos(h) * pan, p.y + num("aim", 2.2), p.z + Math.cos(h) * to + rz * side - Math.sin(h) * pan);
    eng.focus = num("focus", Math.max(4, back));
    world.update(s, eng.camera.position);
    eng.follow(p.x, p.y, p.z);
  };
  window.__place();
  return { own: true };
}

// Props on a shelf: ?what=props&set=obst|gates|gates2|marks|marks2|houses&theme=oldtown|misc|trees|finish
import { Kit } from "../src/render/builder.js";
import * as P from "../src/render/props.js";
import { createSession } from "../src/game/session.js";
import * as bikeSim from "../src/sim/bike.js";
import * as stack from "../src/sim/stack.js";
import { DEFAULT_LOOK } from "../src/data/bikes.js";
import { house } from "../src/render/houses.js";
import { rng } from "../src/util.js";
export async function setupProps(eng, mats, q) {
  const set = q.get("set") || "obst", night = q.get("look") === "night";
  const B = new Kit({ night });
  const r = rng(Number(q.get("seed") || 5));
  let x = 0; const gap = (w) => { const at = x + w / 2; x += w + Number(q.get("gap") || 0.8); return at; };
  const put = (w, fn, ry = 0) => { B.push({ x: gap(w), ry }); fn(); B.pop(); };
  if (set === "obst") for (const k of ["bollard", "crates", "barrel", "cart", "planter", "bench", "rock", "buoy"]) put(2.2, () => P.obstacle(B, r, k));
  if (set === "obst2") for (const k of ["fountain", "bandstand", "stage", "container", "tram"]) put(5.5, () => P.obstacle(B, r, k));
  const gk = { gates: ["banner", "bunting", "towngate", "arch"], gates2: ["tunnel", "awning", "branch", "crane"], gates3: ["pipe", "cablecar", "neon", "lanterns"] }[set];
  if (gk) for (const k of gk) put(11, () => P.gate(B, r, k, Number(q.get("clear") || 2.6), 3.2, -99, 99, 1.5));
  const mk = { marks: ["clocktower", "lighthouse", "windmill"], marks2: ["ship", "pond"], marks3: ["playground", "carousel"] }[set];
  if (mk) for (const k of mk) put(Number(q.get("w") || 12), () => P.landmark(B, r, k));
  if (set === "houses") for (let i = 0; i < 5; i++) { const w = 5 + (i % 3); put(w, () => house(B, { theme: q.get("theme") || "oldtown", w, d: 6, floors: 2 + (i % 3 === 1 ? 1 : 0), r })); }
  if (set === "trees") { for (const k of ["round", "pine", "poplar", "autumn", "blossom"]) put(2.6, () => P.tree(B, r, k)); put(1.5, () => P.bush(B, r)); put(1.5, () => P.flowers(B, r)); put(2, () => P.hedge(B, 2)); }
  if (set === "misc") { for (const s of ["classic", "modern", "harbour", "neon"]) put(1.4, () => P.lamp(B, r, s)); put(1, () => P.bin(B)); put(1, () => P.mailbox(B)); put(1, () => P.windsock(B, 1)); put(1.2, () => P.person(B, r, true)); put(1.2, () => P.person(B, r, false)); put(3, () => P.stall(B, r)); put(3, () => P.cafe(B, r)); put(3, () => P.dropBay(B, r)); }
  if (set === "folk") { // everyone who lives in the city, in a row, in every pose
    const { createLife } = await import("../src/render/life.js"); const n = 400, F = (v) => new Float32Array(n).fill(v), track = { n, ds: 1, len: n, x: F(-60), y: F(0), z: Float32Array.from({ length: n }, (_, i) => i - 20), h: F(0), hw: F(3), walk: F(2.4), theme: new Uint8Array(n) };
    const folk = []; for (let i = 0; i < 21; i++) folk.push({ x: (i % 7) * 0.95, y: 0, z: -Math.floor(i / 7) * 1.7, h: Number(q.get("h") || 0.2), seed: 0.01 + i * 0.0137, keep: i % 7, pose: [0, 5, 6][Math.floor(i / 7)], cheer: i === 9 || i === 12 });
    const life = createLife({ eng, track, chunks: [{ userData: { folk, smoke: [], block: [] } }], seed: 3 }); eng.scene.add(life.group); life.update(20); x = 6.5; const was = eng.render; eng.render = (dt) => { life.update(20); was(dt); };
    if (q.has("birds")) { eng.follow(3, 0, 40); }
  }
  if (set === "finish") { put(10, () => P.finishZone(B, r, 3.2, 1.5)); put(10, () => P.startArch(B, 3.2, 1.5)); }
  if (set === "bumps") for (const k of ["hump", "ramp", "rails"]) put(8, () => P.bump(B, k, 3.2));
  for (const k of ["matte", "gloss", "metal", "glass", "glow", "light", "fine"]) {
    const b = B[k]; if (!b) continue; const g = b.build(); if (!g) continue;
    const mesh = new THREE.Mesh(g, mats[k === "light" ? "lit" : k === "fine" ? "matte" : k]); mesh.castShadow = k !== "glow" && k !== "glass"; mesh.receiveShadow = true; eng.scene.add(mesh);
  }
  return { cx: q.has("cx") ? Number(q.get("cx")) : (x - 0.8) / 2, cz: 0, dist: Number(q.get("d") || x * 0.9 + 4), cy: Number(q.get("cy") || 1.5) };
}

/**
 * A ride, step by step: &route=oldtown&give=box_m,cake then places like "ev=crash&after=0.4", "t=2", "s=120&t=1" (s jumps there first).
 * The courier rides by a simple autopilot; wall=1 steers into the houses, brake=1 stands still.
 */
export async function setupRide(eng, mats, q) {
  const id = q.get("route") || "oldtown", track = routeTrack(id);
  const world = createWorld({ eng, mats, track, seed: 5 });
  world.buildAll();
  eng.scene.add(world.group);
  eng.setLook(THEMES[routeById(id).theme]);
  const look = { ...DEFAULT_LOOK }; for (const k in look) if (q.get("l_" + k)) look[k] = q.get("l_" + k);
  const seen = [];
  const ses = createSession({ eng, mats, world, track, mode: "route", kind: "route", seed: Number(q.get("seed") || 7), time: Number(q.get("clock") || routeById(id).time), silly: ["cake", "tv", "duck"], look, parts: {}, onEvent: (e) => seen.push(e.t) });
  const give = (ids) => { for (const i of ids) stack.addParcel(ses.run.stack, i); stack.recompute(ses.run.stack); };
  if (q.get("give")) give(q.get("give").split(","));
  if (q.has("strap")) ses.run.stack.strap = 1e4;
  for (let i = 0; i < 90; i++) ses.update(1 / 60, { steer: 0, brake: false, duck: false }, true);
  ses.go();
  let last = 0;
  const step = (o) => {
    const b = ses.run.bike, v = ses.view();
    let td = 0;
    for (const p of ses.run.picks) if (!p.got && p.s > b.s + 3) { td = p.s - b.s < 45 ? p.d : 0; break; }
    for (const x of ses.run.obsts) if (x.s > b.s && x.s - b.s < 22 && Math.abs(x.d - td) < 1.6) td = x.d > 0 ? x.d - 2.4 : x.d + 2.4;
    if (o.wall) td = 30;
    const rate = (b.d - last) * 60; last = b.d;
    ses.update(1 / 60, { steer: Math.max(-1, Math.min(1, (td - b.d) * 0.3 - rate * 0.22 + Number(o.steer || 0))), brake: !!o.brake, duck: !!o.duck || !!(v.gate && v.gate.duck && v.gate.dist < 16) }, false);
    eng.time += 1 / 60;
  };
  window.__ses = ses;
  window.__place = (o) => {
    if (o.s !== undefined) { bikeSim.placeBike(ses.run.bike, track, Number(o.s), Number(o.d || 0)); ses.run.lastS = Number(o.s); for (let i = 0; i < 30; i++) step(o); }
    if (o.ev) { seen.length = 0; for (let i = 0; i < 60 * 400 && !seen.includes(o.ev); i++) step(o); if (!seen.includes(o.ev)) console.log("never happened: " + o.ev, "s", ses.run.bike.s); }
    const n = Math.round(60 * Number(o.after ?? o.t ?? 0)); for (let i = 0; i < n; i++) step(o);
    o.time = eng.time;
  };
}
