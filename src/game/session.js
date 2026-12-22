// One ride on screen: the simulation, the courier, the camera and everything that pops,
// flies and makes a noise. main.js owns the screens; this owns the road.
import * as THREE from "three";
import { createRun, startRun, stepRun, DT } from "../sim/run.js";
import { SHED_ANGLE, BASE_Y } from "../sim/stack.js";
import { VMAX } from "../sim/bike.js";
import { SURF_PROPS, worldAt } from "../sim/track.js";
import { createRider } from "../render/rider.js";
import { createStackView, createParticles, createItems, createAir, FLY } from "../render/rideView.js";
import { rideStats, cleanLook } from "../data/bikes.js";
import { PARCELS } from "../data/parcels.js";
import { clamp, damp, lerp, smooth, wrapAngle } from "../util.js";
import { audio } from "./audio.js";
import { save } from "./save.js";
import { buzz } from "./buzz.js";

const _v = new THREE.Vector3(), _top = new THREE.Vector3();
const DUST = [0xcfc7ba, 0xd8c9ae, 0xe6d6b0, 0xd9b98a, 0xbfd8ea, 0xf0dca4, 0xe0b9a0];

/**
 * o: { eng, mats, world, track, mode, kind, seed, time, silly, look, parts, twist, startD, onEvent(e),
 *      gentle (the first ride), home (the district's own parcels) }
 * kind: "route" | "endless" | "daily" | "race" | "first" (mode is what the simulation knows).
 */
