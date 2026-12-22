import { describe, it, expect } from "vitest";
import { TEXTS, ACH } from "../src/game/i18n.js";
import { ROUTES, DAILY_TWISTS } from "../src/data/routes.js";
import { PARCEL_IDS } from "../src/data/parcels.js";
import { SHOP } from "../src/data/bikes.js";

const { EN, DE } = TEXTS;
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

describe("texts", () => {
  it("has every English text in German too, and no extra ones", () => {
    expect(Object.keys(DE).filter((k) => !(k in EN))).toEqual([]);
    expect(Object.keys(EN).filter((k) => !(k in DE))).toEqual([]);
  });
  it("keeps the same {placeholders} in both languages", () => {
    const wrong = Object.keys(EN).filter((k) => vars(EN[k]) !== vars(DE[k] ?? ""));
    expect(wrong).toEqual([]);
  });
  it("writes German with ss and without Swiss words", () => {
    const all = [...Object.values(DE), ...Object.values(ACH).flatMap((a) => [a[2], a[3]])].join("\n");
    expect(all).not.toMatch(/ß/);
    expect(all).not.toMatch(/Velo/);
  });
  it("names every route, twist, parcel and shop item", () => {
    const need = [
      ...ROUTES.flatMap((r) => [`route.${r.id}`, `route.${r.id}.sub`]),
      ...DAILY_TWISTS.flatMap((w) => [`twist.${w}`, `twist.${w}.sub`]),
      ...PARCEL_IDS.map((p) => `p.${p}`),
      ...Object.keys(SHOP.bike).flatMap((b) => [`bike.${b}`, `bike.${b}.sub`]),
      ...Object.keys(SHOP.hat).map((h) => `hat.${h}`),
      ...Object.keys(SHOP.bell).map((b) => `bell.${b}`),
      ...["skin", "eyes", "face", "hair", "hairCol", "wear"].flatMap((k) => Object.keys(SHOP[k]).map((id) => `${k}.${id}`)),
      ...Object.keys(SHOP.part).flatMap((p) => [`part.${p}`, `part.${p}.sub`]),
    ];
    expect(need.filter((k) => !EN[k])).toEqual([]);
  });
  it("gives every achievement a name and a line in both languages", () => {
    for (const [id, a] of Object.entries(ACH)) {
      expect(a, id).toHaveLength(4);
      for (const s of a) expect(s.length, id).toBeGreaterThan(2);
    }
  });
});
