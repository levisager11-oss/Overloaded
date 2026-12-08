// Recording mode for promo videos (?record=1&scene=<n>&seed=<number>).
// Only loaded with ?record=1 (see the end of main.js): normal players never run this. It starts a
// ride on one of the routes with no interface on screen, steered by the autopilot, and tells the
// recorder in toki-clips (github.com/levisager11-oss/toki-clips, RECORDING.md) what happens.
// The recorder drives time itself and reads `window.__record`.

export const SCENES = [
  { id: 0, name: "oldtown", route: "oldtown", give: ["box_m"], about: "A bike courier rides through the bright toy Old Town, picking up parcels on the way: the tower of parcels on their back grows taller and wobblier with every pickup." },
  { id: 1, name: "tower", route: "market", give: ["crate", "box_m", "tank", "pizza", "box_s", "box_m", "cake"], about: "The courier already carries a tall, swaying tower of parcels and leans carefully through the corners of Market Street, adding more on the way." },
  { id: 2, name: "harbour", route: "harbour", give: ["box_m", "box_s"], about: "Riding along the harbour by the sea, ducking under cranes and bridges with a wobbly stack of parcels." },
  { id: 3, name: "hills", route: "hills", give: ["crate", "box_m", "box_s"], about: "Up and down Hill Road: the parcel tower leans and sways over every crest and dip." },
  { id: 4, name: "night", route: "night", give: ["box_m", "pizza", "box_s"], about: "The Night Shift: street lights and glowing windows while the courier rides through the city at night with a tower of parcels." },
];

/** A small seeded random number generator, so a seed always gives the same video. */
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeds Math.random before anything in the game draws from it. */
export function seedRandom() {
  const seed = Math.floor(Number(new URLSearchParams(location.search).get("seed") ?? 1)) || 1;
  Math.random = mulberry32(seed * 7919 + 13);
}

/**
 * hooks: { ride(ctx), G, give(ids), onEvent(fn) } from main.js.
 */
export function startRecording(hooks) {
  const q = new URLSearchParams(location.search);
  const sceneId = Math.max(0, Math.min(SCENES.length - 1, Number(q.get("scene") ?? 0) || 0));
  const seed = Math.floor(Number(q.get("seed") ?? 1)) || 1;
  const scene = SCENES[sceneId];
  const moments = [];
  const rec = {
    ready: false,
    canvas: document.getElementById("c"),
    scene: { id: scene.id, name: scene.name, about: scene.about },
    scenes: SCENES.map(({ id, name, about }) => ({ id, name, about })),
    seed,
    moments,
    stats: {},
  };
  window.__record = rec;

  // Nothing but the game picture: no menus, HUD, touch buttons, toasts or loading screens.
  const style = document.createElement("style");
  style.textContent = "#ui,#hud,#touch,#fx{display:none!important}";
  document.head.append(style);

  let t0 = null;
  const now = () => (t0 == null ? 0 : (performance.now() - t0) / 1000);
  const once = new Set();
  hooks.onEvent((e) => {
    if (t0 == null) return;
    const t = +now().toFixed(2);
    switch (e.t) {
      case "pick": moments.push({ t, kind: "pick", text: `picks up a parcel (${e.n} on the stack)${e.silly ? ", a silly one" : ""}` }); break;
      case "strap": moments.push({ t, kind: "strap", text: "straps the stack down" }); break;
      case "ducked": moments.push({ t, kind: "duck", text: "ducks under it with the stack" }); break;
      case "lost": moments.push({ t, kind: "lost", text: e.n === 1 ? "a parcel falls off" : `${e.n} parcels fall off` }); break;
      case "crash": moments.push({ t, kind: "crash", text: "the tower tips over, crash" }); break;
      case "finish": if (!once.has("finish")) { once.add("finish"); moments.push({ t, kind: "finish", text: e.why === "delivered" ? "delivers the whole stack" : "the ride ends" }); } break;
    }
  });

  hooks.ride({ kind: "route", routeId: scene.route });
  let given = false;
  const watch = () => {
    const G = hooks.G, ses = G.ses;
    if (G.scene === "ride" && ses && !G.busy) {
      if (!given) {
        // Each scene starts with something on the courier's back, so the tower is there from the first picture.
        hooks.give(scene.give);
        given = true;
      }
      const run = ses.run;
      if (run.state === "riding" && run.bike.v > 3.5 && t0 == null) {
        t0 = performance.now();
        rec.ready = true;
      }
      if (t0 != null) {
        rec.stats = { parcels: run.stack.items.length, speed: Math.round(run.bike.v * 3.6) };
      }
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}
