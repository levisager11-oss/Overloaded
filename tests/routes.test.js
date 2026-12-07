import { describe, it, expect } from "vitest";
import { ROUTES, routeTrack, dailyPlan, dailyTrack, endlessTrack, medalFor, DAILY_TWISTS } from "../src/data/routes.js";
import { minSelfGap, sampleAt, locate } from "../src/sim/track.js";

describe("routes", () => {
  for (const r of ROUTES) {
    it(`${r.id}: a full route that never crosses itself`, () => {
      const t = routeTrack(r.id);
      expect(t.len).toBeGreaterThan(900);
      expect(t.len).toBeLessThan(1300);
      expect(minSelfGap(t)).toBeGreaterThan(24);
      const picks = t.feats.filter((f) => f.t === "pick");
      expect(picks.length).toBeGreaterThanOrEqual(r.medals[2] + 12);
      expect(t.feats.every((f, i) => i === 0 || f.s >= t.feats[i - 1].s)).toBe(true);
      // every pickup sits on the road
      for (const p of picks) { const s = sampleAt(t, p.s, {}); expect(Math.abs(p.d)).toBeLessThanOrEqual(s.hw); }
      expect(t.finish).toBeGreaterThan(t.len - 60);
    });
  }
  it("gives medals for parcels delivered", () => {
    const r = ROUTES[0];
    expect([0, r.medals[0], r.medals[1], r.medals[2], 30].map((n) => medalFor(r, n))).toEqual([0, 1, 2, 3, 3]);
  });
  it("finds the bike on the road from its position", () => {
    const t = routeTrack("hills");
    for (const s of [50, 333, 777]) {
      const p = sampleAt(t, s, {});
      const out = {};
      locate(t, p.x, p.z, s - 3, out);
      expect(Math.abs(out.s - s)).toBeLessThan(1.5);
      expect(Math.abs(out.d)).toBeLessThan(0.5);
    }
  });
});

describe("daily route", () => {
  it("is the same for everyone on a day and changes the next day", () => {
    expect(dailyPlan(20800)).toEqual(dailyPlan(20800));
    const week = Array.from({ length: 14 }, (_, i) => dailyPlan(20800 + i));
    expect(new Set(week.map((p) => p.route + p.twist)).size).toBeGreaterThan(7);
    for (const p of week) { expect(DAILY_TWISTS).toContain(p.twist); expect(dailyTrack(p).len).toBeGreaterThan(900); }
  });
});

describe("endless shift", () => {
  it("is long, has delivery bays and doesn't cross itself", () => {
    const t = endlessTrack(42, 4);
    expect(t.len).toBeGreaterThan(4000);
    const bays = t.feats.filter((f) => f.t === "deliver");
    expect(bays.length).toBeGreaterThan(8);
    expect(minSelfGap(t)).toBeGreaterThan(20);
  });
  it("is the same road for the same seed", () => {
    expect(endlessTrack(7, 2).feats.length).toBe(endlessTrack(7, 2).feats.length);
  });
});
