// What the game remembers between visits: coins, medals, what is bought and worn, settings.
// It lives in localStorage; on Toki that is kept with the player's account automatically.
import { DEFAULT_LOOK, SHOP, PARTS, PART_SLOTS, cleanLook } from "../data/bikes.js";
import { ROUTES, FIRST_SIX, medalFor } from "../data/routes.js";
import { sillyForLevel, PARCELS } from "../data/parcels.js";
import { clamp } from "../util.js";

const KEY = "overloaded-save-v1";
const fresh = () => ({
  v: 1, coins: 0, xp: 0,
  routes: {},                      // id → { medal, count, cm, points }
  endless: { points: 0, cm: 0 },
  daily: { day: 0, points: 0, cm: 0, streak: 0, last: 0 },
  owned: { bike: ["city"], paint: ["red", "sky"], jersey: ["orange", "teal"], hat: ["helmet"], bell: ["ding"], part: [] },
  look: { ...DEFAULT_LOOK },
  parts: { tyres: "", straps: "", fork: "" },   // what is fitted to the bike (part ids, "" = nothing)
  first: 0,                        // the first ride: 0 not yet ridden, 1 delivered (or skipped by having ridden before)
  seen: {},                        // parcel id → how many delivered
  ach: {},                         // achievement id → true
  totals: { rides: 0, delivered: 0, cm: 0, dropped: 0, crashes: 0, ducks: 0, races: 0, wins: 0 },
  bestCm: 0,
  settings: { music: 0.6, sfx: 0.8, quality: "auto", lang: "", shake: true, lefty: false, saver: false },
  hints: {},
  last: { route: "oldtown" },
});

let data = fresh();
try {
  const raw = JSON.parse(localStorage.getItem(KEY) || "null");
  if (raw && typeof raw === "object") {
    const f = fresh();
    data = { ...f, ...raw, owned: { ...f.owned, ...raw.owned }, settings: { ...f.settings, ...raw.settings }, totals: { ...f.totals, ...raw.totals }, endless: { ...f.endless, ...raw.endless }, daily: { ...f.daily, ...raw.daily }, parts: { ...f.parts, ...raw.parts } };
    data.look = cleanLook(data.look);
    for (const k of PART_SLOTS) if (data.parts[k] && (PARTS[data.parts[k]]?.slot !== k || !data.owned.part.includes(data.parts[k]))) data.parts[k] = "";
    // couriers from before the first ride existed have done their first minute already
    if (!raw.first && data.totals.rides > 0) data.first = 1;
    if (data.daily.day > 1e6) data.daily = f.daily;   // days were written as 20261206 in test builds
  }
} catch { /* a broken save starts over */ }

let timer = 0;
// closing the tab right after a ride still keeps it
if (typeof window !== "undefined") window.addEventListener("pagehide", () => save.flush());
export const save = {
  get data() { return data; },
  write() { clearTimeout(timer); timer = setTimeout(save.flush, 150); },
  flush() { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* full or private */ } },
  reset() { data = fresh(); save.write(); },
};

// ---- courier level
export const xpForLevel = (n) => 150 * (n - 1) * n / 2;          // level 1 at 0, 2 at 150, 3 at 450 …
export function levelOf(xp = data.xp) { let n = 1; while (xpForLevel(n + 1) <= xp && n < 60) n++; return n; }
export function levelProgress(xp = data.xp) { const n = levelOf(xp), a = xpForLevel(n), b = xpForLevel(n + 1); return { level: n, part: clamp((xp - a) / (b - a), 0, 1), left: b - xp }; }
export const sillyNow = () => sillyForLevel(levelOf());
/** The parcels that unlock when going from one level to another. */
export const unlockedBetween = (a, b) => Object.values(PARCELS).filter((p) => p.silly && p.level > a && p.level <= b).map((p) => p.id);

// ---- routes
export const medalOf = (id) => data.routes[id]?.medal ?? 0;
/** Is a route open? x: its index in ROUTES or its id. */
export function routeOpen(x) {
  const r = typeof x === "number" ? ROUTES[x] : ROUTES.find((q) => q.id === x);
  return !!r && (!r.after || medalOf(r.after) >= 1);
}
/** Gold on the six routes of the first version (the crown and "Golden city"). */
export const allGold = () => FIRST_SIX.every((id) => medalOf(id) >= 3);
/** Gold on every route. */
export const allGold9 = () => ROUTES.every((r) => medalOf(r.id) >= 3);
/** The route the big "Ride!" button starts: one just opened and not ridden yet, else the last one. */
export function nextRoute() {
  const fresh = ROUTES.find((r) => routeOpen(r.id) && !data.routes[r.id] && r.after && medalOf(r.after) >= 1);
  const last = routeOpen(data.last.route) ? data.last.route : "oldtown";
  if (fresh && medalOf(last) >= 1) return fresh.id;
  return last;
}
/** The fitted parts, safe to use. */
export const partsNow = () => ({ ...data.parts });
export function fitPart(id) {
  const p = PARTS[id];
  if (!p || !owns("part", id)) return;
  data.parts[p.slot] = data.parts[p.slot] === id ? "" : id;
  save.write();
}

