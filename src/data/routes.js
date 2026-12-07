// The six routes through the city, the endless shift and the daily route.
// d: metres right (+) or left (-) of the road's middle. Roads are about 10 m wide.
import { RouteBuilder, SURF } from "../sim/track.js";
import { rng, utcDay } from "../util.js";
import { SILLY } from "./parcels.js";

export const THEMES = ["oldtown", "market", "park", "harbour", "hills", "night"];
const T = { oldtown: 0, market: 1, park: 2, harbour: 3, hills: 4, night: 5 };

/** medals: parcels to deliver for bronze, silver, gold. time: seconds on the clock. */
export const ROUTES = [
  { id: "oldtown", theme: 0, medals: [4, 7, 10], time: 150, build: oldtown },
  { id: "market", theme: 1, medals: [4, 7, 10], time: 150, build: market },
  { id: "park", theme: 2, medals: [4, 7, 10], time: 160, build: park },
  { id: "harbour", theme: 3, medals: [4, 7, 9], time: 160, build: harbour },
  { id: "hills", theme: 4, medals: [4, 6, 9], time: 175, build: hills },
  { id: "night", theme: 5, medals: [4, 6, 9], time: 170, build: night },
];
export const routeById = (id) => ROUTES.find((r) => r.id === id) ?? ROUTES[0];
export const routeIndex = (id) => Math.max(0, ROUTES.findIndex((r) => r.id === id));

export function medalFor(route, count) {
  const [b, s, g] = route.medals;
  return count >= g ? 3 : count >= s ? 2 : count >= b ? 1 : 0;
}

// ------------------------------------------------------------------ Old Town
// Wide streets, a town gate, a fountain square. The route that teaches the game.
function oldtown(b) {
  b.set({ theme: T.oldtown, hw: 5, surf: SURF.asphalt });
  b.go(80).pick(34, 0).pick(52, -2.6).pick(70, 2.6);
  b.right(50, 55).pick(25, 0);
  b.go(70).pick(14, -2.6).pick(30, 0).pick(46, 2.6).gate(60, "banner", 4.4);
  b.left(55, 90);
  b.set({ surf: SURF.cobble });
  b.go(90).obst(22, -2.2, "bollard", 0.35).obst(22, 2.2, "bollard", 0.35).pick(40, 0, "silly").pick(58, -3).pick(74, 3).deco(45, "clocktower", -1);
  b.right(42, 45).pick(20, 2);
  b.go(56).gate(26, "towngate", 3.7).pick(44, 0);
  b.left(42, 45);
  b.set({ hw: 9.5, surf: SURF.bricks });
  b.go(84).obst(42, 0, "fountain", 3.3).pick(26, 5.5).pick(42, -6.5, "silly").pick(42, 6.5).pick(60, -5).strap(70, 0);
  b.set({ hw: 5, surf: SURF.cobble });
  b.left(60, 100).pick(30, -1.5);
  b.go(96).pick(16, 3).pick(32, 0).bump(48, "hump").pick(64, -3).pick(80, 0, "mix");
  b.set({ surf: SURF.asphalt });
  b.right(52, 90).pick(26, 1.5);
  b.set({ hw: 4.2 });
  b.go(64).gate(30, "arch", 3.3).pick(12, 0).pick(50, 0, "silly");
  b.set({ hw: 5 });
  b.right(48, 80);
  b.go(110, -5).picks(20, [-3, 0, 3, 0], 16, "mix").obst(88, 2.4, "planter", 0.6).obst(88, -2.4, "planter", 0.6);
  b.left(44, 60).pick(22, -1);
  b.go(90).gate(20, "banner", 4.0).pick(36, 0, "gold");
}

