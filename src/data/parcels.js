// Every parcel a courier can carry. h: height in metres, m: weight (1 = an ordinary box),
// value: what delivering it is worth, wob: how much it unsettles the stack (1 = normal).
// level: the courier level that unlocks it (0 = from the start). home: the district where it
// shows up from the start (elsewhere only from its level on).
export const PARCELS = {
  box_s:   { h: 0.32, w: 0.52, m: 0.8, value: 1, wob: 1, level: 0 },
  box_m:   { h: 0.42, w: 0.6, m: 1, value: 1, wob: 1, level: 0 },
  box_l:   { h: 0.55, w: 0.68, m: 1.4, value: 2, wob: 1, level: 0 },
  crate:   { h: 0.45, w: 0.62, m: 1.5, value: 2, wob: 0.95, level: 0 },
  mailbag: { h: 0.38, w: 0.56, m: 0.7, value: 1, wob: 1.1, level: 0 },
  pizza:   { h: 0.22, w: 0.72, m: 0.6, value: 2, wob: 0.8, level: 2, silly: true },
  plant:   { h: 0.72, w: 0.46, m: 1, value: 3, wob: 1.05, level: 2, silly: true },
  melon:   { h: 0.42, w: 0.5, m: 1.6, value: 3, wob: 1.25, level: 3, silly: true },
  tank:    { h: 0.5, w: 0.66, m: 2, value: 5, wob: 1.1, level: 4, silly: true, fragile: 1, slosh: true },
  gnome:   { h: 0.62, w: 0.42, m: 1.2, value: 3, wob: 1.05, level: 5, silly: true },
  tv:      { h: 0.55, w: 0.64, m: 1.8, value: 4, wob: 1, level: 6, silly: true, fragile: 0.8 },
  cat:     { h: 0.42, w: 0.58, m: 1, value: 4, wob: 1, level: 7, silly: true, twitch: true },
  cake:    { h: 0.86, w: 0.6, m: 1.3, value: 8, wob: 1.2, level: 8, silly: true, fragile: 1.25 },
  balloons:{ h: 0.5, w: 0.5, m: -0.5, value: 3, wob: 1, level: 9, silly: true, sail: 3 },
  tuba:    { h: 0.8, w: 0.56, m: 1.3, value: 4, wob: 1.1, level: 10, silly: true },
  jelly:   { h: 0.46, w: 0.56, m: 1.2, value: 5, wob: 1.5, level: 11, silly: true, fragile: 0.5 },
  anvil:   { h: 0.36, w: 0.6, m: 4, value: 6, wob: 0.9, level: 12, silly: true },
  clock:   { h: 1.6, w: 0.5, m: 2.2, value: 9, wob: 1.15, level: 13, silly: true, fragile: 0.6 },
  duck:    { h: 0.76, w: 0.7, m: 0.5, value: 5, wob: 1, level: 14, silly: true, sail: 1.6 },
  disco:   { h: 0.56, w: 0.56, m: 1.2, value: 6, wob: 1.2, level: 15, silly: true, fragile: 0.7 },
  lobster: { h: 0.48, w: 0.58, m: 1.2, value: 5, wob: 1.05, level: 16, silly: true, twitch: true, home: "docks" },
  fish:    { h: 0.34, w: 0.66, m: 1.5, value: 4, wob: 1, level: 16, silly: true, slosh: true, home: "docks" },
  bricks:  { h: 0.4, w: 0.62, m: 3.2, value: 5, wob: 0.9, level: 17, silly: true, home: "site" },
  cone:    { h: 0.74, w: 0.5, m: 0.4, value: 3, wob: 1.15, level: 17, silly: true, sail: 1.4, home: "site" },
  surfboard: { h: 1.5, w: 0.5, m: 0.8, value: 7, wob: 1.1, level: 18, silly: true, sail: 2.2, home: "beach" },
  sandcastle: { h: 0.6, w: 0.62, m: 1.4, value: 6, wob: 1.15, level: 18, silly: true, fragile: 1.1, home: "beach" },
  gold:    { h: 0.42, w: 0.6, m: 1, value: 15, wob: 1, level: 0, rare: true },
};
for (const id in PARCELS) PARCELS[id].id = id;

export const BOXES = ["box_s", "box_m", "box_m", "box_l", "crate", "mailbag"];
export const SILLY = Object.values(PARCELS).filter((p) => p.silly).map((p) => p.id);
export const PARCEL_IDS = Object.keys(PARCELS);

/** The silly parcels a courier of this level may meet. */
export const sillyForLevel = (level) => SILLY.filter((id) => PARCELS[id].level <= level);

/**
 * Which parcel a pickup holds. `silly`: the ids that may show up as surprises
 * (all of them in the daily route and online, the unlocked ones when riding alone).
 */
export function parcelForSlot(slot, rand, silly, home) {
  if (PARCELS[slot]) return slot;
  const own = home ? homeParcels(home) : [];
  if (slot === "silly" && own.length && rand.chance(0.5)) return rand.pick(own);
  if (slot === "silly" && silly.length) return rand.pick(silly);
  if (slot === "mix" && (silly.length || own.length) && rand.chance(0.3)) return own.length && (!silly.length || rand.chance(0.45)) ? rand.pick(own) : rand.pick(silly);
  return rand.pick(BOXES);
}
/** The parcels at home in a district. */
export const homeParcels = (route) => SILLY.filter((id) => PARCELS[id].home === route);
