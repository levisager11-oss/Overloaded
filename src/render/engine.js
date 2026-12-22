// The picture: renderer, light, sky, clouds, shadows and the finish of an animated film.
import * as THREE from "three";
import { setShapes } from "./builder.js";
import { film, filmPatch, filmDepth, setFilmDetail, FILM_NOISE, LOW_NOISE, noise } from "./film.js";
import { Post } from "./post.js";

const look = { mats: null, post: false, night: false };
function applyLook() {
  const m = look.mats; if (!m) return;
  m.glow.color.setScalar(look.post ? (look.night ? 2.1 : 1.35) : 1);
}

/**
 * How each district is lit: a time of day and a weather of its own. skyTop/skyBot: the sky overhead and
 * at the horizon; glow: the haze towards the sun; cloudLit/cloudDark: the clouds' sunny and shady sides.
 */
export const LOOKS = {
  oldtown: { skyTop: 0x2f7fd8, skyBot: 0xffe6c4, fog: 0xf0dcc6, fogNear: 60, fogFar: 330, glow: 0xffd08a, sun: 0xffd6a0, sunI: 4.6, dir: [-0.62, 0.66, 0.36], hemiSky: 0xbccbee, hemiGround: 0xffcf9a, hemiI: 1.5, env: 0.35, exposure: 1.0, cloudLit: 0xfff3de, cloudDark: 0xb7b9de, shade: 1 },
  market:  { skyTop: 0x2182e6, skyBot: 0xe8f4f4, fog: 0xe6eee6, fogNear: 65, fogFar: 340, glow: 0xffe9b8, sun: 0xffe6b8, sunI: 4.7, dir: [0.5, 0.78, 0.36], hemiSky: 0xc0d4f4, hemiGround: 0xffd3a4, hemiI: 1.45, env: 0.35, exposure: 1.0, cloudLit: 0xffffff, cloudDark: 0xb4c8ea, shade: 1 },
  park:    { skyTop: 0x3a96e4, skyBot: 0xe9f7dc, fog: 0xddf0d2, fogNear: 50, fogFar: 300, glow: 0xfff0b0, sun: 0xffeab8, sunI: 4.4, dir: [-0.5, 0.7, -0.5], hemiSky: 0xb8dcff, hemiGround: 0xc8e08a, hemiI: 1.3, env: 0.35, exposure: 1.0, cloudLit: 0xffffff, cloudDark: 0xb4d0e4, shade: 1 },
  harbour: { skyTop: 0x1a78dc, skyBot: 0xdcf2f6, fog: 0xd2eaf2, fogNear: 80, fogFar: 380, glow: 0xffefcc, sun: 0xffeccb, sunI: 4.6, dir: [0.55, 0.72, -0.42], hemiSky: 0xb0d6ff, hemiGround: 0xc2dce6, hemiI: 1.3, env: 0.4, exposure: 1.0, cloudLit: 0xffffff, cloudDark: 0xacc6e6, shade: 1 },
  hills:   { skyTop: 0x4b5fc4, skyBot: 0xffb27c, fog: 0xf7b78e, fogNear: 60, fogFar: 340, glow: 0xffa050, sun: 0xffa860, sunI: 5.0, dir: [-0.76, 0.36, 0.55], hemiSky: 0xcdb8dc, hemiGround: 0xf0a884, hemiI: 1.75, env: 0.3, exposure: 1.02, cloudLit: 0xffc08a, cloudDark: 0x9a7ab8, shade: 0.6 },
  night:   { skyTop: 0x060a2a, skyBot: 0x3a2f86, fog: 0x231f62, fogNear: 40, fogFar: 260, glow: 0x4a3aa0, sun: 0xa6b8ff, sunI: 2.0, dir: [0.4, 0.8, -0.45], hemiSky: 0x7d8ce0, hemiGround: 0x9a6a8a, hemiI: 1.9, env: 0.2, exposure: 1.15, cloudLit: 0x4a4aa4, cloudDark: 0x1c1c58, night: true, wet: 0.7, shade: 0 },
  docks:   { skyTop: 0x4a6484, skyBot: 0xb4c0c8, fog: 0x9fb0bc, fogNear: 34, fogFar: 240, glow: 0xd8dcd4, sun: 0xe0e8f0, sunI: 1.9, dir: [0.3, 0.86, -0.4], hemiSky: 0xbccfe4, hemiGround: 0x8a98a8, hemiI: 1.75, env: 0.5, exposure: 1.02, cloudLit: 0xaebac8, cloudDark: 0x66788e, rain: true, wet: 1, shade: 0 },
  site:    { skyTop: 0x3a86d8, skyBot: 0xffe9c6, fog: 0xf0dfc4, fogNear: 60, fogFar: 330, glow: 0xffd89a, sun: 0xffdaa0, sunI: 4.6, dir: [-0.55, 0.7, -0.46], hemiSky: 0xc2d0f0, hemiGround: 0xe6b684, hemiI: 1.4, env: 0.35, exposure: 0.98, cloudLit: 0xfff6e6, cloudDark: 0xbcbcd6, shade: 1 },
  beach:   { skyTop: 0x0f86ea, skyBot: 0xd2f6f6, fog: 0xccf0f4, fogNear: 90, fogFar: 400, glow: 0xfff4cc, sun: 0xfff0cc, sunI: 4.7, dir: [0.46, 0.76, 0.46], hemiSky: 0xb4e0ff, hemiGround: 0xffe2a6, hemiI: 1.3, env: 0.4, exposure: 1.0, cloudLit: 0xffffff, cloudDark: 0xaed4ec, shade: 0.6 },
};

