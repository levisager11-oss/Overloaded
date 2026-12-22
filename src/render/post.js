// The finish of the picture, like a frame of an animated film: soft shadows where things meet (ambient
// occlusion), lamps and windows that glow, a lens that softens the far background, and the film's colours
// (cool shadows, warm lights). Weak devices skip all this and draw straight to the screen.
import * as THREE from "three";

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export class Post {
  /** How strongly the lens blurs near and far things, 0 to 1. */
  blur = 1;
  /** How strong the glow of lights is. */
  bloom = 0.12;
  /** Shake of the picture, in shares of its height. */
  shake = new THREE.Vector2();
  down = [];
  up = [];
  scene = new THREE.Scene();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  size = new THREE.Vector2();

  constructor(renderer, shade, taps) {
    this.renderer = renderer; this.shade = shade;
    const make = (type = THREE.HalfFloatType, samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.main = make(THREE.HalfFloatType, 4);
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = make(THREE.UnsignedByteType); this.ao2 = make(THREE.UnsignedByteType); this.wet = make(); this.wet2 = make();
    for (let i = 0; i < 5; i++) { this.down.push(make()); if (i < 4) this.up.push(make()); }
    const tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    const DEPTH = "uniform highp sampler2D depth; uniform vec2 nf; float zAt(vec2 uv){ float d = texture2D(depth, uv).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }";
    // Ambient occlusion: how much of the space round a point is filled.
    this.aoMat = pass(`varying vec2 vUv; uniform vec2 lens, px; uniform float radius; ${DEPTH}
      vec3 at(vec2 uv){ float z = zAt(uv); return vec3((uv * 2.0 - 1.0) * lens * z, -z); }
      float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        float z = zAt(vUv); if (z > nf.y * 0.98) { gl_FragColor = vec4(1.0); return; }
        vec3 p = at(vUv), px1 = at(vUv + vec2(px.x, 0.0)) - p, px2 = p - at(vUv - vec2(px.x, 0.0)), py1 = at(vUv + vec2(0.0, px.y)) - p, py2 = p - at(vUv - vec2(0.0, px.y));
        vec3 n = normalize(cross(abs(px1.z) < abs(px2.z) ? px1 : px2, abs(py1.z) < abs(py2.z) ? py1 : py2));
        float r = radius, screen = r / (z * lens.y) * 0.5, occ = 0.0, a = hash(gl_FragCoord.xy) * 6.283; screen = clamp(screen, px.y * 2.5, 0.09);
        r = screen * 2.0 * z * lens.y;
        for (int i = 0; i < 9; i++) {
          float t = (float(i) + 0.6) / 9.0, b = a + float(i) * 2.4; vec2 o = vec2(cos(b) * lens.y / lens.x, sin(b)) * t * screen;
          vec3 v = at(vUv + o) - p; float d2 = dot(v, v), nd = dot(v, n) - 0.02 * z * 0.02;
          occ += max(0.0, nd / sqrt(d2 + 1e-4) - 0.08) * clamp(1.0 - d2 / (r * r * 2.2), 0.0, 1.0);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - occ / 9.0 * 2.6, 0.0, 1.0)), 1.0);
      }`, { depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, lens: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() }, radius: { value: 5 } });
    this.aoBlur = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px; ${DEPTH}
      void main(){ float z = zAt(vUv), s = 0.0, w = 0.0; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 uv = vUv + (vec2(float(x), float(y)) + 0.5) * px; float k = 1.0 / (0.004 + abs(zAt(uv) - z) / z); s += texture2D(map, uv).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`,
      { map: { value: null }, depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, px: { value: new THREE.Vector2() } });
    // Wet ground: what stands behind it, upside down. At half the size; every pixel of a block of 4 x 4 looks for it at another
    // roughness, and the blur after it joins the block again, so that the picture is soft and never grainy. a: how much was found.
    this.wetMat = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 lensK; uniform vec3 upV; ${DEPTH}
      void main(){
        float m = 1.0 - texture2D(map, vUv).a; if (m < 0.02) { gl_FragColor = vec4(0.0); return; }
        float z = zAt(vUv); vec3 p = vec3((vUv * 2.0 - 1.0) * lensK * z, -z), v = normalize(p), sum = vec3(0.0); float w = 0.0;
        ivec2 b = ivec2(mod(gl_FragCoord.xy, 4.0)); float n1 = (mat4(0.0, 12.0, 3.0, 15.0, 8.0, 4.0, 11.0, 7.0, 2.0, 14.0, 1.0, 13.0, 10.0, 6.0, 9.0, 5.0)[b.x][b.y] + 0.5) / 16.0;
        for (int k = 0; k < 2; k++) {
          float j = fract(n1 + float(k) * 0.5); vec3 n = normalize(upV + vec3(0.0, j - 0.5, 0.0) * 0.07 * (1.1 - m)), d = reflect(v, n); if (dot(d, upV) < 0.0) d = reflect(d, upV); float t = 0.25 + j * 0.25, last = 0.0;
          for (int i = 0; i < 22; i++) { vec3 q = p + d * t; if (q.z > -0.3) break; vec2 u = q.xy / (-q.z) / lensK * 0.5 + 0.5; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break; float dz = -q.z - zAt(u);
            if (dz > 0.0 && dz < 0.6 + t * 0.35) { float lo = last, hi = t; for (int h = 0; h < 4; h++) { float mi = (lo + hi) * 0.5; vec3 c = p + d * mi; vec2 g = c.xy / (-c.z) / lensK * 0.5 + 0.5; if (-c.z > zAt(g)) { hi = mi; u = g; } else lo = mi; }
              vec2 e = min(u, 1.0 - u); float a = smoothstep(0.0, 0.08, min(e.x, e.y)) * 0.5; sum += min(texture2D(map, u).rgb, vec3(4.0)) * a; w += a; break; }
            last = t; t *= 1.24; t += 0.05; }
        }
        gl_FragColor = vec4(sum, w); }`,
      { map: { value: null }, depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, lensK: { value: new THREE.Vector2(1, 1) }, upV: { value: new THREE.Vector3(0, 1, 0) } });
    this.wetBlur = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px; ${DEPTH}
      void main(){ float z = zAt(vUv), w = 0.0; vec4 s = vec4(0.0); for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 uv = vUv + (vec2(float(x), float(y)) + 0.5) * px; float k = 1.0 / (0.03 + abs(zAt(uv) - z) / z); s += texture2D(map, uv) * k; w += k; } gl_FragColor = s / w; }`,
      { map: { value: null }, depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, px: { value: new THREE.Vector2() } });
    this.downMat = pass(`uniform sampler2D map; uniform vec2 px; uniform float first; varying vec2 vUv;
      vec3 tap(vec2 o){ vec3 c = min(texture2D(map, vUv + o * px).rgb, vec3(30.0)); return first > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b))) : c; }
      void main(){ vec3 c = tap(vec2(0.0)) * 4.0 + tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0)); c /= 8.0;
        if (first > 0.5) { c = c / max(0.02, 1.0 - max(c.r, max(c.g, c.b))); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 1.9, l); }
        gl_FragColor = vec4(c, 1.0); }`, { map: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.upMat = pass(`uniform sampler2D map, same; uniform vec2 px; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); c += texture2D(map, vUv + vec2(float(x), float(y)) * px).rgb * w; }
        gl_FragColor = vec4(texture2D(same, vUv).rgb + c / 16.0, 1.0); }`, { map: { value: null }, same: { value: null }, px: { value: new THREE.Vector2() } });
    this.last = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false, depthWrite: false,
      uniforms: { map: { value: null }, glow: { value: null }, ao: { value: null }, wet: { value: null }, depth: { value: null }, nf: { value: new THREE.Vector2(1, 1000) }, bloom: { value: 0.1 }, blur: { value: 1 }, focus: { value: 300 }, px: { value: new THREE.Vector2() }, aspect: { value: 1.6 }, time: { value: 0 }, lensK: { value: new THREE.Vector2(1, 1) }, upV: { value: new THREE.Vector3(0, 1, 0) }, shake: { value: this.shake }, night: { value: 0 }, sat: { value: 1.03 }, punch: { value: 0.22 }, cool: { value: new THREE.Vector3(0.95, 0.97, 1.08) }, warm: { value: new THREE.Vector3(1.03, 1.0, 0.95) } },
      fragmentShader: `uniform sampler2D map, glow, ao, wet; uniform float bloom, blur, focus, aspect, time, night, sat, punch; uniform vec3 cool, warm; uniform vec2 px, shake, lensK; uniform vec3 upV; varying vec2 vUv; ${DEPTH}
        float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float lens(float z){ return blur * max(smoothstep(focus * 5.0, focus * 24.0, z) * 0.62, smoothstep(focus * 0.42, focus * 0.12, z)); }
        void main(){
          vec2 uv = vUv + shake; float z = zAt(uv), k = lens(z);
          vec4 c4 = texture2D(map, uv); vec3 c = c4.rgb; float mk = 1.0 - c4.a;
          if (mk > 0.03) { // wet ground shows what stands behind it (mirrored in a pass of its own)
            vec3 v = normalize(vec3((uv * 2.0 - 1.0) * lensK, -1.0)); float cs = max(0.0, -dot(v, upV)), fr = 0.10 + 0.90 * pow(1.0 - cs, 3.0); vec4 m = texture2D(wet, uv);
            c = mix(c, m.rgb / max(m.a, 0.001), clamp(mk * 1.25, 0.0, 1.0) * fr * min(1.0, m.a)); }
          ${shade ? "float shade = texture2D(ao, uv).r; shade = mix(shade, 1.0, clamp(dot(c, vec3(0.25)) - 0.55, 0.0, 0.7)); c *= mix(vec3(0.2, 0.15, 0.26), vec3(1.0), shade);" : ""}
          if (k > 0.02) {
            vec3 s = c; float w = 1.0, a = hash(gl_FragCoord.xy) * 6.283;
            for (int i = 0; i < ${taps}; i++) { float t = sqrt((float(i) + 0.5) / float(${taps})), b = a + float(i) * 2.39996; vec2 o = vec2(cos(b), sin(b)) * t * k * 0.0072; o.x /= aspect; vec2 q = uv + o;
              float zq = zAt(q), kq = lens(zq), m = zq < z * 0.97 ? smoothstep(0.0, 1.0, kq / k + 0.1) : 1.0; s += texture2D(map, q).rgb * m; w += m; }
            c = s / w;
          }
          c += texture2D(glow, uv).rgb * bloom;
          float r = length((vUv - 0.5) * vec2(min(aspect, 1.5), 1.0)); c *= 1.0 - 0.42 * smoothstep(0.42, 1.0, r);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 o = gl_FragColor.rgb; float g = dot(o, vec3(0.2126, 0.7152, 0.0722));
          o = mix(vec3(g), o, sat); o = mix(o, o * o * (3.0 - 2.0 * o), punch); o *= mix(cool, warm, smoothstep(0.05, 0.85, g)); gl_FragColor.rgb = o;
          gl_FragColor.rgb += (hash(vUv * 1311.0 + fract(time)) - 0.5) * 0.012;
        }`,
    });
  }

  run(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.scene, this.cam); }

  fit() {
    const s = this.renderer.getDrawingBufferSize(this.size);
    if (this.main.width === s.x && this.main.height === s.y) return;
    this.main.setSize(s.x, s.y);
    let w = s.x, h = s.y;
    this.ao.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); for (const t of [this.ao2, this.wet, this.wet2]) t.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    for (let k = 0; k < 5; k++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.down[k].setSize(w, h); this.up[k]?.setSize(w, h); }
  }

  render(world, camera, focus, night, time) {
    this.fit();
    const R = this.renderer, auto = R.shadowMap.autoUpdate, set = (m, o) => { for (const k in o) m.uniforms[k].value = o[k]; };
    R.setRenderTarget(this.main);
    R.render(world, camera);
    R.shadowMap.autoUpdate = false;
    const nf = new THREE.Vector2(camera.near, camera.far), depth = this.main.depthTexture;
    if (this.shade) {
      const t = Math.tan((camera.fov * Math.PI) / 360), px = new THREE.Vector2(1 / this.ao.width, 1 / this.ao.height);
      set(this.aoMat, { depth, nf, lens: new THREE.Vector2(t * camera.aspect, t), px, radius: 1.5 });
      this.run(this.aoMat, this.ao);
      set(this.aoBlur, { map: this.ao.texture, depth, nf, px });
      this.run(this.aoBlur, this.ao2);
    }
    let from = this.main;
    for (let k = 0; k < 5; k++) { set(this.downMat, { map: from.texture, px: new THREE.Vector2(1 / from.width, 1 / from.height), first: k ? 0 : 1 }); this.run(this.downMat, this.down[k]); from = this.down[k]; }
    for (let k = 3; k >= 0; k--) { set(this.upMat, { map: from.texture, same: this.down[k].texture, px: new THREE.Vector2(1 / from.width, 1 / from.height) }); this.run(this.upMat, this.up[k]); from = this.up[k]; }
    const lt = Math.tan((camera.fov * Math.PI) / 360), upV = this.last.uniforms.upV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse), lensK = this.last.uniforms.lensK.value.set(lt * camera.aspect, lt);
    set(this.wetMat, { map: this.main.texture, depth, nf, lensK, upV }); this.run(this.wetMat, this.wet);
    set(this.wetBlur, { map: this.wet.texture, depth, nf, px: new THREE.Vector2(1 / this.wet.width, 1 / this.wet.height) }); this.run(this.wetBlur, this.wet2);
    set(this.last, { map: this.main.texture, glow: from.texture, ao: this.ao2.texture, wet: this.wet2.texture, depth, nf, bloom: this.bloom, blur: this.blur, focus, aspect: this.size.x / this.size.y, time: time % 10, night });
    this.run(this.last, null);
    R.shadowMap.autoUpdate = auto;
  }

  dispose() {
    this.main.depthTexture?.dispose();
    for (const t of [this.main, this.ao, this.ao2, this.wet, this.wet2, ...this.down, ...this.up]) t.dispose();
    for (const m of [this.aoMat, this.aoBlur, this.wetMat, this.wetBlur, this.downMat, this.upMat, this.last]) m.dispose();
    this.quad.geometry.dispose();
  }
}
