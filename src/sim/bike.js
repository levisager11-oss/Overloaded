// How the bike rides: it pedals by itself, the player steers, brakes and ducks.
import { clamp, damp, wrapAngle } from "../util.js";
import { locate, sampleAt, SURF_PROPS, LOOSE, WET } from "./track.js";
import { TUNE } from "./stack.js";

export const VMAX = 12.5;      // metres a second on a flat, empty road
const ACCEL = 5.2, BRAKE = 10.5, GRAV = 9.81;
const A_LAT = 8.2;             // the sideways pull tyres can hold
export const BIKE_R = 0.5;     // how wide a bike counts for bumping into things
const _s = {};

/**
 * stats: { speed, handling, hold, seat } and, from bikes and parts, optional extras:
 * loose (0..1: how much of the slowdown on sand and gravel is taken away), accel (pull away
 * faster), grip (tyres hold more in bends), wet (grip on wet ground and in puddles), soft (how much
 * bumps, kerbs and rough ground still shake the stack: 1 = all of it).
 */
export function createBike(stats = { speed: 1, handling: 1, hold: 1, seat: 0 }) {
  return {
    stats,
    x: 0, y: 0, z: 0, h: 0, v: 0,
    s: 0, d: 0,
    steer: 0, lean: 0, aLat: 0, aLon: 0,
    air: 0, vy: 0, hop: 0,       // height over the road and vertical speed
    slip: 0, drift: 0,           // sliding after a puddle: seconds left, and sideways speed (m/s, + to the right)
    down: 0, safe: 0,            // lying after a crash / can't crash right after one
    onWalk: false, surf: 0, slope: 0, pedal: 0, wheel: 0, // pedal: crank turn; wheel: distance rolled (both only to look at)
    // what the ride does to the stack this step
    push: 0, kickRoll: 0, kickPitch: 0, shake: 0,
    scrape: 0,
  };
}

export function placeBike(b, track, s, d = 0) {
  sampleAt(track, s, _s);
  b.s = s; b.d = d; b.h = _s.h;
  b.x = _s.x - Math.cos(_s.h) * d; b.z = _s.z + Math.sin(_s.h) * d; b.y = _s.y;
  b.v = 0; b.steer = 0; b.lean = 0; b.air = 0; b.vy = 0; b.down = 0; b.slip = 0; b.drift = 0;
}

/**
 * One step. input: { steer: -1 (left) .. 1 (right), brake, duck }.
 * load: weight on the back. ev: called with ("curb" | "wall" | "crash", strength).
 */
export function stepBike(b, track, input, dt, load, ev) {
  b.kickRoll = 0; b.kickPitch = 0; b.shake = 0; b.scrape = 0;
  if (b.safe > 0) b.safe -= dt;
  if (b.down > 0) {
    b.down -= dt;
    b.v = damp(b.v, 0, 5, dt);
    b.wheel += b.v * dt;
    b.push = 0; b.aLon = 0; b.aLat = 0;
    move(b, track, dt);
    if (b.down <= 0) { // back on the wheels, in the road
      placeBike(b, track, b.s, clamp(b.d * 0.5, -2, 2));
      b.safe = 2;
    }
    return;
  }
  const st = b.stats;
  const surf = SURF_PROPS[b.surf];
  const grounded = b.air <= 0.001;
  const wet = WET.has(b.surf) ? (st.wet || 1) : 1;
  if (b.slip > 0) b.slip -= dt;
  const slide = b.slip > 0 ? clamp(0.42 * (st.wet || 1), 0.3, 0.8) : 1;
  // speed (chunky tyres take part of the slowdown on loose ground away)
  const surfSpeed = LOOSE.has(b.surf) ? 1 - (1 - surf.speed) * (1 - (st.loose || 0)) : surf.speed;
  let vmax = VMAX * st.speed * surfSpeed * clamp(1 - 0.011 * load, 0.74, 1.03);
  if (b.onWalk) vmax *= 0.78;
  if (input.duck) vmax *= 0.93;
  const v0 = b.v;
  if (grounded) {
    let a = input.brake ? -BRAKE * surf.grip * wet * slide : ACCEL * (st.accel || 1) * (1 - b.v / vmax);
    if (!input.brake && b.v > vmax) a = -3 * (b.v / vmax - 1) - 1;
    a -= GRAV * b.slope * 0.55;
    b.v = Math.max(0, b.v + a * dt);
  }
  b.aLon = (b.v - v0) / dt;
  // steering: quick hands on a nimble bike, and tyres only hold so much
  const want = clamp(input.steer, -1, 1);
  b.steer = damp(b.steer, want, (Math.abs(want) > Math.abs(b.steer) ? 6.5 : 9) * st.handling, dt);
  const grip = A_LAT * surf.grip * wet * slide * (st.grip || 1) * (0.9 + 0.1 * st.handling);
  let wMax = Math.min(1.75 * st.handling, grip / Math.max(b.v, 0.1));
  if (b.v < 2.5) wMax *= b.v / 2.5;
  const yaw = grounded ? b.steer * wMax : b.steer * wMax * 0.15;
  b.h = wrapAngle(b.h - yaw * dt);
  b.aLat = b.v * yaw; // towards the right
  // the rider leans into the bend, a moment late: that moment is what the stack feels
  const leanTo = Math.atan(b.aLat / GRAV) * 0.85;
  b.lean = damp(b.lean, grounded ? leanTo : 0, 5.5, dt);
  const held = (GRAV * Math.tan(b.lean / 0.85)) * (1 - TUNE.residual);
  b.push = -(b.aLat - held);
  b.shake = (surf.shake * clamp(b.v / 9, 0, 1.3) + (b.onWalk ? 0.2 : 0)) * (st.soft || 1);
  b.pedal += b.v * dt * (input.brake ? 0 : 1);
  b.wheel += b.v * dt;
  move(b, track, dt, ev);
}

