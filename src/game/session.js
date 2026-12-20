// One ride on screen: the simulation, the courier, the camera and everything that pops,
// flies and makes a noise. main.js owns the screens; this owns the road.
import * as THREE from "three";
import { createRun, startRun, stepRun, DT } from "../sim/run.js";
import { SHED_ANGLE, BASE_Y } from "../sim/stack.js";
import { VMAX } from "../sim/bike.js";
import { SURF_PROPS } from "../sim/track.js";
import { createRider } from "../render/rider.js";
import { createStackView, createParticles, createItems } from "../render/rideView.js";
import { rideStats, cleanLook } from "../data/bikes.js";
import { PARCELS } from "../data/parcels.js";
import { clamp, damp, lerp, smooth, wrapAngle } from "../util.js";
import { audio } from "./audio.js";
import { save } from "./save.js";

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
  const remotes = new Map();

  const cam = { h: run.bike.h, H: 0, shake: 0, orbit: 0, x: 0, y: 0, z: 0, intro: 1.6, duck: 0, fov: 60, t: 0, roll: 0 };
  const prev = { x: run.bike.x, y: run.bike.y, z: run.bike.z, h: run.bike.h };
  const b = run.bike;
  let acc = 0, dustT = 0, fallSide = 1, finished = 0, bellCd = 0, creakCd = 0;
  const say = (e) => o.onEvent?.(e);
  const pose = { x: 0, y: 0, z: 0, h: 0, lean: 0, steer: 0, pedal: 0, wheel: 0, duck: 0, v: 0, down: 0, fallSide: 1, brake: 0, roll: 0, pitch: 0, danger: 0, air: 0 };
  // when the simulation puts the bike back on the road after a crash, the picture glides there
  const glide = { x: 0, z: 0, h: 0 };

  function onSim(e) {
    switch (e.t) {
      case "pick": {
        const silly = !!PARCELS[e.id].silly;
        audio.pick(e.n, silly);
        particles.burst(e.x, e.y + 1.1, e.z, silly ? 22 : 12, silly ? [0xffd43b, 0xff7eb6, 0xffffff, 0x3fa7e8] : [0xffffff, 0xffe9a8, 0xffd43b]);
        say({ t: "pick", id: e.id, n: e.n, silly });
        break;
      }
      case "strap": audio.strap(); particles.burst(b.x, b.y + 1.4, b.z, 16, [0xff8a3c, 0xffffff]); say({ t: "strap" }); break;
      case "wall": case "curb": audio.thud(clamp(e.power / 5, 0.4, 1.2)); cam.shake = Math.max(cam.shake, 0.25); particles.dust(b.x, b.y, b.z, 5, DUST[b.surf] ?? DUST[0], 1.2); stackView.jolt(clamp(e.power / 6, 0.3, 1)); break;
      case "land": audio.land(); cam.shake = Math.max(cam.shake, 0.2); particles.dust(b.x, b.y, b.z, 7, DUST[b.surf] ?? DUST[0], 1.4); stackView.jolt(1); break;
      case "bump": audio.bump(e.kind); cam.shake = Math.max(cam.shake, 0.12 * e.power); stackView.jolt(clamp(0.4 * e.power, 0.25, 0.9)); if (e.kind === "ramp") say({ t: "jump" }); break;
      case "duck": audio.duck(); break;
      case "ducked": audio.ducked(); say({ t: "ducked" }); break;
      case "gatehit": if (!e.head) { cam.shake = Math.max(cam.shake, 0.35); say({ t: "lost", n: e.n, why: "gate" }); } break;
      case "meow": audio.meow(); break;
      case "splash": audio.splash(e.power); particles.burst(e.x, e.y + 0.3, e.z, 18, [0xcfe3f7, 0xffffff, 0x9fbad8], 0.9); stackView.jolt(0.5); say({ t: "splash" }); break;
      case "tick": audio.tick(e.n); say({ t: "tick", n: e.n }); break;
      case "crash": audio.crash(); cam.shake = 1; fallSide = Math.random() < 0.5 ? -1 : 1; particles.dust(b.x, b.y, b.z, 14, DUST[b.surf] ?? DUST[0], 2); particles.burst(b.x, b.y + 1, b.z, 12, [0xffffff, 0xffd43b], 1.2); say({ t: "crash" }); navigator.vibrate?.(120); break;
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
        navigator.vibrate?.(40);
        break;
      }
      case "bank": audio.bank(); particles.confetti(b.x, b.y + 2, b.z, 50, 2.5); say({ t: "bank", points: e.points, n: e.n, cm: e.cm }); break;
      case "finish": finished = 0.0001; audio.fanfare(e.why === "delivered"); if (e.why === "delivered") { particles.confetti(b.x, b.y + 3, b.z, 120, 5); } say({ t: "finish", why: e.why }); break;
    }
  }

  function camera(dt, frozen) {
    const st = run.stack, portrait = eng.portrait;
    cam.H = damp(cam.H, st.H * (1 - st.duck * 0.45), 3, dt);
    cam.h += wrapAngle(pose.h - cam.h) * (1 - Math.exp(-(finished ? 1.2 : 4.2) * dt));
    cam.duck = damp(cam.duck, st.duck, 6, dt);
    // once the ride is over the camera swings round to the courier's face, beside the results card
    const end = finished ? smooth((finished - 0.9) / 2.4) : 0;
    cam.orbit = end * (0.5 - Math.PI + Math.sin(finished * 0.33) * 0.12);
    cam.intro = Math.max(0, cam.intro - dt * (frozen ? 0.5 : 1.4));
    const k = cam.intro * cam.intro;
    const sp = clamp(b.v / VMAX, 0, 1.3);
    const dist = (portrait ? 6.9 + cam.H * 1.0 : 6.4 + cam.H * 0.62) + k * 6 - sp * 0.4 + end * (portrait ? 0.8 : 1.2);
    const up = (portrait ? 3.1 + cam.H * 0.78 : 2.75 + cam.H * 0.56) + k * 3 - cam.duck * 0.35;
    const a = cam.h + Math.PI + cam.orbit + k * 1.2;
    const tx = pose.x + Math.sin(a) * dist, tz = pose.z + Math.cos(a) * dist, ty = pose.y + up;
    cam.x = tx; cam.y = damp(cam.y || ty, ty, 8, dt); cam.z = tz;
    cam.shake = Math.max(0, cam.shake - dt * 2.4);
    cam.t += dt;
    // shaking: a few quick waves, not noise, so it rattles without flickering
    const sh = save.data.settings.shake ? cam.shake * cam.shake * 0.2 : 0, T = cam.t;
    eng.camera.position.set(cam.x + (Math.sin(T * 37) + Math.sin(T * 23.3)) * sh, cam.y + (Math.sin(T * 41.7) + Math.sin(T * 29.1)) * sh, cam.z + (Math.sin(T * 33.1) + Math.sin(T * 19.7)) * sh);
    // portrait results: only a strip above the card shows, so the camera aims at the courier's face, not the middle of the stack
    const lookUp = 1.25 + cam.H * (portrait ? 0.62 - end * 0.4 : 0.55), ahead = finished ? 0 : 4.5;
    eng.camera.lookAt(pose.x + Math.sin(cam.h) * ahead, pose.y + lookUp, pose.z + Math.cos(cam.h) * ahead);
    // the camera leans a touch with the bike, which makes the bends feel faster
    cam.roll = damp(cam.roll, finished || b.down > 0 ? 0 : clamp(-b.lean * 0.14, -0.05, 0.05), 3, dt);
    if (Math.abs(cam.roll) > 1e-4) eng.camera.rotateZ(cam.roll);
    const fov = (portrait ? 74 : 57) + sp * sp * 7;
    if (Math.abs(fov - cam.fov) > 0.05) { cam.fov = damp(cam.fov, fov, 4, dt); eng.camera.fov = cam.fov; eng.camera.updateProjectionMatrix(); }
    eng.focusY = portrait ? 0.4 : 0.42;
    // landscape: the courier on the left, the card on the right. Portrait: the courier above the card.
    const ox = portrait ? 0 : end * 0.21 * eng.w, oy = portrait ? end * 0.31 * eng.h : 0;
    if (ox > 0.5 || oy > 0.5) eng.camera.setViewOffset(eng.w, eng.h, ox, oy, eng.w, eng.h);
    else if (eng.camera.view?.enabled) eng.camera.clearViewOffset();
  }

  const ses = {
    run, rider, stackView, particles, items, remotes, cam, look, kind: o.kind,
    go() { startRun(run); },
    /** Another courier nudges this one (online). side: -1 from the left, +1 from the right. */
    shove(side, power = 1) { run.ext = { roll: side * 0.34 * power, pitch: 0.1 * power, slow: 0.93 }; cam.shake = Math.max(cam.shake, 0.3); audio.thud(0.8); run.stats.bumped++; say({ t: "bumped" }); },
    bell() { if (bellCd > 0) return false; bellCd = 0.35; audio.bell(look.bell); return true; },
    /** dt: real seconds. inp: { steer, brake, duck }. frozen: the countdown is still running. */
    update(dt, inp, frozen = false) {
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
      creakCd -= dt;
      if (pose.danger > 0.72 && creakCd <= 0 && run.state === "riding") { audio.creak(pose.danger); creakCd = 0.55 + Math.random() * 0.5; }
      rider.pose(pose, dt);
      stackView.sync(run.stack, dt);
      items.update(dt, b.s);
      // dust from the tyres on loose ground and when braking hard
      dustT -= dt;
      const rough = SURF_PROPS[b.surf]?.shake ?? 0;
      if (dustT <= 0 && b.v > 4 && b.air < 0.05 && (rough > 0.25 || (inp.brake && b.v > 6))) { dustT = 0.07; particles.dust(pose.x - Math.sin(pose.h) * 0.6, pose.y, pose.z - Math.cos(pose.h) * 0.6, 1, DUST[b.surf] ?? DUST[0], 0.7); }
      if (finished) { finished += dt; if (run.result?.why === "delivered" && finished < 2.5 && Math.random() < dt * 10) particles.confetti(pose.x, pose.y + 4, pose.z, 6, 4); }
      particles.update(dt, eng.camera, eng.h * eng.renderer.getPixelRatio());
      for (const r of remotes.values()) r.update(dt);
      camera(dt, frozen);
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
      particles.dispose(); items.dispose();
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