// ------------------------------------------------------------------ Market Street
// Stalls left and right, bunting low over the lane, crates to slalom around.
function market(b) {
  b.set({ theme: T.market, hw: 5, surf: SURF.bricks });
  b.go(70).pick(30, -2.5).pick(44, 2.5).pick(60, 0);
  b.left(46, 70).pick(24, -1);
  b.go(100).obst(18, 2.6, "crates", 0.8).pick(18, -2.4).obst(40, -2.6, "crates", 0.8).pick(40, 2.4, "mix").obst(62, 2.6, "crates", 0.8).pick(62, -2.4).gate(82, "bunting", 3.9);
  b.right(48, 90).pick(26, 1.5, "silly");
  b.set({ hw: 4.2 });
  b.go(76).gate(18, "awning", 3.2, -99, -0.4).pick(18, 2.4).gate(44, "awning", 3.2, 0.4, 99).pick(44, -2.4).pick(64, 0);
  b.set({ hw: 5.2 });
  b.right(44, 60);
  b.go(64).obst(22, 0, "cart", 1.1).pick(22, -3.4).pick(22, 3.4, "mix").strap(46, 0).bump(56, "hump");
  b.left(56, 110).pick(28, -2, "mix");
  b.set({ surf: SURF.cobble });
  b.go(92).picks(12, [3, 0, -3, 0, 3], 15, "mix").gate(84, "bunting", 3.6);
  b.left(46, 80).pick(24, -1.5);
  b.set({ surf: SURF.bricks, hw: 6.5 });
  b.go(86).obst(26, -2.2, "barrel", 0.55).obst(26, 2.2, "barrel", 0.55).obst(48, 0, "barrel", 0.55).pick(48, -3.6, "silly").pick(48, 3.6).obst(70, -2.2, "barrel", 0.55).obst(70, 2.2, "barrel", 0.55).pick(70, 0);
  b.set({ hw: 5 });
  b.right(50, 100).pick(25, 2);
  b.go(74).gate(20, "bunting", 3.3).pick(40, -2.5, "mix").pick(56, 2.5).deco(40, "carousel", 1);
  b.right(46, 70);
  b.go(60).bump(14, "hump").pick(30, 0, "silly").gate(46, "awning", 3.0, -99, 0.2);
  b.left(50, 90).pick(26, -2, "gold");
  b.go(96).picks(10, [0, 2.6, -2.6], 14, "mix").gate(64, "bunting", 3.5);
}

// ------------------------------------------------------------------ Park
// Gravel paths, humpback bridges over the pond, low branches, a bandstand.
function park(b) {
  b.set({ theme: T.park, hw: 4.6, surf: SURF.asphalt });
  b.go(60).pick(28, 0).pick(44, 2.4);
  b.left(40, 50);
  b.set({ surf: SURF.gravel });
  b.go(70).pick(12, -2.4).gate(34, "branch", 3.5, -99, 0.2).pick(34, 2.4, "mix").pick(56, 0);
  b.right(60, 110).pick(30, 2);
  b.set({ surf: SURF.planks, hw: 3.8 });
  b.go(46, 1.6).bump(4, "hump").pick(24, 0, "silly").deco(22, "pond", 1);
  b.go(40, -1.6).bump(38, "hump");
  b.set({ surf: SURF.gravel, hw: 4.6 });
  b.left(50, 80).pick(25, -2);
  b.go(90).gate(18, "branch", 3.3, -0.2, 99).pick(18, -2.4).gate(46, "branch", 3.3, -99, 0.2).pick(46, 2.4).pick(64, 0, "mix").strap(80, -2);
  b.left(44, 70);
  b.set({ hw: 8.5, surf: SURF.bricks });
  b.go(76).obst(38, 0, "bandstand", 3.6).pick(22, 5).pick(38, -6.2, "silly").pick(38, 6.2).pick(56, -5, "mix");
  b.set({ hw: 4.6, surf: SURF.gravel });
  b.right(52, 100).pick(26, 1.5);
  b.go(66).obst(20, -1.8, "bench", 0.8).pick(20, 2).obst(44, 1.8, "bench", 0.8).pick(44, -2, "mix");
  b.set({ surf: SURF.sand });
  b.right(40, 60).pick(20, 2);
  b.go(54).pick(26, 0, "silly").deco(26, "playground", -1);
  b.set({ surf: SURF.asphalt });
  b.left(50, 90).gate(30, "branch", 3.1);
  b.set({ surf: SURF.planks, hw: 3.8 });
  b.go(40, 1.4).bump(4, "hump").pick(20, 0, "mix");
  b.go(36, -1.4).bump(34, "hump");
  b.set({ surf: SURF.gravel, hw: 4.6 });
  b.left(46, 80).pick(23, -2, "gold");
  b.go(90).picks(12, [2.4, 0, -2.4, 0], 15, "mix").gate(54, "branch", 3.4, -99, 0.2);
}

