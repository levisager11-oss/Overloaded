// The look of every painted surface: the city is meant to feel like an animated film. Models carry
// no picture files; each corner says what it is made of (KIND) and the shader paints plaster, brick,
// roof tiles, planks, leaves, cloth, windows with rooms behind them ... from numbers alone.
import * as THREE from "three";

/** What a surface is made of. Stored per corner (attribute aK.x), so a whole street stays one mesh. */
export const KIND = { plain: 0, plaster: 1, brick: 2, planks: 3, boards: 4, tiles: 5, stone: 6, leaf: 7, cloth: 8, land: 9, paving: 10, ribs: 11, skin: 12, hair: 13, card: 14, window: 15, shop: 16, slate: 17, thatch: 18, bark: 19, stripes: 20, rock: 21, water: 22, eye: 23, rubber: 24, wood: 25, gold: 26 };

/** Shared by all materials; the values follow the district (engine.setLook). */
export const film = {
  time: { value: 0 }, rim: { value: new THREE.Color(0x8fb8e8) }, glow: { value: new THREE.Color(0xffe2b0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
  night: { value: 0 }, clouds: { value: 1 }, wind: { value: 1 }, sky: { value: new THREE.Color(0x9cc8f0) }, wet: { value: 0 },
  /** The courier's place: grass and leaves bend away and small things notice. */
  hero: { value: new THREE.Vector3(0, -99, 0) },
  detail: 2, mats: [],
};
export const FILM_NOISE = `
  float fHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float fNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), f.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fFbm(vec2 p){ return fNoise(p) * 0.55 + fNoise(p * 2.13 + 7.7) * 0.3 + fNoise(p * 4.6 + 3.1) * 0.15; }`;

// The same below the best level: one look into a small picture of noise instead of a page of sums.
export const LOW_NOISE = `
  uniform sampler2D fTex;
  float fHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float fNoise(vec2 p){ vec2 i = floor(p), f = fract(p); return textureLod(fTex, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }
  float fFbm(vec2 p){ return fNoise(p) * 0.65 + fNoise(p * 2.73 + 7.7) * 0.35; }`;
// ... and a soft shadow under the courier, which falls away from the sun.
const LOW_SHADE = `{ vec2 a = vFw.xz - fHero.xz, l = -fSunDir.xz / max(0.35, fSunDir.y) * 1.7; float t = clamp(dot(a, l) / dot(l, l), 0.0, 1.0), d = length(a - l * t);
      c *= 1.0 - 0.42 * (1.0 - t * 0.45) * smoothstep(0.75, 0.12, d) * step(0.5, vFn.y) * smoothstep(1.2, 0.5, abs(vFw.y - fHero.y)); }`;
let noiseTex = null;
/** The little picture of noise LOW_NOISE looks into. */
export function noise() {
  if (noiseTex) return noiseTex;
  const d = new Uint8Array(64 * 64); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s >> 8) & 255; }
  noiseTex = new THREE.DataTexture(d, 64, 64, THREE.RedFormat); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = noiseTex.minFilter = THREE.LinearFilter; noiseTex.needsUpdate = true;
  return noiseTex;
}
// Light on weak phones: sun, sky and the glow of the surroundings on dull surfaces, without mirrors.
const LOW_LIGHT = `
  {
    vec3 dl = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
      dl = max(0.0, dot(normal, directionalLights[0].direction)) * directionalLights[0].color;
    #endif
    reflectedLight.directDiffuse += dl * BRDF_Lambert(material.diffuseColor);
    vec3 il = ambientLightColor + PI * envMapIntensity * fSky * (0.62 + 0.38 * vFn.y);
    #if NUM_HEMI_LIGHTS > 0
      il += getHemisphereLightIrradiance(hemisphereLights[0], normal);
    #endif
    reflectedLight.indirectDiffuse += il * BRDF_Lambert(material.diffuseColor);
  }`;

const VERT_PARS = `
  attribute vec4 aK; attribute vec2 aUv;
  flat varying vec4 vK; varying vec2 vFuv; varying vec3 vFw; varying vec3 vFn;
  uniform float fTime, fWind; uniform vec3 fHero;`;
// Leaves, flags and washing move in the wind (aK.y: how far, in units of 4 mm).
const VERT_SWAY = `
  #ifndef FILM_STILL
  if (aK.y > 0.5) {
    float amp = aK.y * 0.004 * fWind; vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
    float g = sin(fTime * 1.3 + wp.x * 0.21 + wp.z * 0.17) * 0.6 + sin(fTime * 2.9 + wp.x * 0.9 - wp.z * 0.7 + wp.y * 0.8) * 0.4;
    transformed.x += g * amp; transformed.z += cos(fTime * 1.7 + wp.z * 0.33 + wp.x * 0.6) * amp * 0.6; transformed.y += sin(fTime * 2.3 + wp.x * 1.1 + wp.z) * amp * 0.25;
  }
  #endif`;
