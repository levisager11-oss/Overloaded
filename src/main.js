// Overloaded: the conductor. It owns the picture loop and decides what is on screen:
// the menu with the courier waiting at the start line, a ride, or the results.
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/barlow-semi-condensed/latin-500.css";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import "./ui/ui.css";
import { Vector3 } from "three";
import { createEngine, createMaterials } from "./render/engine.js";
import { createWorld } from "./render/world.js";
import { createRider } from "./render/rider.js";
import { createStackView } from "./render/rideView.js";
import { createSession } from "./game/session.js";
import { ROUTES, THEMES, routeById, routeTrack, dailyPlan, dailyTrack, endlessTrack, firstTrack, FIRST_STEPS } from "./data/routes.js";
import { PARCELS, PARCEL_IDS, SILLY, homeParcels } from "./data/parcels.js";
import { BIKE_IDS, PARTS, packLook } from "./data/bikes.js";
import { worldAt } from "./sim/track.js";
import { finish as finishRun } from "./sim/run.js";
import { placeBike } from "./sim/bike.js";
import { addParcel, recompute } from "./sim/stack.js";
import { save, bookRide, sillyNow, allGold, allGold9, medalOf, routeOpen, nextRoute, partsNow, levelOf } from "./game/save.js";
import { toki } from "./game/toki.js";
import { audio } from "./game/audio.js";
import { input } from "./game/input.js";
import { initLang, t, achName, achText, ACH } from "./game/i18n.js";
import { createScreens } from "./ui/screens.js";
import { createHud } from "./ui/hud.js";
import { makeThumbs, startThumbs } from "./ui/thumbs.js";
import { el, ICON, wait } from "./ui/dom.js";
import { createNet } from "./net/client.js";
import { LEVELS, pickQuality, targetFps, createPacer } from "./game/pace.js";
import { clamp, damp, hashStr } from "./util.js";

const canvas = document.getElementById("c"), ui = document.getElementById("ui"), fx = document.getElementById("fx");
// surprise parcels in rides that are the same for everyone (races, the daily route): the ones every
// version of the game knows; a newer district adds its own parcels (see home in data/parcels.js)
const SHARED_SILLY = SILLY.filter((id) => PARCELS[id].level <= 15);
const params = new URLSearchParams(location.search);
const DEV = import.meta.env.DEV;
const TURBO = DEV ? Number(params.get("turbo") || 1) : 1;   // development: several steps per picture, for slow test machines
// Recording mode for promo videos (?record=1, see record.js): the autopilot rides, nothing else changes for players.
const REC = params.get("record") === "1";
let recHook = null;
initLang();
/** A stats moment for Toki (each counted once per player and day; names listed in README.md). */
const statSent = new Set();
function stat(name) { if (statSent.has(name) || REC) return; statSent.add(name); toki.event(name); }
/** The routes that have their own high-score list on Toki (the newer ones count towards "city"). */
const FIRST_LISTS = new Set(["oldtown", "market", "park", "harbour", "hills", "night"]);

// ------------------------------------------------------------------ picture quality
// the fonts are fetched while the city is built (they are needed for the title, not before)
const fontsReady = Promise.all(['1em "Bagel Fat One"', ...["500", "600", "700"].map((w) => `${w} 1em "Barlow Semi Condensed"`)].map((f) => document.fonts?.load(f))).catch(() => {});
function guessQuality() {
  const phone = matchMedia("(pointer: coarse)").matches, mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (phone) return mem <= 3 || cores <= 4 ? "low" : "medium";
  return cores <= 4 ? "medium" : "high";
}
const forcedQ = LEVELS.includes(params.get("q")) ? params.get("q") : null;
/** The quality to draw at: battery saver always draws the cheapest and keeps the player's choice for later. */
function wantedQuality() {
  const s = save.data.settings;
  return pickQuality({ forced: forcedQ, saver: !!s.saver, setting: s.quality, autoQ: s.autoQ, guess: s.quality === "auto" && !LEVELS.includes(s.autoQ) ? guessQuality() : "medium" });
}

const eng = createEngine(canvas, wantedQuality());
const mats = createMaterials();
// the parcel pictures wait while a ride is on (finishThumbs makes the rest if the results need them)
makeThumbs(mats, () => G.scene !== "ride" || G.shown || G.paused);

// ------------------------------------------------------------------ state
const G = {
  scene: "boot",            // "menu" | "ride"
  world: null, worldKey: "", track: null, building: false,
  ses: null, ctx: null, paused: false, countT: 0, countN: 0, done: 0, shown: false, theme: "",
  screen: { name: "", props: {} },
  busy: false, next: null,
  race: null,               // { others: Map(id → { n, name }), ends, results, sendT, bumpT: Map }
  frames: 0, frameT: 0,
};
const menu = { rider: null, sv: null, fake: null, look: null, t: 0, focus: "title", dist: 8, up: 2.4, lookY: 2, sx: 0, sy: 0, ang: 0.4, joy: 0, P: {} };