// ------------------------------------------------------------------ Harbour
// Wind from the sea, rattling piers, container alleys and a crane.
function harbour(b) {
  b.set({ theme: T.harbour, hw: 5.2, surf: SURF.asphalt });
  b.go(70).pick(30, 0).pick(46, -2.6).pick(60, 2.6);
  b.right(46, 70).pick(23, 1);
  b.go(96).wind(10, 80, 2).pick(22, -2.6).pick(44, 0, "mix").pick(66, 2.6).bump(86, "rails");
  b.left(50, 90).pick(25, -1.5);
  b.set({ surf: SURF.planks, hw: 4.2 });
  b.go(110).wind(6, 98, -2.3).pick(18, 0).pick(40, 2, "silly").pick(62, -2).pick(84, 0, "mix").deco(56, "lighthouse", 1, 26);
  b.set({ surf: SURF.asphalt, hw: 5.2 });
  b.left(52, 100);
  b.go(84).obst(20, -2.7, "container", 1.4).pick(20, 2.6).obst(44, 2.7, "container", 1.4).pick(44, -2.6, "mix").gate(64, "crane", 3.5).strap(76, 0);
  b.right(44, 60).bump(22, "rails");
  b.set({ surf: SURF.wet });
  b.go(70).pick(16, 0).pick(34, 2.6, "silly").pick(52, -2.6);
  b.right(54, 100).pick(27, 2);
  b.set({ surf: SURF.asphalt, hw: 4.4 });
  b.go(80).gate(22, "pipe", 3.3).pick(40, 0, "mix").gate(60, "pipe", 3.0);
  b.set({ hw: 5.2 });
  b.left(46, 80).pick(23, -1.5);
  b.go(100).wind(8, 86, 2.6).obst(30, 0, "buoy", 0.7).pick(30, -3.4).pick(30, 3.4, "mix").obst(60, -2.4, "buoy", 0.7).obst(60, 2.4, "buoy", 0.7).pick(60, 0, "silly").bump(88, "rails");
  b.right(50, 90).pick(25, 1.5, "gold");
  b.set({ surf: SURF.planks, hw: 4.2 });
  b.go(100).wind(4, 70, -2.1).picks(12, [0, -2, 2, 0], 14, "mix").deco(60, "ship", -1, 22);
}

// ------------------------------------------------------------------ Hills
// Up through the terraces in hairpins, through a tunnel, and a long way down.
function hills(b) {
  b.set({ theme: T.hills, hw: 5, surf: SURF.asphalt });
  b.go(60).pick(28, 0).pick(44, -2.5);
  b.left(40, 45, 2).pick(20, 2);
  b.go(70, 7).pick(18, 2.5).pick(36, 0, "mix").pick(54, -2.5);
  b.right(62, 180, 4).pick(31, 2.6);
  b.go(78, 7).pick(16, 0).pick(34, -2.5, "silly").gate(56, "cablecar", 3.9).pick(66, 2.5);
  b.left(62, 180, 4).pick(31, -2.6, "mix");
  b.go(70, 6).bump(20, "hump").pick(36, 0).strap(56, 2);
  b.right(50, 90, 2);
  b.set({ hw: 4.3 });
  b.go(84).gate(8, "tunnel", 3.4).pick(30, 0, "mix").pick(54, 0, "silly").gate(76, "tunnel", 3.4);
  b.set({ hw: 5 });
  b.right(46, 70, -2).pick(23, 2);
  b.go(90, -10).picks(14, [-2.6, 0, 2.6, 0], 17, "mix").bump(82, "ramp");
  b.left(64, 180, -5).pick(32, -2.6);
  b.set({ surf: SURF.gravel });
  b.go(80, -8).obst(24, -2, "rock", 0.8).pick(24, 2.4).obst(50, 2, "rock", 0.8).pick(50, -2.4, "mix");
  b.set({ surf: SURF.asphalt });
  b.right(64, 180, -5).pick(32, 2.6, "gold");
  b.go(74, -6).gate(24, "cablecar", 3.5).pick(44, 0, "silly").bump(64, "hump");
  b.left(44, 60, -2);
  b.go(96, -4).picks(12, [0, -2.6, 2.6], 14, "mix").deco(50, "windmill", 1, 20);
}

