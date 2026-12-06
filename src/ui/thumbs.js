// Little pictures of the parcels for the parcel book and the results, drawn from the real
// models. They are made once, a few per frame, on a small extra canvas.
import * as THREE from "three";
import { makeParcel } from "../render/parcelModels.js";
import { PARCEL_IDS, PARCELS } from "../data/parcels.js";

const made = new Map();
let started = false;
export const thumb = (id) => made.get(id) || "";
/** Fills in src on every <img data-thumb="id"> once its picture exists. */
export function fillThumbs(root = document) { for (const im of root.querySelectorAll("img[data-thumb]")) { const src = made.get(im.dataset.thumb); if (src && im.getAttribute("src") !== src) im.src = src; } }

export function makeThumbs(mats) {
  if (started) return; started = true;
  let r;
  try { r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch { return; }
  r.setSize(128, 128, false); r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.6); sun.position.set(-2, 4, 3); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  const ids = PARCEL_IDS.slice();
  const step = () => {
    for (let n = 0; n < 3 && ids.length; n++) {
      const id = ids.shift(), p = PARCELS[id], m = makeParcel(id, mats, false);
      m.rotation.y = 0.6; scene.add(m);
      const size = Math.max(p.h, p.w * 1.15), d = size * 2.9;
      cam.position.set(d * 0.55, p.h / 2 + d * 0.42, d * 0.78); cam.lookAt(0, p.h / 2, 0);
      r.render(scene, cam);
      try { made.set(id, r.domElement.toDataURL("image/png")); } catch { /* no picture then */ }
      scene.remove(m);
    }
    fillThumbs();
    if (ids.length) setTimeout(step, 60); else { r.dispose(); r.forceContextLoss?.(); }
  };
  setTimeout(step, 400);
}