// ------------------------------------------------------------------ the world
/** Pieces of the district (40 m each) built before the title shows; the rest follow in the background. */
const MENU_CHUNKS = 5;   // the menu camera sees at most pieces 0 to 4 (night, landscape); it used to wait for 6
function setWorld(key, makeTrack, lazy = false) {
  if (G.worldKey === key && G.world) return;
  dropWorld();
  G.track = makeTrack();
  setTheme(THEMES[G.track.theme[0]] ?? "oldtown");   // smoke and sea take their colours from the light
  G.world = createWorld({ eng, mats, track: G.track, seed: hashStr(key.split("#")[0]) % 9973 + 1, lazy });
  eng.scene.add(G.world.group);
  G.worldKey = key;
}
function dropWorld() {
  if (!G.world) return;
  eng.scene.remove(G.world.group);
  G.world.dispose();
  G.world = null; G.worldKey = ""; G.track = null;
}
/** Builds what is still missing, a few milliseconds per picture, so the loading bar can move. */
async function buildWorld(upTo = 1, onStep) {
  const w = G.world;
  while (G.world === w && w.progress() < upTo) {
    const t0 = performance.now();
    let more = true;
    while (more && performance.now() - t0 < 14 && w.progress() < upTo) more = w.buildNext();
    onStep?.(w.progress());
    if (!more) break;
    await new Promise((r) => requestAnimationFrame(r));
  }
}
const lookAtS = (s) => THEMES[G.track.theme[clamp(Math.floor(s / G.track.ds), 0, G.track.n - 1)]] ?? "oldtown";
function setTheme(name) {
  if (name === G.theme) return;
  G.theme = name; eng.setLook(name);
  audio.weather(name === "docks" ? 1 : 0, name === "beach" ? 1 : name === "docks" || name === "harbour" ? 0.45 : 0);
}

// ------------------------------------------------------------------ transitions
let wipeNode = null;
async function wipeIn() {
  wipeNode?.remove();
  wipeNode = el(".wipe.in");
  fx.append(wipeNode);
  audio.whoosh();
  await wait(350);
}
async function wipeOut() {
  const n = wipeNode; wipeNode = null;
  if (!n) return;
  n.className = "wipe out";
  await wait(410);
  n.remove();
}

// ------------------------------------------------------------------ screens
const app = {};
const { S, refreshCoins } = createScreens(app);
const hud = createHud(app);
const MENU_SCREENS = new Set(["title", "routes", "endless", "daily", "garage", "wardrobe", "book", "settings", "online"]);

/** Screens that place the menu's camera themselves. */
const OWN_FOCUS = new Set(["garage", "wardrobe", "routes"]);
function nav(name, props = {}, still = false) {
  G.screen = { name, props };
  ui.textContent = "";
  if (!name) return;
  const page = S[name](props);
  if (still) page.classList.add("still");
  ui.append(page);
  if (G.scene === "menu" && !OWN_FOCUS.has(name)) menu.focus = name === "title" ? "title" : "back";
}
app.nav = (name, props, still) => {
  if (G.busy) return;
  if (name === "online" && app.net.room && G.scene === "menu") menuRoute(app.net.room.route);
  nav(name, props, still);
};

// ------------------------------------------------------------------ the menu scene
const MENU_S = 24;
const SHOW_STACK = ["crate", "box_m", "tank", "pizza", "box_s", "cake"];
function menuRider(look, parts = partsNow()) {
  if (menu.rider) { eng.scene.remove(menu.rider.root); menu.rider.dispose(); }
  menu.look = { ...look };
  menu.rider = createRider(look, mats, { shadows: eng.quality.shadows, parts });
  eng.scene.add(menu.rider.root);
  menu.sv = createStackView(menu.rider.stackRoot, mats, eng.quality.shadows);
  // what the courier carries on the title: boxes first, then the oddest things already delivered
  const seen = PARCEL_IDS.filter((id) => PARCELS[id].silly && save.data.seen[id] && id !== "balloons").slice(-3);
  const ids = seen.length >= 2 ? ["crate", "box_m", ...seen, "box_s"] : SHOW_STACK;
  let H = 0;
  const items = ids.map((id) => { H += PARCELS[id].h; return { id, cond: 1, slosh: 0 }; });
  menu.fake = { items, roll: 0, pitch: 0, flex: 0, H };
}
function hideMenuRider() {
  if (!menu.rider) return;
  eng.scene.remove(menu.rider.root); menu.rider.dispose(); menu.rider = null; menu.sv = null;
}
function enterMenu() {
  G.scene = "menu";
  let id = save.data.last.route;
  if (app.net.room) id = app.net.room.route;
  else if (!routeOpen(ROUTES.findIndex((r) => r.id === id))) id = "oldtown";
  setWorld(`route:${id}`, () => routeTrack(id));
  setTheme(lookAtS(MENU_S));
  menuRider(save.data.look);
  menu.focus = "title"; menu.t = 0;
  audio.music("menu");
  backgroundBuild();
}
/** While the menu is open the rest of the district is built quietly, so "Ride!" starts at once:
 *  a few milliseconds at a time (a piece may take several pictures), so the menu never stalls. */
