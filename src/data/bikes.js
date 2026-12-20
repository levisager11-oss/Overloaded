// What a courier can ride and wear. Prices in coins. speed, handling and hold (how firmly the
// stack sits) are multipliers around 1. base: a bike built on another one's frame (its shape and
// seat height), with its own tyres and extras. Perks (see sim/bike.js): loose, accel, grip, wet, soft.
export const BIKES = {
  city:   { price: 0, speed: 1, handling: 1, hold: 1, seat: 0 },
  bmx:    { price: 350, speed: 0.96, handling: 1.25, hold: 0.9, seat: -0.08 },
  cargo:  { price: 700, speed: 0.9, handling: 0.85, hold: 1.3, seat: 0 },
  racer:  { price: 1100, speed: 1.12, handling: 1, hold: 0.88, seat: 0.04 },
  penny:  { price: 1600, speed: 1.05, handling: 0.8, hold: 1.12, seat: 0.55 },
  tandem: { price: 2400, speed: 1.08, handling: 0.76, hold: 1.22, seat: 0 },
  cruiser: { price: 900, base: "city", speed: 0.98, handling: 0.95, hold: 1.12, seat: 0, loose: 0.65 },
  mtb:    { price: 1300, base: "bmx", speed: 1, handling: 1.15, hold: 0.95, seat: -0.08, soft: 0.6, loose: 0.3 },
  ebike:  { price: 3000, base: "racer", speed: 1.1, handling: 0.95, hold: 1.05, seat: 0.04, accel: 1.7 },
};
for (const id in BIKES) BIKES[id].id = id;
export const BIKE_IDS = Object.keys(BIKES);

export const PAINTS = {
  red: { price: 0, hex: 0xe8483f }, sky: { price: 0, hex: 0x3fa7e8 }, sun: { price: 60, hex: 0xf7b731 },
  mint: { price: 60, hex: 0x3ecf8e }, pink: { price: 90, hex: 0xff7eb6 }, violet: { price: 90, hex: 0x8e6cf0 },
  cream: { price: 120, hex: 0xf4ead2 }, night: { price: 120, hex: 0x2c3350 }, gold: { price: 900, hex: 0xe9b949 },
};
export const JERSEYS = {
  orange: { price: 0, hex: 0xff8a3c }, teal: { price: 0, hex: 0x1fb5a8 }, berry: { price: 60, hex: 0xd6457a },
  lime: { price: 60, hex: 0x9bd13c }, navy: { price: 90, hex: 0x3b4f9c }, white: { price: 120, hex: 0xf5f3ee },
  black: { price: 150, hex: 0x30303a },
};
/** Headwear. need: a condition instead of a price ("gold6" = gold on every route). */
export const HATS = {
  helmet: { price: 0 }, cap: { price: 80 }, beanie: { price: 120 }, chef: { price: 220 },
  tophat: { price: 320 }, viking: { price: 450 }, propeller: { price: 600 }, pirate: { price: 750 },
  crown: { price: 0, need: "gold6" },
};
export const BELLS = { ding: { price: 0 }, honk: { price: 150 }, squeak: { price: 250 }, cowbell: { price: 400 } };

/** Parts that change how the bike rides. slot: one part per slot can be fitted. Not part of the look. */
export const PARTS = {
  grippy:  { price: 450, slot: "tyres", grip: 1.12, wet: 1.35 },
  chunky:  { price: 650, slot: "tyres", loose: 0.6, speed: 0.985 },
  bungee:  { price: 800, slot: "straps", hold: 1.12 },
  springs: { price: 1000, slot: "fork", soft: 0.55 },
};
export const PART_SLOTS = ["tyres", "straps", "fork"];

export const SHOP = { bike: BIKES, paint: PAINTS, jersey: JERSEYS, hat: HATS, bell: BELLS, part: PARTS };
for (const kind in SHOP) for (const id in SHOP[kind]) SHOP[kind][id].id = id;

export const DEFAULT_LOOK = { bike: "city", paint: "red", jersey: "orange", hat: "helmet", bell: "ding" };

/** How a bike rides with the parts fitted (parts: { tyres, straps, fork } → part id or ""). */
export function rideStats(bikeId, parts = {}) {
  const st = { ...(BIKES[bikeId] ?? BIKES.city) };
  for (const slot of PART_SLOTS) {
    const p = PARTS[parts?.[slot]];
    if (!p || p.slot !== slot) continue;
    if (p.grip) st.grip = (st.grip || 1) * p.grip;
    if (p.wet) st.wet = (st.wet || 1) * p.wet;
    if (p.loose) st.loose = Math.max(st.loose || 0, p.loose);
    if (p.speed) st.speed *= p.speed;
    if (p.hold) st.hold *= p.hold;
    if (p.soft) st.soft = Math.min(st.soft || 1, p.soft);
  }
  return st;
}

/** A look that is safe to draw, whatever came over the network or out of an old save. */
export function cleanLook(look) {
  const out = { ...DEFAULT_LOOK };
  if (look && typeof look === "object") for (const k in out) if (typeof look[k] === "string" && Object.hasOwn(SHOP[k], look[k])) out[k] = look[k];
  return out;
}
