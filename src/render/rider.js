// The courier and the bike: a toy figure that pedals, steers, leans, ducks, braces against the
// tower and pulls faces, with a rack on the back where the parcels stand.
import * as THREE from "three";
import { BIKES, PAINTS, JERSEYS, cleanLook } from "../data/bikes.js";
import { BASE_Y, DUCK_PITCH, DUCK_DROP } from "../sim/stack.js";
import { clamp } from "../util.js";
import { withShapes } from "./builder.js";
import { film } from "./film.js";
import { buildBike } from "./riderBikes.js";
import { bodyParts, headGeometry, propellerGeometry, boneRest, FACE, BODY, B, BONES, DOG } from "./riderBody.js";
import { aimBone, bend, ease } from "./riderKit.js";

const PI = Math.PI;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const WRIST = new THREE.Vector3(...BODY.wrist), ANKLE = new THREE.Vector3(...BODY.ankle);
// scratch values for pose() (no allocations per frame)
const _mT = new THREE.Matrix4(), _mP = new THREE.Matrix4(), _mF = new THREE.Matrix4(), _mC = new THREE.Matrix4(), _m = new THREE.Matrix4();
const _qF = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _e = new THREE.Euler();
const _hp = new THREE.Vector3(), _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3(), _w = new THREE.Vector3(), _sh = new THREE.Vector3();
const _el = new THREE.Vector3(), _pole = new THREE.Vector3(), _fl = new THREE.Vector3(), _pd = new THREE.Vector3(), _an = new THREE.Vector3(), _hip = new THREE.Vector3();
const _kn = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _back = new THREE.Vector3();
/** How far the toes point down at a crank angle (0 = pedal at the top, pi/2 = in front). */
const toeAt = (phase) => 0.16 - 0.17 * Math.cos(phase - 1.3);

