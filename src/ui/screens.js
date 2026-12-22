// Every screen outside the ride. Each function builds its page and returns it.
// The look: a courier's postbag. Postcards of the districts, delivery slips, stamps, and glossy enamel buttons
// like the letters of the logo. Pictures of things come from thumbs.js, postcards from public/ui.
import { el, ICON, star, icon, countUp, wait } from "./dom.js";
import { t, setLang, getLang } from "../game/i18n.js";
import { save, levelProgress, routeOpen, medalOf, owns, canGet, buy, wear, levelOf, fitPart, partsNow } from "../game/save.js";
import { ROUTES, medalFor, routeById } from "../data/routes.js";
import { SHOP, BIKES, PAINTS, JERSEYS, PARTS, SKINS, EYES, HAIR_COLS, cleanLook } from "../data/bikes.js";
import { PARCELS, PARCEL_IDS } from "../data/parcels.js";
import { audio } from "../game/audio.js";
import { formatHeight } from "../util.js";
import { thumb, wantThumbs, finishThumbs, lookKey, parcelKey } from "./thumbs.js";

const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const tilt = (i) => `--r:${[-1.4, 1.1, -0.7, 1.5, -1.1, 0.8][i % 6]}deg;--i:${i}`;
function btn(label, onClick, cls = "", ic) {
  return el(`button.btn${cls ? "." + cls.split(" ").join(".") : ""}`, { on: { click: (e) => { audio.unlock(); audio.click(); onClick(e); } } }, ic ? icon(ic) : null, el("span", null, label));
}
const round = (ic, label, onClick) => el("button.btn.round.paper", { html: ICON[ic], title: label, "aria-label": label, on: { click: onClick } });
const backBtn = (app, to = "title") => round("back", t("menu.back"), () => { audio.back(); app.nav(to); });
const coins = () => el("span.chip.money", null, el("i.coin"), el("span", { "data-coins": true }, save.data.coins));
const heading = (text) => el(".h1.head", null, text);
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";   // until the picture is drawn
const pic = (key, cls = "") => { const src = thumb(key); return el(`img.pic${cls}${src ? ".in" : ""}`, { "data-thumb": key, alt: "", draggable: "false", src: src || BLANK }); };
const photo = (name, cls = "") => el(`.photo${cls}`, null, el("img", { src: `./ui/${name}.webp`, alt: "", draggable: "false" }));
const stars = (m) => el(".stars", null, [1, 2, 3].map((k) => star(m >= k ? k : 0)));
/** A postage stamp with the route's number and the medal won there. */
const postage = (i, m) => el(`.postage.m${m}`, null, el("span", null, t("route.no", { n: i + 1 })), star(m || 0));
/** The postmark: a round stamp of ink with its wavy lines. */
const postmark = () => el(".postmark", { html: '<svg viewBox="0 0 120 60"><g fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="30" cy="30" r="26"/><circle cx="30" cy="30" r="17"/><path d="M60 14c8-5 12 5 20 0s12 5 20 0 12 4 18 0M60 25c8-5 12 5 20 0s12 5 20 0 12 4 18 0M60 36c8-5 12 5 20 0s12 5 20 0 12 4 18 0M60 47c8-5 12 5 20 0s12 5 20 0 12 4 18 0"/></g><path fill="currentColor" d="M30 20.500l2.900 6 6.600.8-4.900 4.500 1.300 6.500-5.900-3.200-5.900 3.200 1.300-6.500-4.900-4.500 6.600-.8z"/></svg>' });
export const routeName = (id) => t(`route.${id}`);
/** The logo: OVER sits on LOADED like a parcel on a rack and wobbles. */
const logo = () => el(".logo", { role: "img", "aria-label": "Overloaded" }, el("img.lo", { src: "./ui/logo-loaded.webp", alt: "", draggable: "false" }), el("img.ov", { src: "./ui/logo-over.webp", alt: "", draggable: "false" }));