// ---- shop
/** Free things (how the courier looks, the first colours) belong to everyone. */
const free = (it) => !!it && it.price === 0 && !it.need;
export const owns = (kind, id) => free(SHOP[kind]?.[id]) || !!data.owned[kind]?.includes(id);
export function canGet(kind, id) {
  const it = SHOP[kind][id];
  if (it.need === "gold6") return allGold();
  return data.coins >= it.price;
}
export function buy(kind, id) {
  if (owns(kind, id)) return true;
  if (!canGet(kind, id)) return false;
  const it = SHOP[kind][id];
  if (!it.need) data.coins -= it.price;
  (data.owned[kind] ??= []).push(id);
  save.write();
  return true;
}
export function wear(kind, id) { if (!owns(kind, id) || !(kind in data.look)) return; data.look[kind] = id; save.write(); }

/**
 * Books a finished ride. Returns what changed, for the results screen:
 * { coins, xp, level0, level1, unlocked: [parcel ids], medal0, medal1, best (new record?), opened: route id or null }
 */
export function bookRide(kind, routeId, result, extra = {}) {
  const out = { coins: 0, xp: 0, level0: levelOf(), level1: 0, unlocked: [], medal0: 0, medal1: 0, best: false, opened: [] };
  const t = data.totals;
  t.rides++; t.delivered += result.count; t.dropped += result.stats.dropped; t.crashes += result.stats.crashes; t.ducks += result.stats.ducks;
  for (const it of result.delivered) data.seen[it.id] = (data.seen[it.id] || 0) + 1;
  if (result.cm > data.bestCm) data.bestCm = result.cm;
  t.cm += result.cm;
  out.xp = result.points;
  out.coins = Math.round(result.points / 5) + (extra.win ? 60 : 0);
  if (kind === "route") {
    const route = ROUTES.find((r) => r.id === routeId), was = data.routes[routeId] ?? { medal: 0, count: 0, cm: 0, points: 0 };
    const wasOpen = ROUTES.filter((r) => routeOpen(r.id)).map((r) => r.id);
    out.medal0 = was.medal; out.medal1 = Math.max(was.medal, medalFor(route, result.count));
    out.best = result.points > was.points;
    out.coins += [0, 30, 70, 150][out.medal1] - [0, 30, 70, 150][out.medal0];   // a bonus the first time each medal is won
    data.routes[routeId] = { medal: out.medal1, count: Math.max(was.count, result.count), cm: Math.max(was.cm, result.cm), points: Math.max(was.points, result.points) };
    out.opened = ROUTES.filter((r) => routeOpen(r.id) && !wasOpen.includes(r.id)).map((r) => r.id);
    data.last.route = routeId;
  } else if (kind === "endless") {
    out.best = result.points > data.endless.points;
    data.endless = { points: Math.max(data.endless.points, result.points), cm: Math.max(data.endless.cm, result.cm) };
  } else if (kind === "daily") {
    const d = data.daily;
    if (d.day !== extra.day) { d.streak = d.last === extra.day - 1 ? d.streak + 1 : 1; d.last = extra.day; d.day = extra.day; d.points = 0; d.cm = 0; out.coins += 40; }
    out.best = result.points > d.points;
    d.points = Math.max(d.points, result.points); d.cm = Math.max(d.cm, result.cm);
  } else if (kind === "race") { t.races++; if (extra.win) t.wins++; }
  else if (kind === "first") {
    // the first delivery: enough for level 2 and a first something in the garage
    if (!data.first && result.count > 0) { data.first = 1; out.coins += 100; out.xp = Math.max(out.xp, xpForLevel(2) - data.xp); out.firstTime = true; }
  }
  data.coins += out.coins; data.xp += out.xp;
  out.level1 = levelOf();
  out.unlocked = unlockedBetween(out.level0, out.level1);
  save.write();
  return out;
}
