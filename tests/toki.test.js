import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { ACH } from "../src/game/i18n.js";
import { FIRST_SIX } from "../src/data/routes.js";

const toki = JSON.parse(readFileSync(new URL("../toki.json", import.meta.url), "utf8"));
const ID = /^[A-Za-z0-9_.-]{1,32}$/;

describe("toki.json", () => {
  it("lists exactly the game's achievements, with the game's texts", () => {
    expect(toki.achievements.map((a) => a.id).sort()).toEqual(Object.keys(ACH).sort());
    expect(toki.achievements.length).toBeLessThanOrEqual(30);
    for (const a of toki.achievements) {
      const [name, text, nameDe, textDe] = ACH[a.id];
      expect(a).toMatchObject({ name, description: text, name_de: nameDe, description_de: textDe });
      expect(a.id).toMatch(ID);
      expect(a.name.length).toBeLessThanOrEqual(40);
      expect(a.name_de.length).toBeLessThanOrEqual(40);
      expect(a.description.length).toBeLessThanOrEqual(120);
      expect(a.description_de.length).toBeLessThanOrEqual(120);
      expect(a.icon).toBeTruthy();
    }
  });
  it("keeps the lists that are live (the first six routes, endless, daily) and adds all routes together", () => {
    const ids = toki.boards.map((b) => b.id);
    expect(ids).toEqual(["", ...FIRST_SIX, "endless", "daily", "city"]);
    expect(ids.length - 1).toBeLessThanOrEqual(10);
    for (const b of toki.boards) {
      if (b.id) expect(b.id).toMatch(ID);
      expect(b.name.length).toBeLessThanOrEqual(40);
    }
    expect(toki.boards.find((b) => b.id === "daily").day_list).toBe(true);
  });
  it("points at pictures that the build ships", () => {
    for (const p of [toki.cover_image, ...toki.screenshots]) expect(existsSync(new URL(`../public/${p}`, import.meta.url)), p).toBe(true);
  });
  it("describes the game for players", () => {
    expect(toki).toMatchObject({ slug: "overloaded", category: "racing", multiplayer: true, max_players: 8, score_order: "high" });
    for (const k of ["description", "description_de", "controls", "controls_de"]) expect(toki[k].length).toBeGreaterThan(40);
  });
});