const FRAG_PARS = (detail) => `
  flat varying vec4 vK; varying vec2 vFuv; varying vec3 vFw; varying vec3 vFn;
  uniform vec3 fRim, fGlow, fSunDir, fSky, fHero; uniform float fTime, fNight, fClouds, fWet;
  float fH = 0.0, fRough = -1.0, fBumpK = 0.0, fMirror = 0.0; vec3 fEmit = vec3(0.0);
  ${detail > 1 ? FILM_NOISE : LOW_NOISE}
  vec3 filmBump(vec3 pos, vec3 n, float h, float k){
    vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
    vec2 dh = clamp(vec2(dFdx(h), dFdy(h)) * k, -0.03, 0.03);
    return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2)); }
  // rounded blocks in rows: xy = place inside the block (0..1), zw = its number
  vec4 blocks(vec2 q, vec2 s, float shift){ vec2 c = q / s; float row = floor(c.y); c.x += mod(row, 2.0) * shift; return vec4(fract(c), floor(c.x), row); }
  float joint(vec2 f, vec2 s, float w){ vec2 d = min(f, 1.0 - f) * s; return smoothstep(0.0, w, min(d.x, d.y)); }`;
// The room behind a window: the view goes on into a box with walls, a lamp and a few things in it.
const WINDOW = `
  vec3 roomAt(vec2 p, vec2 size, vec3 d, float id, float lit){
    float r1 = fHash(vec2(id, 1.7)), r2 = fHash(vec2(id, 8.3)), r3 = fHash(vec2(id, 4.1)), deep = 2.6;
    vec3 o = vec3((p - 0.5) * size, 0.0); d.z = max(0.08, -d.z);
    vec2 hs = vec2(max(size.x * 0.5 + 0.9, 1.4), 1.35); float cy = 0.15;
    float tz = deep / d.z, tx = (hs.x * sign(d.x) - o.x) / (abs(d.x) < 1e-3 ? 1e-3 * sign(d.x + 1e-6) : d.x), ty = ((d.y > 0.0 ? hs.y + cy : -hs.y + cy) - o.y) / (abs(d.y) < 1e-3 ? (d.y > 0.0 ? 1e-3 : -1e-3) : d.y);
    float t = min(tz, min(tx, ty)); vec3 h = o + d * t;
    vec3 wall = mix(vec3(0.86, 0.62, 0.4), mix(vec3(0.45, 0.62, 0.66), vec3(0.8, 0.45, 0.42), r2), step(0.5, r1)); vec3 c = wall;
    if (t == tz) { // the wall at the back: a picture, a shelf or a cupboard
      vec2 b = h.xy; float pic = step(max(abs(b.x - (r2 - 0.5) * 1.2) / 0.42, abs(b.y - 0.35) / 0.32), 1.0); c = mix(c, mix(vec3(0.95, 0.9, 0.75), vec3(0.25, 0.42, 0.55), step(0.35, fNoise(b * 5.0 + id))), pic);
      float cup = step(abs(b.x - (r3 - 0.5) * 1.8), 0.45) * step(b.y, -0.1); c = mix(c, vec3(0.42, 0.25, 0.14) * (0.8 + 0.4 * step(0.02, abs(fract(b.y * 3.0) - 0.5))), cup);
    } else if (t == ty) c = d.y > 0.0 ? vec3(0.9, 0.86, 0.78) : vec3(0.5, 0.31, 0.18);
    else c *= 0.8;
    float lamp = exp(-3.0 * length(h - vec3((r3 - 0.5) * 0.8, 0.95, 1.3)));
    c *= mix(0.20, 0.6, exp(-h.z * 0.55)) + lit * 1.25;
    return c + vec3(1.0, 0.72, 0.36) * lamp * (0.25 + lit * 2.2);
  }`;
// What a shop shows: two boards full of loaves, jars, cakes and fruit.
const GOODS = `
  vec3 goodsAt(vec2 m, float id, float lit, vec3 c){
    for (int i = 0; i < 2; i++) { float fi = float(i), yb = 0.16 + fi * 0.62, w = 0.27 + 0.1 * fHash(vec2(id, fi)); float cell = floor(m.x / w); vec2 u = vec2((fract(m.x / w) - 0.5) * w, m.y - yb); float r = fHash(vec2(cell + id * 3.0, fi + 2.0)), t = fHash(vec2(cell, fi + id));
      float on = 0.0, edge = 1.0; vec3 g = 0.5 + 0.42 * cos(6.283 * (vec3(0.02, 0.24, 0.42) + t * 0.55)); g = mix(g, vec3(0.86, 0.5, 0.2), 0.35);
      if (r < 0.34) { float d = length((u - vec2(0.0, 0.085)) * vec2(1.0, 1.35)); on = step(d, 0.115); edge = 1.0 - d * 3.2; g = mix(vec3(0.78, 0.43, 0.16), vec3(0.95, 0.72, 0.38), step(0.5, fract(u.x * 19.0 + u.y * 9.0)) * 0.6); }
      else if (r < 0.62) { on = step(abs(u.x), 0.075) * step(0.0, u.y) * step(u.y, 0.24); edge = 0.75 + 0.35 * cos(u.x * 16.0); if (u.y > 0.19) g = vec3(0.9, 0.86, 0.78); }
      else if (r < 0.9) { for (int j = 0; j < 5; j++) { float fj = float(j); vec2 o = fj < 3.0 ? vec2((fj - 1.0) * 0.075, 0.04) : vec2((fj - 3.5) * 0.075, 0.105); float d = length(u - o); if (d < 0.043) { on = 1.0; edge = 1.15 - d * 9.0; } } }
      if (on > 0.5) c = g * edge * (0.7 + 0.75 * lit);
      if (abs(u.y + 0.02) < 0.022) c = vec3(0.55, 0.33, 0.17) * (0.6 + 0.6 * lit); }
    return c; }`;