function move(b, track, dt, ev) {
  b.x += Math.sin(b.h) * b.v * dt;
  b.z += Math.cos(b.h) * b.v * dt;
  if (b.drift) { // sliding sideways out of a puddle (right of the bike is (-cos h, sin h))
    b.x -= Math.cos(b.h) * b.drift * dt; b.z += Math.sin(b.h) * b.drift * dt;
    b.drift = Math.abs(b.drift) < 0.02 ? 0 : damp(b.drift, 0, b.slip > 0 ? 1.6 : 4, dt);
  }
  locate(track, b.x, b.z, b.s, b);
  sampleAt(track, b.s, _s);
  // hops
  if (b.air > 0 || b.vy > 0) {
    b.vy -= 22 * dt;
    b.air += b.vy * dt;
    if (b.air <= 0) { // landing
      b.kickPitch += clamp(-b.vy * 0.05, 0, 0.5);
      b.air = 0; b.vy = 0;
      ev?.("land", 1);
    }
  }
  b.y = _s.y + b.air;
  b.slope = _s.slope; b.surf = _s.surf;
  // don't let the bike turn back
  const rel = wrapAngle(b.h - _s.h);
  if (Math.abs(rel) > 1.15) b.h = wrapAngle(_s.h + Math.sign(rel) * 1.15);
  // curb and wall
  const edge = _s.hw, wall = _s.hw + _s.walk - 0.4;
  const side = b.d < 0 ? -1 : 1;
  const wasWalk = b.onWalk;
  b.onWalk = Math.abs(b.d) > edge + 0.15;
  if (b.onWalk !== wasWalk && b.down <= 0 && b.air <= 0.05) {
    const soft = b.stats.soft || 1;
    b.kickRoll += side * (b.onWalk ? 1 : -1) * 0.2 * clamp(b.v / 9, 0.3, 1.2) * soft;
    b.kickPitch += 0.12 * clamp(b.v / 9, 0.3, 1.2) * soft;
    ev?.("curb", clamp(b.v / 9, 0.3, 1.2));
  }
  if (Math.abs(b.d) > wall) {
    const into = Math.sin(-rel) * side; // > 0: heading into this wall
    const vn = b.v * Math.max(0, into);
    const over = Math.abs(b.d) - wall;
    b.x += Math.cos(_s.h) * over * side; b.z -= Math.sin(_s.h) * over * side;
    b.d = side * wall;
    if (vn > 5.2 && b.safe <= 0 && b.down <= 0) ev?.("crash", vn);
    else if (into > 0) {
      b.h = wrapAngle(_s.h + rel * 0.25);
      b.v *= 1 - 0.45 * Math.min(1, into);
      b.kickRoll += side * clamp(vn * 0.1, 0.05, 0.45);
      b.scrape = 1;
      if (vn > 1) ev?.("wall", vn);
    }
  }
}

/** Bumps the bike out of something round at (ox, oz) with radius r. Returns the hit speed, or -1. */
export function hitRound(b, ox, oz, r) {
  const dx = b.x - ox, dz = b.z - oz;
  const rr = r + BIKE_R;
  const d2 = dx * dx + dz * dz;
  if (d2 >= rr * rr) return -1;
  const dist = Math.sqrt(d2) || 0.001;
  const nx = dx / dist, nz = dz / dist;
  const vn = -(Math.sin(b.h) * nx + Math.cos(b.h) * nz) * b.v; // speed into it
  b.x = ox + nx * rr; b.z = oz + nz * rr;
  return Math.max(0, vn);
}
