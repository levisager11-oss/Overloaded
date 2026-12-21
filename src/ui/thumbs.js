// Little pictures of the parcels for the parcel book and the results, drawn from the real
// models on a small extra canvas. They are not needed for the title, so they are made once
// the title is up, one at a time when the phone has nothing else to do (never during a ride);
// a screen that needs them before that finishes them on the spot (finishThumbs).
import * as THREE from "three";
import { makeParcel } from "../render/parcelModels.js";
import { PARCEL_IDS, PARCELS } from "../data/parcels.js";

const made = new Map();
let mats = null, canWork = () => true, todo = null, r = null, scene = null, cam = null, timer = 0;
export const thumb = (id) => made.get(id) || "";
/** Fills in src on every <img data-thumb="id"> once its picture exists. */
export function fillThumbs(root = document) { for (const im of root.querySelectorAll("img[data-thumb]")) { const src = made.get(im.dataset.thumb); if (src && im.getAttribute("src") !== src) im.src = src; } }

/** m: the shared materials. ok(): false while the pictures should wait (a ride is on). */
export function makeThumbs(m, ok) { mats = m; if (ok) canWork = ok; }

function setup() {
  if (r) return true;
  try { r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch { todo = []; return false; }
  r.setSize(128, 128, false); r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.6); sun.position.set(-2, 4, 3); scene.add(sun);
  cam = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  return true;
}
function one() {
  const id = todo.shift(), p = PARCELS[id], m = makeParcel(id, mats, false);
  m.rotation.y = 0.6; scene.add(m);
  const size = Math.max(p.h, p.w * 1.15), d = size * 2.9;
  cam.position.set(d * 0.55, p.h / 2 + d * 0.42, d * 0.78); cam.lookAt(0, p.h / 2, 0);
  r.render(scene, cam);
  try { made.set(id, r.domElement.toDataURL("image/png")); } catch { /* no picture then */ }
  scene.remove(m);
}
function done() {
  clearTimeout(timer);
  fillThumbs();
  if (r && !todo.length) { r.dispose(); r.forceContextLoss?.(); r = null; scene = null; }
}
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 60));
function step() {
  if (!todo.length) return done();
  if (!canWork()) { timer = setTimeout(step, 1000); return; }
  if (!setup()) return;
  one();
  if (!todo.length) return done();
  if (todo.length % 3 === 0) fillThumbs();
  timer = setTimeout(() => idle(step), 40);
}
/** Starts making the pictures in the background (once). */
export function startThumbs() {
  if (todo || !mats) return;
  todo = PARCEL_IDS.slice();
  idle(step);
}
/** Makes whatever is still missing right now, for a screen that shows them. */
export function finishThumbs() {
  if (!mats) return;
  todo ??= PARCEL_IDS.slice();
  if (!todo.length || !setup()) return;
  while (todo.length) one();
  done();
}
