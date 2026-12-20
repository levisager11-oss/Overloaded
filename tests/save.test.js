import { describe, it, expect, vi, beforeEach } from "vitest";

// a save written by version 1.1: no first ride, no parts, nothing about the newer districts
const OLD = { v: 1, coins: 500, xp: 2000, routes: { oldtown: { medal: 2, count: 8, cm: 300, points: 1500 }, market: { medal: 1, count: 5, cm: 200, points: 900 }, park: { medal: 1, count: 4, cm: 180, points: 700 } },
  owned: { bike: ["city", "bmx"], paint: ["red", "sky"], jersey: ["orange", "teal"], hat: ["helmet"], bell: ["ding"] }, look: { bike: "bmx", paint: "red", jersey: "orange", hat: "helmet", bell: "ding" },
  totals: { rides: 12, delivered: 60 }, last: { route: "park" } };

async function load(raw) {
  vi.resetModules();
  const store = new Map(raw ? [["overloaded-save-v1", JSON.stringify(raw)]] : []);
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  return import("../src/game/save.js");
}

describe("saves", () => {
  beforeEach(() => { delete globalThis.localStorage; });
  it("an old save loads: the first ride counts as done, no parts, the routes it had stay open", async () => {
    const m = await load(OLD);
    expect(m.save.data.first).toBe(1);
    expect(m.save.data.owned.part).toEqual([]);
    expect(m.save.data.parts).toEqual({ tyres: "", straps: "", fork: "" });
    expect(["oldtown", "market", "park", "harbour"].every((id) => m.routeOpen(id))).toBe(true);
    expect(m.routeOpen("beach")).toBe(true);           // opened by the bronze in The Park it already had
    expect(m.routeOpen("docks") || m.routeOpen("hills")).toBe(false);
    expect(m.nextRoute()).toBe("beach");
  });
  it("a new courier starts with the first ride, which gives level 2", async () => {
    const m = await load(null);
    expect(m.save.data.first).toBe(0);
    const b = m.bookRide("first", undefined, { why: "delivered", count: 6, cm: 250, points: 300, delivered: [{ id: "box_m", cond: 1 }], stats: { dropped: 0, crashes: 0, ducks: 1 } });
    expect(m.save.data.first).toBe(1);
    expect(b.firstTime).toBe(true);
    expect(m.levelOf()).toBeGreaterThanOrEqual(2);
  });
  it("parts are bought, fitted one per slot and taken off again", async () => {
    const m = await load({ ...OLD, coins: 5000 });
    expect(m.buy("part", "grippy") && m.buy("part", "chunky")).toBe(true);
    m.fitPart("grippy"); m.fitPart("chunky");
    expect(m.save.data.parts.tyres).toBe("chunky");
    m.fitPart("chunky");
    expect(m.save.data.parts.tyres).toBe("");
  });
});