async function backgroundBuild() {
  if (G.building) return;
  G.building = true;
  const w = G.world;
  await buildWorld(Math.min(1, MENU_CHUNKS / w.chunks.length));
  if (G.world === w) menuSeen();
  while (G.scene === "menu" && G.world === w && w.progress() < 1) {
    await wait(60);
    if (G.scene !== "menu" || G.world !== w || G.busy) break;
    w.buildSome(6);
  }
  G.building = false;
  if (G.scene === "menu" && G.world !== w && G.world) backgroundBuild();
}
let routeTimer = 0, onSeen = null;
/** Tells the routes screen that the district it asked for stands (its photo can go). */
function menuSeen() { const f = onSeen; onSeen = null; if (f) requestAnimationFrame(() => requestAnimationFrame(f)); }
/** Moves the menu to another district. seen(): called once it can be looked at. id null: stay where we are. */
function menuRoute(id, seen) {
  clearTimeout(routeTimer); onSeen = null;
  if (G.scene !== "menu" || !id) return;
  onSeen = seen;
  if (G.worldKey === `route:${id}`) { if (G.world.progress() >= Math.min(1, MENU_CHUNKS / G.world.chunks.length)) menuSeen(); return; }
  routeTimer = setTimeout(() => {
    if (G.scene !== "menu" || G.busy) return;
    setWorld(`route:${id}`, () => routeTrack(id));
    setTheme(lookAtS(MENU_S));
    G.world.buildNext(); G.world.buildNext();
    backgroundBuild();
  }, 380);
}
// Where the camera stands for each screen. fov (landscape, portrait) is 46 and 62 unless a screen says otherwise.
const FOCUS = {
  //        distance (landscape, portrait), height, look height, picture shift x / y (landscape), (portrait)
  title:  { d: [7.4, 10.6], up: 1.7, ly: 2.05, sh: [-0.09, 0.13], shP: [0, 0.03], a: 0.42, sway: 0.2, cards: true },
  back:   { d: [9.5, 12], up: 2.8, ly: 2.2, sh: [0, 0], shP: [0, 0.24], a: 0.2, sway: 0.3 },
  routes: { d: [10.5, 13], up: 2.2, ly: 3.1, sh: [-0.12, 0.1], shP: [0, 0.12], a: 0.36, sway: 0.16, cards: true },
  garage: { d: [6.4, 9.4], up: 1.5, ly: 1.25, sh: [0.2, 0.02], shP: [0, 0.23], a: 0.85, sway: 0.22 },
  body:   { d: [4.1, 6.2], up: 1.75, ly: 1.42, sh: [0.2, 0], shP: [0, 0.23], a: 0.5, sway: 0.2 },
  face:   { d: [2.5, 3.7], up: 1.86, ly: 1.74, sh: [0.2, 0], shP: [0, 0.22], a: 0.42, sway: 0.16 },
};
function menuFrame(dt) {
  const m = menu, f = FOCUS[m.focus] ?? FOCUS.title, pt = eng.portrait ? 1 : 0;
  if (!m.rider || !G.track) return;
  m.t += dt;
  worldAt(G.track, MENU_S, 0, m.P);
  const P = m.P;
  m.rider.pose({ x: P.x, y: P.y, z: P.z, h: P.h, lean: Math.sin(m.t * 0.9) * 0.02, steer: Math.sin(m.t * 0.6) * 0.25, pedal: Math.sin(m.t * 1.4) * 0.5, wheel: 0, duck: 0, v: 0, down: 0, fallSide: 1, joy: m.joy, cheer: m.joy > 0.8 && m.focus !== "face" ? 1 : 0, gaze: 0 }, dt);
  m.joy = Math.max(m.focus === "title" ? 0.25 : 0, m.joy - dt * 0.42);
  m.fake.roll = Math.sin(m.t * 1.25) * 0.085 + Math.sin(m.t * 0.53) * 0.04;
  m.fake.pitch = Math.sin(m.t * 0.8 + 1) * 0.035;
  m.fake.flex = Math.sin(m.t * 2.1) * 0.05;
  m.sv.sync(m.fake, dt);
  const k = 1 - Math.exp(-3.2 * dt);
  m.dist += (f.d[pt] - m.dist) * k; m.up += (f.up - m.up) * k; m.lookY += (f.ly - m.lookY) * k;
  const sh = pt ? f.shP : f.sh;
  // the cards at the bottom take a larger part of a tablet held upright than of a phone
  const lift = pt && f.cards ? clamp((eng.w / eng.h - 0.5) * 4, 0, 1) * 0.13 : 0;
  m.sx += (sh[0] - lift - m.sx) * k; m.sy += (sh[1] + lift - m.sy) * k;
  const want = f.a + Math.sin(m.t * 0.13) * f.sway;
  m.ang += (want - m.ang) * k;
  const a = P.h + m.ang;
  eng.camera.position.set(P.x + Math.sin(a) * m.dist, P.y + m.up, P.z + Math.cos(a) * m.dist);
  eng.camera.lookAt(P.x, P.y + m.lookY, P.z);
  const fov = pt ? 62 : 46;
  if (eng.camera.fov !== fov) { eng.camera.fov = fov; eng.camera.updateProjectionMatrix(); }
  if (Math.abs(m.sx) > 0.002 || Math.abs(m.sy) > 0.002) eng.camera.setViewOffset(eng.w, eng.h, m.sx * eng.w, m.sy * eng.h, eng.w, eng.h);
  else if (eng.camera.view?.enabled) eng.camera.clearViewOffset();
  G.world?.update(MENU_S, eng.camera.position);
  eng.follow(P.x, P.y, P.z);
}
app.menuLook = (look, parts) => { if (G.scene === "menu") menuRider(look, parts); };
app.menuFocus = (f) => { menu.focus = f; };
app.menuRoute = (id, seen) => menuRoute(id, seen);
/** The courier is pleased (something new to wear): a grin, from 0.8 up a fist in the air as well. */
app.menuJoy = (k) => { menu.joy = Math.max(menu.joy, k); };