// reach: how far away (metres) medium, small and tiny parts are still drawn; near: the same for the finest things; smooth: how round round things are
export const QUALITY = {
  low:    { name: "low", ratio: 1, shadows: false, shadowSize: 0, post: false, detail: 0, scenery: 0.5, aniso: 2, far: 230, near: 32, reach: [90, 42, 24], smooth: 0.6 },
  medium: { name: "medium", ratio: 1.5, shadows: true, shadowSize: 1024, post: false, detail: 1, scenery: 0.8, aniso: 4, far: 300, near: 55, reach: [170, 80, 45], smooth: 0.8 },
  high:   { name: "high", ratio: 2, shadows: true, shadowSize: 2048, post: true, detail: 2, scenery: 1, aniso: 8, far: 400, near: 85, reach: [300, 150, 85], smooth: 1 },
};

const SkyShader = {
  uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, night: { value: 0 }, over: { value: 0 }, time: film.time },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = (projectionMatrix * p).xyww; }`,
  fragmentShader: `
    uniform vec3 top, bot, haze, sunDir, sunCol; uniform float night, time, over; varying vec3 vDir;
    float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    ${FILM_NOISE}
    void main(){
      vec3 d = normalize(vDir), sd = normalize(sunDir);
      float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, sd), 0.0);
      vec3 c = mix(bot, top, 1.0 - exp(-h * 3.6)); c = mix(c, top * 0.8, smoothstep(0.4, 1.0, h) * 0.5);
      c = mix(c, haze, exp(-h * 16.0) * 0.6);
      float low = 1.0 - smoothstep(0.0, 0.7, h);
      c += sunCol * (pow(s, 5.0) * 0.20 * (0.5 + low) + pow(s, 28.0) * 0.18) * (1.0 - night * 0.75) * (1.0 - over * 0.8);
      #ifndef LOW
      if (d.y > 0.02) { // thin high clouds in long brush strokes, drifting
        vec2 uv = d.xz / (d.y + 0.22) * 1.15 + time * 0.005; uv += vec2(fNoise(uv * 1.1), fNoise(uv * 1.1 + 5.0)) * 0.8;
        float w = smoothstep(0.42, 0.85, fFbm(uv * vec2(0.8, 2.8)));
        c = mix(c, mix(vec3(1.0), sunCol, 0.45) * (1.0 - night * 0.76) * (1.0 - over * 0.35), w * (0.30 + over * 0.4) * smoothstep(0.05, 0.4, d.y));
      }
      #endif
      if (night > 0.5) {
        vec3 g = floor(d * 170.0);
        float st = step(0.9958, hash(g)) * smoothstep(0.02, 0.3, d.y);
        c += vec3(0.9, 0.93, 1.0) * st * (0.4 + 0.6 * sin(time * 2.0 + hash(g + 3.0) * 40.0)) * 1.4;
        float moon = smoothstep(0.9966, 0.9969, s), bite = smoothstep(0.9969, 0.9973, max(dot(d, normalize(sd + vec3(0.03, 0.012, 0.0))), 0.0));
        c += vec3(1.0, 0.95, 0.82) * (moon * (1.0 - bite * 0.88) * 1.5 + pow(s, 60.0) * 0.3);
      } else c += sunCol * (smoothstep(0.9984, 0.9990, s) * 6.0 + pow(s, 260.0) * 1.1) * (1.0 - over);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
