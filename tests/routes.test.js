import { describe, it, expect } from "vitest";
import { ROUTES, FIRST_SIX, routeTrack, dailyPlan, dailyTrack, endlessTrack, medalFor, DAILY_TWISTS, DAILY_NINE_FROM, firstTrack, FIRST_STEPS, THEMES } from "../src/data/routes.js";
import { minSelfGap, sampleAt, locate } from "../src/sim/track.js";
import { rng } from "../src/util.js";
import { save, routeOpen, nextRoute } from "../src/game/save.js";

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
  it("opens every route after another one, so the old six keep their order", () => {
    expect(ROUTES.filter((r) => FIRST_SIX.includes(r.id)).map((r) => r.id)).toEqual(FIRST_SIX);
    for (const r of ROUTES) if (r.after) expect(ROUTES.findIndex((q) => q.id === r.after)).toBeLessThan(ROUTES.indexOf(r));
    expect(new Set(ROUTES.map((r) => THEMES[r.theme])).size).toBe(ROUTES.length);
    const d = save.data;
    d.routes = {};
    expect(ROUTES.filter((r) => routeOpen(r.id)).map((r) => r.id)).toEqual(["oldtown"]);
    d.routes = { oldtown: { medal: 1 }, market: { medal: 2 }, park: { medal: 1 } };
    expect(routeOpen("beach") && routeOpen("harbour")).toBe(true);
    expect(routeOpen("docks") || routeOpen("hills")).toBe(false);
    d.last.route = "park";
    expect(["beach", "harbour"]).toContain(nextRoute());
    d.routes = {}; d.last.route = "oldtown";
  });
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

describe("the first ride", () => {
  it("is short and wide, with one thing to duck under and every step in order", () => {
    const t = firstTrack();
    expect(t.len).toBeGreaterThan(300);
    expect(t.len).toBeLessThan(450);
    expect(minSelfGap(t)).toBeGreaterThan(24);
    expect(t.feats.filter((f) => f.t === "gate").length).toBe(1);
    expect(t.feats.filter((f) => f.t === "obst").length).toBe(0);
    const s = Object.values(FIRST_STEPS);
    expect(s.every((v, i) => i === 0 || v > s[i - 1])).toBe(true);
    expect(t.finish).toBeGreaterThan(FIRST_STEPS.home);
  });
});

describe("daily route", () => {
  it("keeps the old six-route days as they were until the newer districts join", () => {
    for (let day = DAILY_NINE_FROM - 40; day < DAILY_NINE_FROM; day++) {
      const r = rng(day * 7919 + 13); r(); r();
      expect(dailyPlan(day).route).toBe(FIRST_SIX[Math.floor(r() * 6)]);
    }
    const later = Array.from({ length: 60 }, (_, i) => dailyPlan(DAILY_NINE_FROM + i).route);
    expect(later.some((id) => !FIRST_SIX.includes(id))).toBe(true);
  });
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
