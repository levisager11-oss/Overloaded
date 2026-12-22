// Little pictures for the menus, drawn from the real models on a small extra canvas: the parcels (parcel book,
// results), the bikes, parts and bells (garage), and the player's own courier with every hat, haircut, face and
// jacket (wardrobe). They are made when a screen asks for them, one at a time while the phone has nothing else to do.
//
// A picture's key says what is on it: "parcel/anvil", "bike/bmx/red", "hat/cap/<skin>/<hair>/<hairCol>/<eyes>/<face>/<jersey>" ...
import * as THREE from "three";
import { makeParcel } from "../render/parcelModels.js";
import { createRider } from "../render/rider.js";
import { headGeometry, FACE } from "../render/riderBody.js";
import { Builder, G, KIND, withShapes } from "../render/builder.js";
import { film } from "../render/film.js";
import { PARCEL_IDS, PARCELS } from "../data/parcels.js";
import { DEFAULT_LOOK, PAINTS, JERSEYS, PARTS } from "../data/bikes.js";

const SIZE = 192, made = new Map(), todo = [];
let mats = null, canWork = () => true, r = null, scene = null, cam = null, timer = 0, busy = false;
export const thumb = (key) => made.get(key) || "";
export const parcelKey = (id) => `parcel/${id}`;
/** The key of a picture of one thing out of the wardrobe or the garage, worn by the courier with this look. */
export function lookKey(kind, id, look) {
  if (kind === "bike") return `bike/${id}/${look.paint}`;
  if (kind === "part" || kind === "bell") return `${kind}/${id}`;
  if (kind === "wear") return `wear/${id}/${look.jersey}`;
  const l = { ...look, [kind]: id };
  // haircuts and faces show without a hat, or it would hide them
  if (kind !== "hat") l.hat = "none";
  return ["head", kind === "hat" || kind === "hair" ? "far" : "near", l.hat, l.skin, l.hair, l.hairCol, l.eyes, l.face, l.jersey, l.paint].join("/");
}
/** Fills in src on every <img data-thumb="key"> once its picture exists. */
export function fillThumbs(root = document) { for (const im of root.querySelectorAll("img[data-thumb]")) { const src = made.get(im.dataset.thumb); if (src && im.getAttribute("src") !== src) { im.src = src; im.classList.add("in"); } } }

/** m: the shared materials. ok(): false while the pictures should wait (a ride is on). */
export function makeThumbs(m, ok) { mats = m; if (ok) canWork = ok; }

