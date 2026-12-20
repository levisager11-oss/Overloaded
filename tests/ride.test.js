import { describe, it, expect, beforeEach, vi } from "vitest";
import { rng } from "../src/util.js";
import { createStack, addParcel, stepStack, topHeight, shear, SHED_ANGLE } from "../src/sim/stack.js";
import { createRun, startRun, stepRun, finish, scoreParcels, DT } from "../src/sim/run.js";
import { ROUTES, routeTrack, endlessTrack, firstTrack } from "../src/data/routes.js";
import { RouteBuilder, SURF } from "../src/sim/track.js";
import { BIKES, rideStats } from "../src/data/bikes.js";
import { botRide } from "./bot.js";

// the stack's little random shakes, the same on every run
beforeEach(() => { const r = rng(12345); vi.spyOn(Math, "random").mockImplementation(r); });

const push = (lat) => ({ lat, lon: 0, kickRoll: 0, kickPitch: 0, shake: 0, wind: 0, duck: false, hold: 1 });

describe("the stack", () => {
  it("a short stack shrugs off a bend that tips a tall one", () => {
    const short = createStack(), tall = createStack();
    for (let i = 0; i < 2; i++) addParcel(short, "box_m");
    for (let i = 0; i < 12; i++) addParcel(tall, "box_m");
    let lostShort = 0, lostTall = 0;
    for (let i = 0; i < 120; i++) {
      const lat = i < 40 ? 6 : 0; // a sharp bend, then straight again
      lostShort += stepStack(short, DT, push(lat)).length;
      lostTall += stepStack(tall, DT, push(lat)).length;
    }
    expect(lostShort).toBe(0);
    expect(lostTall).toBeGreaterThan(0);
  });
  it("sheds from the top past the tipping angle", () => {
    const st = createStack();
    for (let i = 0; i < 6; i++) addParcel(st, i === 5 ? "cake" : "box_m");
    st.roll = SHED_ANGLE + 0.1;
    const fell = stepStack(st, DT, push(0));
    expect(fell[0].id).toBe("cake");
    expect(st.count).toBe(5);
  });
  it("ducking gets a stack under something low that would sweep it upright", () => {
    const up = createStack(), down = createStack();
    for (const st of [up, down]) for (let i = 0; i < 4; i++) addParcel(st, "box_m");
    for (let i = 0; i < 40; i++) stepStack(down, DT, { ...push(0), duck: true });
    expect(topHeight(down)).toBeLessThan(topHeight(up) - 1);
    const clear = topHeight(down) + 0.05;
    expect(shear(down, clear, 0, 1).length).toBe(0);
    expect(shear(up, clear, 0, 1).length).toBeGreaterThan(0);
  });
});

describe("a ride", () => {
  it("pays for parcels, their height and their condition", () => {
    const fresh = scoreParcels([{ id: "cake", cond: 1 }]);
    const broken = scoreParcels([{ id: "cake", cond: 0 }]);
    expect(fresh.cm).toBe(86);
    expect(broken.points).toBeLessThan(fresh.points / 2);
  });
  it("ends with nothing when the clock runs out", () => {
    const run = createRun({ track: routeTrack("oldtown"), time: 0.5 });
    startRun(run);
    for (let i = 0; i < 60 && run.state === "riding"; i++) stepRun(run, { steer: 0, brake: false, duck: false });
    expect(run.result).toMatchObject({ why: "time", count: 0, points: 0 });
  });
  it("a delivered stack scores what it holds", () => {
    const run = createRun({ track: routeTrack("oldtown") });
    startRun(run);
    addParcel(run.stack, "box_m"); addParcel(run.stack, "pizza");
    finish(run, "delivered");
    expect(run.result.count).toBe(2);
    expect(run.result.cm).toBe(64);
    expect(run.result.points).toBeGreaterThan(0);
  });
  for (const r of ROUTES) {
    it(`${r.id}: a careful keyboard rider makes silver, and gold is within reach`, () => {
      const t = routeTrack(r.id);
      const rides = [1, 2, 3, 4].map((seed) => botRide(t, { greed: 8, seed, time: r.time, keys: true }));
      expect(rides.every((x) => x.why === "delivered")).toBe(true);
      expect(Math.max(...rides.map((x) => x.count))).toBeGreaterThanOrEqual(r.medals[1]);
      const best = Math.max(...[9, 12].flatMap((greed) => [1, 2, 3, 4].map((seed) => botRide(t, { greed, seed, time: r.time }).count)));
      expect(best).toBeGreaterThanOrEqual(r.medals[2]);
    });
  }
  it("the first ride is kind: nothing crashes, even riding into the walls", () => {
    const run = createRun({ track: firstTrack(), time: 600, gentle: true, bike: { ...BIKES.city, hold: 1.5 } });
    startRun(run);
    for (let i = 0; i < 60 * 50 && run.state === "riding"; i++) stepRun(run, { steer: Math.sin(i / 40) > 0 ? 1 : -1, brake: false, duck: false });
    expect(run.stats.crashes).toBe(0);
  });
  it("a puddle sends the bike sliding, and grippy tyres keep it calmer", () => {
    const slide = (bike) => {
      const b = new RouteBuilder();
      b.set({ hw: 6, surf: SURF.wet }); b.go(120).puddle(30, 0, 1.6);
      const run = createRun({ track: b.build(), time: 60, bike });
      startRun(run);
      for (let i = 0; i < 60 * 7; i++) stepRun(run, { steer: 0, brake: false, duck: false });
      return { n: run.stats.puddles, d: Math.abs(run.bike.d) };
    };
    const plain = slide({ ...BIKES.city }), grippy = slide(rideStats("city", { tyres: "grippy" }));
    expect(plain.n).toBe(1);
    expect(plain.d).toBeGreaterThan(0.4);
    expect(grippy.d).toBeLessThan(plain.d);
  });
  it("chunky tyres and the beach cruiser lose less speed in sand", () => {
    const top = (bike) => {
      const b = new RouteBuilder();
      b.set({ hw: 6, surf: SURF.sand }); b.go(200);
      const run = createRun({ track: b.build(), time: 60, bike });
      startRun(run);
      for (let i = 0; i < 60 * 8; i++) stepRun(run, { steer: 0, brake: false, duck: false });
      return run.bike.v;
    };
    expect(top(rideStats("city", { tyres: "chunky" }))).toBeGreaterThan(top(rideStats("city")) * 1.1);
    expect(top(rideStats("cruiser"))).toBeGreaterThan(top(rideStats("city")) * 1.1);
  });
  it("an endless shift keeps going while parcels get handed over", () => {
    const x = botRide(endlessTrack(9, 6), { mode: "endless", greed: 8, seed: 2, time: 60, maxTime: 600 });
    expect(x.stats.deliveries).toBeGreaterThanOrEqual(3);
    expect(x.time).toBeGreaterThan(120);
  });
});
