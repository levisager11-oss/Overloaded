// Dev only: a shelf with every model on it, to look at them up close.
import * as THREE from "three";
import { createEngine, createMaterials } from "../src/render/engine.js";
import { makeParcel } from "../src/render/parcelModels.js";
import { PARCEL_IDS, PARCELS } from "../src/data/parcels.js";

const q = new URLSearchParams(location.search);
const eng = createEngine(document.getElementById("c"), q.get("q") || "high");
eng.setLook(q.get("look") || "oldtown");
const mats = createMaterials();
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xcfd8e6, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
eng.scene.add(floor);
const what = q.get("what") || "parcels";
let cx = 0, cz = 0, dist = 8, cy = 1, own = false;
if (what === "parcels") {
  // all of them, or some close up: &ids=box_s,cake
  const ids = q.get("ids") ? q.get("ids").split(",") : PARCEL_IDS, cols = Number(q.get("cols") || (q.get("ids") ? ids.length : 7));
  ids.forEach((id, i) => {
    const p = makeParcel(id, mats);
    p.position.set((i % cols) * Number(q.get("gap") || 1.25), 0, -Math.floor(i / cols) * 1.6);
    p.rotation.y = Number(q.get("ry") || 0.5);
    if (q.has("tris")) { let n = 0; p.traverse((o) => { if (o.isMesh) n += o.geometry.index.count / 3; }); console.log(id, Math.round(n)); }
    eng.scene.add(p);
  });
  cx = q.get("ids") ? ((cols - 1) * Number(q.get("gap") || 1.25)) / 2 : 3.75; cz = q.get("ids") ? 0 : -1.6; dist = Number(q.get("d") || 7.5); cy = Number(q.get("cy") || 0.4);
} else {
  const mod = await import("./gallery-extra.js");
  if (what === "world") { await mod.setupWorld(eng, mats, q); own = true; }
  else if (what === "ride") { await mod.setupRide(eng, mats, q); own = true; }
  else if (what === "props") ({ cx, cz, dist, cy } = await mod.setupProps(eng, mats, q));
  else ({ cx, cz, dist, cy } = await mod.setup(eng, mats, q));
}
const a = Number(q.get("a") || 0.35), el = Number(q.get("el") || 0.45);
if (!own) { eng.camera.fov = 40; eng.camera.updateProjectionMatrix();
eng.camera.position.set(cx + Math.sin(a) * dist * Math.cos(el), cy + Math.sin(el) * dist, cz + Math.cos(a) * dist * Math.cos(el));
eng.camera.lookAt(cx, cy, cz);
eng.follow(cx, 0, cz); floor.visible = true; } else floor.visible = false;
eng.resize(true);
// ?still: one picture at a time, only when asked for (quick test pictures on machines without a graphics card)
const still = q.has("still");
eng.time = Number(q.get("time") || 1.5);
function loop() { eng.resize(); eng.render(0.016); if (!still) requestAnimationFrame(loop); }
window.__frame = (o = {}) => { window.__place?.(o); eng.time = o.time ?? eng.time; eng.resize(); const t0 = performance.now(); eng.render(0.016); eng.renderer.getContext().finish?.(); return { ms: Math.round(performance.now() - t0), calls: eng.renderer.info.render.calls }; };
window.__eng = eng;
loop();
window.__tris = () => { let n = 0; eng.scene.traverse((o) => { if (o.isMesh && o.visible) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return Math.round(n); };
window.__trisBy = () => { const o = {}; eng.scene.traverse((m) => { if (m.isMesh) { const k = Object.keys(mats).find((k) => mats[k] === m.material) || (m.material.map ? "road" : "other"); o[k] = (o[k] || 0) + Math.round((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3); } }); return o; };
window.__ready = true;