export function createScreens(app) {
  const S = {};
  const go = (fn) => () => { audio.unlock(); audio.click(); fn(); };

  // ---------------------------------------------------------------- title
  S.title = () => {
    const d = save.data, lp = levelProgress(), next = app.nextRoute(), look = d.look, idx = ROUTES.findIndex((r) => r.id === next);
    const m = d.first ? medalOf(next) : 0;
    const things = [["menu.wardrobe", "wardrobe", lookKey("hat", look.hat, look)], ["menu.garage", "garage", lookKey("bike", look.bike, look)], ["menu.book", "book", parcelKey(PARCEL_IDS.filter((id) => PARCELS[id].silly && d.seen[id]).pop() || "cake")]];
    wantThumbs(things.map((x) => x[2]));
    const tile = (i, img, title, sub, to) => el("button.tile.pop", { style: tilt(i + 1), on: { click: go(() => app.nav(to)) } }, photo(img), el(".cap", null, el("b", null, title), el("small", null, sub)));
    const plan = app.daily();
    return el(".screen.title", null,
      el(".head", null, el(".brand", null, logo(), el(".tag.pop", { style: "--i:6" }, t("title.tag"))),
        el(".stats", null, el("span.chip.lvl.drop", { "aria-label": t("menu.level", { n: lp.level }) }, el("b", null, t("menu.level", { n: lp.level })), el("span.xp", null, el("i", { style: `width:${lp.part * 100}%` }))), el("span.drop", { style: "--i:1" }, coins()),
          el("span.drop", { style: "--i:2" }, round("gear", t("menu.settings"), go(() => app.nav("settings")))))),
      el(".shelf", null, things.map(([label, to, key], i) => el("button.thing.drop", { style: `--i:${i + 3}`, on: { click: go(() => app.nav(to)) } }, el(".disc", null, pic(key)), el("b", null, t(label))))),
      el(".foot", null,
        el("button.postcard.big.pop", { style: tilt(0), "aria-label": `${t("route.go")} ${routeName(next)}`, on: { click: go(() => app.quick()) } }, 
          // the button sits on the picture, so the name and the line under it stay free whatever their length
          el(".view", null, photo(`r-${next}`), el("span.btn.big.red.pulse", null, icon("play"), el("span", null, t("route.go")))), d.first ? postage(idx, m) : null, d.first && m ? postmark() : null,
          el(".cap", null, el("div.grow", null, el("b", null, routeName(next)), el("small", null, d.first ? t(`route.${next}.sub`) : t("menu.first"))))),
        el(".trio", null,
          tile(0, `r-${plan.route}`, t("menu.daily"), t(`twist.${plan.twist}`), "daily"),
          tile(1, "m-endless", t("menu.endless"), t("menu.endless.sub"), "endless"),
          tile(2, "m-race", t("menu.online"), t("menu.online.sub"), "online")),
        el("button.btn.paper.all.pop", { style: "--i:1", on: { click: go(() => app.nav("routes")) } }, icon("pin"), el("span", null, t("menu.allRoutes")))));
  };

  // ---------------------------------------------------------------- routes: the district itself behind its postcards
  S.routes = () => {
    let sel = Math.max(0, ROUTES.findIndex((r) => r.id === save.data.last.route));
    if (!routeOpen(ROUTES[sel].id)) sel = 0;
    const start = btn(t("route.go"), () => app.ride({ kind: "route", routeId: ROUTES[sel].id }), "big red pulse", "play");
    const view = el(".backdrop"), info = el(".info");
    const cards = ROUTES.map((r, i) => {
      const open = routeOpen(r.id), m = medalOf(r.id), best = save.data.routes[r.id];
      return el(`button.postcard.small.pop${open ? "" : ".locked"}`, { style: tilt(i), "aria-label": routeName(r.id), on: { click: () => pick(i, true) } }, photo(`r-${r.id}`),
        open ? null : el(".lock", { html: ICON.lock }), open && r.added && !best ? el("span.new", null, t("route.new")) : null,
        el(".cap", null, el("b", null, routeName(r.id)), stars(m)));
    });
    const strip = el(".strip.scrollx", null, cards);
    function pick(i, tapped) {
      const r = ROUTES[i], open = routeOpen(r.id), m = medalOf(r.id), best = save.data.routes[r.id];
      if (tapped && i !== sel) audio.tab();
      sel = i;
      cards.forEach((c, k) => c.classList.toggle("on", k === i));
      const c = cards[i]; strip.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - strip.clientWidth / 2, behavior: tapped ? "smooth" : "auto" });
      start.toggleAttribute("disabled", !open);
      // the photo stands in until the district is built behind it (a locked one keeps its photo, in grey)
      view.style.backgroundImage = `url(./ui/r-${r.id}.webp)`;
      view.className = `backdrop${open ? "" : " locked"}`;
      app.menuRoute(open ? r.id : null, () => { if (ROUTES[sel] === r) view.classList.add("gone"); });
      info.replaceChildren(el(".row.top", null, el(".grow", null, el("small.no", null, t("route.no", { n: i + 1 })), el(".h1", null, routeName(r.id)), el(".sub", null, t(`route.${r.id}.sub`)))),
        open ? el(".goals", null, [1, 2, 3].map((k) => el(`span${m >= k ? ".won" : ""}`, null, star(m >= k ? k : 0), el("b", null, r.medals[k - 1])))) : el(".sub.why", null, icon("lock"), el("span", null, t("route.locked", { name: routeName(r.after) }))),
        open ? el(".sub.best", null, best ? t("route.best", { n: best.count, h: formatHeight(best.cm) }) : t("route.none")) : null);
      info.classList.remove("flip"); void info.offsetWidth; info.classList.add("flip");
    }
    setTimeout(() => pick(sel, false), 0);
    app.menuFocus("routes");
    return el(".screen.routes", null, view, el(".topbar", null, backBtn(app), heading(t("menu.choose")), el(".grow"), coins()),
      el(".place.paper-card.pop", null, info, start), strip);
  };

  // ---------------------------------------------------------------- endless and daily: a big postcard each
  const poster = (img, title, body, action) => el(".center", null, el(".paper-card.poster.pop", null, photo(img, ".wide"), el(".body", null, el(".h1", null, title), body, el(".footer", null, action))));
  S.endless = () => el(".screen.dim", null, el(".topbar", null, backBtn(app), el(".grow"), coins()),
    poster("m-endless", t("endless.title"), [el(".sub", null, t("endless.how")),
      el(".row.facts", null, el("span.fact", null, icon("cup"), t("endless.best", { p: save.data.endless.points })), el("span.fact", null, icon("box"), formatHeight(save.data.endless.cm)))],
    btn(t("route.go"), () => app.ride({ kind: "endless" }), "big red pulse", "play")));
  S.daily = () => {
    const plan = app.daily(), d = save.data.daily, today = d.day === plan.day;
    const left = 86400 - Math.floor(Date.now() / 1000) % 86400, hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60);
    return el(".screen.dim", null, el(".topbar", null, backBtn(app), el(".grow"), coins()),
      poster(`r-${plan.route}`, t("daily.title"), [el(".sub", null, t("daily.today", { route: routeName(plan.route) })),
        el(".twist", null, el("b", null, t(`twist.${plan.twist}`)), el("span", null, t(`twist.${plan.twist}.sub`))),
        el(".row.facts", null, el("span.fact", null, icon("cup"), t("daily.best", { p: today ? d.points : 0 })), d.streak > 1 && d.last >= plan.day - 1 ? el("span.fact.hot", null, t("daily.streak", { n: d.streak })) : null),
        el(".sub.small", null, t("daily.resets", { t: `${hh}:${String(mm).padStart(2, "0")} h` }))],
      btn(t("route.go"), () => app.ride({ kind: "daily" }), "big red pulse", "play")));
  };

  // ---------------------------------------------------------------- wardrobe and garage: tabs of things to tap
  // What is free or already bought is on at once; the rest is tried on and a line to buy it appears.
  const NAMED = { paint: "col", jersey: "col" }, SWATCH = { paint: PAINTS, jersey: JERSEYS, skin: SKINS, eyes: EYES, hairCol: HAIR_COLS };
  const nameOf = (kind, id) => t(`${NAMED[kind] || kind}.${id}`);
  function closet(title, tabs, extra) {
    let tab = tabs[0], tryOn = null;                     // tryOn: { kind, id } when something not yet owned is tried
    const body = el(".body.scroll"), foot = el(".foot"), bar = el(".tabs", null, tabs.map((x) => el("button", { on: { click: () => { audio.tab(); tab = x; tryOn = null; body.scrollTop = 0; show(); draw(); } } }, icon(x.icon), el("span", null, t(x.label)))));
    const fitted = (id) => partsNow()[PARTS[id].slot] === id;
    const lookNow = () => (tryOn && tryOn.kind !== "part" ? { ...save.data.look, [tryOn.kind]: tryOn.id } : save.data.look);
    const show = () => { app.menuLook(lookNow(), tryOn?.kind === "part" ? { ...partsNow(), [PARTS[tryOn.id].slot]: tryOn.id } : partsNow()); app.menuFocus(tab.focus); };
    function tap(kind, id) {
      if (kind === "bell") audio.bell(id);
      if (!owns(kind, id)) { audio.tab(); tryOn = tryOn?.kind === kind && tryOn.id === id ? null : { kind, id }; }
      else {
        tryOn = null; if (kind !== "bell") audio.click();
        if (kind === "part") { fitPart(id); app.checkAch(); } else wear(kind, id);
        app.menuJoy(0.7);
      }
      show(); draw();
    }
    function pay() {
      const { kind, id } = tryOn; if (!buy(kind, id)) return;
      if (kind === "part") { if (!fitted(id)) fitPart(id); } else wear(kind, id);
      tryOn = null; audio.buy(); app.menuJoy(1); app.checkAch(); refreshCoins(); show(); draw();
    }
    function draw() {
      [...bar.children].forEach((b, i) => b.classList.toggle("on", tabs[i] === tab));
      const keep = body.scrollTop, look = lookNow(), keys = [];
      body.replaceChildren(...tab.parts.flatMap(({ kind, label }) => {
        const swatch = SWATCH[kind], grid = el(`.items${swatch ? ".dots" : kind === "bike" || kind === "part" || kind === "bell" ? ".wide" : ""}`);
        for (const id in SHOP[kind]) {
          const it = SHOP[kind][id], mine = owns(kind, id), on = tryOn?.kind === kind ? tryOn.id === id : kind === "part" ? fitted(id) : save.data.look[kind] === id, name = nameOf(kind, id), key = swatch ? "" : lookKey(kind, id, look);
          if (key) keys.push(key);
          grid.append(el(`button.item${on ? ".on" : ""}${mine ? "" : ".shut"}`, { "aria-label": name, title: name, "aria-pressed": on ? "true" : "false", on: { click: () => tap(kind, id) } },
            swatch ? el("i.dot", { style: `--c:${hex(swatch[id].hex)}` }) : pic(key), swatch ? null : el("b", null, name),
            mine ? null : el("span.price", null, it.need ? icon("lock") : [el("i.coin"), it.price])));
        }
        return [label ? el(".h3", null, t(label)) : null, grid].filter(Boolean);
      }));
      body.scrollTop = keep;
      wantThumbs(keys);
      // the foot: what the tried or worn thing does, and what it costs
      foot.replaceChildren();
      const shown = tryOn || (tab.stats ? { kind: tab.stats, id: tab.stats === "part" ? null : save.data.look[tab.stats] } : null);
      if (shown?.id && shown.kind === "bike") {
        const b = BIKES[shown.id], line = (label, v) => [el("span", null, t(label)), el("i", null, el("b", { style: `width:${Math.round(((v - 0.7) / 0.65) * 100)}%` }))];
        foot.append(el(".about", null, el(".h2", null, nameOf("bike", shown.id)), el(".sub", null, t(`bike.${shown.id}.sub`))), el(".bars", null, line("garage.speed", b.speed), line("garage.handling", b.handling), line("garage.hold", b.hold)));
      } else if (shown?.id && shown.kind === "part") foot.append(el(".about", null, el(".h2", null, nameOf("part", shown.id)), el(".sub", null, `${t(`garage.slot.${PARTS[shown.id].slot}`)}: ${t(`part.${shown.id}.sub`)}`)));
      else if (tab.stats === "part") { const on = Object.values(partsNow()).filter(Boolean); foot.append(el(".about", null, on.length ? on.map((id) => el(".sub", null, el("b", null, nameOf("part", id) + ": "), t(`part.${id}.sub`))) : el(".sub", null, Object.keys(PARTS).map((id) => t(`garage.slot.${PARTS[id].slot}`)).filter((x, i, a) => a.indexOf(x) === i).join(" · ")))); }
      if (tryOn) {
        const it = SHOP[tryOn.kind][tryOn.id];
        foot.append(el(".row.pay", null, el("b.grow", null, tryOn.kind === "bike" || tryOn.kind === "part" ? "" : nameOf(tryOn.kind, tryOn.id)),
          canGet(tryOn.kind, tryOn.id) ? el("button.btn.red", { on: { click: pay } }, el("span", null, it.need ? t("garage.wear") : t("garage.buy")), it.need ? null : [el("i.coin"), el("span", null, it.price)])
            : el("span.short", null, it.need ? [icon("lock"), t(`garage.need.${it.need}`)] : t("garage.poor", { n: it.price - save.data.coins }))));
      }
      foot.classList.toggle("hide", !foot.children.length);
    }
    draw(); show();
    return el(".screen.closet", null,
      el(".topbar", null, round("back", t("menu.back"), () => { audio.back(); app.menuLook(save.data.look, partsNow()); app.nav("title"); }), heading(t(title)), el(".grow"), extra?.(() => { tryOn = null; show(); draw(); }) ?? null, coins()),
      el(".panel.paper-card.pop", null, bar, body, foot));
  }
  S.wardrobe = () => closet("menu.wardrobe", [
    { label: "ward.face", icon: "face", focus: "face", parts: [{ kind: "skin", label: "ward.skin" }, { kind: "eyes", label: "ward.eyes" }, { kind: "face", label: "ward.look" }] },
    { label: "ward.hair", icon: "hair", focus: "face", parts: [{ kind: "hair", label: "ward.style" }, { kind: "hairCol", label: "ward.hairCol" }] },
    { label: "ward.clothes", icon: "shirt", focus: "body", parts: [{ kind: "wear", label: "ward.wear" }, { kind: "jersey", label: "ward.colour" }] },
    { label: "ward.hat", icon: "hat", focus: "face", parts: [{ kind: "hat" }] },
  ], (redraw) => round("dice", t("ward.dice"), () => {
    // a new face from everything that is free or owned
    audio.unlock(); audio.buy();
    for (const kind of ["skin", "eyes", "face", "hair", "hairCol", "wear", "jersey", "hat"]) { const mine = Object.keys(SHOP[kind]).filter((id) => owns(kind, id)); wear(kind, mine[Math.floor(Math.random() * mine.length)]); }
    app.menuJoy(1); redraw();
  }));
  S.garage = () => closet("garage.title", [
    { label: "garage.bike", icon: "bike", focus: "garage", stats: "bike", parts: [{ kind: "bike" }] },
    { label: "garage.paint", icon: "drop", focus: "garage", parts: [{ kind: "paint" }] },
    { label: "garage.part", icon: "wrench", focus: "garage", stats: "part", parts: [{ kind: "part" }] },
    { label: "garage.bell", icon: "bell", focus: "garage", parts: [{ kind: "bell" }] },
  ]);

  // ---------------------------------------------------------------- parcel book
  S.book = () => {
    const d = save.data, lvl = levelOf(), seen = PARCEL_IDS.filter((id) => d.seen[id]).length;
    const grid = el(".items.parcels.scroll", null, PARCEL_IDS.map((id, i) => {
      const p = PARCELS[id], got = d.seen[id] || 0;
      return el(`.item.pop${got ? "" : ".unknown"}`, { style: `--i:${Math.min(i, 14) * 0.5}` }, pic(parcelKey(id)), el("b", null, got ? t(`p.${id}`) : t("book.unknown")),
        el("small", null, got ? t("book.times", { n: got }) : p.home ? t("book.home", { route: routeName(p.home) }) : p.level > lvl ? t("book.level", { n: p.level }) : p.rare ? t("book.rare") : (p.silly ? t(`p.${id}.sub`) : " ")));
    }));
    wantThumbs(PARCEL_IDS.map(parcelKey));
    return el(".screen.dim", null, el(".topbar", null, backBtn(app), heading(t("book.title")), el(".grow"), el("span.chip", null, t("book.count", { a: seen, b: PARCEL_IDS.length }))),
      el(".center.album", null, el(".paper-card.pop", null, grid)));
  };

  // ---------------------------------------------------------------- settings
  S.settings = (props = {}) => {
    const s = save.data.settings;
    const slider = (key, onInput) => el("input", { type: "range", min: 0, max: 1, step: 0.05, value: s[key], "aria-label": t(`set.${key}`), on: { input: (e) => { s[key] = Number(e.target.value); save.write(); audio.volumes(); onInput?.(); } } });
    const seg = (opts, cur, set) => { const box = el(".seg"); const draw = () => { box.textContent = ""; for (const [v, label] of opts) box.append(el(`button${cur() === v ? ".on" : ""}`, { on: { click: () => { if (box.classList.contains("locked")) return; audio.tab(); set(v); save.write(); draw(); } } }, label)); }; box.redraw = draw; draw(); return box; };
    const yesNo = (key) => seg([[true, t("set.on")], [false, t("set.off")]], () => !!s[key], (v) => (s[key] = v));
    // battery saver draws at the cheapest quality: the player's own choice shows dimmed and comes back when it is off
    const quality = seg([["auto", t("set.q.auto")], ["low", t("set.q.low")], ["medium", t("set.q.medium")], ["high", t("set.q.high")]], () => s.quality, (v) => { s.quality = v; app.applyQuality(); });
    const lockQuality = () => { quality.classList.toggle("locked", !!s.saver); quality.setAttribute("aria-disabled", s.saver ? "true" : "false"); for (const b of quality.children) b.disabled = !!s.saver; };
    lockQuality();
    const back = props.from === "pause" ? () => app.pause(true) : () => app.nav("title");
    let sure = false; const reset = el(".reset");
    const drawReset = () => { reset.textContent = ""; reset.append(sure ? el(".row", null, el("span.grow", null, t("set.reset.sure")), btn(t("set.yes"), () => { save.reset(); app.reload(); }, "red small"), btn(t("set.no"), () => { sure = false; drawReset(); }, "paper small")) : el("button.sub.link", { on: { click: () => { sure = true; drawReset(); } } }, t("set.reset"))); };
    drawReset();
    const line = (label, control, sub) => el(".set", null, el(".name", null, t(label), sub ? el("small.sub", null, t(sub)) : null), control);
    return el(".screen.dim", null, el(".topbar", null, round("back", t("menu.back"), () => { audio.back(); back(); }), heading(t("set.title"))),
      el(".center", null, el(".paper-card.sheet.pop", null, el(".body.scroll", null,
        line("set.music", slider("music")), line("set.sfx", slider("sfx", () => audio.tally(4))), line("set.quality", quality),
        line("set.saver", seg([[true, t("set.on")], [false, t("set.off")]], () => !!s.saver, (v) => { s.saver = v; app.applyQuality(); quality.redraw(); lockQuality(); }), "set.saver.sub"),
        line("set.lang", seg([["en", "English"], ["de", "Deutsch"]], () => getLang(), (v) => { s.lang = v; setLang(v); app.nav("settings", props, true); })),
        line("set.shake", yesNo("shake")), line("set.lefty", yesNo("lefty")),
        props.from === "pause" ? null : reset))));
  };

  // ---------------------------------------------------------------- pause
  S.pause = () => el(".screen.dim", null, el(".center", null, el(".paper-card.sheet.pause.pop", null,
    el(".h1", null, t("hud.paused")),
    btn(t("hud.resume"), () => app.pause(false), "red big", "play"),
    app.isRace() ? null : btn(t("hud.restart"), () => app.restart(), "paper", "again"),
    btn(t("menu.settings"), () => app.nav("settings", { from: "pause" }), "paper", "gear"),
    btn(t("hud.quit"), () => app.quit(), "paper", "back"))));

  // ---------------------------------------------------------------- results: the delivery slip
  /** r: the ride's result, b: what save.bookRide returned, ctx: { kind, routeId, ranks } */
  S.results = ({ r, b, ctx }) => {
    finishThumbs([...new Set([...r.delivered.map((it) => it.id), ...b.unlocked])].map(parcelKey));   // the parcels plop onto the slip as pictures
    const ok = r.why === "delivered" || (r.mode === "endless" && r.count > 0);
    const route = ctx.kind === "route" ? routeById(ctx.routeId) : null;
    const pile = el(".pile"), tally = el(".tally"), extras = el(".rows"), medals = el(".medals"), buttons = el(".footer", { style: "visibility:hidden" });
    const first = ctx.kind === "first";
    const where = route ? routeName(route.id) : ctx.kind === "daily" ? t("daily.title") : ctx.kind === "endless" ? t("endless.title") : ctx.kind === "race" ? t("net.results") : t("res.firstDone");
    const head = el(".slip-head", null, el(".grow", null, el(".h2", null, where), el("span.bars-code")), medals);
    const stampText = t(first && r.count ? "res.delivered" : r.mode === "endless" ? "res.crash" : r.why === "delivered" ? (r.count ? "res.delivered" : "res.empty") : "res.time");
    const line = (label, val, cls = "") => { const v = el("b", null, "0"); tally.append(el(`.line${cls}`, null, el("span", null, label), el("i"), v)); return v; };
    // where to ride next: a route this ride opened, else the one after it when it is open
    const idx = route ? ROUTES.indexOf(route) : -1;
    const nextId = b.opened[0] ?? (idx >= 0 && idx < ROUTES.length - 1 && routeOpen(ROUTES[idx + 1].id) && b.medal1 > 0 ? ROUTES[idx + 1].id : null);
    buttons.append(...(first && r.count ? [
      btn(t("res.goto", { name: routeName("oldtown") }), () => app.ride({ kind: "route", routeId: "oldtown" }), "red pulse", "play"),
      btn(t("res.menu"), () => app.toMenu(), "paper")] : [
      btn(t(ctx.kind === "race" ? "net.again" : "res.again"), () => app.rideAgain(), "red", "again"),
      nextId && ctx.kind === "route" ? btn(t("res.next"), () => app.ride({ kind: "route", routeId: nextId }), "sky", "play") : null,
      btn(t("res.menu"), () => app.toMenu(), "paper")]).filter(Boolean));
    const paper = el(".slip-in.scroll", null, head, pile, el(`.inkstamp${ok ? ".good" : ""}`, null, stampText), tally, extras);
    const page = el(".screen.results", null, el(".center", null, el(".slip.pop", null, paper, buttons)));
    // on small screens the slip is longer than its place: it rolls on as it is printed, until someone takes hold of it
    let held = false; for (const e of ["pointerdown", "wheel", "touchstart"]) paper.addEventListener(e, () => { held = true; }, { passive: true });
    const roll = (to = paper.scrollHeight) => { if (!held) paper.scrollTo({ top: to, behavior: "smooth" }); };
    new MutationObserver((list) => { if (list.some((m) => m.target !== medals)) roll(); }).observe(paper, { childList: true, subtree: true });
    const banner = (cls, ic, ...kids) => el(`.banner${cls}`, null, ic, el("div", null, ...kids));
    (async () => {
      await wait(350); audio.stamp();
      await wait(300);
      for (let i = 0; i < r.delivered.length; i++) { // the parcels plop onto a pile, one by one
        const src = thumb(parcelKey(r.delivered[i].id));
        pile.append(src ? el("img", { src, alt: "" }) : el(".ph"));
        audio.tally(i); await wait(Math.max(45, 130 - i * 6));
      }
      const v1 = line(t("res.parcels")); v1.textContent = r.count;
      const v2 = line(t("res.height")); await countUp(v2, r.cm, 500, (v) => formatHeight(v), (s) => audio.tally(s));
      if (r.stats.dropped) { const v = line(t("res.dropped")); v.textContent = r.stats.dropped; }
      if (r.timeBonus) { const v = line(t("res.timeBonus")); await countUp(v, r.timeBonus, 300, (x) => "+" + Math.round(x)); }
      if (r.clean) { line(t("res.clean"), 0, ".clean").textContent = "✓"; audio.ducked(); await wait(200); }
      const vp = line(t("res.points"), 0, ".total"); await countUp(vp, r.points, 800, undefined, (s) => audio.tally(s));
      if (b.best && r.points > 0) { extras.append(banner(".red", icon("cup"), t("res.record"))); audio.ducked(); }
      if (route) { // medals slam in, at the top of the slip
        if (paper.scrollTop > 4) { roll(0); await wait(420); }
        for (let k = 1; k <= 3; k++) { const won = b.medal1 >= k, fresh = won && medalFor(route, r.count) >= k; medals.append(star(won ? k : 0, fresh ? "win" : "")); if (fresh) { audio.medal(k); await wait(330); } }
        const next = b.medal1 < 3 ? route.medals[b.medal1] - r.count : 0;
        if (b.medal1 < 3 && next > 0) extras.append(el(".sub", null, t("res.need", { n: next, medal: t(`res.medal${b.medal1 + 1}`) })));
      }
      if (ctx.ranks) extras.append(el(".ranks", null, ctx.ranks.map((p, i) => el(`.rank${p.me ? ".me" : ""}`, null, el("span.n", null, i + 1), el("span.grow", null, p.name), p.done ? `${p.count} · ${formatHeight(p.cm)}` : t("net.dnf")))));
      const vc = line(t("res.coins")), num = el("span", null, "+0"); vc.replaceChildren(el("i.coin"), " ", num);
      await countUp(num, b.coins, 500, (x) => "+" + Math.round(x), () => audio.coin());
      refreshCoins();
      if (b.level1 > b.level0) { extras.append(banner(".mint", icon("cup"), t("res.level", { n: b.level1 }))); audio.level(); await wait(350); }
      for (const id of b.unlocked) { extras.append(banner("", el("img", { src: thumb(parcelKey(id)) || undefined, alt: "" }), el("small", null, t("res.unlock")), t(`p.${id}`))); await wait(250); }
      if (b.opened.length) extras.append(banner(".sky", photo(`r-${b.opened[0]}`), b.opened.length > 1 ? t("res.opened2", { a: routeName(b.opened[0]), b: routeName(b.opened[1]) }) : t("res.opened", { name: routeName(b.opened[0]) })));
      if (b.firstTime) extras.append(banner(".sun", icon("wrench"), t("res.gift")));
      buttons.style.visibility = "";
      buttons.classList.add("pop");
      await wait(900); const p = vp.parentElement, top = p.getBoundingClientRect().top - paper.getBoundingClientRect().top + paper.scrollTop; roll(Math.max(0, top - paper.clientHeight * 0.45));   // the points stay in view
    })();
    return page;
  };

  // ---------------------------------------------------------------- online
  S.online = (props = {}) => {
    const net = app.net, room = net.room;
    const page = el(".screen.dim");
    const leave = () => { audio.back(); net.leave(); app.nav("title"); };
    if (!room) {
      const name = el("input.name", { maxlength: 14, value: app.playerName(), "aria-label": t("net.name"), on: { change: (e) => app.setName(e.target.value) } });
      const code = el("input.code", { maxlength: 4, placeholder: "ABCD", "aria-label": t("net.enter"), autocapitalize: "characters", autocomplete: "off", value: props.code || "", on: { input: (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "")) } });
      const status = el(".sub.status", null, props.error ? t(`net.${props.error}`) : "");
      const busy = (b) => { status.classList.toggle("busy", b); status.textContent = b ? t("net.connecting") : ""; };
      page.append(el(".topbar", null, backBtn(app), el(".grow"), coins()),
        el(".center", null, el(".paper-card.poster.race.pop", null, photo("m-race", ".wide"), el(".body", null, el(".h1", null, t("net.title")), el(".sub", null, t("menu.online.sub")),
          el(".set", null, el(".name", null, t("net.name")), name),
          el(".row.doors", null, btn(t("net.create"), () => { app.setName(name.value); busy(true); net.create(); }, "red", "flag"),
            el(".join", null, code, btn(t("net.join"), () => { if (code.value.length === 4) { app.setName(name.value); busy(true); net.join(code.value); } else audio.nope(); }, "sky"))),
          status))));
      if (props.code && !props.error) setTimeout(() => { busy(true); net.join(props.code); }, 300);
      return page;
    }
    const host = room.host === room.me;
    const routes = el(".picker.scrollx", null, ROUTES.map((r) => el(`button.postcard.mini${room.route === r.id ? ".on" : ""}`, { disabled: !host, on: { click: () => { audio.tab(); net.setRoute(r.id); } } }, photo(`r-${r.id}`), el(".cap", null, el("b", null, routeName(r.id))))));
    setTimeout(() => { const on = routes.querySelector(".on"); if (on) routes.scrollLeft = on.offsetLeft + on.offsetWidth / 2 - routes.clientWidth / 2; }, 0);
    const copy = btn(t("net.copy"), () => { navigator.clipboard?.writeText(room.code).then(() => { copy.lastChild.textContent = t("net.copied"); }).catch(() => {}); }, "small paper", "copy");
    const faces = room.players.map((p) => { const l = cleanLook(p.look); return lookKey("hat", l.hat, l); });
    wantThumbs(faces);
    page.append(el(".topbar", null, round("back", t("net.leave"), leave), heading(t("net.title"))),
      el(".center", null, el(".paper-card.sheet.room.pop", null, el(".body.scroll", null,
        el(".row", null, el(".grow", null, el(".sub", null, t("net.code")), el(".roomcode", null, room.code)), copy),
        el(".sub", null, t("net.invite")),
        el(".crew", null, room.players.map((p, i) => el(`.mate${p.id === room.me ? ".me" : ""}`, null, el(".disc", null, pic(faces[i])), el("b", null, p.name), el("small", null, p.id === room.me ? t("net.you") : p.id === room.host ? t("net.host") : " ")))),
        routes),
      host ? el(".footer", null, btn(t("net.start"), () => net.start(), "big red pulse", "play"), room.players.length < 2 ? el(".sub", null, t("net.solo")) : null) : el(".footer", null, el(".sub", null, t("net.wait"))))));
    return page;
  };

  S.loading = () => el(".loading", null, logo(), el(".loadtext", null, t("load.building")), el(".loadbar", null, el("i", { id: "loadbar" })));

  function refreshCoins() { for (const n of document.querySelectorAll("[data-coins]")) n.textContent = save.data.coins; }
  return { S, refreshCoins };
}