/** Builds a courier. look: { bike, paint, jersey, hat, bell, skin, eyes, face, hair, hairCol, wear } (see data/bikes.js). */
export const createRider = (look, mats, o = {}) => withShapes(film.detail > 0 ? 1 : 0.75, () => makeRider(look, mats, o));
function makeRider(look, mats, { shadows = true, parts: fitted } = {}) {
  look = cleanLook(look);
  const stats = BIKES[look.bike];
  const paint = PAINTS[look.paint].hex, jersey = JERSEYS[look.jersey].hex;
  const root = new THREE.Group(), tilt = new THREE.Group();
  root.add(tilt);
  const mk = (b, mat) => { const m = new THREE.Mesh(b.build ? b.build() : b, mat); m.castShadow = shadows; m.receiveShadow = false; return m; };

  // ---- the bike
  const bk = buildBike(look.bike, paint, jersey, mats, mk, fitted);
  const S = bk.S;
  for (const o of bk.static) tilt.add(o);
  tilt.add(bk.front, bk.wheels[0].obj, ...bk.cranks);
  const crankC = bk.cranks[0]?.position ?? new THREE.Vector3(0, S.rf, S.front);

  // ---- body, carrier, the shelf where the stack stands (fixed: the simulation counts on it)
  const seatY = S.seat[0] + 0.06;
  const body = new THREE.Group();
  body.position.set(0, seatY, S.seat[1]);
  tilt.add(body);
  const carrier = new THREE.Group();
  body.add(carrier);
  const shelfY = BASE_Y + (stats.seat || 0) - seatY, shelfZ = -0.3;
  const stackRoot = new THREE.Group();
  stackRoot.position.set(0, shelfY, shelfZ);
  carrier.add(stackRoot);

  // where the hands and feet go at rest
  bk.front.updateMatrix(); bk.steerG.updateMatrix();
  _mF.multiplyMatrices(bk.front.matrix, bk.steerG.matrix);
  const restGrip = (g, out) => { out.copy(g.p); if (bk.steerGrips) out.applyMatrix4(_mF); return out.add(WRIST); };
  const pedalRest = (phase, side, out) => {
    out.set(side * bk.pedalX, crankC.y + Math.cos(phase) * bk.crankR, crankC.z + Math.sin(phase) * bk.crankR);
    _qf.setFromEuler(_e.set(toeAt(phase), 0, 0));
    return out.add(_an.copy(ANKLE).applyQuaternion(_qf));
  };
  // legs long enough for every crank angle (the penny-farthing needs a little more)
  let reach = 0;
  for (let i = 0; i < 24; i++) {
    const ph = (i / 24) * PI * 2;
    pedalRest(ph, 1, _a);
    _hip.set(BODY.hip[0], BODY.hip[1], BODY.hip[2]).add(body.position);
    reach = Math.max(reach, _a.distanceTo(_hip));
  }
  const legK = Math.max(1, reach / ((BODY.thigh + BODY.shin) * 0.965));
  const L1 = BODY.thigh * legK, L2 = BODY.shin * legK, U = BODY.upper, F = BODY.fore;
  // how far the courier leans forward to reach the bars, and how far when ducking
  const shoulderAt = (p, drop, out) => out.set(BODY.shoulder[0], BODY.shoulder[1], BODY.shoulder[2]).applyEuler(_e.set(p, 0, 0)).add(body.position).add(_b.set(0, drop, 0));
  restGrip(bk.grips.L, _w);
  let basePitch = 1.0;
  for (let p = 0.12; p <= 1.0; p += 0.01) if (shoulderAt(p, 0, _sh).distanceTo(_w) <= 0.43) { basePitch = p; break; }
  restGrip((bk.gripsDuck ?? bk.grips).L, _w);
  let duckPitch = basePitch + 0.2;
  for (let p = basePitch; p <= 1.3; p += 0.01) { if (shoulderAt(p, -0.08, _sh).distanceTo(_w) < 0.17) break; duckPitch = p; }
  const duckAdd = clamp(duckPitch - basePitch, 0.45, 0.75);

  // ---- the courier: one skinned mesh, bones moved every frame
  const bones = [];
  for (let i = 0; i < BONES; i++) bones.push(new THREE.Bone());
  const torso = bones[B.torso], pelvis = bones[B.pelvis];
  body.add(pelvis, torso);
  carrier.add(bones[B.rack]);
  for (const k of ["thighL", "thighR", "shinL", "shinR", "footL", "footR", "upperL", "upperR", "foreL", "foreR", "handL", "handR", "strapL", "strapR", "spareL", "spareR", "dog"]) tilt.add(bones[B[k]]);
  const dogB = bones[B.dog], dogHead = bones[B.dogHead], earL = bones[B.dogEarL], earR = bones[B.dogEarR], tail = bones[B.dogTail], tongue = bones[B.dogTongue];
  dogB.add(dogHead, tail); dogHead.add(earL, earR, tongue);
  dogHead.position.set(...DOG.head); earL.position.set(...DOG.earL); earR.position.set(...DOG.earR); tail.position.set(...DOG.tail); tongue.position.set(...DOG.tongue);
  if (bk.dog) dogB.position.copy(bk.dog);
  const skeleton = new THREE.Skeleton(bones, boneRest(legK));
  const number = (Object.keys(JERSEYS).indexOf(look.jersey) * 3 + Object.keys(PAINTS).indexOf(look.paint)) % 9 + 1;
  const parts = bodyParts({ jersey, paint, look, shelfY, shelfZ, legK, number, dog: !!bk.dog, spare: !!bk.spare });
  const skin = new THREE.SkinnedMesh(parts.buildSkinned(), mats.matte);
  skin.bind(skeleton, new THREE.Matrix4());
  skin.castShadow = shadows;
  skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.3);
  tilt.add(skin);
  // the head turns on the neck; its face blends between expressions
  const headG = new THREE.Group();
  headG.position.set(...BODY.neck);
  torso.add(headG);
  const head = mk(headGeometry(look, paint, jersey), mats.matte);
  headG.add(head);
  let prop = null;
  if (look.hat === "propeller") {
    const pg = new THREE.Group();
    const tiltX = -0.1, up = 0.315;
    pg.position.set(BODY.headC[0], BODY.headC[1] + up * Math.cos(tiltX), BODY.headC[2] + up * Math.sin(tiltX));
    pg.rotation.x = tiltX;
    prop = mk(propellerGeometry(), mats.matte);
    pg.add(prop); headG.add(pg);
  }

  const st = { t: Math.random() * 10, fall: 0, brake: 0, roll: 0, pitch: 0, danger: 0, air: 0, idle: 1, look: 0, ex: [0, 0, 0, 0], gaze: 0, joy: 0, blinkT: 1.5, blink: 0, wag: 0, cheer: 0, sad: 0 };
  const limb = (side, l, r) => bones[side > 0 ? B[l] : B[r]];

  const rider = {
    root, tilt, stackRoot, carrier, look, stats, seatY,
    /**
     * Puts the figure into the pose of the simulation.
     * s: { x, y, z, h, lean, steer, pedal, wheel, duck, v, down, fallSide, brake, roll, pitch, danger, air,
     *      joy (a big grin), cheer (a fist in the air), sad (head down), hit (a knock from below, in metres), gaze }
     */
    pose(s, dt = 0.016) {
      dt = clamp(dt, 0, 0.1);
      const t = (st.t += dt);
      const v = s.v || 0, duck = s.duck || 0, steer = s.steer || 0, lean = s.lean || 0;
      root.position.set(s.x, s.y, s.z);
      root.rotation.y = s.h;
      const fall = s.down > 0 ? Math.min(1, st.fall + dt * 5) : Math.max(0, st.fall - dt * 4);
      st.fall = fall;
      // the cargo trike stands on three wheels: it hardly leans, its rider leans instead
      const trike = (BIKES[look.bike]?.base ?? look.bike) === "cargo", bikeLean = trike ? lean * 0.15 : lean;
      tilt.rotation.z = bikeLean + fall * 1.35 * (s.fallSide || 1);
      tilt.position.y = -fall * 0.05;
      st.brake = ease(st.brake, s.brake || 0, 8, dt);
      st.roll = ease(st.roll, s.roll || 0, 12, dt);
      st.pitch = ease(st.pitch, s.pitch || 0, 12, dt);
      st.danger = ease(st.danger, s.danger || 0, 7, dt);
      st.air = ease(st.air, s.air || 0, 10, dt);
      st.idle = ease(st.idle, v < 0.4 ? 1 : 0, 2.5, dt);
      st.cheer = ease(st.cheer, (s.cheer || 0) * (1 - fall), 9, dt); st.sad = ease(st.sad, s.sad || 0, 3, dt);
      const hit = clamp(s.hit || 0, -0.09, 0.05);
      const idle = st.idle, go = clamp(v / 3, 0, 1) * (1 - fall), spd = clamp(v / 9, 0, 1);

      // ---- bike: steering, wheels (rolled distance), cranks (pedalling)
      bk.steerG.rotation.y = -steer * 0.5;
      const wheel = s.wheel ?? s.pedal ?? 0;
      for (const w of bk.wheels) w.obj.rotation.x = wheel / w.r;
      const ang = bk.steerCrank ? wheel / S.rf : (s.pedal || 0) * 0.95;
      for (const c of bk.cranks) c.rotation.x = ang;
      // ---- the carrier swings back and down when ducking (exactly as the stack expects)
      carrier.rotation.x = -duck * DUCK_PITCH;
      carrier.position.y = -duck * DUCK_DROP;
      carrier.position.z = -duck * 0.1;

      // ---- torso: leans in to turns, bobs with the pedals, braces against the tower
      const breath = Math.sin(t * 2.1);
      const pT = basePitch + duck * duckAdd - st.brake * 0.14 * (1 - duck) - st.pitch * 0.35 + st.danger * 0.05 + breath * 0.014 * idle - fall * 0.25 - smooth(st.air / 0.5) * 0.08 - hit * 1.6 - st.cheer * 0.1 + st.sad * 0.12;
      const rT = lean * (trike ? 0.8 : 0.32) - st.roll * 0.5 + Math.sin(ang) * 0.035 * go;
      torso.rotation.set(pT, -steer * 0.07 + Math.sin(ang) * 0.03 * go, rT);
      torso.position.set(0, hit - duck * 0.08 - (1 - Math.cos(2 * ang)) * 0.005 * go + breath * 0.004 * idle, -st.brake * 0.04);
      pelvis.rotation.z = Math.sin(ang) * 0.025 * go;
      // ---- head: stays level, looks where the bars point, glances at a leaning tower
      const worry = smooth((st.danger - 0.3) / 0.5);
      const lookT = -steer * 0.45 - Math.sign(st.roll) * 0.45 * worry + idle * (Math.sin(t * 0.53) * 0.35 + Math.sin(t * 1.31) * 0.1);
      st.look = ease(st.look, lookT, 5, dt);
      headG.rotation.set(-pT * 0.85 + 0.12 - duck * 0.1 + idle * Math.sin(t * 0.71) * 0.05 + fall * 0.25 - hit * 2.2 - st.cheer * 0.16 + st.sad * 0.5, st.look, -(bikeLean + rT) * 0.7 + idle * Math.sin(t * 0.4) * 0.05);
      // ---- face: smile, grit (danger), squint (ducking), gasp (falling or flying)
      const grit = worry * (1 - fall), squint = duck * (1 - fall) * (1 - worry * 0.5), gasp = Math.max(fall, smooth(st.air / 0.6) * 0.85);
      const joy = clamp(s.joy || 0, 0, 1) * (1 - gasp);
      const sum = Math.max(1, grit + squint + gasp + joy);
      const ex = st.ex;
      ex[0] = ease(ex[0], grit / sum, 10, dt); ex[1] = ease(ex[1], squint / sum, 10, dt); ex[2] = ease(ex[2], gasp / sum, 14, dt); ex[3] = ease(ex[3], joy / sum, 8, dt);
      st.blinkT -= dt;
      if (st.blinkT <= 0) { st.blink = 0.16; st.blinkT = 2 + Math.random() * 3.5; }
      st.blink = Math.max(0, st.blink - dt);
      const mi = head.morphTargetInfluences;
      mi[FACE.grit] = ex[0]; mi[FACE.squint] = ex[1]; mi[FACE.surprise] = ex[2]; mi[FACE.joy] = ex[3];
      // the eyes move first, then the head follows
      const gazeT = clamp((lookT - st.look) * 2.2 - steer * 0.5 + (s.gaze || 0) + idle * 0.25 * Math.sign(Math.sin(t * 0.37)) * smooth((Math.sin(t * 0.9) - 0.2) * 4), -1, 1);
      st.gaze = ease(st.gaze, gazeT, 16, dt);
      mi[FACE.left] = Math.max(0, st.gaze) * (1 - ex[1]); mi[FACE.right] = Math.max(0, -st.gaze) * (1 - ex[1]);
      mi[FACE.blink] = (st.blink > 0 ? Math.sin((1 - st.blink / 0.16) * PI) : 0) * (1 - ex[1]) * (1 - ex[2]);
      if (prop) prop.rotation.y += dt * (5 + v * 2.5);

      // ---- matrices of the moving parts, in bike space
      body.updateMatrix(); torso.updateMatrix(); pelvis.updateMatrix(); carrier.updateMatrix();
      _mT.multiplyMatrices(body.matrix, torso.matrix);
      _mP.multiplyMatrices(body.matrix, pelvis.matrix);
      _mC.multiplyMatrices(body.matrix, carrier.matrix);
      bk.front.updateMatrix(); bk.steerG.updateMatrix();
      _mF.multiplyMatrices(bk.front.matrix, bk.steerG.matrix);
      _qF.setFromRotationMatrix(_mF);

      // ---- arms: shoulder, elbow, a fist round the grip (or flailing while falling)
      // the racer's hands slide from the hoods down to the drops as the courier ducks
      const dropK = bk.gripsDuck ? smooth((duck - 0.3) / 0.45) : 0;
      for (const side of [1, -1]) {
        const g = side > 0 ? bk.grips.L : bk.grips.R;
        _hp.copy(g.p); _hx.copy(g.ax);
        if (dropK > 0) { const gd = side > 0 ? bk.gripsDuck.L : bk.gripsDuck.R; _hp.lerp(gd.p, dropK); _hx.lerp(gd.ax, dropK).normalize(); }
        _hy.set(0, 1, 0);
        if (bk.steerGrips) { _hp.applyMatrix4(_mF); _hx.applyQuaternion(_qF); _hy.applyQuaternion(_qF); }
        _hy.addScaledVector(_hx, -_hy.dot(_hx)).normalize();
        _hz.crossVectors(_hx, _hy);
        _qh.setFromRotationMatrix(_m.makeBasis(_hx, _hy, _hz));
        _w.copy(WRIST).applyQuaternion(_qh).add(_hp);
        _sh.set(side * BODY.shoulder[0], BODY.shoulder[1] + st.danger * 0.03 + breath * 0.006 * idle, BODY.shoulder[2]).applyMatrix4(_mT);
        // off the bars: flailing in a fall, or a fist in the air (both arms once the bike stands)
        const up1 = st.cheer * (side < 0 ? 1 : smooth(idle * 1.5 - 0.25)), off = Math.max(fall, smooth(up1));
        if (off > 0) {
          _fl.set(side * 0.32, 0.2 + 0.09 * Math.sin(t * 13 + side), 0.08 + 0.14 * Math.cos(t * 9.5 + side * 1.7));
          if (up1 > fall) _fl.set(side * 0.17, 0.4 + 0.05 * Math.sin(t * 15), 0.12 + 0.03 * Math.sin(t * 15 + 1));
          _fl.applyQuaternion(torso.quaternion).add(_sh);
          _w.lerp(_fl, off); if (up1 > fall) _w.addScaledVector(_fl.sub(_sh).normalize(), -Math.sin(Math.PI * off) * 0.12);
        }
        _pole.set(side * (0.55 + 0.6 * duck + 0.5 * st.brake + 0.6 * st.danger + off), -0.45, -0.6).applyQuaternion(torso.quaternion);
        bend(_sh, _w, U, F, _pole, _el);
        const up = limb(side, "upperL", "upperR"), fo = limb(side, "foreL", "foreR"), hd = limb(side, "handL", "handR");
        aimBone(up, _sh, _el, _pole, U, false);
        aimBone(fo, _el, _w, _pole, F, true);
        if (off > 0) {
          _qh.slerp(fo.quaternion, off);
          _hp.copy(WRIST).applyQuaternion(_qh).negate().add(_w);
        }
        hd.position.copy(_hp); hd.quaternion.copy(_qh);
      }

      // ---- legs: hip, knee, ankle; the shoe rides the pedal and tips with the stroke
      for (const side of [1, -1]) {
        const ph = ang + (side > 0 ? 0 : PI);
        const toe = toeAt(ph) + (bk.steerCrank ? 0.2 : 0);
        if (bk.steerCrank) {
          _pd.set(side * bk.pedalX, S.rf + Math.cos(ph) * bk.crankR, S.front + Math.sin(ph) * bk.crankR).applyMatrix4(bk.inv).applyMatrix4(_mF);
          _qf.setFromEuler(_e.set(toe, 0, 0)).premultiply(_qF);
        } else {
          _pd.set(side * bk.pedalX, crankC.y + Math.cos(ph) * bk.crankR, crankC.z + Math.sin(ph) * bk.crankR);
          _qf.setFromEuler(_e.set(toe, 0, 0));
        }
        _an.copy(ANKLE).applyQuaternion(_qf).add(_pd);
        _hip.set(side * BODY.hip[0], BODY.hip[1], BODY.hip[2]).applyMatrix4(_mP);
        _pole.set(side * 0.14, 0.35, 1);
        bend(_hip, _an, L1, L2, _pole, _kn);
        aimBone(limb(side, "thighL", "thighR"), _hip, _kn, _pole, L1, false);
        aimBone(limb(side, "shinL", "shinR"), _kn, _an, _pole, L2, true);
        const ft = limb(side, "footL", "footR");
        ft.position.copy(_pd); ft.quaternion.copy(_qf);
        // the spare pedals of the tandem's front cranks
        if (bk.spare) limb(side, "spareL", "spareR").position.set(side * bk.spare.x, bk.spare.c.y + Math.cos(ph) * bk.spare.R, bk.spare.c.z + Math.sin(ph) * bk.spare.R);
        // rubber straps from the harness down to the rack
        _a.set(side * 0.105, 0.17, -0.13).applyMatrix4(_mT);
        _b.set(side * 0.155, shelfY - 0.07, -0.065).applyMatrix4(_mC);
        _back.set(0, 0, -1).applyQuaternion(torso.quaternion);
        const sb = limb(side, "strapL", "strapR");
        aimBone(sb, _a, _b, _back, 1, false);
        sb.scale.y = Math.max(0.001, _a.distanceTo(_b));
      }

      // ---- the dog: looks around, ears flap in the wind, tail wags, tongue out
      if (bk.dog) {
        dogB.position.y = bk.dog.y + Math.abs(Math.sin(t * 8)) * 0.008 * go;
        dogB.rotation.z = -lean * 0.3;
        dogHead.rotation.set(-0.08 + Math.sin(t * 6.5) * 0.04 * go - fall * 0.3, -steer * 0.6 + idle * Math.sin(t * 0.8) * 0.5 + fall * 0.5, Math.sin(t * 0.9) * 0.16);
        const flap = Math.sin(t * 15) * 0.22 * spd + Math.sin(t * 2.3) * 0.04;
        earL.rotation.set(spd * 1.15 + flap + fall, 0, 0.12 + spd * 0.25);
        earR.rotation.set(spd * 1.15 + Math.sin(t * 15 + 1.3) * 0.22 * spd + Math.sin(t * 2.3 + 1) * 0.04 + fall, 0, -0.12 - spd * 0.25);
        st.wag += dt * (9 + 7 * go);
        tail.rotation.set(-0.55, 0, Math.sin(st.wag) * 0.6);
        tongue.rotation.x = Math.sin(t * 10) * 0.18 - 0.1;
        tongue.scale.y = 1 + Math.sin(t * 10) * 0.12 + spd * 0.25;
      }
    },
    dispose() {
      root.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      skeleton.dispose();
    },
  };
  rider.pose({ x: 0, y: 0, z: 0, h: 0, lean: 0, steer: 0, pedal: 0, wheel: 0, duck: 0, v: 0, down: 0 });
  return rider;
}

/** Where the top of a bike's carrier is above the road (for other code that needs it). */
export const shelfHeight = (bikeId) => BASE_Y + (BIKES[bikeId]?.seat || 0);
export { clamp };