// ------------------------------------------------------------------ a ride
const GRID = [[-1.2, 6], [1.2, 6], [-3.4, 6], [3.4, 6], [-1.2, 2.6], [1.2, 2.6], [-3.4, 2.6], [3.4, 2.6]];
async function ride(ctx) {
  // a second tap while a screen changes is ignored; a race that starts meanwhile waits its turn
  if (G.busy) { if (ctx.kind === "race") G.next = ctx; return; }
  G.busy = true;
  audio.unlock();
  clearTimeout(routeTimer);
  await wipeIn();
  nav("");
  hud.hide();
  endSession();
  hideMenuRider();
  eng.camera.clearViewOffset();

  let key, lazy = false, time = 150, mode = "route", seed = (Math.random() * 2 ** 31) | 0, silly = sillyNow(), plan = null, medals = null, startD = 0, startS = 4, make, home = ctx.routeId;
  if (ctx.kind === "first") {
    key = "first"; make = firstTrack; time = 600; silly = []; home = null;
  } else if (ctx.kind === "daily") {
    plan = dailyPlan(); key = `daily:${plan.route}#${plan.day}`; make = () => dailyTrack(plan);
    time = routeById(plan.route).time; seed = plan.seed; silly = SHARED_SILLY; home = plan.route;
  } else if (ctx.kind === "endless") {
    key = `endless:${seed}`; make = () => endlessTrack(seed); lazy = true; time = 60; mode = "endless";
  } else {
    const r = routeById(ctx.routeId);
    key = `route:${r.id}`; make = () => routeTrack(r.id); time = r.time;
    if (ctx.kind === "race") { mode = "race"; seed = ctx.seed; silly = SHARED_SILLY; [startD, startS] = GRID[ctx.slot % GRID.length]; }
    else { medals = r.medals; stat(`district-${r.id}`); }
  }
  if (ctx.kind === "first") stat("first-ride-start");
  setWorld(key, make, lazy);
  if (G.world.progress() < 1) {
    const page = S.loading();
    fx.append(page);
    const bar = page.querySelector("#loadbar");
    await buildWorld(1, (p) => { bar.style.width = `${Math.round(p * 100)}%`; });
    page.remove();
  }
  setTheme(lookAtS(startS));
  G.ctx = { ...ctx, plan, medals, seed };
  G.ses = createSession({ eng, mats, world: G.world, track: G.track, mode, kind: ctx.kind, seed, time, silly, look: save.data.look, parts: partsNow(), startD, startS, onEvent: onRideEvent,
    gentle: ctx.kind === "first", home: home && homeParcels(home).length ? home : null });
  G.coach = ctx.kind === "first" ? { step: -1, sent: {} } : null;
  if (ctx.kind === "race") G.race = { others: new Map(), ends: 0, results: null, sendT: 0, bumpT: new Map(), startAt: (ctx.at ?? performance.now()) + (ctx.wait ?? 4000), waitT: 0 };
  else G.race = null;
  hud.show({ medals, kind: ctx.kind });
  hud.update(G.ses.view());
  G.scene = "ride"; G.paused = false; G.done = 0; G.shown = false; G.countN = 4; G.countT = 3.3; G.frames = 0; G.frameT = 0;
  audio.music(G.theme === "night" ? "night" : ["beach", "docks", "site"].includes(home) ? "districts" : "ride");
  audio.duckMusic(false);
  input.reset();
  const hints = save.data.hints;
  if (ctx.kind !== "first" && (hints.controls || 0) < 2) { hints.controls = (hints.controls || 0) + 1; save.write(); hud.hint(t(matchMedia("(pointer: coarse)").matches ? "hint.touch" : "hint.keys"), 6000); }
  frame.last = performance.now();
  await wipeOut();
  G.busy = false;
  if (G.next) { const n = G.next; G.next = null; ride(n); }
}
function endSession() {
  if (!G.ses) return;
  G.ses.dispose();
  G.ses = null;
}

function onRideEvent(e) {
  recHook?.(e);
  const hints = save.data.hints, ctx = G.ctx;
  switch (e.t) {
    case "pick":
      if (e.silly) hud.toast(t(`p.${e.id}`), "good");
      if (ctx.medals) { const k = ctx.medals.indexOf(e.n); if (k >= 0 && medalOf(ctx.routeId) <= k) { hud.toast(`${t(`res.medal${k + 1}`)}!`, "good big"); audio.medal(k + 1); } }
      if (e.n === 3 && !hints.steer && ctx.kind !== "first") { hints.steer = 1; save.write(); hud.hint(t("hint.steer")); }
      if (ctx.kind === "first" && e.n === 2) stat("first-ride-steer");
      break;
    case "strap": hud.toast(t("hud.strap"), "good"); break;
    case "splash": hud.toast(t("hud.splash"), ""); break;
    case "ducked": hud.toast(t("hud.ducked"), "good"); break;
    case "lost":
      hud.toast(e.n === 1 ? t("hud.lost1") : t("hud.lost", { n: e.n }), "bad");
      if (e.why === "tip" && !hints.brake && ctx.kind !== "first") { hints.brake = 1; save.write(); hud.hint(t("hint.brake")); }
      break;
    case "crash": hud.toast(t("hud.crash"), "bad big"); break;
    case "bank": hud.toast(t("hud.bank", { p: e.points }), "good big"); break;
    case "bumped": hud.toast(t("hud.bumped"), "bad"); break;
    case "finish": if (e.why === "time") hud.toast(t("hud.time"), "bad big"); break;
  }
}