// ------------------------------------------------------------------ Night route
// Neon and lanterns, wet streets, trams asleep on their rails, low signs everywhere.
function night(b) {
  b.set({ theme: T.night, hw: 5, surf: SURF.wet });
  b.go(70).pick(30, 0).pick(46, 2.6).pick(60, -2.6);
  b.right(44, 80).pick(22, 1.5);
  b.go(80).bump(14, "rails").gate(30, "neon", 3.6, -99, 0.3).pick(30, 2.6, "mix").gate(54, "neon", 3.6, -0.3, 99).pick(54, -2.6).pick(70, 0);
  b.left(44, 90);
  b.set({ surf: SURF.asphalt, hw: 4.3 });
  b.go(84).gate(16, "lanterns", 3.5).pick(30, 0, "silly").obst(52, -1.6, "bollard", 0.35).obst(52, 1.6, "bollard", 0.35).pick(70, 0, "mix");
  b.set({ hw: 5 });
  b.left(48, 90).pick(24, -1.5);
  b.set({ surf: SURF.wet });
  b.go(90).bump(10, "rails").obst(34, 2.4, "tram", 1.5).pick(34, -2.6).obst(64, -2.4, "tram", 1.5).pick(64, 2.6, "mix").strap(82, 0);
  b.right(54, 110).pick(27, 2, "mix");
  b.set({ surf: SURF.cobble });
  b.go(76).gate(20, "lanterns", 3.2).pick(40, -2.5).pick(56, 2.5, "silly");
  b.right(44, 70);
  b.set({ hw: 9, surf: SURF.bricks });
  b.go(80).obst(40, 0, "stage", 3.4).pick(24, -5.5, "mix").pick(40, 6.2).pick(40, -6.2, "silly").pick(58, 5.5);
  b.set({ hw: 5, surf: SURF.wet });
  b.left(56, 110).pick(28, -2);
  b.go(70).gate(18, "neon", 3.1).pick(36, 0, "mix").bump(54, "hump");
  b.left(46, 80).pick(23, -1.5, "gold");
  b.set({ surf: SURF.asphalt });
  b.go(60).gate(20, "lanterns", 3.3, -99, 0.2).pick(20, 2.6).gate(42, "lanterns", 3.3, -0.2, 99).pick(42, -2.6, "mix");
  b.right(48, 90).pick(24, 1.5);
  b.go(96).picks(12, [0, 2.6, -2.6, 0], 14, "mix").gate(58, "neon", 3.4);
}

/** The road of a route. */
export function routeTrack(id) {
  const r = routeById(id);
  const b = new RouteBuilder();
  r.build(b);
  return b.build();
}

// ------------------------------------------------------------------ Daily route
export const DAILY_TWISTS = ["windy", "silly", "fragile", "heavy", "slippery", "golden", "double"];

/** The same route and twist for everyone on a UTC day. */
export function dailyPlan(day = utcDay()) {
  const r = rng(day * 7919 + 13);
  r(); r();
  return { day, route: ROUTES[Math.floor(r() * ROUTES.length)].id, twist: DAILY_TWISTS[Math.floor(r() * DAILY_TWISTS.length)], seed: day };
}

export function dailyTrack(plan) {
  const r = routeById(plan.route);
  const b = new RouteBuilder();
  r.build(b);
  const rand = rng(plan.seed + 77);
  const feats = b.feats;
  const picks = feats.filter((f) => f.t === "pick");
  if (plan.twist === "silly") for (const f of picks) if (f.slot !== "gold") f.slot = "silly";
  if (plan.twist === "fragile") for (const f of picks) if (f.slot !== "gold") f.slot = rand.pick(["cake", "tank", "tv", "jelly", "box_m", "box_s"]);
  if (plan.twist === "heavy") for (const f of picks) if (f.slot !== "gold") f.slot = rand.pick(["anvil", "crate", "melon", "box_l", "tv"]);
  if (plan.twist === "golden") for (const f of picks) if (rand.chance(0.22)) f.slot = "gold";
  if (plan.twist === "double") for (const f of picks.slice()) if (Math.abs(f.d) < 4) feats.push({ ...f, s: f.s + 4.5 });
  if (plan.twist === "slippery") for (const s of b.segs) if (s.surf === SURF.asphalt || s.surf === SURF.bricks) s.surf = SURF.wet;
  if (plan.twist === "windy") {
    let s = 60, dir = 1;
    while (s < b.len - 120) { const len = rand.range(50, 90); feats.push({ t: "wind", s, e: s + len, power: dir * rand.range(1.9, 2.8) }); s += len + rand.range(40, 80); dir = -dir; }
  }
  return b.build();
}

// ------------------------------------------------------------------ Endless shift
/**
 * A very long road made of random blocks that get harder. Delivery bays come every few hundred
 * metres on one side of the road: ride through one to hand everything over.
 */
