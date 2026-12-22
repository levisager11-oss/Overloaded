// Dev only: draws the game's name as a film title (public/ui/logo-*.webp are made from this). ?part=over|loaded|both
import * as THREE from "three";
import { TTFLoader } from "three/examples/jsm/loaders/TTFLoader.js";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import woff from "@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff?url";

const q = new URLSearchParams(location.search), part = q.get("part") || "both", W = 2000, H = Number(q.get("h") || 1250);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c"), alpha: true, antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0, 0);
const scene = new THREE.Scene();
// a bright room to mirror: a big soft window above, a warm floor
{
  const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = mix(vec3(1.0, 0.72, 0.5) * 0.5, vec3(0.62, 0.78, 1.0), smoothstep(-0.4, 0.8, n.y)); float w = smoothstep(0.32, 0.26, abs(n.x + 0.28)) * smoothstep(0.2, 0.32, n.y) * smoothstep(0.92, 0.8, n.y) * step(0.0, n.z); gl_FragColor = vec4(c + w * 3.4, 1.0); }" })));
  scene.environment = pm.fromScene(env, 0.012).texture; scene.environmentIntensity = 0.95;
}
const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.position.set(-5, 9, 11); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 7; sun.shadow.blurSamples = 24;
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 40 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, new THREE.HemisphereLight(0xdfe9ff, 0xffc79a, 0.55));

const font = new Font(new TTFLoader().parse(await (await fetch(woff)).arrayBuffer()));
const enamel = (hex, rough = 0.26, low) => {
  const m = new THREE.MeshPhysicalMaterial({ color: hex, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.1 });
  if (low !== undefined) m.onBeforeCompile = (sh) => { // deeper colour towards the foot of the letter
    sh.uniforms.low = { value: new THREE.Color(low) };
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying float vH; void main() { vH = position.y;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying float vH; uniform vec3 low; void main() {").replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = mix(low, diffuseColor.rgb, smoothstep(-0.85, 0.55, vH));");
  };
  return m;
};
const RED = enamel(0xf2502f, 0.24, 0xb51f22), CREAM = enamel(0xfff0cd, 0.3, 0xf0b45c), SIDE = enamel(0x35203a, 0.5), KRAFT = new THREE.MeshStandardMaterial({ color: 0xd79a58, roughness: 0.82 }), TAPE = enamel(0xf4dfae, 0.4), INK = new THREE.MeshStandardMaterial({ color: 0x35203a, roughness: 0.8 });
const RUBBER = new THREE.MeshStandardMaterial({ color: 0x35203a, roughness: 0.55 }), STEEL = new THREE.MeshStandardMaterial({ color: 0xf6f1ea, roughness: 0.18, metalness: 0.75 });
const add = (g, geo, mat, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
/** A letter: a fat glossy front, standing out of a dark block that makes the outline. */
function letter(ch, mat, S = 1.7) {
  const g = new THREE.Group();
  const mk = (depth, size, off, thick) => { const t = new TextGeometry(ch, { font, size: S, depth, curveSegments: 14, bevelEnabled: true, bevelThickness: thick, bevelSize: size, bevelOffset: off, bevelSegments: 8 }); t.computeBoundingBox(); return t; };
  const front = mk(0.12, 0.15, -0.105, 0.27), back = mk(0.62, 0.13, 0.03, 0.05), bb = front.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2;
  front.translate(-cx, -cy, 0.3); back.translate(-cx, -cy, -0.5);
  add(g, front, mat); add(g, back, SIDE);
  g.userData.w = bb.max.x - bb.min.x;
  return g;
}
/** The O of OVER: a parcel with an O stamped on it. */
function boxO(S = 1.62) {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(S + 0.16, S + 0.16, 0.9, 5, 0.14), SIDE, -0.18);
  add(g, new RoundedBoxGeometry(S, S, 1.0, 6, 0.1), KRAFT, 0.06);
  add(g, new RoundedBoxGeometry(S * 0.2, S + 0.02, 0.03, 3, 0.01), TAPE, 0.555);
  // a white label, and on it a fat O in ink
  const lab = add(g, new RoundedBoxGeometry(S * 0.74, S * 0.78, 0.04, 3, 0.02), CREAM, 0.57); lab.rotation.z = 0.05;
  const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.47, 0.52, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absellipse(0, 0, 0.17, 0.22, 0, Math.PI * 2); sh.holes.push(hole);
  add(g, new THREE.ExtrudeGeometry(sh, { depth: 0.06, curveSegments: 40, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.03, bevelSegments: 6 }), RED, 0.62).rotation.z = 0.05;
  g.userData.w = S;
  return g;
}
/** The O of LOADED: a bicycle wheel. */
function wheelO(R = 0.84) {
  const g = new THREE.Group();
  add(g, new THREE.TorusGeometry(R - 0.13, 0.235, 24, 72), RUBBER, 0.02).scale.z = 1.5;
  add(g, new THREE.TorusGeometry(R - 0.14, 0.15, 24, 72), CREAM, 0.25);
  add(g, new THREE.TorusGeometry(R - 0.31, 0.045, 12, 64), STEEL, 0.22);
  for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, R - 0.33, 6), STEEL), a = (i / 14) * Math.PI * 2; s.position.set(Math.cos(a) * (R - 0.33) / 2, Math.sin(a) * (R - 0.33) / 2, 0.2); s.rotation.z = a - Math.PI / 2; s.castShadow = true; g.add(s); }
  const hub = add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.4, 24), RED, 0.2); hub.rotation.x = Math.PI / 2;
  g.userData.w = R * 2;
  return g;
}
const row = (chars, S, gap) => { const g = new THREE.Group(); let x = 0; const list = chars.map((c) => (typeof c === "function" ? c() : letter(c[0], c[1], S))); const tot = list.reduce((a, l) => a + l.userData.w + gap, -gap); for (const l of list) { l.position.x = x + l.userData.w / 2 - tot / 2; x += l.userData.w + gap; g.add(l); } return g; };
const over = row([() => boxO(1.66), ["V", RED], ["E", RED], ["R", RED]], 1.72, 0.1), loaded = row([["L", CREAM], () => wheelO(0.86), ["A", CREAM], ["D", CREAM], ["E", CREAM], ["D", CREAM]], 1.62, 0.09);
// stacked like parcels: nothing sits quite straight
[[0.02, 0.09], [0.1, -0.07], [-0.02, 0.05], [0.09, -0.09]].forEach(([y, a], i) => { over.children[i].position.y = y; over.children[i].rotation.z = a; });
[[0, 0.035], [0.02, 0], [-0.02, -0.03], [0.03, 0.03], [0, -0.025], [0.02, 0.04]].forEach(([y, a], i) => { loaded.children[i].position.y = y; loaded.children[i].rotation.z = a; });
over.position.set(0.35, 1.02, 0.1); over.rotation.z = 0.05; loaded.position.set(0, -0.92, 0);
if (part !== "loaded") scene.add(over); if (part !== "over") scene.add(loaded);
for (const g of [over, loaded]) for (const l of g.children) l.rotation.y = -l.position.x * 0.035;
const cam = new THREE.PerspectiveCamera(17, W / H, 1, 100);
cam.position.set(0.4, -1.4, Number(q.get("d") || 27)); cam.lookAt(0, 0.08, 0);
r.render(scene, cam);
window.__ready = true;