function rideFrame(dt, now) {
  const ses = G.ses, race = G.race;
  if (input.take("pause")) { if (G.paused) app.pause(false); else app.pause(true); }
  const frozen = G.paused && !race;
  if (frozen) return;
  // the countdown
  let counting = G.countN > 0;
  if (counting) {
    G.countT = race ? (race.startAt - now) / 1000 : G.countT - dt;
    const n = Math.ceil(G.countT);
    if (n < G.countN) {
      G.countN = n;
      if (n > 0 && n <= 3) { hud.count(String(n)); audio.count(false); }
      else if (n <= 0) { hud.count(t("hud.go")); audio.count(true); ses.go(); counting = false; setTimeout(() => hud.count(""), 850); }
    }
  }
  // paused in a race the world goes on: the courier brakes and waits
  const inp = G.done ? { steer: 0, brake: false, duck: false } : G.paused ? { steer: 0, brake: true, duck: false } : (DEV && params.has("bot")) || REC ? bot(ses) : input.read(dt);
  if (input.take("bell")) ses.bell();
  ses.update(dt, inp, counting);
  const v = ses.view();
  if (race) raceFrame(dt, now, v);
  hud.update(v);
  setTheme(lookAtS(ses.run.bike.s));
  if (G.coach) coachFrame(ses);
  else if (v.gate?.duck && v.gate.dist < 34 && !save.data.hints.duck) { save.data.hints.duck = 1; save.write(); hud.hint(t("hint.duck")); }
  // the end of the ride
  if (ses.run.result && !G.done) {
    G.done = 0.001;
    if (race) app.net.finish({ count: ses.run.result.count, cm: ses.run.result.cm, points: ses.run.result.points, time: Math.round(ses.run.result.time * 10) / 10 });
  }
  if (G.done) {
    G.done += dt;
    const delay = ses.run.result.why === "delivered" ? 3 : 1.8;   // time for the finish to be seen
    if (!G.shown && G.done > delay && (!race || race.results || !app.net.on || G.done > 45)) showResults();
  }
  // "auto" picture quality steps down when the phone can't keep up
  // (not with battery saver: that draws the cheapest anyway, and the player's own setting is kept)
  if (!counting && !G.done && !G.paused && !forcedQ && save.data.settings.quality === "auto" && !save.data.settings.saver) {
    G.frames++; G.frameT += dt;
    if (G.frameT > 4) {
      const avg = G.frameT / G.frames, i = LEVELS.indexOf(eng.quality.name);
      G.frames = 0; G.frameT = 0;
      if (avg > 0.031 && i > 0) { save.data.settings.autoQ = LEVELS[i - 1]; save.write(); eng.setQuality(LEVELS[i - 1]); }
    }
  }
}

// The first ride: a card at the top says what to do next, step by step, as the courier gets there.
const COACH = [["steer", 0], ["lean", FIRST_STEPS.lean], ["duck", FIRST_STEPS.duck], ["brake", FIRST_STEPS.brake], ["home", FIRST_STEPS.home]];
function coachFrame(ses) {
  const c = G.coach, s = ses.run.bike.s, touch = matchMedia("(pointer: coarse)").matches || !document.getElementById("touch").classList.contains("hide");
  let step = 0;
  for (let i = 0; i < COACH.length; i++) if (s >= COACH[i][1]) step = i;
  if (ses.run.result) { if (c.step !== 9) { c.step = 9; hud.coach(null); } return; }
  if (step !== c.step) {
    if (step === 3 && !c.sent.duck) { c.sent.duck = 1; stat("first-ride-duck"); }
    if (step === 4 && !c.sent.brake) { c.sent.brake = 1; stat("first-ride-brake"); }
    c.step = step;
    const name = COACH[step][0], key = name === "steer" || name === "duck" || name === "brake" ? `coach.${name}.${touch ? "touch" : "keys"}` : `coach.${name}`;
    hud.coach(t(key), step, COACH.length);
  }
}

// A simple autopilot for trying things out (only in development, with ?bot) and for recording mode.
let botD = 0;
function bot(ses) {
  const b = ses.run.bike, v = ses.view();
  let td = 0;
  for (const p of ses.run.picks) if (!p.got && p.s > b.s + 3) { td = p.s - b.s < 45 ? p.d : 0; break; }
  for (const o of ses.run.obsts) if (o.s > b.s && o.s - b.s < 22 && Math.abs(o.d - td) < 1.6) td = o.d > 0 ? o.d - 2.4 : o.d + 2.4;
  const rate = (b.d - botD) * 60; botD = b.d;
  return { steer: clamp((td - b.d) * 0.3 - rate * 0.22, -1, 1), brake: false, duck: !!(v.gate && v.gate.duck && v.gate.dist < 16) };
}