export function endlessTrack(seed, km = 18) {
  const rand = rng(seed);
  const b = new RouteBuilder();
  let theme = rand.int(0, 4), themeLeft = 520, heading = 0, sinceDrop = 0, sinceStrap = 0;
  const surfFor = [[SURF.asphalt, SURF.cobble, SURF.bricks], [SURF.bricks, SURF.cobble], [SURF.gravel, SURF.asphalt, SURF.planks], [SURF.asphalt, SURF.planks, SURF.wet], [SURF.asphalt, SURF.gravel], [SURF.wet, SURF.asphalt]];
  const gateFor = ["banner", "bunting", "branch", "pipe", "cablecar", "neon"];
  const obstFor = [["bollard", 0.35], ["crates", 0.8], ["bench", 0.8], ["buoy", 0.7], ["rock", 0.8], ["bollard", 0.35]];
  b.set({ theme, hw: 5, surf: SURF.asphalt });
  b.go(70).pick(30, 0).pick(46, -2.6).pick(60, 2.6);
  const lanes = [-2.8, 0, 2.8];
  while (b.len < km * 1000) {
    const hard = Math.min(1, b.len / 5000); // 0 → 1 over the first 5 km
    if (themeLeft <= 0) { theme = (theme + 1 + rand.int(0, 3)) % 6; themeLeft = rand.range(450, 700); }
    b.set({ theme, surf: rand.chance(0.6) ? surfFor[theme][0] : rand.pick(surfFor[theme]), hw: rand.chance(0.2 + hard * 0.2) ? 4.3 : 5 });
    const before = b.len;
    const kind = rand();
    const slot = () => (rand.chance(0.3 + hard * 0.2) ? "mix" : "box");
    if (sinceDrop > 260 + hard * 120) {
      const side = rand.sign();
      b.go(70).pick(10, -side * 2.6, slot()).deliver(46, side * 2.9);
      sinceDrop = 0;
    } else if (kind < 0.3) { // a bend
      let deg = rand.range(35, 70 + hard * 45) * rand.sign();
      if (Math.abs(heading + deg) > 75) deg = -deg;
      heading += deg;
      const len = Math.abs(deg) * rand.range(0.5 - hard * 0.08, 0.62);
      if (deg > 0) b.left(len, deg); else b.right(len, -deg);
      b.pick(len / 2, rand.pick(lanes) * 0.6, slot());
    } else if (kind < 0.45) { // slalom
      const [name, r] = obstFor[theme];
      b.go(72);
      let side = rand.sign();
      for (let i = 0; i < 3; i++) { b.obst(14 + i * 22, side * 2.5, name, r).pick(14 + i * 22, -side * 2.4, slot()); side = -side; }
    } else if (kind < 0.6) { // something low
      const clear = rand.range(3.9 - hard * 0.9, 4.5 - hard * 1.1);
      b.go(60).pick(14, rand.pick(lanes), slot());
      if (rand.chance(0.4)) { const left = rand.chance(0.5); b.gate(36, gateFor[theme], clear, left ? -99 : -0.3, left ? 0.3 : 99).pick(36, left ? 2.7 : -2.7, slot()); }
      else b.gate(36, gateFor[theme], clear).pick(52, rand.pick(lanes), slot());
    } else if (kind < 0.7) { // wind
      const len = rand.range(60, 90);
      b.go(len + 10).wind(5, len, rand.sign() * rand.range(1.7, 2.2 + hard * 1.1)).pick(20, rand.pick(lanes), slot()).pick(len - 14, rand.pick(lanes), slot());
    } else if (kind < 0.78) { // a hill
      const dy = rand.range(2, 5) * rand.sign();
      b.go(50, dy).pick(25, rand.pick(lanes), slot());
      b.go(50, -dy).bump(rand.chance(0.5) ? 2 : 48, "hump").pick(26, rand.pick(lanes), slot());
    } else if (kind < 0.84) {
      b.go(40).bump(20, rand.pick(["hump", "rails", "ramp"])).pick(32, rand.pick(lanes), slot());
    } else { // a row of parcels
      b.go(64);
      const a = rand.int(0, 2);
      for (let i = 0; i < 3; i++) b.pick(12 + i * 18, lanes[(a + i) % 3], i === 1 && rand.chance(0.12) ? "gold" : slot());
    }
    if (sinceStrap > 900 && rand.chance(0.3)) { b.strap(b.len - before - 6 > 20 ? 20 : 4, rand.pick(lanes)); sinceStrap = 0; }
    const added = b.len - before;
    themeLeft -= added; sinceDrop += added; sinceStrap += added;
  }
  b.go(80);
  return b.build();
}

export { SILLY };