export function createSession(o) {
  const { eng, mats, track } = o;
  const look = cleanLook(o.look);
  const stats = rideStats(look.bike, o.parts);
  if (o.gentle) stats.hold *= 1.45;   // the first ride: a tower that forgives a lot
  const run = createRun({ track, mode: o.mode, seed: o.seed, silly: o.silly, bike: stats, time: o.time, startD: o.startD ?? 0, startS: o.startS, gentle: o.gentle, home: o.home });
  const shadows = eng.quality.shadows;
  const rider = createRider(look, mats, { shadows, parts: o.parts });
  eng.scene.add(rider.root);
  const stackView = createStackView(rider.stackRoot, mats, shadows);
  const particles = createParticles(eng.scene);
  const items = createItems(eng.scene, mats, run, shadows);
  items.top = (out) => stackView.topWorld(out);
  const air = createAir(eng.scene, eng.quality.detail ? 46 : 24), life = o.world?.life;
  const remotes = new Map();

  const cam = { h: run.bike.h, H: 0, shake: 0, orbit: 0, x: 0, y: 0, z: 0, intro: 1.6, duck: 0, fov: 60, t: 0, roll: 0, dip: 0, dipV: 0, vs: 0, bend: 0, kick: 0, close: 0, sway: 0, ahead: 0 };
  const prev = { x: run.bike.x, y: run.bike.y, z: run.bike.z, h: run.bike.h };
  const b = run.bike;
  let acc = 0, dustT = 0, fallSide = 1, finished = 0, bellCd = 0, creakCd = 0;
  const say = (e) => o.onEvent?.(e);
  // how the courier feels about it (only for the face and the arms)
  const mood = { joy: 0, cheer: 0, hit: 0, hitV: 0, gaze: 0 };
  const glad = (sec, fist = 0) => { mood.joy = Math.max(mood.joy, sec); mood.cheer = Math.max(mood.cheer, fist); };
  /** A knock from the road: the camera dips, the courier's knees give, the phone buzzes. */
  const knock = (k) => { cam.dipV -= k * 1.5; mood.hitV -= k * 0.95; };
  // Slow motion after a crash and at the finish. It stretches the picture and the simulation alike, only while the
  // courier can't steer, so clock, points and difficulty stay the same. Never against friends: their ride goes on.
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const slow = { t: 0, len: 0, k: 1 };
  const slowMo = (len, k) => { if (o.mode === "race" || calm || !save.data.settings.shake || o.still) return; slow.t = 0; slow.len = len; slow.k = k; };
  const pose = { x: 0, y: 0, z: 0, h: 0, lean: 0, steer: 0, pedal: 0, wheel: 0, duck: 0, v: 0, down: 0, fallSide: 1, brake: 0, roll: 0, pitch: 0, danger: 0, air: 0, joy: 0, cheer: 0, sad: 0, hit: 0, gaze: 0 };
  // when the simulation puts the bike back on the road after a crash, the picture glides there
  const glide = { x: 0, z: 0, h: 0 };

  function onSim(e) {
    switch (e.t) {
      case "pick": {
        const silly = !!PARCELS[e.id].silly;
        audio.pick(e.n, silly);
        particles.burst(e.x, e.y + 0.9, e.z, silly ? 18 : 9, silly ? [0xffd43b, 0xff7eb6, 0xffffff, 0x3fa7e8] : [0xffffff, 0xffe9a8, 0xffd43b], 0.8);
        cam.kick = Math.max(cam.kick, silly ? 0.6 : 0.35); glad(silly ? 1.3 : 0.7); buzz(silly ? 18 : 10, 0, 0.35, 60);
        say({ t: "pick", id: e.id, n: e.n, silly });
        break;
      }
      case "strap": audio.strap(); particles.burst(b.x, b.y + 1.4, b.z, 16, [0xff8a3c, 0xffffff]); glad(1.2); cam.kick = 0.6; buzz(18, 0, 0.4, 70); say({ t: "strap" }); break;
      case "wall": case "curb": audio.thud(clamp(e.power / 5, 0.4, 1.2)); cam.shake = Math.max(cam.shake, 0.25); particles.dust(b.x, b.y, b.z, 5, DUST[b.surf] ?? DUST[0], 1.2); stackView.jolt(clamp(e.power / 6, 0.3, 1)); knock(clamp(e.power / 6, 0.3, 0.9)); buzz(25, 0.4, 0.3, 90); break;
      case "land": audio.land(); cam.shake = Math.max(cam.shake, 0.2); particles.dust(b.x, b.y, b.z, 9, DUST[b.surf] ?? DUST[0], 1.5); stackView.jolt(1); knock(1.25); buzz(30, 0.6, 0.3, 120); break;
      case "bump": audio.bump(e.kind); cam.shake = Math.max(cam.shake, 0.12 * e.power); stackView.jolt(clamp(0.4 * e.power, 0.25, 0.9)); knock(clamp(0.5 * e.power, 0.2, 0.8)); buzz(12, 0.2, 0.25, 60); if (e.kind === "ramp") say({ t: "jump" }); break;
      case "duck": audio.duck(); break;
      case "ducked": audio.ducked(); glad(1.1, 0.55); cam.kick = 0.5; life?.cheer(1.4); say({ t: "ducked" }); break;
      case "gatehit": if (!e.head) { cam.shake = Math.max(cam.shake, 0.35); life?.gasp(); say({ t: "lost", n: e.n, why: "gate" }); } break;
      case "meow": audio.meow(); break;
      case "splash": audio.splash(e.power); particles.splash(e.x, e.y, e.z, Math.sin(b.h) * b.v, Math.cos(b.h) * b.v, clamp(0.7 + e.power * 0.4, 0.8, 1.3)); buzz(15, 0.1, 0.4, 80); stackView.jolt(0.5); say({ t: "splash" }); break;
      case "tick": audio.tick(e.n); say({ t: "tick", n: e.n }); break;
      case "crash": audio.crash(); cam.shake = 1; fallSide = Math.random() < 0.5 ? -1 : 1; particles.dust(b.x, b.y, b.z, 18, DUST[b.surf] ?? DUST[0], 1.9); particles.burst(b.x, b.y + 1, b.z, 14, [0xffffff, 0xffd43b], 1.2); knock(1.6); cam.close = 1; slowMo(0.95, 0.3); life?.gasp(); say({ t: "crash" }); buzz([70, 40, 90], 1, 0.6, 320); break;
      case "shed": {
        audio.shed(e.items.length);
        stackView.topWorld(_top);
        const sn = Math.sin(b.h), cs = Math.cos(b.h), side = Math.sign(run.stack.roll) || (Math.random() < 0.5 ? -1 : 1);
        e.items.forEach((it, i) => {
          const sv = (e.why === "gate" ? (Math.random() - 0.5) * 3 : side * (2 + Math.random() * 2.5)), fv = b.v * (e.why === "gate" ? 0.25 : 0.7);
          // right of the rider is (-cos h, sin h)
          items.fling(it.id, _v.copy(_top).setY(_top.y - i * 0.3), sn * fv - cs * sv, 1.5 + Math.random() * 2.5, cs * fv + sn * sv, b.y + PARCELS[it.id].h * 0.1,
            (p, hard) => { audio.thud(clamp(hard / 8, 0.3, 0.9)); particles.dust(p.x, p.y, p.z, 4, DUST[b.surf] ?? DUST[0]); });
        });
        if (e.why === "tip") say({ t: "lost", n: e.items.length, why: "tip" });
        particles.burst(_top.x, _top.y, _top.z, 8, [0xffffff, 0xffe9a8], 0.7);
        cam.shake = Math.max(cam.shake, 0.3); mood.joy = mood.cheer = 0; mood.gaze = side; life?.gasp(); buzz([30, 30, 30], 0.5, 0.5, 160);
        break;
      }
      case "bank": audio.bank(); particles.confetti(b.x, b.y + 2, b.z, 50, 2.5); cannons(26); glad(2.4, 1.6); cam.kick = 1; life?.cheer(3); buzz([20, 40, 20], 0.2, 0.6, 160); say({ t: "bank", points: e.points, n: e.n, cm: e.cm }); break;
      case "finish": finished = 0.0001; audio.fanfare(e.why === "delivered"); if (e.why === "delivered") { particles.confetti(b.x, b.y + 3, b.z, 70, 5); cannons(60); glad(60, 4.6); cam.kick = 1; slowMo(0.9, 0.38); life?.cheer(12); buzz([30, 50, 30, 50, 80], 0.3, 0.7, 300); } say({ t: "finish", why: e.why }); break;
    }
  }

  /** Two paper cannons, one on each side of the road just ahead. */
  function cannons(n) {
    const sn = Math.sin(b.h), cs = Math.cos(b.h);
    for (const side of [-1, 1]) particles.cannon(b.x + sn * 5 + cs * side * 3.6, b.y + 0.4, b.z + cs * 5 - sn * side * 3.6, -cs * side * 0.55 - sn * 0.12, sn * side * 0.55 - cs * 0.12, n);
  }

  const P1 = {}, P2 = {};
  function camera(dt, frozen, real = dt) {
    const st = run.stack, portrait = eng.portrait;
    cam.H = damp(cam.H, st.H * (1 - st.duck * 0.45), 3, dt);
    // it looks a little way into the bend that is coming, and falls back a touch as the bike pulls away
    const look1 = Math.min(b.s + 6, track.len - 1), look2 = Math.min(b.s + 17, track.len - 1);
    worldAt(track, look1, 0, P1); worldAt(track, look2, 0, P2);
    cam.bend = damp(cam.bend, finished || b.down > 0 || frozen ? 0 : clamp(wrapAngle(Math.atan2(P2.x - P1.x, P2.z - P1.z) - pose.h) * 0.3, -0.16, 0.16), 2.2, dt);
    cam.vs = damp(cam.vs, b.v, 1.5, dt);
    const pull = finished ? 0 : clamp((b.v - cam.vs) * 0.17, -0.9, 0.55);
    const toH = pose.h + cam.bend;
    // a soft spring under the camera: knocks and landings make it dip
    const still = save.data.settings.shake && !calm ? 1 : 0;
    cam.dipV += (-210 * cam.dip - 17 * cam.dipV) * Math.min(dt, 0.03); cam.dip = clamp(cam.dip + cam.dipV * Math.min(dt, 0.03), -0.3, 0.2);
    cam.kick = damp(cam.kick, 0, 5, dt); cam.close = damp(cam.close, 0, slow.len ? 0.5 : 2.6, real);
    cam.sway = damp(cam.sway, finished || frozen ? 0 : clamp(run.wind * 0.2, -0.35, 0.35), 1.6, dt);
    cam.h += wrapAngle(toH - cam.h) * (1 - Math.exp(-(finished ? 1.2 : 4.2) * dt));
    cam.duck = damp(cam.duck, st.duck, 6, dt);
    // once the ride is over the camera swings round to the courier's face, beside the results card
    const end = finished ? smooth((finished - 0.9) / 2.4) : 0;
    cam.orbit = end * (0.5 - Math.PI + Math.sin(finished * 0.33) * 0.12);
    cam.intro = Math.max(0, cam.intro - dt * (frozen ? 0.5 : 1.4));
    const k = cam.intro * cam.intro;
    const sp = clamp(b.v / VMAX, 0, 1.3);
    const dist = (portrait ? 6.9 + cam.H * 1.0 : 6.4 + cam.H * 0.62) + k * 6 - sp * 0.4 + pull + end * (portrait ? 0.8 : 1.2) - cam.close * (portrait ? 1.6 : 1.3);
    const up = (portrait ? 3.1 + cam.H * 0.78 : 2.75 + cam.H * 0.56) + k * 3 - cam.duck * 0.35 - cam.close * 0.5;
    const a = cam.h + Math.PI + cam.orbit + k * 1.2;
    // a gust pushes the camera aside for a moment
    const tx = pose.x + Math.sin(a) * dist - Math.cos(cam.h) * cam.sway * still, tz = pose.z + Math.cos(a) * dist + Math.sin(cam.h) * cam.sway * still, ty = pose.y + up;
    cam.x = tx; cam.y = damp(cam.y || ty, ty, 8, dt); cam.z = tz;
    cam.shake = Math.max(0, cam.shake - dt * 2.4);
    cam.t += dt;
    // shaking: a few quick waves, not noise, so it rattles without flickering
    const sh = save.data.settings.shake ? cam.shake * cam.shake * 0.2 : 0, T = cam.t;
    eng.camera.position.set(cam.x + (Math.sin(T * 37) + Math.sin(T * 23.3)) * sh, cam.y + cam.dip * still + (Math.sin(T * 41.7) + Math.sin(T * 29.1)) * sh, cam.z + (Math.sin(T * 33.1) + Math.sin(T * 19.7)) * sh);
    // portrait results: only a strip above the card shows, so the camera aims at the courier's face, not the middle of the stack
    const lookUp = 1.25 + cam.H * (portrait ? 0.62 - end * 0.4 : 0.55), ahead = finished ? 0 : 4.5;
    eng.camera.lookAt(pose.x + Math.sin(cam.h) * ahead, pose.y + lookUp + cam.dip * still * 0.5 - cam.close * 0.35, pose.z + Math.cos(cam.h) * ahead);
    // the camera leans a touch with the bike, which makes the bends feel faster
    cam.roll = damp(cam.roll, finished || b.down > 0 ? 0 : clamp(-b.lean * 0.17 - st.roll * 0.1 * pose.danger, -0.065, 0.065), 3, dt);
    if (Math.abs(cam.roll) > 1e-4) eng.camera.rotateZ(cam.roll);
    const fov = (portrait ? 74 : 57) + sp * sp * 8 + (cam.kick * 2.4 - cam.close * 7) * still - end * 4;
    if (Math.abs(fov - cam.fov) > 0.05) { cam.fov = damp(cam.fov, fov, cam.kick > 0.05 || cam.close > 0.05 ? 9 : 4, real); eng.camera.fov = cam.fov; eng.camera.updateProjectionMatrix(); }
    // the lens: sharp from the bike to the end of the street while riding, a soft background for the close shots
    eng.focus = lerp(8, 3.6, Math.max(end, cam.close * 0.7));
    // landscape: the courier on the left, the card on the right. Portrait: the courier above the card.
    const ox = portrait ? 0 : end * 0.21 * eng.w, oy = portrait ? end * 0.31 * eng.h : 0;
    if (ox > 0.5 || oy > 0.5) eng.camera.setViewOffset(eng.w, eng.h, ox, oy, eng.w, eng.h);
    else if (eng.camera.view?.enabled) eng.camera.clearViewOffset();
  }

  const ses = {
    run, rider, stackView, particles, items, remotes, cam, look, kind: o.kind,
    go() { startRun(run); },
    /** Another courier nudges this one (online). side: -1 from the left, +1 from the right. */
    shove(side, power = 1) { run.ext = { roll: side * 0.34 * power, pitch: 0.1 * power, slow: 0.93 }; cam.shake = Math.max(cam.shake, 0.3); knock(0.8); buzz(30, 0.5, 0.4, 120); audio.thud(0.8); run.stats.bumped++; say({ t: "bumped" }); },
    bell() { if (bellCd > 0) return false; bellCd = 0.35; audio.bell(look.bell); return true; },
    /** dt: real seconds. inp: { steer, brake, duck }. frozen: the countdown is still running. */
    update(dt, inp, frozen = false) {
      const real = dt;
      if (slow.len) { // eases into slow motion at once and out of it gently
        slow.t += real / slow.len;
        if (slow.t >= 1) slow.len = 0; else dt *= lerp(slow.k, 1, smooth((slow.t - 0.5) / 0.5));
      }
      bellCd -= dt;
      acc = Math.min(acc + dt, 0.1);
      while (acc >= DT) {
        prev.x = b.x; prev.y = b.y + b.air; prev.z = b.z; prev.h = b.h;
        stepRun(run, inp);
        acc -= DT;
        const jx = b.x - prev.x, jz = b.z - prev.z;
        if (jx * jx + jz * jz > 0.36) { glide.x -= jx; glide.z -= jz; glide.h -= wrapAngle(b.h - prev.h); prev.x = b.x; prev.z = b.z; prev.h = b.h; }
        if (run.events.length) { for (const e of run.events) onSim(e); run.events.length = 0; }
      }
      const al = acc / DT, gk = Math.exp(-5 * dt);
      glide.x *= gk; glide.z *= gk; glide.h *= gk;
      pose.x = lerp(prev.x, b.x, al) + glide.x; pose.y = lerp(prev.y, b.y + b.air, al); pose.z = lerp(prev.z, b.z, al) + glide.z;
      pose.h = prev.h + wrapAngle(b.h - prev.h) * al + glide.h;
      const st = run.stack;
      pose.lean = b.lean; pose.steer = b.steer; pose.pedal = b.pedal; pose.wheel = b.wheel; pose.duck = st.duck; pose.v = b.v;
      pose.down = b.down > 0 ? 1 : 0; pose.fallSide = fallSide;
      pose.brake = damp(pose.brake, inp.brake && b.v > 0.5 && !frozen ? 1 : 0, 10, dt);
      pose.roll = st.roll; pose.pitch = st.pitch; pose.air = b.air;
      pose.danger = damp(pose.danger, st.count ? clamp((Math.hypot(st.roll, st.pitch) / SHED_ANGLE - 0.45) / 0.5, 0, 1) : 0, 8, dt);
      // the courier's mood: pleased about a parcel, a fist in the air at the door, worried eyes on what falls
      mood.joy = Math.max(0, mood.joy - dt); mood.cheer = Math.max(0, mood.cheer - dt); mood.gaze = damp(mood.gaze, 0, 1.6, dt);
      mood.hitV += (-260 * mood.hit - 19 * mood.hitV) * Math.min(dt, 0.03); mood.hit = clamp(mood.hit + mood.hitV * Math.min(dt, 0.03), -0.09, 0.05);
      const lost = finished > 0 && run.result?.why !== "delivered";
      pose.joy = lost ? 0 : clamp(mood.joy * 2, 0, 1); pose.cheer = b.down > 0 ? 0 : clamp(mood.cheer * 3, 0, 1); pose.sad = lost && finished > 0.6 ? 1 : 0; pose.hit = mood.hit; pose.gaze = -mood.gaze;
      creakCd -= dt;
      if (pose.danger > 0.72 && creakCd <= 0 && run.state === "riding") { audio.creak(pose.danger); creakCd = 0.55 + Math.random() * 0.5; }
      rider.pose(pose, dt);
      stackView.sync(run.stack, dt, FLY);
      items.update(dt, b.s);
      // dust from the tyres on loose ground and when braking hard
      dustT -= dt;
      const rough = SURF_PROPS[b.surf]?.shake ?? 0;
      if (dustT <= 0 && b.v > 4 && b.air < 0.05 && (rough > 0.25 || (inp.brake && b.v > 6))) { dustT = 0.07; particles.dust(pose.x - Math.sin(pose.h) * 0.6, pose.y, pose.z - Math.cos(pose.h) * 0.6, 1, DUST[b.surf] ?? DUST[0], 0.7); }
      if (finished) { finished += dt; if (run.result?.why === "delivered" && finished < 2.5 && Math.random() < dt * 10) particles.confetti(pose.x, pose.y + 4, pose.z, 6, 4); }
      particles.update(dt, eng.camera, eng.h * eng.renderer.getPixelRatio());
      air.update(dt, pose, frozen || finished ? 0 : b.v / VMAX, frozen || finished ? 0 : run.wind, !!eng.look.night);
      for (const r of remotes.values()) r.update(dt);
      camera(dt, frozen, real);
      o.world?.update(b.s, eng.camera.position);
      eng.follow(pose.x, pose.y, pose.z);
      audio.ride(run.state === "riding" ? clamp(b.v / VMAX, 0, 1.2) : 0, rough, run.wind, b.air < 0.05 && b.down <= 0);
    },
    /** What the HUD shows. */
    view() {
      const st = run.stack, seat = stats.seat || 0;
      const lean = Math.max(Math.abs(st.roll), Math.abs(st.pitch) * 0.8) / SHED_ANGLE;
      let gate = null;
      for (const g of run.gates) {
        if (g.done || g.s < b.s) continue;
        if (g.s - b.s > 42) break;
        if (b.d < g.from - 1 || b.d > g.to + 1) continue;
        const tall = BASE_Y + seat + st.H;
        gate = { dist: g.s - b.s, duck: tall > g.clear || 1.72 + seat > g.clear, clear: g.clear, side: g.from > -50 ? 1 : g.to < 50 ? -1 : 0 };
        break;
      }
      return { count: st.count, cm: Math.round(st.H * 100), clock: run.clock, time: run.time, lean: clamp(lean, 0, 1.2), roll: clamp(st.roll / SHED_ANGLE, -1.2, 1.2), strap: st.strap, hearts: run.hearts,
        progress: clamp(b.s / track.len, 0, 1), speed: b.v, gate, wind: run.wind, duck: st.duck, state: run.state, bank: run.bankPoints, down: b.down > 0 };
    },
    pose,
    /** Shows or moves another courier (online). s: { x, y, z, h, lean, duck, v, items: [ids], roll, pitch, look, down } */
    remote(id, s) {
      let r = remotes.get(id);
      if (!r) {
        const rr = createRider(cleanLook(s.look), mats, { shadows });
        eng.scene.add(rr.root);
        const sv = createStackView(rr.stackRoot, mats, shadows);
        const fake = { items: [], roll: 0, pitch: 0, flex: 0, H: 0 };
        const cur = { x: s.x, y: s.y, z: s.z, h: s.h, lean: 0, steer: 0, pedal: 0, wheel: 0, duck: 0, v: 0, down: 0, fallSide: 1 };
        r = { rider: rr, sv, fake, cur, to: s, ids: "", x: s.x, z: s.z,
          update(dt) {
            const t = r.to, kk = 1 - Math.exp(-12 * dt);
            cur.x += (t.x - cur.x) * kk; cur.y += (t.y - cur.y) * kk; cur.z += (t.z - cur.z) * kk;
            const dh = wrapAngle(t.h - cur.h) * kk; cur.h += dh;
            if (dt > 0) cur.steer = damp(cur.steer, clamp(-dh / dt / 1.4, -1, 1), 6, dt); // steering, from how fast it turns
            cur.lean += (t.lean - cur.lean) * kk; cur.duck += (t.duck - cur.duck) * kk; cur.v = t.v; cur.pedal += t.v * dt; cur.wheel += t.v * dt; cur.down = t.down ? 1 : 0;
            cur.x += Math.sin(cur.h) * t.v * dt * 0.5; cur.z += Math.cos(cur.h) * t.v * dt * 0.5;   // keep rolling between messages
            fake.roll += (t.roll - fake.roll) * kk; fake.pitch += (t.pitch - fake.pitch) * kk;
            // a courier far away would be a speck in the haze: skip drawing and animating it (it's a big model, phones notice)
            const cp = eng.camera.position, far = (cur.x - cp.x) ** 2 + (cur.z - cp.z) ** 2 > 130 * 130;
            rr.root.visible = !far;
            if (!far) { rr.pose(cur, dt); sv.sync(fake, dt); }
            r.x = cur.x; r.z = cur.z;
          } };
        remotes.set(id, r);
      }
      r.to = s;
      const ids = (s.items || []).join(",");
      if (ids !== r.ids) {
        r.ids = ids;
        const old = r.fake.items, next = [];
        let H = 0;
        (s.items || []).forEach((pid, i) => { if (typeof pid !== "string" || !Object.hasOwn(PARCELS, pid)) return; next.push(old[i] && old[i].id === pid ? old[i] : { id: pid, cond: 1, slosh: 0 }); H += PARCELS[pid].h; });
        r.fake.items = next; r.fake.H = H;
      }
      return r;
    },
    dropRemote(id) { const r = remotes.get(id); if (!r) return; eng.scene.remove(r.rider.root); r.rider.dispose(); remotes.delete(id); },
    dispose() {
      eng.scene.remove(rider.root); rider.dispose();
      for (const id of [...remotes.keys()]) ses.dropRemote(id);
      particles.dispose(); items.dispose(); air.dispose(); eng.focus = 8;
      audio.ride(0, 0, 0, false);
    },
  };
  // first pose, so the first picture is right
  pose.x = b.x; pose.y = b.y; pose.z = b.z; pose.h = b.h;
  rider.pose(pose, 0.016);
  cam.y = 0;
  camera(0.016, true);
  eng.follow(pose.x, pose.y, pose.z);
  return ses;
}