// Heaped clouds: many soft balls that melt into each other, bright towards the sun, blue below.
const CloudShader = {
  uniforms: { lit: { value: new THREE.Color() }, dark: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, time: film.time },
  vertexShader: `attribute vec2 puff; varying vec3 vN, vV, vP; varying vec2 vPuff; uniform float time;
    void main(){ vPuff = puff; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / vec3(1.0))); vV = normalize(cameraPosition - w.xyz); vP = position + puff.y * 7.0;
      gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 lit, dark, haze, sunDir; uniform float time; varying vec3 vN, vV, vP; varying vec2 vPuff; ${FILM_NOISE}
    void main(){ vec3 n = normalize(vN);
      #ifdef LOW
      float f = 0.5 + 0.22 * sin(vP.x * 5.1 + vP.z * 3.3) * sin(vP.y * 5.7 + vP.x * 2.1);
      #else
      float f = fNoise(vP.xy * 2.6 + vP.z * 1.7) * 0.6 + fNoise(vP.zy * 5.6 + vP.x * 3.0) * 0.4;
      #endif
      float face = dot(n, normalize(vV)), edge = smoothstep(0.08, 0.62, face - (f - 0.5) * 0.55);
      float l = dot(n, sunDir) * 0.42 + n.y * 0.22 + vPuff.x * 0.5 + (f - 0.5) * 0.35;
      vec3 c = mix(dark, lit, smoothstep(-0.12, 0.62, l)); c = mix(c, haze, 0.18 + 0.35 * (1.0 - vPuff.x));
      c += lit * pow(1.0 - max(face, 0.0), 3.0) * 0.18 * max(0.0, dot(-normalize(vV), sunDir));
      if (edge < 0.01) discard;
      gl_FragColor = vec4(c, edge * 0.96);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createEngine(canvas, qualityName = "medium") {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 60, 300);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 600);

  // what shiny things mirror: the district's own sky, a bright band of clouds and the ground
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  const envBall = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() } },
    vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 d; uniform vec3 top, bot, low, sun, dir; void main(){ vec3 n = normalize(d); vec3 c = n.y > 0.0 ? mix(bot, top, pow(n.y, 0.55)) : mix(bot * 0.8, low, smoothstep(0.0, -0.25, n.y)); c += sun * (smoothstep(0.93, 0.99, dot(n, dir)) * 6.0 + smoothstep(0.35, 0.5, n.y) * smoothstep(0.75, 0.55, n.y) * step(0.2, sin(n.x * 5.0 + n.z * 3.0)) * 0.5); gl_FragColor = vec4(c, 1.0); }" }));
  envScene.add(envBall);
  let envTex = null;
  const makeEnv = (L) => {
    const u = envBall.material.uniforms;
    u.top.value.setHex(L.skyTop); u.bot.value.setHex(L.skyBot); u.low.value.setHex(L.hemiGround).multiplyScalar(0.45); u.sun.value.setHex(L.sun).multiplyScalar(L.night ? 0.1 : 1); u.dir.value.set(...L.dir).normalize();
    const t = pm.fromScene(envScene, 0.02);
    scene.environment = t.texture; envTex?.dispose(); envTex = t;
  };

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

  // heaped clouds far away: a flat foot, a few big heaps, small ones on top
  const cloudMat = new THREE.ShaderMaterial({ ...CloudShader, uniforms: THREE.UniformsUtils.clone(CloudShader.uniforms), transparent: true, depthWrite: false, fog: false });
  cloudMat.uniforms.time = film.time;
  const clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), cloudMat, 230);
  const cloudShape = (detail) => { if (clouds.userData.detail === detail) return; const g = new THREE.IcosahedronGeometry(1, detail), old = clouds.geometry; if (old.attributes.puff) g.setAttribute("puff", old.attributes.puff); clouds.geometry = g; clouds.userData.detail = detail; };
  clouds.frustumCulled = false; clouds.renderOrder = -9;
  {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), qn = new THREE.Quaternion(), puff = new Float32Array(230 * 2);
    let n = 0, seed = 11;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let c = 0; c < 15; c++) {
      const a = (c / 15) * Math.PI * 2 + r() * 0.3, far = c % 3 === 0, dist = far ? 430 : 330 + r() * 60, y = (far ? 52 : 95) + r() * 46, W = (far ? 80 : 44) + r() * 46, k = 13 + Math.floor(r() * 3);
      const tx = -Math.sin(a), tz = Math.cos(a), list = [];
      for (let i = 0; i < k; i++) {
        const u = i < 6 ? (i / 5) * 2 - 1 : (r() * 2 - 1) * 0.62, up = i < 6 ? 0 : r(), big = (i < 6 ? 0.23 : 0.27) * W * (1 - Math.abs(u) * 0.45) * (1 - up * 0.3);
        list.push([u * W * 0.52, up * W * 0.34 * (1 - u * u) + big * 0.3, (r() - 0.5) * W * 0.12 - up * 4, big, 0.25 + up * 0.75]);
      }
      list.sort((q, w) => w[2] - q[2]); // the ones at the back first
      for (const [u, v, w, big, lit] of list) {
        if (n >= 230) break;
        p.set(Math.cos(a) * (dist + w) + tx * u, y + v, Math.sin(a) * (dist + w) + tz * u); s.set(big * 1.12, big * 0.92, big * 1.12);
        puff[n * 2] = lit; puff[n * 2 + 1] = r(); clouds.setMatrixAt(n++, m.compose(p, qn, s));
      }
    }
    clouds.count = n;
    clouds.geometry.setAttribute("puff", new THREE.InstancedBufferAttribute(puff, 2));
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
    post: null, blur: 1, focus: 8,
    w: 1, h: 1, portrait: false, time: 0,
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
    if (eng.envOf !== L) { eng.envOf = L; makeEnv(L); }
    renderer.toneMappingExposure = L.exposure;
    const u = sky.material.uniforms;
    u.top.value.setHex(L.skyTop); u.bot.value.setHex(L.skyBot); u.sunDir.value.copy(dirV); u.sunCol.value.setHex(L.sun); u.night.value = L.night ? 1 : 0; u.over.value = L.rain ? 1 : 0;
    u.haze.value.setHex(L.fog);
    film.rim.value.setHex(L.hemiSky).multiplyScalar(L.night ? 0.55 : 0.42); film.glow.value.setHex(L.glow); film.sunDir.value.copy(dirV); film.sky.value.setHex(L.skyBot).lerp(u.top.value, 0.25);
    film.night.value = L.night ? 1 : 0; film.clouds.value = L.shade; film.wind.value = L.rain ? 1.7 : 1; film.wet.value = L.wet ?? 0;
    look.night = !!L.night;
    if (eng.post) eng.post.bloom = L.night ? 0.2 : 0.1;
    applyLook();
    const cu = cloudMat.uniforms;
    cu.lit.value.setHex(L.cloudLit); cu.dark.value.setHex(L.cloudDark); cu.haze.value.setHex(L.skyBot); cu.sunDir.value.copy(dirV);
    seaLook(L);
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
    eng.post?.dispose();
    eng.post = Q.post ? new Post(renderer, true, 14) : null;
    look.post = Q.post;
    setFilmDetail(Q.detail); setShapes(Q.smooth);
    cloudShape(Q.detail + 1);
    for (const m of [sky.material, cloudMat]) { m.defines = Q.detail ? {} : { LOW: "" }; m.needsUpdate = true; }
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
    return true;
  };

  /** Keeps sky and shadows centred on what the player looks at. */
  eng.follow = (x, y, z) => {
    film.hero.value.set(x, y, z);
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
      renderer.setRenderTarget(eng.post ? eng.post.main : null);   // "high" draws into the finish pass first
      renderer.compile(scene, camera);
    } catch { /* the first picture compiles them then */ }
    renderer.setRenderTarget(was);
  };

  eng.render = (dt = 0.016) => {
    eng.time += dt; film.time.value = eng.time;
    moveRain(dt);
    if (eng.post) { eng.post.blur = eng.blur; eng.post.render(scene, camera, eng.focus, look.night ? 1 : 0, eng.time); }
    else renderer.render(scene, camera);
  };

  eng.setQuality(qualityName);
  eng.setLook("oldtown");
  return eng;
}

/** The materials everything shares. */
export function createMaterials() {
  const matte = filmPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 }));
  const gloss = filmPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.05, envMapIntensity: 1.6 }), { rim: 1.3 });
  const metal = filmPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.72, envMapIntensity: 3.6 }), { rim: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
  const road = filmPatch(new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0, envMapIntensity: 1.5 }), { rim: 0.35, road: true });
  look.mats = { road, matte, gloss, metal, glass, glow, lit, depth: filmDepth() };
  applyLook();
  return look.mats;
}

/** The sea: moving ripples, sky on the flat parts, sun glitter and a few foam flecks. */
const sea = { deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() }, skyCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() } };
/** The sea's colours follow the district (endless tours pass through several). */
function seaLook(L) {
  sea.deep.value.setHex(L.night ? 0x10204f : L.rain ? 0x33647e : 0x1f8ecf); sea.shallow.value.setHex(L.night ? 0x2a4a8c : L.rain ? 0x7fa9b4 : 0x6fdcec);
  sea.skyCol.value.setHex(L.skyBot); sea.sunDir.value.set(...L.dir).normalize(); sea.sunCol.value.setHex(L.sun).multiplyScalar(L.rain ? 0.25 : 1);
}
export function createWater() {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...sea, time: film.time },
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
      ${film.detail > 1 ? FILM_NOISE : LOW_NOISE}
      float H(vec2 q){ return fNoise(q * 0.32 + vec2(time * 0.22, time * 0.16)) + 0.5 * fNoise(q * 0.85 - vec2(time * 0.28, -time * 0.2)) + 0.1 * sin(q.x * 0.45 + q.y * 0.27 + time * 1.1); }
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
        float foam = smoothstep(1.3, 1.38, h0 + 0.25 * fNoise(p * 2.4 + time * 0.4)) * (1.0 - far);
        c = mix(c, vec3(1.0), foam * 0.75);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  if (film.detail < 2) mat.uniforms.fTex = { value: noise() };
  return mat;
}