// ------------------------------------------------------------------ results, scores, achievements
function showResults() {
  const ses = G.ses, ctx = G.ctx, r = ses.run.result;
  G.shown = true;
  let extra = {}, ranks = null;
  if (ctx.kind === "daily") extra = { day: ctx.plan.day };
  if (ctx.kind === "race") {
    const me = app.net.room?.me, list = G.race?.results;
    if (list && list.length) {
      ranks = list.map((p) => ({ name: p.name, count: p.count, cm: p.cm, done: p.done, me: p.id === me }));
      extra = { win: list.length > 1 && list[0].id === me && list[0].done && list[0].count > 0 };
    }
  }
  const b = bookRide(ctx.kind, ctx.routeId, r, extra);
  if (ctx.kind !== "first") toki.score(r.cm);              // the main list: the tallest stack delivered, in centimetres
  if (ctx.kind === "route") {
    if (FIRST_LISTS.has(ctx.routeId)) toki.score(r.points, ctx.routeId);
    toki.score(ROUTES.reduce((sum, x) => sum + (save.data.routes[x.id]?.points || 0), 0), "city");   // every route's best, added up
    if (b.medal1 > 0 && b.medal0 === 0) stat("medal-won");
  } else if (ctx.kind === "endless") { toki.score(r.points, "endless"); stat("endless-played"); }
  else if (ctx.kind === "daily") { toki.score(r.points, "daily"); stat("daily-played"); }
  else if (ctx.kind === "first" && r.count > 0) stat("first-ride-done");
  hud.hide();
  nav("results", { r, b, ctx: { ...ctx, ranks } });
  checkAch(r, ctx, extra);
}
function checkAch(r, ctx, extra) {
  const d = save.data, got = [];
  const give = (id, ok) => { if (ok && !d.ach[id] && ACH[id]) { d.ach[id] = true; got.push(id); } };
  give("first", d.totals.delivered >= 1);
  give("gold", ROUTES.some((x) => medalOf(x.id) >= 3));
  give("gold6", allGold());
  give("gold9", allGold9());
  for (const id of ["docks", "site", "beach"]) give(id, medalOf(id) >= 1);
  give("tuned", Object.values(d.parts).some(Boolean));
  give("workshop", Object.keys(PARTS).every((id) => d.owned.part.includes(id)));
  give("level20", levelOf() >= 20);
  give("week", d.daily.streak >= 7);
  give("daily3", d.daily.streak >= 3);
  give("collector", PARCEL_IDS.every((id) => d.seen[id]));
  give("fleet", BIKE_IDS.every((id) => d.owned.bike.includes(id)));
  if (r) {
    const one = r.mode === "endless" ? r.stats.bestBank : r.count;   // parcels handed over at once
    give("five", one >= 5); give("ten", one >= 10); give("fifteen", one >= 15);
    give("clean", r.mode === "route" && ctx?.kind !== "first" && r.why === "delivered" && r.count >= 5 && r.stats.dropped === 0);
    give("limbo", r.stats.ducks >= 5 && one >= 6);
    give("cat", r.delivered.some((it) => it.id === "cat"));
    give("cake", r.delivered.some((it) => it.id === "cake" && it.cond >= 0.95));
    give("tall4", r.cm >= 400);
    give("shift", r.mode === "endless" && r.stats.deliveries >= 6);
    give("winner", ctx?.kind === "race" && !!extra?.win);
    const home = r.why === "delivered" && r.count > 0 && r.mode !== "endless";
    give("puddles", home && r.stats.puddles >= 8);
    give("airmail", home && r.stats.cleanJumps >= 4);
    give("lobster", r.delivered.some((it) => it.id === "lobster"));
    give("surf", r.delivered.some((it) => it.id === "surfboard"));
    give("overtime", r.mode === "endless" && r.time >= 300);
  }
  if (!got.length) return;
  save.write();
  for (const id of got) { toki.achievement(id); achQueue.push(id); }
  nextAch();
}
const achQueue = [];
let achBusy = false;
async function nextAch() {
  if (achBusy) return;
  achBusy = true;
  while (achQueue.length) {
    const id = achQueue.shift();
    const node = el(".ach", null, el(".cup", { html: ICON.cup }), el("div", null, el("small", null, t("ach.got")), el("b", null, achName(id)), el("small", null, achText(id))));
    fx.append(node);
    audio.level();
    await wait(4000);
    node.remove();
  }
  achBusy = false;
}

// ------------------------------------------------------------------ what the screens ask for
app.ride = (ctx) => ride(ctx);
/** The big "Ride!" on the title: the first ride for a new courier, else the next route. */
app.quick = () => (save.data.first ? ride({ kind: "route", routeId: nextRoute() }) : ride({ kind: "first" }));
app.nextRoute = () => nextRoute();
app.rideAgain = () => {
  if (G.ctx?.kind === "race") return backToRoom();
  ride({ kind: G.ctx.kind, routeId: G.ctx.routeId });
};
app.restart = () => { if (G.ctx?.kind !== "race") ride({ kind: G.ctx.kind, routeId: G.ctx.routeId }); };
app.statEvent = (name) => stat(name);
app.isRace = () => G.scene === "ride" && G.ctx?.kind === "race";
async function toMenu(screen = "title", props) {
  if (G.busy) return;
  G.busy = true;
  await wipeIn();
  nav("");
  hud.hide();
  endSession();
  G.race = null; G.paused = false; G.next = null; G.coach = null;
  audio.duckMusic(false);
  enterMenu();
  nav(screen, props);
  menuFrame(0.016);
  await wipeOut();
  G.busy = false;
  if (G.next) { const n = G.next; G.next = null; ride(n); }
}
app.toMenu = () => { if (app.net.room) app.net.leave(); toMenu("title"); };
app.quit = () => app.toMenu();
function backToRoom() { if (app.net.room) { app.net.lobby(); toMenu("online"); } else toMenu("title"); }
app.pause = (on) => {
  if (G.scene !== "ride" || G.done || G.busy) return;
  G.paused = on;
  audio.duckMusic(on);
  if (on) { audio.ride(0, 0, 0, false); nav("pause"); }
  else { nav(""); input.reset(); frame.last = performance.now(); }
};
app.daily = () => dailyPlan();
app.applyQuality = () => {
  const q = wantedQuality();
  if (q !== eng.quality.name) eng.setQuality(q);
  redraw = true;
};
app.reload = () => { setTimeout(() => location.reload(), 250); };
app.checkAch = () => checkAch(null, null, null);
let tokiName = "";
app.playerName = () => tokiName || save.data.name || (save.data.name = `${t("net.name")} ${10 + Math.floor(Math.random() * 90)}`);
app.setName = (v) => { v = String(v || "").trim().slice(0, 14); if (v && v !== tokiName) { save.data.name = v; save.write(); } };