const COLOR = (detail) => `
  #include <color_fragment>
  {
    int k = int(vK.x + 0.5); vec2 q = vFuv; float fw = max(length(dFdx(q)), length(dFdy(q))), id = vK.z; vec3 c = diffuseColor.rgb;
    float near = 1.0 - smoothstep(0.02, 0.11, fw); // patterns melt into their mean colour before they could flicker
    float vary = 1.0;
    ${detail > 0 ? "" : "if (fw > 0.11 && k < 15 && k != 7 && k != 9 && k != 12 && k != 13) { vary = 0.95; if (k == 2) c = mix(mix(c, vec3(0.62, 0.55, 0.5), 0.75), c, 0.86); } else"}
    if (k == 1) { float n = fFbm(q * 0.9 + id * 3.7), m = fNoise(q * 6.0); vary = 0.93 + n * 0.16; c *= mix(vec3(1.0), vec3(0.93, 0.9, 0.9), smoothstep(0.58, 0.8, n)); c *= 0.985 + 0.03 * m * near; fH = n * 0.05 + m * 0.012; fBumpK = 0.6 * near; }
    else if (k == 2) { vec4 b = blocks(q, vec2(0.46, 0.17), 0.5); float j = joint(b.xy, vec2(0.46, 0.17), 0.025), r = fHash(b.zw + id); vary = 1.0 + (r - 0.5) * 0.42 * near; c = mix(mix(c, vec3(0.62, 0.55, 0.5), 0.75), c * vec3(1.0, 1.0 - r * 0.1, 1.0 - r * 0.14), mix(0.86, j, near)); fH = j * 0.02; fBumpK = near; }
    else if (k == 3 || k == 4) { vec2 u = k == 3 ? q : q.yx; float row = floor(u.y / 0.24), f = fract(u.y / 0.24), r = fHash(vec2(row, id + 2.0)), gr = fNoise(vec2(u.x * 1.6 + r * 40.0, u.y * 34.0)); float j = smoothstep(0.0, 0.09, min(f, 1.0 - f)); vary = (1.0 + (r - 0.5) * 0.2 * near) * (0.9 + gr * 0.2 * near + 0.1 * (1.0 - near)); c *= mix(0.62, 1.0, mix(0.92, j, near)); fH = j * 0.022 + gr * 0.004; fBumpK = near; }
    else if (k == 5 || k == 17) { // roof tiles: rows of rounded ends, each a little over the next
      vec2 s = k == 5 ? vec2(0.36, 0.33) : vec2(0.42, 0.26); vec2 u = q / s; float row = floor(u.y), f = u.y - row, x = u.x + mod(row, 2.0) * 0.5, cx = fract(x) - 0.5;
      float edge = 1.0 - (k == 5 ? 0.36 : 0.06) * (1.0 - sqrt(max(0.0, 1.0 - 3.9 * cx * cx))); float under = step(edge, f); vec2 tid = under > 0.5 ? vec2(floor(x + 0.5) + 0.5, row + 1.0) : vec2(floor(x), row);
      float r = fHash(tid + id), gap = smoothstep(0.0, 0.07, 0.5 - abs(under > 0.5 ? abs(cx) - 0.5 : cx)); float sh = under > 0.5 ? mix(0.5, 0.86, smoothstep(0.0, 0.2, f - edge)) : 1.0;
      vary = (1.0 + (r - 0.5) * 0.36 * near) * mix(0.84, sh * mix(0.7, 1.0, gap), near); c = mix(c, c * vec3(1.08, 0.95, 0.86), r * near); c = mix(c, c * vec3(0.72, 0.86, 0.6), smoothstep(0.62, 0.85, fFbm(q * 0.5 + id)) * 0.55);
      fH = (under > 0.5 ? 0.0 : 0.02 + f * 0.05 - cx * cx * 0.06) ; fBumpK = near; }
    else if (k == 6) { vec4 b = blocks(q, vec2(0.74, 0.4), 0.5); float j = joint(b.xy, vec2(0.74, 0.4), 0.05), r = fHash(b.zw + id * 3.0); vary = (1.0 + (r - 0.5) * 0.26 * near) * (0.94 + fNoise(q * 5.0) * 0.12); c *= mix(0.66, 1.0, mix(0.9, j, near)); fH = j * 0.05 + fNoise(q * 7.0) * 0.012; fBumpK = near; }
    else if (k == 7) { // leaves: clumps in light and shade, gaps between them darker
      vec2 a = abs(vFn.y) > 0.7 ? vFw.xz : abs(vFn.x) > abs(vFn.z) ? vFw.zy : vFw.xy; float nl = 1.0 - smoothstep(0.05, 0.22, max(length(dFdx(a)), length(dFdy(a))));
      float big = fNoise(a * 1.5 + id), n1 = fNoise(a * 5.2 + id), n2 = fNoise(a * 12.0); float l = big * 0.4 + n1 * 0.38 + n2 * 0.22; vary = mix(0.92, 0.55 + l * 0.86, 0.3 + 0.7 * nl); c = mix(c, c * vec3(1.22, 1.12, 0.62), smoothstep(0.5, 0.8, l) * 0.55); fH = l * 0.16; fBumpK = nl * 0.9; fRough = 0.72;
      ${detail > 0 ? "{ float nv = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (nv < 0.5 * smoothstep(0.62, 0.3, n1 * 0.6 + n2 * 0.4) * nl) discard; }" : ""} }
    else if (k == 8) { float w = sin(q.x * 9.0 + sin(q.y * 3.0 + id)) * 0.5 + 0.5; vary = 0.95 + 0.08 * w; fH = w * 0.02 + (sin(q.x * 220.0) * sin(q.y * 220.0)) * 0.0005 * (1.0 - smoothstep(0.0015, 0.004, fw)); fBumpK = 0.7; fRough = 0.9; }
    else if (k == 9) { // land: grass that is not one flat green, sand with ripples
      float gr = smoothstep(0.03, 0.14, c.g - max(c.r, c.b)); vec2 a = vFw.xz; float nl = 1.0 - smoothstep(0.03, 0.2, max(length(dFdx(a)), length(dFdy(a)))); float big = fFbm(a * 0.07), mid = fNoise(a * 0.9), fine = fNoise(vec2(a.x * 9.0, a.y * 9.0)) * 0.6 + fNoise(a * 21.0) * 0.4;
      vary = 1.0 + ((big - 0.5) * 0.4 + (mid - 0.5) * 0.2) * mix(0.35, 1.0, gr) + (fine - 0.5) * mix(0.12, 0.5, gr) * nl; c = mix(c, c * vec3(1.16, 1.0, 0.66), gr * smoothstep(0.42, 0.75, big) * 0.6); fH = fine * mix(0.012, 0.05, gr); fBumpK = nl; fRough = 0.95; }
    else if (k == 10) { vec4 b = blocks(q, vec2(0.8, 0.8), 0.5); float j = joint(b.xy, vec2(0.8), 0.035), r = fHash(b.zw); vary = (1.0 + (r - 0.5) * 0.16 * near) * (0.95 + fNoise(q * 3.0) * 0.1); c *= mix(0.74, 1.0, mix(0.95, j, near)); fH = j * 0.02 + fNoise(q * 9.0) * 0.004; fBumpK = near; }
    else if (k == 11) { float w = sin(q.x * 18.0); float rust = smoothstep(0.6, 0.78, fFbm(q * vec2(1.1, 0.5) + id)); vary = 0.9 + 0.12 * w * near + 0.05 * (1.0 - near); c = mix(c, vec3(0.36, 0.15, 0.07), rust * 0.55); fH = w * 0.02; fBumpK = near; fRough = mix(0.5, 0.9, rust); }
    else if (k == 12) { fRough = 0.5; }
    else if (k == 23) { fRough = 0.09; }
    else if (k == 24) { fRough = 0.3; }
    else if (k == 26) { fEmit = c * vec3(0.30, 0.235, 0.10); c *= vec3(1.12, 0.9, 0.62); fRough = 0.22; }
    else if (k == 25) { float wv = fNoise(vec2(q.x * 5.0 + id, q.y * 1.1)) * 3.0, gr = sin((q.x * 26.0 + wv * 2.6) * 1.0) * 0.5 + 0.5, f2 = fNoise(vec2(q.x * 150.0, q.y * 6.0)); vary = 0.8 + 0.22 * gr + 0.14 * f2 * near; c *= mix(vec3(0.94, 0.84, 0.78), vec3(1.08, 1.04, 0.98), gr); fRough = 0.42; }
    else if (k == 22) { fRough = 0.05; fMirror = 0.85; float w = fNoise(vFw.xz * 3.0 + fTime * 0.7) - fNoise(vFw.xz * 4.1 - fTime * 0.6); fH = w * 0.012; fBumpK = 0.5; }
    else if (k == 13) { float s = fNoise(vec2(q.x * 60.0, q.y * 5.0 + id)); vary = 0.8 + 0.36 * s; fH = s * 0.006; fBumpK = 0.8; fRough = 0.5; }
    else if (k == 14) { float n = fNoise(q * 9.0 + id), fl = fNoise(vec2(q.x * 3.0, q.y * 90.0)); vary = 0.94 + n * 0.08 + fl * 0.05; fH = fl * 0.0015; fBumpK = 0.6; fRough = 0.86; }
    else if (k == 18) { float s = fNoise(vec2(q.x * 26.0, q.y * 3.0 + id)), rw = fract(q.y / 0.55); vary = (0.72 + 0.42 * s) * mix(0.78, 1.05, rw); fH = s * 0.03 + rw * 0.04; fBumpK = near; fRough = 1.0; }
    else if (k == 19) { float s = fNoise(vec2(q.x * 11.0 + sin(q.y * 4.0) * 0.6, q.y * 2.4 + id)); vary = 0.7 + 0.5 * s; fH = s * 0.05; fBumpK = near; fRough = 0.95; }
    else if (k == 21) { vec2 a = abs(vFn.y) > 0.6 ? vFw.xz : abs(vFn.x) > abs(vFn.z) ? vFw.zy : vFw.xy; float n = fFbm(a * 1.6 + id), m = fNoise(a * 7.0), cr = smoothstep(0.0, 0.05, abs(fNoise(a * 1.1 + id * 2.0) - 0.5)); vary = (0.82 + n * 0.36) * mix(0.8, 1.0, cr); c = mix(c, c * vec3(0.72, 0.92, 0.52), smoothstep(0.55, 0.9, vFn.y) * smoothstep(0.45, 0.62, n) * 0.8); fH = n * 0.1 + m * 0.016 + cr * 0.03; fBumpK = near; fRough = 0.95; }
    else if (k == 15 || k == 16) { // a window: glass, curtains, and the room behind
      vec2 size = c.rg * 4.0, p = q; vec3 N = normalize(vFn), T = normalize(cross(vec3(0.0, 1.0, 0.0), N)), V = normalize(vFw - cameraPosition); float lit = vK.w > 0.5 ? 1.0 : 0.0, fr = 1.0 - max(0.0, -dot(V, N)), r = fHash(vec2(id, 3.3));
      vec3 R = reflect(V, N); float skyv = clamp(R.y * 1.6 + 0.35, 0.0, 1.0); vec3 refl = mix(fRim * 0.7 + 0.12, fSky, skyv) * (1.0 - fNight * 0.85);
      ${detail > 0 ? `vec3 in3 = roomAt(p, size, vec3(dot(V, T), V.y, dot(V, N)), id, lit * (0.55 + 0.45 * fNight));` : `vec3 in3 = mix(vec3(0.16, 0.2, 0.3), vec3(1.0, 0.72, 0.38) * 1.3, lit);`}
      if (k == 15) { // curtains to the sides, or a blind half down, and pots on the sill
        float e = abs(p.x - 0.5) * 2.0, fold = sin(p.x * size.x * 34.0) * 0.5 + 0.5, open = 0.52 + 0.32 * r + 0.12 * sin(p.y * 3.1); vec3 cloth = mix(vec3(0.95, 0.9, 0.82), mix(vec3(0.86, 0.35, 0.3), vec3(0.35, 0.55, 0.75), fHash(vec2(id, 5.0))), step(0.45, fHash(vec2(id, 6.0))));
        float cur = step(open, e) * step(0.25, r) + step(0.82, p.y) * step(r, 0.25); in3 = mix(in3, cloth * (0.5 + 0.35 * fold) * mix(0.62, 1.25, lit) * mix(1.0, 0.75, fNight * (1.0 - lit)), min(1.0, cur));
        float pot = step(abs(p.x - 0.3 - 0.4 * r), 0.09) * step(p.y, 0.2) + step(length((p - vec2(0.3 + 0.4 * r, 0.28)) * vec2(size.x, size.y) * vec2(1.0, 1.0)), 0.16); if (fHash(vec2(id, 9.0)) > 0.62) in3 = mix(in3, p.y < 0.2 ? vec3(0.62, 0.26, 0.14) : vec3(0.16, 0.42, 0.13), min(1.0, pot)); }
      ${detail > 0 ? `else { vec2 m = p * size + vec2(dot(V, T), V.y) / max(0.25, -dot(V, N)) * 0.3; in3 = goodsAt(m, id, lit, in3); }` : ""}
      float f5 = 0.10 + 0.75 * fr * fr * fr; f5 *= 1.0 - lit * 0.55; in3 *= vec3(0.92, 0.98, 1.0); vec3 g = mix(in3, refl, f5); g += refl * smoothstep(0.03, 0.0, abs(fract((p.x * size.x + p.y * size.y * 0.7) * 0.42 + r) - 0.5) - 0.1) * 0.10;
      fEmit = g * mix(0.92, 1.0, lit); c = vec3(0.0); fRough = 0.12; }
    c *= vary;
    ${detail > 0 ? `c *= mix(1.0, 0.8 + 0.2 * smoothstep(0.3, 0.55, fNoise(vFw.xz * 0.021 + vec2(fTime * 0.012, 0.0)) * 0.7 + fNoise(vFw.xz * 0.055 + 4.0) * 0.3), fClouds);` : LOW_SHADE}
    diffuseColor.rgb = c;
  }`;