function setup() {
  if (r) return true;
  try { r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch { todo.length = 0; return false; }
  r.setSize(SIZE, SIZE, false); r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
  scene = new THREE.Scene();
  // a bright room to mirror, so metal looks like metal
  const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = mix(vec3(0.62, 0.42, 0.3), vec3(0.72, 0.85, 1.0), smoothstep(-0.35, 0.7, n.y)); c += vec3(3.0, 2.8, 2.5) * smoothstep(0.55, 0.75, dot(n, normalize(vec3(-0.6, 0.7, 0.6)))); gl_FragColor = vec4(c, 1.0); }" })));
  scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose(); scene.environmentIntensity = 0.5;
  scene.add(new THREE.HemisphereLight(0xe6eeff, 0xffc79a, 1.35));
  const sun = new THREE.DirectionalLight(0xffe9c8, 3.1); sun.position.set(-2.2, 3.4, 3.2); scene.add(sun);
  const back = new THREE.DirectionalLight(0x9fc4ff, 1.4); back.position.set(2.5, 2, -3); scene.add(back);
  cam = new THREE.PerspectiveCamera(24, 1, 0.05, 40);
  return true;
}
const aim = (x, y, z, tx, ty, tz, fov = 24) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); };
const mesh = (b, mat = mats.gloss) => new THREE.Mesh(b.build(), mat);
/** The bells, bigger than on the bike: a bicycle bell, a bulb horn, a squeaky pig and a cowbell. */
function bellModel(id) {
  const g = new THREE.Group(), m = new Builder(), k = new Builder(), PI = Math.PI;
  if (id === "ding") {
    m.add(G.dome(0.5, 36, 16), 0xe9edf2, { y: 0.24, sy: 0.72, ao: 0 }); m.add(G.torus(0.5, 0.035, 10, 40), 0xd7dce4, { y: 0.25, rx: PI / 2, ao: 0 }); m.add(G.sphere(0.075, 16, 10), 0xf3f5f8, { y: 0.61, ao: 0 });
    k.add(G.cyl(0.4, 0.44, 0.12, 32), 0x3a3f4c, { y: 0.16, ao: 0 }); k.add(G.box(0.36, 0.09, 0.16, 0.04, 3), 0xe2402c, { x: 0.55, y: 0.2, z: 0.16, ry: -0.5, ao: 0 }); k.add(G.box(0.3, 0.16, 0.3, 0.05, 2), 0x3a3f4c, { y: 0.06, ao: 0 });
  } else if (id === "honk") {
    m.add(G.lathe("horn", [[0.035, -0.55], [0.045, -0.2], [0.07, 0.05], [0.13, 0.26], [0.27, 0.42], [0.285, 0.43], [0.26, 0.425], [0.11, 0.27], [0.05, 0.05]], 36), 0xf2c04a, { y: 0.42, x: 0.18, rz: -1.15, ao: 0 });
    k.add(G.sphere(0.24, 28, 20), 0x30303a, { x: -0.42, y: 0.18, sy: 0.92, ao: 0 }); m.add(G.torus(0.09, 0.035, 10, 24), 0xf2c04a, { x: -0.22, y: 0.26, ry: PI / 2, rz: 0.4, ao: 0 });
  } else if (id === "squeak") {
    k.add(G.sphere(0.42, 32, 22), 0xff9fb8, { y: 0.42, sx: 1.12, ao: 0.1 }); k.add(G.cyl(0.15, 0.17, 0.14, 24), 0xff86a6, { y: 0.4, z: 0.42, rx: PI / 2, ao: 0 });
    for (const s of [-1, 1]) { k.add(G.sphere(0.028, 10, 8), 0x7a3148, { x: s * 0.06, y: 0.4, z: 0.49, sz: 0.4, ao: 0 }); k.add(G.sphere(0.05, 14, 10), 0x2b2430, { x: s * 0.16, y: 0.56, z: 0.35, ao: 0 }); k.add(G.sphere(0.017, 8, 6), 0xffffff, { x: s * 0.15, y: 0.58, z: 0.395, ao: 0 }); k.add(G.cone(0.13, 0.24, 14), 0xff86a6, { x: s * 0.27, y: 0.79, z: 0.08, rz: -s * 0.55, sz: 0.55, ao: 0 }); k.add(G.sphere(0.1, 14, 10), 0xff86a6, { x: s * 0.24, y: 0.07, z: 0.16, ao: 0 }); }
  } else {
    m.add(G.lathe("cow", [[0.02, 0.62], [0.2, 0.61], [0.25, 0.56], [0.34, 0.1], [0.37, 0.02], [0.35, 0], [0.3, 0.06]], 36), 0xd9a43c, { y: 0.08, sz: 0.66, ao: 0.15 }); m.add(G.torus(0.355, 0.022, 8, 40), 0xf0c263, { y: 0.11, rx: PI / 2, sy: 0.66, ao: 0 });
    k.add(G.torus(0.13, 0.045, 10, 26), 0x7a3f22, { y: 0.8, sy: 0.9, ao: 0 }); m.add(G.sphere(0.085, 14, 10), 0x8a6a34, { y: 0.06, ao: 0 });
  }
  if (!m.empty) g.add(mesh(m, mats.metal)); if (!k.empty) g.add(mesh(k));
  return g;
}
/** Puts one model in front of the camera. Returns it and how to throw it away. */
function stage(key) {
  const [what, ...a] = key.split("/");
  if (what === "parcel") {
    const id = a[0], p = PARCELS[id], m = makeParcel(id, mats, false), size = Math.max(p.h, p.w * 1.1), d = size * 2.75;
    m.rotation.y = 0.55; aim(d * 0.5, p.h / 2 + d * 0.36, d * 0.82, 0, p.h / 2, 0, 28);
    return [m, () => {}];
  }
  if (what === "head") {
    const [zoom, hat, skin, hair, hairCol, eyes, face, jersey, paint] = a, look = { ...DEFAULT_LOOK, hat, skin, hair, hairCol, eyes, face };
    const m = new THREE.Mesh(headGeometry(look, PAINTS[paint].hex, JERSEYS[jersey].hex), mats.matte), mi = m.morphTargetInfluences;
    if (mi) mi[FACE.joy] = zoom === "near" ? 0.35 : 0.8;
    m.rotation.y = zoom === "near" ? -0.12 : -0.5;
    if (zoom === "near") aim(0, 0.24, 1.6, 0, 0.205, 0, 15.5); else { const tall = { chef: 0.07, tophat: 0.08, viking: 0.07, propeller: 0.05, beanie: 0.05, crown: 0.05, pirate: 0.06 }[hat] ?? 0.015; aim(0, 0.33 + tall, 1.9, 0, 0.205 + tall, 0, 19.5 + tall * 40); }
    return [m, () => m.geometry.dispose()];
  }
  if (what === "bell") { const m = bellModel(a[0]); m.rotation.y = -0.45; aim(0, 1.25, 3.4, 0, a[0] === "ding" ? 0.32 : 0.42, 0, a[0] === "honk" ? 24 : 21); return [m, () => m.traverse((o) => o.geometry?.dispose())]; }
  const look = { ...DEFAULT_LOOK, hat: "none" };
  if (what === "bike") { look.bike = a[0]; look.paint = a[1]; }
  if (what === "wear") { look.wear = a[0]; look.jersey = a[1]; }
  const parts = what === "part" ? { [PARTS[a[0]].slot]: a[0] } : {}, rider = createRider(look, mats, { shadows: false, parts });
  for (let i = 0; i < 40; i++) rider.pose({ x: 0, y: 0, z: 0, h: 0, lean: 0, steer: what === "bike" ? 0.35 : 0, pedal: 0.4, wheel: 0, duck: 0, v: 5, down: 0 }, 0.05);
  if (what === "bike" || (what === "part" && a[0] !== "bungee")) rider.root.traverse((o) => { if (o.isSkinnedMesh || o.morphTargetInfluences) o.visible = false; });
  if (what === "bike") { const k = a[0] === "tandem" ? 1.3 : a[0] === "cargo" ? 1.18 : a[0] === "penny" ? 1.22 : a[0] === "bmx" || a[0] === "mtb" ? 0.92 : 1; aim(5.6 * k, 1.7 * k, 3.1 * k, 0, 0.52 * k, 0.1 * k * (a[0] === "cargo" ? 2.5 : 1), 15.5); }
  else if (what === "wear") aim(0.85, 1.7, 2.6, 0, 1.28, 0.05, 17.5);
  else if (a[0] === "springs") aim(1.75, 1.0, 1.95, 0, 0.62, 0.52, 23);
  else if (a[0] === "bungee") aim(1.9, 1.65, -0.9, 0, 1.12, -0.18, 24);
  else aim(1.5, 0.62, 1.75, 0, 0.34, 0.6, 20);
  return [rider.root, () => rider.dispose()];
}
function one(key) {
  if (made.has(key)) return;
  // the district outside the window has no say in here: its night, rain and clouds stay out of the picture
  const keep = [film.night.value, film.clouds.value, film.wet.value, film.wind.value, film.rim.value.getHex(), film.hero.value.y];
  film.night.value = 0; film.clouds.value = 0; film.wet.value = 0; film.wind.value = 0; film.rim.value.setHex(0xbcd4f4); film.hero.value.y = -99;
  try {
    const [m, bin] = withShapes(1, () => stage(key));
    scene.add(m); m.updateMatrixWorld(true);
    r.render(scene, cam);
    try { made.set(key, r.domElement.toDataURL("image/webp", 0.92)); } catch { /* no picture then */ }
    scene.remove(m); bin();
  } finally { [film.night.value, film.clouds.value, film.wet.value, film.wind.value] = keep; film.rim.value.setHex(keep[4]); film.hero.value.y = keep[5]; }
}
/** The extra canvas stays for a while (the next colour may be one tap away), then it goes. */
function rest() { clearTimeout(timer); timer = setTimeout(() => { if (todo.length || !r) return; r.dispose(); r.forceContextLoss?.(); r = null; scene = null; }, 15000); }
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 30));
function step() {
  while (todo.length && made.has(todo[0])) todo.shift();
  if (!todo.length) { busy = false; fillThumbs(); rest(); return; }
  if (!canWork()) { timer = setTimeout(step, 1000); return; }
  if (!setup()) { busy = false; return; }
  one(todo.shift()); fillThumbs();
  setTimeout(() => idle(step), 12);
}
/** Asks for pictures; the newest wishes come first. They appear by themselves in every <img data-thumb>. */
export function wantThumbs(keys) {
  if (!mats) return;
  const news = keys.filter((k) => !made.has(k));
  for (const k of news) { const i = todo.indexOf(k); if (i >= 0) todo.splice(i, 1); }
  todo.unshift(...news);
  if (busy || !todo.length) return;
  busy = true; clearTimeout(timer); idle(step);
}
/** Starts making the parcels' pictures in the background, behind whatever else is wanted. */
export function startThumbs() { const wait = todo.splice(0); wantThumbs(PARCEL_IDS.map(parcelKey)); wantThumbs(wait); }
/** Makes these pictures right now, for a screen that can't wait for them. */
export function finishThumbs(keys) {
  if (!mats || keys.every((k) => made.has(k)) || !setup()) return;
  for (const k of keys) one(k);
  fillThumbs(); if (!busy) rest();
}