// ------------------------------------------------------------------ racing friends
const net = createNet({
  hello: () => ({ name: app.playerName(), look: packLook(save.data.look) }),
  onRoom(room, err) {
    if (room) {
      toki.room(room.code);
      if (roomSeen !== room.code) { roomSeen = room.code; stat(room.host === room.me && room.players.length <= 1 ? "room-opened" : "room-joined"); }
      if (G.scene === "menu" && !G.busy) {
        if (G.screen.name === "online") nav("online", {}, true);
        menuRoute(room.route);
      }
    } else {
      toki.room(null);
      if (G.scene === "menu" && G.screen.name === "online") nav("online", { error: err || "lost" }, true);
      else if (G.scene === "ride" && G.race && !G.shown) hud.toast(t("net.lost"), "bad big");
    }
  },
  onStart(m) {
    const room = net.room, slot = room ? Math.max(0, room.players.findIndex((p) => p.id === room.me)) : 0;
    // everyone counts down from the moment the start reached them, however long their city takes to build
    ride({ kind: "race", routeId: m.route, seed: m.seed, wait: m.wait, slot, at: performance.now() });
  },
  onState(id, s) {
    if (G.scene !== "ride" || !G.race || !G.ses || id === net.room?.me) return;
    let o = G.race.others.get(id);
    if (!o) { const p = net.room?.players.find((x) => x.id === id); o = { name: p?.name ?? "?", look: p?.look, n: 0, done: false }; G.race.others.set(id, o); }
    o.n = s.items?.length ?? 0; o.done = !!s.fin;
    G.ses.remote(id, { x: +s.x || 0, y: +s.y || 0, z: +s.z || 0, h: +s.h || 0, lean: +s.lean || 0, duck: +s.duck || 0, v: +s.v || 0, roll: +s.roll || 0, pitch: +s.pitch || 0, down: !!s.down, items: Array.isArray(s.items) ? s.items.slice(0, 40) : [], look: o.look });
  },
  onFirst(m) {
    if (!G.race || G.scene !== "ride") return;
    G.race.ends = performance.now() + (m.left ?? 30) * 1000;
    const p = net.room?.players.find((x) => x.id === m.id);
    if (m.id !== net.room?.me) hud.hint(t("net.finish", { name: p?.name ?? "?", s: Math.round(m.left ?? 30) }), 5000);
    document.querySelector("#hud .clock")?.classList.remove("hide");
  },
  onResults(list) { if (G.race) G.race.results = list; },
  onLeave() { toki.room(null); roomSeen = ""; },
  onGone(id) { G.ses?.dropRemote(id); G.race?.others.get(id)?.tag?.remove(); G.race?.others.delete(id); },
});
app.net = net;
let roomSeen = "";
const _tag = new Vector3();
function raceFrame(dt, now, v) {
  const ses = G.ses, race = G.race, b = ses.run.bike, st = ses.run.stack;
  // tell the others where this courier is, 15 times a second
  race.sendT -= dt;
  if (race.sendT <= 0 && net.on) {
    race.sendT = 1 / 15;
    const r2 = (x) => Math.round(x * 100) / 100;
    net.state({ t: "s", x: r2(ses.pose.x), y: r2(ses.pose.y), z: r2(ses.pose.z), h: r2(ses.pose.h), lean: r2(b.lean), duck: r2(st.duck), v: r2(b.v), roll: r2(st.roll), pitch: r2(st.pitch), down: b.down > 0 ? 1 : 0, fin: ses.run.result ? 1 : 0, items: st.items.map((it) => it.id) });
  }
  // couriers that touch knock each other's towers
  if (ses.run.state === "riding" && ses.run.time > 2.5) {
    const sn = Math.sin(b.h), cs = Math.cos(b.h);
    for (const [id, r] of ses.remotes) {
      const dx = r.x - ses.pose.x, dz = r.z - ses.pose.z, d2 = dx * dx + dz * dz;
      const last = race.bumpT.get(id) ?? 0;
      if (d2 < 0.95 * 0.95 && now - last > 1300 && !r.to.down && b.down <= 0) {
        race.bumpT.set(id, now);
        const right = -cs * dx + sn * dz;              // where the other one is: + on the right
        const ahead = sn * dx + cs * dz;
        ses.shove(right > 0 ? -1 : 1, ahead > 0.25 ? 1.15 : 0.9);
      }
    }
  }
  // a name over every other courier
  for (const [id, r] of ses.remotes) {
    const o = race.others.get(id);
    if (!o) continue;
    o.tag ??= document.getElementById("hud").appendChild(el(".nametag", null, o.name));
    _tag.set(r.x, (r.to.y || 0) + 2.6 + r.fake.H, r.z).project(eng.camera);
    const far = _tag.z > 1 || Math.abs(_tag.x) > 1.1 || Math.abs(_tag.y) > 1.1;
    o.tag.style.display = far ? "none" : "";
    if (!far) o.tag.style.transform = `translate(${((_tag.x * 0.5 + 0.5) * eng.w).toFixed(1)}px, ${((0.5 - _tag.y * 0.5) * eng.h).toFixed(1)}px) translate(-50%, -100%)`;
  }
  // the clock that starts when the first one is home
  if (race.ends) {
    ses.run.clock = Math.max(0, (race.ends - now) / 1000);
    if (ses.run.clock <= 0 && !ses.run.result) finishRun(ses.run, "time");
  }
  race.waitT -= dt;
  if (race.waitT <= 0) {
    race.waitT = 0.4;
    const list = [{ name: app.playerName(), count: v.count, me: true }];
    for (const o of race.others.values()) list.push({ name: o.name, count: o.n, me: false });
    list.sort((a, c) => c.count - a.count);
    hud.racers(list);
  }
}
toki.onName((n) => { if (typeof n === "string" && n.trim()) tokiName = n.trim().slice(0, 14); });
toki.onHost(() => { if (!net.room) { if (G.scene === "menu") nav("online", {}, true); net.create(); } });