// The road, painted from numbers so that it never repeats. vK.x: the surface (SURF), vK.y: half its width
// in 1/20 m. vFuv: metres to the right of the middle, metres along.
const ROAD = (detail) => `
  #include <color_fragment>
  {
    int k = int(vK.x + 0.5); vec2 q = vFuv; float hw = vK.y / 20.0, edge = hw - abs(q.x), fw = max(length(dFdx(q)), length(dFdy(q)));
    float near = 1.0 - smoothstep(0.03, 0.13, fw), vary = 1.0, wet = 0.0; vec3 c = vec3(0.5);
    float big = fFbm(q * 0.23), mid = fNoise(q * 1.3 + 9.0), fine = fNoise(q * 14.0) * 0.6 + fNoise(q * 33.0) * 0.4;
    float track = exp(-pow((abs(q.x) - 1.05) * 1.7, 2.0)); // where wheels roll
    if (k == 0 || k == 4) { // tarmac: patches, cracks, a worn line in the middle
      c = k == 0 ? vec3(0.262, 0.245, 0.242) : vec3(0.105, 0.115, 0.165); vary = 0.86 + big * 0.24 + (fine - 0.5) * 0.3 * near + track * 0.08;
      vec2 pc = floor(q / vec2(3.1, 7.0)); vec2 pf = fract(q / vec2(3.1, 7.0)); float pr = fHash(pc + 3.0); if (pr > 0.86) { vec2 pd = min(pf, 1.0 - pf) * vec2(3.1, 7.0) - vec2(0.35, 1.2); float pa = smoothstep(0.0, 0.03, min(pd.x, pd.y)); vary *= mix(1.0, 0.8, pa) ; vary *= 1.0 - 0.35 * pa * (1.0 - smoothstep(0.03, 0.09, min(pd.x, pd.y))) * near; }
      float cr = abs(fNoise(q * vec2(0.8, 0.5) + 31.0) - 0.5) + abs(mid - 0.5) * 0.08; float crack = (1.0 - smoothstep(0.004, 0.013, cr)) * step(0.55, fNoise(q * 0.21 + 80.0)); vary *= 1.0 - crack * 0.16 * near; fH = fine * 0.006 - crack * 0.004; fBumpK = near;
      vec3 paint = mix(vec3(0.86, 0.84, 0.78), vec3(0.52, 0.56, 0.78), fNight); float worn = smoothstep(0.3, 0.42, fNoise(q * 5.0) * 0.5 + fNoise(q * 17.0) * 0.5);
      float mark = 0.0; if (hw < 7.0) { mark = step(abs(q.x), 0.085) * step(fract(q.y / 6.0), 0.4); mark = max(mark, step(abs(edge - 0.38), 0.06)); } c = mix(c, paint / max(vary, 0.3) * 0.94, mark * mix(0.55, 0.95, worn)); }
    else if (k == 1) { // cobbles, laid in shallow arches
      vec2 u = q; u.y += 0.16 * cos(q.x * 1.05); vec2 sz = vec2(0.36, 0.27); vec4 b = blocks(u, sz, 0.5); vec2 m = min(b.xy, 1.0 - b.xy) * sz; float d = min(m.x, m.y), corner = length(max(vec2(0.07) - m, 0.0)); float r = fHash(b.zw), r2 = fHash(b.zw + 40.0);
      float st = smoothstep(0.0, 0.02, 0.07 - corner) * smoothstep(0.006, 0.03, d); float dome = st * (0.55 + 0.45 * smoothstep(0.0, 0.11, d));
      vec3 stone = mix(vec3(0.44, 0.40, 0.37), vec3(0.34, 0.345, 0.40), r2); stone = mix(stone, vec3(0.52, 0.42, 0.33), step(0.82, r)); stone *= 0.8 + r * 0.42; stone *= 0.92 + fine * 0.16;
      vec3 gap = mix(vec3(0.15, 0.135, 0.13), vec3(0.16, 0.22, 0.08), smoothstep(0.5, 0.75, fNoise(q * 0.8 + 5.0)) * (0.35 + 0.65 * smoothstep(1.6, 0.0, edge)));
      c = mix(vec3(0.36, 0.335, 0.33), mix(gap, stone, st), near); vary = (0.9 + big * 0.2) * (1.0 + track * 0.06); fH = dome * 0.035 + (r - 0.5) * 0.01 * st; fBumpK = near; fRough = mix(0.95, 0.5 + 0.2 * r, st); }
    else if (k == 6) { // clinker bricks, laid herringbone
      vec2 u = q / 0.115; vec2 cell = floor(u); float m4 = mod(cell.x - cell.y, 4.0); vec2 f = fract(u); vec2 lo, sz; vec2 bid; if (m4 < 2.0) { bid = vec2(cell.x - m4, cell.y); lo = vec2(f.x + m4, f.y); sz = vec2(2.0, 1.0); } else { bid = vec2(cell.x + 50.0, cell.y - (3.0 - m4)); lo = vec2(f.x, f.y + (3.0 - m4)); sz = vec2(1.0, 2.0); }
      vec2 md = min(lo, sz - lo) * 0.115; float j = smoothstep(0.0, 0.012, min(md.x, md.y)), r = fHash(bid), r2 = fHash(bid + 9.0); vec3 br = mix(vec3(0.55, 0.265, 0.165), vec3(0.64, 0.36, 0.22), r); br = mix(br, vec3(0.38, 0.19, 0.16), step(0.8, r2)); br *= 0.92 + fine * 0.16;
      c = mix(vec3(0.53, 0.29, 0.19), mix(vec3(0.27, 0.17, 0.12), br, j), near); vary = 0.88 + big * 0.24; fH = j * 0.012 + r * 0.004; fBumpK = near; fRough = 0.8; }
    else if (k == 3 || k == 7) { // boards across the road
      float row = floor(q.y / 0.42), f = fract(q.y / 0.42), r = fHash(vec2(row, 4.0)), gr = fNoise(vec2(q.x * 1.3 + r * 60.0, q.y * 30.0)), j = smoothstep(0.0, 0.05, min(f, 1.0 - f)); vec3 w = k == 3 ? mix(vec3(0.53, 0.33, 0.18), vec3(0.62, 0.42, 0.25), r) : mix(vec3(0.24, 0.17, 0.13), vec3(0.31, 0.23, 0.18), r);
      vary = (0.86 + gr * 0.26) * mix(0.42, 1.0, mix(0.9, j, near)) * (0.92 + big * 0.16); vec2 nb = vec2(mod(q.x + 0.0, 1.8) - 0.9, (f - 0.5) * 0.42); float nail = smoothstep(0.03, 0.02, length(vec2(abs(nb.x) - 0.82, abs(nb.y) - 0.1))); vary *= 1.0 - nail * 0.6 * near; c = w; fH = j * 0.02 + gr * 0.005 + r * 0.006; fBumpK = near; fRough = k == 3 ? 0.72 : 0.5; if (k == 7) wet = 0.75; }
    else if (k == 2) { float p1 = fNoise(q * 11.0), p2 = fNoise(q * 23.0 + 3.0); c = mix(vec3(0.60, 0.48, 0.32), vec3(0.72, 0.62, 0.45), p1); vary = 0.86 + big * 0.24 + (p2 - 0.5) * 0.3 * near - track * 0.07; c = mix(c, vec3(0.34, 0.42, 0.16), smoothstep(0.9, 0.0, edge) * smoothstep(0.42, 0.7, mid) * 0.8); fH = p1 * 0.018 + p2 * 0.012; fBumpK = near; fRough = 0.96; }
    else { c = vec3(0.86, 0.70, 0.44); float rp = sin(q.y * 9.0 + sin(q.x * 1.7) * 1.4 + mid * 3.0); vary = 0.92 + big * 0.14 + rp * 0.03 * near + (fine - 0.5) * 0.12 * near - track * 0.08; fH = rp * 0.010 + fine * 0.006; fBumpK = near; fRough = 0.96; }
    // dirt and a few fallen leaves gather along the kerb
    float gut = smoothstep(0.55, 0.0, edge - mid * 0.25); vary *= 1.0 - gut * 0.3;
    ${detail > 0 ? `if (k != 2 && k != 5 && fNight < 0.5 && fw < 0.05) { vec2 lc = floor(q / 0.42); vec2 lo2 = fract(q / 0.42) - 0.5 - (vec2(fHash(lc), fHash(lc + 7.0)) - 0.5) * 0.5; float la = fHash(lc + 2.0) * 6.28; vec2 lp = mat2(cos(la), -sin(la), sin(la), cos(la)) * lo2 * 0.42; float lf = step(length(lp * vec2(1.0, 2.1)), 0.062) * step(1.0 - 0.3 * smoothstep(1.1, 0.0, edge), fHash(lc + 17.0)); c = mix(c, mix(vec3(0.72, 0.36, 0.08), vec3(0.42, 0.45, 0.12), fHash(lc + 5.0)) / max(vary, 0.3), lf); }` : ""}
    wet = max(wet, fWet * (k == 2 || k == 5 ? 0.4 : 1.0)); if (k == 4) wet = max(wet, 0.8);
    if (wet > 0.0) { float pool = smoothstep(0.50, 0.60, fNoise(q * vec2(0.42, 0.24) + 60.0) * 0.7 + mid * 0.3 + gut * 0.12) * wet; c *= mix(1.0, 0.62, wet * 0.6 + pool * 0.4); if (fRough < 0.0) fRough = 0.86; fRough = mix(mix(fRough, 0.34, wet), 0.045, pool); fBumpK *= 1.0 - pool * 0.96; fMirror = wet * 0.34 + pool * 0.6; }
    c *= vary;
    ${detail > 0 ? `c *= mix(1.0, 0.8 + 0.2 * smoothstep(0.3, 0.55, fNoise(vFw.xz * 0.021 + vec2(fTime * 0.012, 0.0)) * 0.7 + fNoise(vFw.xz * 0.055 + 4.0) * 0.3), fClouds);` : LOW_SHADE}
    diffuseColor.rgb = c;
  }`;

