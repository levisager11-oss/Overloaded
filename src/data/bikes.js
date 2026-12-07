// What a courier can ride and wear. Prices in coins. speed, handling and hold (how firmly the
// stack sits) are multipliers around 1.
export const BIKES = {
  city:   { price: 0, speed: 1, handling: 1, hold: 1, seat: 0 },
  bmx:    { price: 350, speed: 0.96, handling: 1.25, hold: 0.9, seat: -0.08 },
  cargo:  { price: 700, speed: 0.9, handling: 0.85, hold: 1.3, seat: 0 },
  racer:  { price: 1100, speed: 1.12, handling: 1, hold: 0.88, seat: 0.04 },
  penny:  { price: 1600, speed: 1.05, handling: 0.8, hold: 1.12, seat: 0.55 },
  tandem: { price: 2400, speed: 1.08, handling: 0.76, hold: 1.22, seat: 0 },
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

export const SHOP = { bike: BIKES, paint: PAINTS, jersey: JERSEYS, hat: HATS, bell: BELLS };
for (const kind in SHOP) for (const id in SHOP[kind]) SHOP[kind][id].id = id;

export const DEFAULT_LOOK = { bike: "city", paint: "red", jersey: "orange", hat: "helmet", bell: "ding" };

/** A look that is safe to draw, whatever came over the network or out of an old save. */
export function cleanLook(look) {
  const out = { ...DEFAULT_LOOK };
  if (look && typeof look === "object") for (const k in out) if (typeof look[k] === "string" && Object.hasOwn(SHOP[k], look[k])) out[k] = look[k];
  return out;
}