// ------------------------------------------------------------------ the picture loop
// How often a picture is drawn (game/pace.js): menus and the results card at 30 a second, a ride
// at the screen's rate (at most 60 on phones), everything at 30 with battery saver. A paused ride
// stands still: its last picture stays on screen until something changes. The ride itself always
// steps at 60 a second (session.js), so this never changes what happens in it.
const pacer = createPacer(), coarse = matchMedia("(pointer: coarse)");
let redraw = true;
function frame(now) {
  requestAnimationFrame(frame);
  const resized = eng.resize(), force = redraw || resized;
  if (!force && G.scene === "ride" && G.paused && !G.race) { frame.last = now; return; }
  const fps = targetFps({ menu: G.scene === "menu" || G.shown, saver: !!save.data.settings.saver, phone: coarse.matches, rec: REC });
  if (!pacer.ready(now, fps) && !force) return;
  redraw = false;
  const dt = clamp((now - frame.last) / 1000, 0.001, 0.1);
  frame.last = now;
  if (G.scene === "menu") menuFrame(dt);
  else if (G.scene === "ride" && G.ses) { rideFrame(dt, now); for (let i = 1; i < TURBO && G.ses; i++) rideFrame(dt, now); }
  if (G.scene !== "boot") eng.render(G.paused && !G.race ? 0 : dt);
}
frame.last = performance.now();
document.addEventListener("visibilitychange", () => { if (document.hidden && G.scene === "ride" && !G.paused && !G.race) app.pause(true); });
window.addEventListener("pointerdown", () => audio.unlock(), { passive: true });
window.addEventListener("keydown", () => audio.unlock());
window.addEventListener("contextmenu", (e) => { if (e.target.tagName !== "INPUT") e.preventDefault(); });

// ------------------------------------------------------------------ start
(async () => {
  // index.html already shows the loading box (so a phone sees something at once); it gets its words here
  const loading = document.querySelector("#fx .loading") || fx.appendChild(S.loading());
  loading.querySelector(".loadtext")?.replaceChildren(t("load.building"));
  const bar = loading.querySelector("#loadbar");
  const id = routeOpen(ROUTES.findIndex((r) => r.id === save.data.last.route)) ? save.data.last.route : "oldtown";
  setWorld(`route:${id}`, () => routeTrack(id));
  const part = Math.min(1, MENU_CHUNKS / G.world.chunks.length);
  G.world.buildNext();
  eng.warm();   // the shaders compile while the rest is built
  await buildWorld(part, (p) => { bar.style.width = `${Math.round((p / part) * 100)}%`; });
  await fontsReady;
  await document.fonts?.ready.catch(() => {});
  enterMenu();
  eng.warm();   // the courier
  const code = toki.roomFromAddress();
  nav(code ? "online" : "title", code ? { code } : {});
  menuFrame(0.016);
  requestAnimationFrame(frame);
  await wait(60);
  loading.remove();
  window.__ready = true;
  stat("game-start");
  setTimeout(startThumbs, 1500);
  if (REC) {
    const m = await import("./record.js");
    m.seedRandom();
    m.startRecording({ ride: (ctx) => ride(ctx), G, onEvent: (fn) => { recHook = fn; },
      give: (ids) => { const st = G.ses.run.stack; for (const id of ids) addParcel(st, id); recompute(st); } });
  }
  if (DEV) {
    window.__game = { G, app, eng, save, menu, nav, hud, jump: (s, d = 0) => { placeBike(G.ses.run.bike, G.track, s, d); G.ses.run.lastS = s; },
      // pictures for the store page: a tall stack that holds still (strapped down for a long time)
      give: (ids, steady = true) => { const st = G.ses.run.stack; for (const id of ids) addParcel(st, id); if (steady) { st.strap = 1e4; recompute(st); } } };
    const go = params.get("go");
    if (go) { const [kind, routeId] = go.split(":"); ride({ kind, routeId }); }
    const scr = params.get("screen");
    if (scr) nav(scr);
  }
})();