/**
 * Gives a material the film's surfaces. rim: how strong the light from the sky is along edges;
 * kind: one kind for the whole material (models without the aK attribute).
 */
export function filmPatch(mat, { rim = 1, road = false } = {}) {
  film.mats.push(mat);
  const dull = mat.roughness > 0.5;
  mat.onBeforeCompile = (sh) => {
    const D = film.detail;
    Object.assign(sh.uniforms, { fTime: film.time, fWind: film.wind, fHero: film.hero, fRim: film.rim, fGlow: film.glow, fSunDir: film.sunDir, fNight: film.night, fClouds: film.clouds, fSky: film.sky, fWet: film.wet });
    if (D < 2) sh.uniforms.fTex = { value: noise() };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_PARS}`)
      .replace("#include <begin_vertex>", road ? "#include <begin_vertex>" : `#include <begin_vertex>\n${VERT_SWAY}`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>
        vec4 fwP = vec4(transformed, 1.0); vec3 fnO = objectNormal;
        #ifdef USE_INSTANCING
          fwP = instanceMatrix * fwP; fnO = mat3(instanceMatrix) * fnO;
        #endif
        vFw = (modelMatrix * fwP).xyz; vFn = normalize(mat3(modelMatrix) * fnO); vK = aK; vFuv = aUv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_PARS(D)}\n${D > 0 && !road ? WINDOW + GOODS : ""}`)
      .replace("#include <color_fragment>", road ? ROAD(D) : COLOR(D))
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n if (fRough >= 0.0) roughnessFactor = fRough; ${road ? "" : "roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.45, fWet * smoothstep(0.4, 0.9, vFn.y));"}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n ${D > 0 ? "if (fBumpK > 0.01) normal = filmBump(-vViewPosition, normal, fH, fBumpK);" : ""}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        if (fNight > 0.5) { // the lamp of the bike and the lit street round the courier
          vec3 hl = fHero + vec3(0.0, 3.0, 0.0) - vFw; float hd = dot(hl, hl); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * (0.3 + 0.7 * max(0.0, dot(hl / sqrt(hd), normalize(vFn)))) * 1.5 / (1.0 + hd * 0.045); }
        ${road ? "" : `#if NUM_DIR_LIGHTS > 0
        { float ndl = dot(normal, directionalLights[0].direction); int k = int(vK.x + 0.5); vec3 sc = directionalLights[0].color * RECIPROCAL_PI;
          if (k == 7) reflectedLight.directDiffuse += diffuseColor.rgb * sc * vec3(1.0, 1.05, 0.45) * (0.34 * smoothstep(0.35, -0.8, ndl) + 0.12);
          else if (k == 8) reflectedLight.directDiffuse += diffuseColor.rgb * sc * 0.3 * smoothstep(0.2, -0.7, ndl);
          else if (k == 12) reflectedLight.directDiffuse += diffuseColor.rgb * sc * vec3(0.62, 0.2, 0.12) * smoothstep(-0.5, 0.0, ndl) * (1.0 - smoothstep(0.0, 0.5, ndl)); }
        #endif`}`)
      .replace("#include <lights_fragment_begin>", D === 0 && dull ? LOW_LIGHT : "#include <lights_fragment_begin>")
      .replace("#include <lights_fragment_maps>", D === 0 && dull ? "" : D === 1 && dull ? "irradiance += PI * envMapIntensity * fSky * (0.62 + 0.38 * vFn.y);" : "#include <lights_fragment_maps>")
      .replace("#include <lights_fragment_end>", D === 0 && dull ? "" : "#include <lights_fragment_end>")
      .replace("#include <opaque_fragment>", `{ float tf = 1.0 - saturate(dot(normalize(normal), normalize(vViewPosition)));
          ${D > 1 ? "" : `if (fMirror > 0.02) { // wet ground and water: the sky, and at night the lights of the street as long streaks
            vec3 mv = normalize(vFw - cameraPosition); float mf = 1.0 + max(-1.0, mv.y); mf *= mf * mf; float my = clamp(-mv.y * 2.2, 0.0, 1.0);
            vec3 mc = mix(mix(fRim, fSky, 0.75), fSky * 0.7, my) * (1.0 - fNight * 0.35);
            ${!dull ? "" : "outgoingLight = mix(outgoingLight, mc, fMirror * (0.12 + 0.7 * mf) * smoothstep(0.7, 0.95, vFn.y));"}
            if (fNight > 0.5) { float az = atan(mv.x, mv.z) * 34.0, st = fNoise(vec2(az, 3.0 + length(vFw - cameraPosition) * 0.05)); float hu = fHash(vec2(floor(az * 0.5), 5.0));
              vec3 sc = hu < 0.55 ? vec3(1.0, 0.72, 0.36) : hu < 0.7 ? vec3(1.0, 0.3, 0.6) : hu < 0.85 ? vec3(0.3, 0.85, 1.0) : vec3(0.55, 0.45, 1.0); outgoingLight += sc * smoothstep(0.55, 0.95, st) * (0.6 + 0.4 * fNoise(vFw.xz * 6.0)) * fMirror * (0.15 + 0.6 * mf); } }`}
          outgoingLight += fRim * (tf * tf * tf) * (diffuseColor.rgb * 0.8 + 0.03) * ${rim.toFixed(2)}; outgoingLight += fEmit; }
        #include <opaque_fragment>
        ${D > 1 ? "gl_FragColor.a = 1.0 - fMirror * smoothstep(0.7, 0.95, vFn.y); // the finish pass mirrors the street in these" : ""}`)
      .replace("#include <fog_fragment>", `
        #ifdef USE_FOG
          float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); vec3 fv = normalize(vFw - cameraPosition);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, fGlow, pow(max(dot(fv, fSunDir), 0.0), 5.0) * 0.65), fogFactor);
        #endif`);
  };
  mat.customProgramCacheKey = () => `film${film.detail}${rim}${road}${dull}`;
  return mat;
}

/** Shadows of things that move in the wind move with them. */
export function filmDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fTime: film.time, fWind: film.wind, fHero: film.hero });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n attribute vec4 aK; uniform float fTime, fWind; uniform vec3 fHero;").replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERT_SWAY}`);
  };
  m.customProgramCacheKey = () => "filmdepth";
  return m;
}
/** 0 = plain colours (weak phones), 2 = everything. */
export function setFilmDetail(d) { if (film.detail === d) return; film.detail = d; for (const m of film.mats) m.needsUpdate = true; }
