import { describe, it, expect, vi } from "vitest";
import { createPacer, targetFps, pickQuality, LEVELS, MENU_FPS, SAVER_FPS, PHONE_FPS } from "../src/game/pace.js";

/** How many pictures a second the pacer draws on a screen of hz frames a second, aiming at fps. */
function drawn(hz, fps, seconds = 4, jitter = 0) {
  const p = createPacer();
  let n = 0;
  for (let i = 0; i < hz * seconds; i++) {
    const now = 1000 + (i * 1000) / hz + (jitter ? (((i * 7919) % 13) / 13 - 0.5) * jitter : 0);
    if (p.ready(now, fps)) n++;
  }
  return n / seconds;
}

describe("picture pacing", () => {
  it("draws every frame when there is no limit", () => {
    expect(drawn(60, 0)).toBe(60);
    expect(drawn(144, 0)).toBe(144);
  });
  it("holds 60 a second on 60, 90, 120 and 144 Hz screens", () => {
    for (const hz of [60, 90, 120, 144]) expect(Math.abs(drawn(hz, 60) - 60), `${hz} Hz`).toBeLessThanOrEqual(1);
  });
  it("holds 30 a second on 60, 90 and 120 Hz screens, also when frames come a little early or late", () => {
    for (const hz of [60, 90, 120]) {
      expect(Math.abs(drawn(hz, 30) - 30), `${hz} Hz`).toBeLessThanOrEqual(1);
      expect(Math.abs(drawn(hz, 30, 4, 2) - 30), `${hz} Hz with jitter`).toBeLessThanOrEqual(1);
    }
  });
  it("starts afresh after a long stall instead of drawing a burst", () => {
    const p = createPacer();
    expect(p.ready(0, 30)).toBe(true);
    expect(p.ready(2000, 30)).toBe(true);           // back after two seconds
    expect(p.ready(2016.7, 30)).toBe(false);        // and keeps to 30 from there
    expect(p.ready(2033.3, 30)).toBe(true);
  });
  it("aims at 30 in menus and with battery saver, 60 on phones, the screen's rate on computers", () => {
    expect(targetFps({ menu: true })).toBe(MENU_FPS);
    expect(targetFps({ saver: true })).toBe(SAVER_FPS);
    expect(targetFps({ saver: true, phone: true })).toBe(SAVER_FPS);
    expect(targetFps({ phone: true })).toBe(PHONE_FPS);
    expect(targetFps({})).toBe(0);
    expect(targetFps({ rec: true, saver: true, menu: true })).toBe(0);   // recording drives time itself
    expect(SAVER_FPS).toBeLessThanOrEqual(30);
  });
});

describe("picture quality", () => {
  it("battery saver draws the cheapest quality and leaves the player's choice alone", () => {
    expect(pickQuality({ saver: true, setting: "high" })).toBe(LEVELS[0]);
    expect(pickQuality({ saver: true, setting: "auto", autoQ: "medium" })).toBe(LEVELS[0]);
    expect(pickQuality({ saver: false, setting: "high" })).toBe("high");
    expect(pickQuality({ saver: false, setting: "auto", autoQ: "medium", guess: "high" })).toBe("medium");
    expect(pickQuality({ setting: "auto", guess: "high" })).toBe("high");
    expect(pickQuality({ forced: "high", saver: true })).toBe("high");     // ?q= in development
  });
});

describe("battery saver setting", () => {
  it("is off for new couriers and for saves from before it existed", async () => {
    for (const raw of [null, { v: 1, coins: 10, settings: { music: 0.2, quality: "high" } }]) {
      vi.resetModules();
      const store = new Map(raw ? [["overloaded-save-v1", JSON.stringify(raw)]] : []);
      globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
      const { save } = await import("../src/game/save.js");
      expect(save.data.settings.saver).toBe(false);
      if (raw) expect(save.data.settings.quality).toBe("high");
    }
    delete globalThis.localStorage;
  });
});
