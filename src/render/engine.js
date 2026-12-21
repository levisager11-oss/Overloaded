// The picture: renderer, light, sky, shadows and the "miniature town" finish.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

// What every painted surface shares: a soft rim of sky light (toys under a lamp), and grass
// that is not one flat green. The values follow the district (setLook).
const toy = { rim: { value: new THREE.Color(0x8fb8e8) }, time: { value: 0 }, mats: null, post: false, night: false };
const NOISE = `
  float toyHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float toyNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(toyHash(i), toyHash(i + vec2(1.0, 0.0)), f.x), mix(toyHash(i + vec2(0.0, 1.0)), toyHash(i + vec2(1.0, 1.0)), f.x), f.y); }`;
export function toyPatch(mat, { grass = true, rim = 1 } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.toyRim = toy.rim;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vToyW; varying float vToyUp;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n vToyW = (modelMatrix * vec4(transformed, 1.0)).xyz; vToyUp = normalize(mat3(modelMatrix) * objectNormal).y;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 toyRim; varying vec3 vToyW; varying float vToyUp;" + NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${grass ? `{ float tg = smoothstep(0.03, 0.14, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * smoothstep(0.75, 0.97, vToyUp);
          float tn = toyNoise(vToyW.xz * 0.13) * 0.55 + toyNoise(vToyW.xz * 1.1) * 0.45;
          diffuseColor.rgb *= 1.0 + (tn - 0.5) * 0.3 * tg;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.07, 0.72), tg * smoothstep(0.5, 0.8, toyNoise(vToyW.xz * 0.04 + 9.0)) * 0.55); }` : ""}`)
      .replace("#include <opaque_fragment>", `{ float tf = 1.0 - saturate(dot(normalize(normal), normalize(vViewPosition)));
          outgoingLight += toyRim * (tf * tf * tf) * (diffuseColor.rgb * 0.75 + 0.06) * ${rim.toFixed(2)}; }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "toy" + grass + rim;
  return mat;
}
function applyLook() {
  const m = toy.mats; if (!m) return;
  m.glow.color.setScalar(toy.post ? (toy.night ? 1.25 : 1.15) : 1);
}

/** How each district is lit. */
export const LOOKS = {
  oldtown: { skyTop: 0x4d9fe8, skyBot: 0xcfeaff, fog: 0xcde6f7, fogNear: 70, fogFar: 300, sun: 0xfff1d8, sunI: 3.1, dir: [-0.55, 0.78, 0.3], hemiSky: 0xd4ebff, hemiGround: 0xe6c9a0, hemiI: 1.05, env: 0.5, exposure: 1.02, ground: 0x8ccf68, cloud: 0xffffff },
  market:  { skyTop: 0x3f97ea, skyBot: 0xd9f0ff, fog: 0xd7ecf8, fogNear: 70, fogFar: 300, sun: 0xfff4de, sunI: 3.3, dir: [0.45, 0.82, 0.35], hemiSky: 0xd8eeff, hemiGround: 0xf0cfa0, hemiI: 1.1, env: 0.5, exposure: 1.02, ground: 0x97d36c, cloud: 0xffffff },
  park:    { skyTop: 0x58aef0, skyBot: 0xdaf3ee, fog: 0xd2efe2, fogNear: 60, fogFar: 280, sun: 0xfff6e0, sunI: 3.0, dir: [-0.4, 0.8, -0.45], hemiSky: 0xd9f2ff, hemiGround: 0xb9dc8c, hemiI: 1.1, env: 0.5, exposure: 1.0, ground: 0x7fca5e, cloud: 0xffffff },
  harbour: { skyTop: 0x2f8fe6, skyBot: 0xc9ecff, fog: 0xc4e6f8, fogNear: 80, fogFar: 340, sun: 0xfffaf0, sunI: 3.2, dir: [0.5, 0.75, -0.42], hemiSky: 0xcfeaff, hemiGround: 0xa9d2e6, hemiI: 1.1, env: 0.55, exposure: 1.0, ground: 0x8fd0a0, cloud: 0xffffff },
  hills:   { skyTop: 0x6f8fe0, skyBot: 0xffd9b0, fog: 0xf7d5b4, fogNear: 70, fogFar: 320, sun: 0xffc98a, sunI: 3.3, dir: [-0.72, 0.42, 0.55], hemiSky: 0xcdd8ff, hemiGround: 0xe0b890, hemiI: 0.95, env: 0.45, exposure: 1.04, ground: 0x93c95a, cloud: 0xffe6cf },
  night:   { skyTop: 0x070a24, skyBot: 0x2b2f78, fog: 0x1a1d52, fogNear: 45, fogFar: 230, sun: 0xa9bcff, sunI: 1.15, dir: [0.4, 0.8, -0.45], hemiSky: 0x5a66c8, hemiGround: 0x3a2f5e, hemiI: 0.95, env: 0.16, exposure: 1.08, ground: 0x2c4a52, cloud: 0x3b4190, night: true },
  docks:   { skyTop: 0x62758f, skyBot: 0xb9c5d3, fog: 0xa9b6c6, fogNear: 45, fogFar: 230, sun: 0xe4ebf4, sunI: 1.7, dir: [0.3, 0.86, -0.4], hemiSky: 0xc8d3e0, hemiGround: 0x8d98a8, hemiI: 1.35, env: 0.5, exposure: 1.06, ground: 0x6f9a86, cloud: 0xc2ccd8, rain: true },
  site:    { skyTop: 0x3f8be0, skyBot: 0xd6eafc, fog: 0xd9e6f0, fogNear: 75, fogFar: 320, sun: 0xffe7bf, sunI: 3.1, dir: [-0.5, 0.72, -0.48], hemiSky: 0xd6e6ff, hemiGround: 0xc9a77a, hemiI: 0.95, env: 0.45, exposure: 0.97, ground: 0xb9b07a, cloud: 0xffffff },
  beach:   { skyTop: 0x1f9df0, skyBot: 0xc7f2ff, fog: 0xc9f0ff, fogNear: 90, fogFar: 360, sun: 0xfffbea, sunI: 3.4, dir: [0.42, 0.8, 0.45], hemiSky: 0xd2f0ff, hemiGround: 0xf3dfaa, hemiI: 1.15, env: 0.55, exposure: 1.0, ground: 0xf0dca4, cloud: 0xffffff },
};

export const QUALITY = {
  low:    { name: "low", ratio: 1, shadows: false, shadowSize: 0, post: false, scenery: 0.5, aniso: 2, far: 230 },
  medium: { name: "medium", ratio: 1.5, shadows: true, shadowSize: 1024, post: false, scenery: 0.8, aniso: 4, far: 300 },
  high:   { name: "high", ratio: 2, shadows: true, shadowSize: 2048, post: true, scenery: 1, aniso: 8, far: 360 },
};

const SkyShader = {
  uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, night: { value: 0 }, time: toy.time },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = (projectionMatrix * p).xyww; }`,
  fragmentShader: `
    uniform vec3 top, bot, haze, sunDir, sunCol; uniform float night, time; varying vec3 vDir;
    float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    ${NOISE}
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * toyNoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
    void main(){
      vec3 d = normalize(vDir);
      float h = clamp(d.y * 1.15 + 0.08, 0.0, 1.0);
      vec3 c = mix(bot, top, pow(h, 0.62));
      float s = max(dot(d, normalize(sunDir)), 0.0);
      c += sunCol * pow(s, 5.0) * 0.14 * (1.0 - night * 0.7);
      if (d.y > 0.02) { // thin high clouds, drifting
        vec2 uv = d.xz / (d.y + 0.2) * 1.3 + time * 0.006;
        float w = smoothstep(0.5, 0.82, fbm(uv * vec2(1.0, 2.3)));
        c = mix(c, mix(vec3(1.0), sunCol, 0.35) * (1.0 - night * 0.72), w * 0.22 * smoothstep(0.04, 0.34, d.y));
      }
      if (night > 0.5) {
        vec3 g = floor(d * 150.0);
        float st = step(0.9962, hash(g)) * smoothstep(0.02, 0.3, d.y);
        c += vec3(st) * (0.45 + 0.55 * sin(time * 2.0 + hash(g + 3.0) * 40.0)) * 1.3;
        float moon = smoothstep(0.9982, 0.9986, s);
        float bite = smoothstep(0.9986, 0.999, max(dot(d, normalize(sunDir + vec3(0.03, 0.012, 0.0))), 0.0));
        c += vec3(0.95, 0.97, 1.0) * (moon * (1.0 - bite * 0.85) * 1.6 + pow(s, 60.0) * 0.22);
      } else c += sunCol * (smoothstep(0.9991, 0.9995, s) * 2.6 + pow(s, 220.0) * 0.7);
      c = mix(c, haze, pow(1.0 - clamp(d.y, 0.0, 1.0), 14.0) * 0.45);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

// One pass over the finished picture: blur above and below a sharp band (like a photo of a
// model town), darker corners, a touch more colour.
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, focus: { value: 0.5 }, blur: { value: 1 }, sat: { value: 1.22 }, vig: { value: 0.32 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 res; uniform float focus, blur, sat, vig; varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - focus);
      float amt = smoothstep(0.24, 0.6, d) * blur;
      vec2 px = amt * 2.2 * res.y / 1080.0 / res;
      vec3 c = texture2D(tDiffuse, vUv).rgb * 0.2;
      c += texture2D(tDiffuse, vUv + px * vec2( 1.0,  0.35)).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2(-1.0, -0.35)).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2( 0.35, -1.0)).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2(-0.35,  1.0)).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2( 0.75,  0.75) * 1.6).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2(-0.75,  0.75) * 1.6).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2( 0.75, -0.75) * 1.6).rgb * 0.1;
      c += texture2D(tDiffuse, vUv + px * vec2(-0.75, -0.75) * 1.6).rgb * 0.1;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, sat);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);                         // a little more punch
      c *= mix(vec3(0.965, 0.985, 1.05), vec3(1.035, 1.01, 0.96), l);   // cool shadows, warm lights
      vec2 q = vUv - 0.5;
      c *= 1.0 - vig * dot(q, q) * 1.6;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createEngine(canvas, qualityName = "medium") {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 60, 300);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 600);

  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ ...SkyShader, uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.scale.setScalar(500);
  scene.add(sky);

  // puffy clouds far away
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, emissive: 0xffffff, emissiveIntensity: 0.35 });
  const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), cloudMat, 90);
  clouds.frustumCulled = false;
  {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), qn = new THREE.Quaternion();
    let n = 0, seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let c = 0; c < 18; c++) {
      const a = r() * Math.PI * 2, dist = 300 + r() * 120, y = 70 + r() * 70, big = 14 + r() * 16;
      for (let k = 0; k < 5; k++) {
        p.set(Math.cos(a) * dist + (k - 2) * big * 0.7, y + (k % 2) * big * 0.18 - Math.abs(k - 2) * big * 0.12, Math.sin(a) * dist + (r() - 0.5) * big);
        const sz = big * (1 - Math.abs(k - 2) * 0.22);
        s.set(sz, sz * 0.62, sz * 0.8);
        clouds.setMatrixAt(n++, m.compose(p, qn, s));
      }
    }
    clouds.count = n;
  }
  scene.add(clouds);

  // rain: short streaks in a box that travels with the camera (only where the look says so)
  const RAIN_N = 900, RAIN_BOX = [56, 26, 56];
  const rainPos = new Float32Array(RAIN_N * 6), rainSeed = new Float32Array(RAIN_N * 3);
  for (let i = 0; i < RAIN_N; i++) { rainSeed[i * 3] = Math.random(); rainSeed[i * 3 + 1] = Math.random(); rainSeed[i * 3 + 2] = Math.random(); }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xdfe8f4, transparent: true, opacity: 0.5, fog: true, depthWrite: false }));
  rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 3;
  scene.add(rain);
  const moveRain = (dt) => {
    if (!rain.visible) return;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, [W, H, D] = RAIN_BOX, n = eng.quality.name === "low" ? RAIN_N / 2 : RAIN_N;
    rainGeo.setDrawRange(0, n * 2);
    const fall = (eng.time * 15) % H;
    for (let i = 0; i < n; i++) {
      // each drop has a fixed place in a box that repeats every W / D metres, so the rain doesn't follow the camera
      const sx = rainSeed[i * 3] * W, sz = rainSeed[i * 3 + 2] * D;
      const x = cx + ((((sx - cx) % W) + W) % W) - W / 2, z = cz + ((((sz - cz) % D) + D) % D) - D / 2;
      const y = cy + H * 0.55 - ((rainSeed[i * 3 + 1] * H + fall) % H);
      rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z;
      rainPos[i * 6 + 3] = x + 0.05; rainPos[i * 6 + 4] = y - 0.75; rainPos[i * 6 + 5] = z + 0.03;
    }
    rainGeo.attributes.position.needsUpdate = true;
  };

  const dirV = new THREE.Vector3(0, 1, 0);
  const eng = {
    renderer, scene, camera, sun, hemi, sky, clouds, rain,
    quality: QUALITY[qualityName] ?? QUALITY.medium,
    look: LOOKS.oldtown,
    composer: null, finish: null, bloom: null,
    w: 1, h: 1, portrait: false, time: 0,
    /** The focus height on screen for the miniature blur (0 bottom .. 1 top). */
    focusY: 0.42,
  };

  eng.setLook = (name) => {
    const L = LOOKS[name] ?? LOOKS.oldtown;
    eng.look = L;
    scene.fog.color.setHex(L.fog);
    scene.fog.near = L.fogNear;
    scene.fog.far = Math.min(L.fogFar, eng.quality.far);
    camera.far = scene.fog.far + 260;
    camera.updateProjectionMatrix();
    hemi.color.setHex(L.hemiSky); hemi.groundColor.setHex(L.hemiGround); hemi.intensity = L.hemiI;
    sun.color.setHex(L.sun); sun.intensity = L.sunI;
    dirV.set(...L.dir).normalize();
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = L.exposure;
    const u = sky.material.uniforms;
    u.top.value.setHex(L.skyTop); u.bot.value.setHex(L.skyBot); u.sunDir.value.copy(dirV); u.sunCol.value.setHex(L.sun); u.night.value = L.night ? 1 : 0;
    u.haze.value.setHex(L.fog);
    toy.rim.value.setHex(L.hemiSky).multiplyScalar(L.night ? 0.55 : 0.5);
    toy.night = !!L.night;
    if (eng.bloom) { eng.bloom.threshold = L.night ? 1.05 : 1.7; eng.bloom.strength = L.night ? 0.22 : 0.1; eng.bloom.radius = L.night ? 0.4 : 0.45; }
    applyLook();
    cloudMat.color.setHex(L.cloud); cloudMat.emissive.setHex(L.cloud); cloudMat.emissiveIntensity = L.night ? 0.05 : 0.38;
    rain.visible = !!L.rain;
    renderer.setClearColor(L.fog);
  };

  eng.setQuality = (name) => {
    const Q = QUALITY[name] ?? QUALITY.medium;
    eng.quality = Q;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.ratio));
    renderer.shadowMap.enabled = Q.shadows;
    sun.castShadow = Q.shadows;
    if (Q.shadows) {
      sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
      const c = sun.shadow.camera;
      c.left = -34; c.right = 34; c.top = 34; c.bottom = -34; c.near = 10; c.far = 220;
      c.updateProjectionMatrix();
    }
    eng.composer?.dispose?.();
    eng.composer = null; eng.bloom = null;
    toy.post = Q.post;
    if (Q.post) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
      const comp = new EffectComposer(renderer, rt);
      comp.addPass(new RenderPass(scene, camera));
      eng.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.7, 1.5);
      comp.addPass(eng.bloom);
      comp.addPass(new OutputPass());
      eng.finish = new ShaderPass(FinishShader);
      comp.addPass(eng.finish);
      eng.composer = comp;
    }
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    eng.setLook(Object.keys(LOOKS).find((k) => LOOKS[k] === eng.look));
    eng.resize(true);
  };

  /** Follows the canvas's size; true when it changed (the picture was cleared then). */
  eng.resize = (force) => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (!force && w === eng.w && h === eng.h) return false;
    eng.w = w; eng.h = h; eng.portrait = h > w;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (eng.composer) {
      eng.composer.setPixelRatio(renderer.getPixelRatio());
      eng.composer.setSize(w, h);
      eng.finish.uniforms.res.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
    }
    return true;
  };

  /** Keeps sky and shadows centred on what the player looks at. */
  eng.follow = (x, y, z) => {
    sky.position.copy(camera.position);
    clouds.position.set(camera.position.x, 0, camera.position.z);
    if (eng.quality.shadows) {
      // move the shadow box in whole texels so shadow edges don't crawl
      const texel = 68 / eng.quality.shadowSize * 4;
      const sx = Math.round(x / texel) * texel, sz = Math.round(z / texel) * texel;
      sun.target.position.set(sx, y, sz);
      sun.position.set(sx + dirV.x * 110, y + dirV.y * 110, sz + dirV.z * 110);
    } else {
      sun.target.position.set(x, y, z);
      sun.position.set(x + dirV.x * 110, y + dirV.y * 110, z + dirV.z * 110);
    }
    sun.target.updateMatrixWorld();
  };

  /** Hands every material in the scene to the graphics driver now, so it compiles them while the
   *  city is still being built instead of holding up the first picture. */
  eng.warm = () => {
    const was = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(eng.composer ? eng.composer.renderTarget1 : null);   // "high" draws into the finish pass first
      renderer.compile(scene, camera);
    } catch { /* the first picture compiles them then */ }
    renderer.setRenderTarget(was);
  };

  eng.render = (dt = 0.016) => {
    eng.time += dt; toy.time.value = eng.time;
    moveRain(dt);
    if (eng.composer) {
      eng.finish.uniforms.focus.value = eng.focusY;
      eng.composer.render(dt);
    } else renderer.render(scene, camera);
  };

  eng.setQuality(qualityName);
  eng.setLook("oldtown");
  return eng;
}

/** The materials everything shares. */
export function createMaterials() {
  const matte = toyPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 }));
  const gloss = toyPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.05 }), { grass: false, rim: 1.3 });
  const metal = toyPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85 }), { grass: false, rim: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
  toy.mats = { matte, gloss, metal, glass, glow, lit };
  applyLook();
  return { matte, gloss, metal, glass, glow, lit };
}

/** The sea: moving ripples, sky on the flat parts, sun glitter and a few foam flecks. */
export function createWater(look) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      deep: { value: new THREE.Color(look.night ? 0x10204f : 0x1f8ecf) }, shallow: { value: new THREE.Color(look.night ? 0x2a4a8c : 0x6fdcec) },
      skyCol: { value: new THREE.Color(look.skyBot) }, sunDir: { value: new THREE.Vector3(...look.dir).normalize() }, sunCol: { value: new THREE.Color(look.sun) }, time: { value: 0 },
    }]),
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform float time; uniform vec3 deep, shallow, skyCol, sunDir, sunCol; varying vec3 vW;
      ${NOISE}
      float H(vec2 q){ return toyNoise(q * 0.32 + vec2(time * 0.22, time * 0.16)) + 0.5 * toyNoise(q * 0.85 - vec2(time * 0.28, -time * 0.2)) + 0.1 * sin(q.x * 0.45 + q.y * 0.27 + time * 1.1); }
      void main(){
        vec2 p = vW.xz; float e = 0.4;
        float h0 = H(p), hx = H(p + vec2(e, 0.0)), hz = H(p + vec2(0.0, e));
        float far = clamp(distance(cameraPosition.xz, p) / 220.0, 0.0, 1.0);
        vec3 n = normalize(vec3((h0 - hx) * 1.5, 1.0, (h0 - hz) * 1.5) * vec3(1.0 - far * 0.7, 1.0, 1.0 - far * 0.7));
        vec3 v = normalize(cameraPosition - vW);
        float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 c = mix(deep, shallow, smoothstep(0.5, 1.15, h0));
        c = mix(c, skyCol, fr * 0.7);
        c += sunCol * pow(max(dot(reflect(-v, n), sunDir), 0.0), 180.0) * 1.5;
        float foam = smoothstep(1.3, 1.38, h0 + 0.25 * toyNoise(p * 2.4 + time * 0.4)) * (1.0 - far);
        c = mix(c, vec3(1.0), foam * 0.75);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.time = toy.time;
  return mat;
}
