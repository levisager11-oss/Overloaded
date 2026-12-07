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
  const cols = 7;
  PARCEL_IDS.forEach((id, i) => {
    const p = makeParcel(id, mats);
    p.position.set((i % cols) * 1.25, 0, -Math.floor(i / cols) * 1.6);
    p.rotation.y = 0.5;
    eng.scene.add(p);
  });
  cx = 3.75; cz = -1.6; dist = Number(q.get("d") || 7.5); cy = 0.4;
} else {
  const mod = await import("./gallery-extra.js");
  if (what === "world") { await mod.setupWorld(eng, mats, q); own = true; }
  else if (what === "props") ({ cx, cz, dist, cy } = await mod.setupProps(eng, mats, q));
  else ({ cx, cz, dist, cy } = await mod.setup(eng, mats, q));
}
const a = Number(q.get("a") || 0.35), el = Number(q.get("el") || 0.45);
if (!own) { eng.camera.fov = 40; eng.camera.updateProjectionMatrix();
eng.camera.position.set(cx + Math.sin(a) * dist * Math.cos(el), cy + Math.sin(el) * dist, cz + Math.cos(a) * dist * Math.cos(el));
eng.camera.lookAt(cx, cy, cz);
eng.focusY = 0.5; eng.follow(cx, 0, cz); floor.visible = true; } else floor.visible = false;
eng.resize(true);
function loop() { eng.resize(); eng.render(0.016); requestAnimationFrame(loop); }
loop();
window.__tris = () => { let n = 0; eng.scene.traverse((o) => { if (o.isMesh && o.visible) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return Math.round(n); };
window.__trisBy = () => { const o = {}; eng.scene.traverse((m) => { if (m.isMesh) { const k = Object.keys(mats).find((k) => mats[k] === m.material) || (m.material.map ? "road" : "other"); o[k] = (o[k] || 0) + Math.round((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3); } }); return o; };
window.__ready = true;
