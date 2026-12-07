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
  const s = Number(q.get("s") || 60), p = sampleAt(track, s, {});
  const r = createRider({ bike: q.get("bike") || "city", paint: "red", jersey: "orange", hat: "helmet" }, mats);
  r.pose({ x: p.x, y: p.y, z: p.z, h: p.h, lean: 0, steer: 0, pedal: 1, duck: 0, v: 8, down: 0 });
  let y = 0;
  for (const pid of (q.get("stack") || "box_m,box_l,crate,tank,box_s").split(",")) { const m = makeParcel(pid, mats); m.position.y = y; y += PARCELS[pid].h; r.stackRoot.add(m); }
  eng.scene.add(r.root);
  const back = Number(q.get("back") || 9), up = Number(q.get("up") || 4.2);
  eng.camera.fov = Number(q.get("fov") || 60); eng.camera.updateProjectionMatrix();
  eng.camera.position.set(p.x - Math.sin(p.h) * back, p.y + up, p.z - Math.cos(p.h) * back);
  eng.camera.lookAt(p.x + Math.sin(p.h) * 6, p.y + 2.2, p.z + Math.cos(p.h) * 6);
  world.update(s, eng.camera.position);
  eng.follow(p.x, p.y, p.z);
  return { own: true };
}

// Props on a shelf: ?what=props&set=obst|gates|gates2|marks|marks2|houses&theme=oldtown|misc|trees|finish
import { Kit } from "../src/render/builder.js";
import * as P from "../src/render/props.js";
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
  if (set === "finish") { put(10, () => P.finishZone(B, r, 3.2, 1.5)); put(10, () => P.startArch(B, 3.2, 1.5)); }
  if (set === "bumps") for (const k of ["hump", "ramp", "rails"]) put(8, () => P.bump(B, k, 3.2));
  for (const k of ["matte", "gloss", "metal", "glass", "glow", "light"]) {
    const b = B[k]; if (!b) continue; const g = b.build(); if (!g) continue;
    const mesh = new THREE.Mesh(g, mats[k === "light" ? "lit" : k]); mesh.castShadow = k !== "glow" && k !== "glass"; mesh.receiveShadow = true; eng.scene.add(mesh);
  }
  return { cx: q.has("cx") ? Number(q.get("cx")) : (x - 0.8) / 2, cz: 0, dist: Number(q.get("d") || x * 0.9 + 4), cy: Number(q.get("cy") || 1.5) };
}
