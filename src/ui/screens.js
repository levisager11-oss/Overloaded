// Every screen outside the ride. Each function builds its page and returns it.
import { el, ICON, star, icon, countUp, wait } from "./dom.js";
import { t, setLang, getLang, achName } from "../game/i18n.js";
import { save, levelProgress, routeOpen, medalOf, owns, canGet, buy, wear, levelOf, fitPart, partsNow } from "../game/save.js";
import { ROUTES, medalFor, routeById } from "../data/routes.js";
import { SHOP, BIKES, PAINTS, JERSEYS, PARTS } from "../data/bikes.js";
import { PARCELS, PARCEL_IDS } from "../data/parcels.js";
import { audio } from "../game/audio.js";
import { formatHeight, utcDay } from "../util.js";
import { thumb, fillThumbs, startThumbs, finishThumbs } from "./thumbs.js";

const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const R = () => `${(Math.random() * 3 - 1.5).toFixed(1)}deg`;
const tilt = (i) => `--r:${[-1.6, 1.2, -0.8, 1.7, -1.2, 0.9][i % 6]}deg;--i:${i}`;
function btn(label, onClick, cls = "", ic) {
  return el(`button.btn${cls ? "." + cls.split(" ").join(".") : ""}`, { style: `--r:${R()}`, on: { click: (e) => { audio.unlock(); audio.click(); onClick(e); } } }, ic ? icon(ic) : null, label);
}
const backBtn = (app, to = "title") => el("button.btn.round.paper", { html: ICON.back, "aria-label": t("menu.back"), on: { click: () => { audio.back(); app.nav(to); } } });
const coins = () => el("span.chip", null, el("i.coin"), el("span", { "data-coins": true }, save.data.coins));
const tape = () => el(".tape");

// Simple skylines for the route cards.
const ART = {
  oldtown: ['#ffe3b8', '#f2a65a', '<path fill="#c8553d" d="M10 60l14-16 14 16zM52 54l12-14 12 14zM96 58l10-12 10 12z"/><path fill="#fff4dc" d="M12 60h24v40H12zM54 54h20v46H54zM98 58h16v42H98z"/><path fill="#f6e7c8" d="M124 30h14v70h-14z"/><path fill="#b5473a" d="M120 30l11-16 11 16z"/><circle cx="131" cy="44" r="4.500" fill="#fff"/><path fill="#8a8f9c" d="M0 96h160v8H0z"/>'],
  market: ['#ffe9b0', '#ff8f6b', '<path fill="#3cc7b5" d="M8 50h30v50H8z"/><path fill="#ffc94d" d="M44 40h28v60H44z"/><path fill="#f7a8c4" d="M78 54h30v46H78z"/><path fill="#7fb7f0" d="M114 44h32v56h-32z"/><path fill="#e8483f" d="M6 70h34l-4 10H10zM76 72h34l-4 10H80z"/><path fill="#fffaf0" d="M14 70h6l-2 10h-6zM26 70h6l-2 10h-6zM84 72h6l-2 10h-6zM96 72h6l-2 10h-6z"/><path fill="#e6b07a" d="M0 96h160v8H0z"/>'],
  park: ['#d9f5e6', '#7fca5e', '<circle cx="28" cy="58" r="18" fill="#4fb56a"/><circle cx="44" cy="68" r="12" fill="#5fbf5a"/><path fill="#7a5236" d="M26 70h5v30h-5z"/><circle cx="112" cy="54" r="20" fill="#ffb7d5"/><path fill="#7a5236" d="M110 70h5v30h-5z"/><path fill="#2f8f5b" d="M70 100l10-44 10 44z"/><path fill="#f0dca4" d="M0 94c50-8 110-8 160 0v10H0z"/>'],
  harbour: ['#cdeeff', '#3aa7dc', '<path fill="#fffaf0" d="M116 20h10v64h-10z"/><path fill="#e8483f" d="M116 32h10v12h-10zM116 56h10v12h-10zM112 16l9-10 9 10z"/><path fill="#39405a" d="M20 76h64l-8 14H28z"/><path fill="#fffaf0" d="M34 62h30v14H34z"/><path fill="#e8483f" d="M44 50h8v12h-8z"/><path fill="#d9614c" d="M66 68h10v8H66z"/><path fill="#1f8ecf" d="M0 90c14-5 26 5 40 0s26 5 40 0 26 5 40 0 26 5 40 0v14H0z"/>'],
  hills: ['#ffe0c2', '#93c95a', '<path fill="#b8a6c8" d="M0 78l40-46 34 40 26-30 60 46v16H0z"/><path fill="#fff" d="M40 32l-9 11 9 3 8-4z"/><path fill="#7a4a2c" d="M96 70h30v22H96z"/><path fill="#8c4a3a" d="M90 70l21-16 21 16z"/><path fill="#fbf5e6" d="M96 82h30v12H96z"/><path fill="#93c95a" d="M0 94h160v10H0z"/>'],
  night: ['#2b2f78', '#141636', '<path fill="#3a4470" d="M8 40h26v64H8zM40 24h24v80H40zM70 46h28v58H70zM104 30h22v74h-22zM132 50h22v54h-22z"/><path fill="#ffe9a8" d="M13 48h6v7h-6zM24 60h6v7h-6zM46 32h5v7h-5zM55 52h5v7h-5zM76 56h6v7h-6zM86 70h6v7h-6zM109 40h5v7h-5zM116 62h5v7h-5zM137 60h6v7h-6z"/><path fill="#ff4fa3" d="M42 70h20v6H42z"/><path fill="#4ff0ff" d="M106 80h18v6h-18z"/><circle cx="140" cy="18" r="8" fill="#f5f6ff"/>'],
  docks: ['#c3ccd8', '#7b8aa0', '<path fill="#ffb02e" d="M104 18h8v72h-8zM60 18h86v7H60z"/><path fill="#39405a" d="M62 25h2v30h-2z"/><path fill="#d9614c" d="M54 55h18v12H54z"/><path fill="#4d8fd1" d="M10 70h30v20H10z"/><path fill="#3a9d8f" d="M42 74h26v16H42z"/><path fill="#d9614c" d="M18 54h24v16H18z"/><path fill="#8a95a6" d="M120 60h36v30h-36z"/><path fill="#5a6478" d="M118 56h40l-4-8h-32z"/><path stroke="#eef3fa" stroke-width="1.5" d="M20 6l-4 9M48 4l-4 9M80 8l-4 9M132 4l-4 9M150 20l-4 9M30 30l-4 9M90 34l-4 9"/><path fill="#5d7f9a" d="M0 92c14-4 26 4 40 0s26 4 40 0 26 4 40 0 26 4 40 0v12H0z"/>'],
  site: ['#fff0d0', '#f2b35a', '<path fill="#ffb02e" d="M40 10h7v86h-7zM20 12h110v6H20z"/><path fill="#8f96a3" d="M14 12h14v9H14z"/><path fill="#39405a" d="M112 18h2v34h-2z"/><path fill="#c8553d" d="M100 52h26v5h-26z"/><path fill="#c9c4ba" d="M70 50h34v46H70z"/><path fill="#aab2c2" d="M70 62h34v2H70zM70 76h34v2H70zM86 50h2v46h-2z"/><path fill="#ff6a2a" d="M128 96l5-14 5 14zM144 96l5-14 5 14z"/><path fill="#e8cf98" d="M4 96c6-14 22-14 28 0z"/><path fill="#c9b48a" d="M0 94h160v10H0z"/>'],
  beach: ['#d6f6ff', '#4cc3ef', '<circle cx="128" cy="44" r="26" fill="none" stroke="#fff" stroke-width="3"/><path stroke="#fff" stroke-width="1.5" d="M128 18v52M102 44h52M110 26l36 36M146 26l-36 36"/><path fill="#fff" d="M122 70l6-26 6 26z"/><path fill="#8f6840" d="M28 96c2-20 8-36 16-48l3 1c-7 12-12 28-13 47z"/><path fill="#3fae5a" d="M44 48c-10-6-22-4-30 2 10-2 20 0 30-2zM44 48c4-10 14-14 26-12-10 2-18 6-26 12zM44 48c10 2 18 8 22 18-6-8-14-14-22-18zM44 48c-8 4-14 12-16 22 4-10 10-16 16-22z"/><path fill="#e8483f" d="M80 76l16-8 16 8z"/><path fill="#fff" d="M95 76h2v20h-2z"/><path fill="#f0dca4" d="M0 90c40-6 100-6 160 0v14H0z"/><path fill="#1f8ecf" d="M0 99c20-3 30 3 50 0s30 3 50 0 30 3 60 0v6H0z"/>'],
};
const GROUND = { oldtown: "#8a8f9c", market: "#e6b07a", park: "#f0dca4", harbour: "#1f8ecf", hills: "#93c95a", night: "#141636", docks: "#5d7f9a", site: "#c9b48a", beach: "#1f8ecf" };
const art = (theme) => { const [a, b, body] = ART[theme]; return el(".art", { style: `--c2:${a};--c:${b}`, html: `<svg viewBox="0 0 160 104" preserveAspectRatio="xMidYMax meet" overflow="visible"><rect x="-400" y="97" width="960" height="8" fill="${GROUND[theme]}"/>${body}</svg>` }); };
export const routeName = (id) => t(`route.${id}`);

export function createScreens(app) {
  const S = {};

  // ---------------------------------------------------------------- title
  S.title = () => {
    const d = save.data, lp = levelProgress();
    const word = (w, i0, red = -1) => el(".row", null, [...w].map((ch, i) => el(`b${i === red ? ".red" : ""}`, { style: `--r:${[-4, 3, -2, 5, -3, 2][(i + i0) % 6]}deg;--i:${i + i0};--y:${[0, 0.04, -0.02, 0.03][(i + i0) % 4]}em` }, el("span", null, ch))));
    const mode = (i, cls, color, ic, title, sub, go) => el(`button.mode.pop${cls}`, { style: `--c:${color};${tilt(i)}`, on: { click: () => { audio.unlock(); audio.click(); go(); } } }, el(".ic", { html: ICON[ic] }), el("span.h2", null, title), el("span.sub", null, sub));
    const small = (ic, label, to, i) => el("button.btn.round.paper.drop", { html: ICON[ic], style: `--i:${i}`, title: label, "aria-label": label, on: { click: () => { audio.unlock(); audio.click(); app.nav(to); } } });
    return el(".screen.title", null,
      el(".topbar", { style: "align-items:flex-start" },
        el("div", null, el(".logo", { "aria-label": "Overloaded" }, word("OVER", 0, 0), word("LOADED", 4)), el(".tag.pop", { style: "--i:9" }, t("title.tag"))),
        el(".grow"),
        el(".side", null,
          el(".row.drop", null, el("span.chip", null, t("menu.level", { n: lp.level }), el("span.xp", null, el("i", { style: `width:${lp.part * 100}%` }))), coins()),
          el(".row", null, small("wrench", t("menu.garage"), "garage", 1), small("book", t("menu.book"), "book", 2), small("gear", t("menu.settings"), "settings", 3)))),
      el(".grow", { style: "flex:1" }),
      el("button.allroutes.drop", { style: "--i:5", on: { click: () => { audio.unlock(); audio.click(); app.nav("routes"); } } }, icon("pin"), el("b", null, t("menu.allRoutes")), el("span.sub", null, t("menu.routes.sub"))),
      el(".modes", null,
        mode(0, ".main", "#ffffff", "play", t("route.go"), d.first ? t("menu.next", { route: routeName(app.nextRoute()) }) : t("menu.first"), () => app.quick()),
        mode(1, "", "var(--mint)", "loop", t("menu.endless"), t("menu.endless.sub"), () => app.nav("endless")),
        mode(2, "", "var(--pink)", "day", t("menu.daily"), t("menu.daily.sub"), () => app.nav("daily")),
        mode(3, "", "var(--sky)", "flag", t("menu.online"), t("menu.online.sub"), () => app.nav("online"))));
  };

  // ---------------------------------------------------------------- routes
  S.routes = () => {
    let sel = Math.max(0, ROUTES.findIndex((r) => r.id === save.data.last.route));
    if (!routeOpen(ROUTES[sel].id)) sel = 0;
    const go = btn(t("route.go"), () => app.ride({ kind: "route", routeId: ROUTES[sel].id }), "big red pulse", "play");
    const cards = ROUTES.map((r, i) => {
      const open = routeOpen(r.id), best = save.data.routes[r.id], m = medalOf(r.id), name = routeName(r.id);
      return el(`button.rcard.pop${open ? "" : ".locked"}`, { style: tilt(i), on: { click: () => pick(i, true) } },
        art(r.id), el("span.no", null, `N° ${i + 1}`), m ? el("span.stamp", { style: `color:${["", "#a8663a", "#7b8798", "#c98a0a"][m]}` }, t(`res.medal${m}`)) : r.added && !best ? el("span.stamp.new", null, t("route.new")) : null,
        el(".body", null, el(".h2", null, name), el(".sub", null, t(`route.${r.id}.sub`)),
          el(".stars", null, [1, 2, 3].map((k) => star(m >= k ? k : 0))),
          el(".sub", null, best ? t("route.best", { n: best.count, h: formatHeight(best.cm) }) : t("route.none")),
          el(".sub", { style: "font-size:.85em" }, t("route.medals", { a: r.medals[0], b: r.medals[1], c: r.medals[2] })), el(".bar")),
        open ? null : el(".lock", null, el("div", { html: ICON.lock }, t("route.locked", { name: routeName(r.after) }))));
    });
    const strip = el(".cards.scrollx", null, cards);
    function pick(i, scroll) {
      if (i !== sel) audio.tab();
      sel = i;
      cards.forEach((c, k) => c.classList.toggle("on", k === i));
      go.toggleAttribute("disabled", !routeOpen(ROUTES[i].id));
      if (scroll) cards[i].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      app.menuRoute?.(ROUTES[i].id, routeOpen(ROUTES[i].id));
    }
    let st = 0;
    strip.addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(() => { const mid = strip.scrollLeft + strip.clientWidth / 2; let best = 0, bd = 1e9; cards.forEach((c, k) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = k; } }); if (best !== sel) pick(best, false); }, 90); });
    setTimeout(() => { cards[sel].scrollIntoView({ inline: "center", block: "nearest" }); pick(sel, false); }, 0);
    return el(".screen.dim", null, el(".topbar", null, backBtn(app), el(".h1.pop", { style: "color:#fff" }, t("menu.routes")), el(".grow"), coins()), strip, el(".footer", null, go));
  };

  // ---------------------------------------------------------------- endless and daily
  S.endless = () => el(".screen.dim", null, el(".topbar", null, backBtn(app), el(".grow"), coins()),
    el(".center", null, el(".label.pop", null, tape(), el(".rows", null,
      el(".row", null, el(".mode .ic", { style: "--c:var(--mint);margin:0", html: ICON.loop, class: "ic" }), el(".h1", null, t("endless.title"))),
      el(".sub", null, t("endless.how")),
      el(".row", null, el("span.strip", null, el("span", null, t("endless.best", { p: save.data.endless.points }))), el(".grow"), el("span.chip", null, formatHeight(save.data.endless.cm))),
      el(".footer", null, btn(t("route.go"), () => app.ride({ kind: "endless" }), "big red pulse", "play"))))));
  S.daily = () => {
    const plan = app.daily(), d = save.data.daily, today = d.day === plan.day;
    const left = 86400 - Math.floor(Date.now() / 1000) % 86400, hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60);
    return el(".screen.dim", null, el(".topbar", null, backBtn(app), el(".grow"), coins()),
      el(".center", null, el(".label.pop", null, tape(), el(".rows", null,
        el(".row", null, el(".ic", { style: "width:2.6em;height:2.6em;border-radius:.7em;background:var(--pink);display:grid;place-items:center;transform:rotate(-6deg)", html: ICON.day }), el("div", null, el(".h1", null, t("daily.title")), el(".sub", null, t("daily.today", { route: routeName(plan.route) })))),
        el(".row", null, el("span.strip", null, el("span", null, t(`twist.${plan.twist}`))), el(".sub.grow", null, t(`twist.${plan.twist}.sub`))),
        el(".row", null, el("span.chip", null, t("daily.best", { p: today ? d.points : 0 })), d.streak > 1 && d.last >= plan.day - 1 ? el("span.chip", { style: "background:var(--red)" }, t("daily.streak", { n: d.streak })) : null),
        el(".sub", null, t("daily.resets", { t: `${hh}:${String(mm).padStart(2, "0")} h` })),
        el(".footer", null, btn(t("route.go"), () => app.ride({ kind: "daily" }), "big red pulse", "play"))))));
  };

  // ---------------------------------------------------------------- garage
  S.garage = () => {
    let tab = "bike", sel = save.data.look.bike;
    const preview = { ...save.data.look };
    const list = el(".items.scroll", { style: "flex:1;min-height:0" }), info = el(".rows", { style: "margin-top:.4em" });
    const tabs = el(".seg", null, ["bike", "part", "paint", "jersey", "hat", "bell"].map((k) => el("button", { "data-k": k, on: { click: () => { audio.tab(); tab = k; sel = k === "part" ? Object.keys(PARTS)[0] : preview[k]; showParts(); draw(); } } }, t(`garage.${k}`))));
    const nameOf = (kind, id) => (kind === "bike" || kind === "hat" || kind === "bell" || kind === "part" ? t(`${kind}.${id}`) : "");
    const dotIcon = { bike: "bike", hat: "hat", bell: "bell", part: "wrench" };
    const fitted = (id) => partsNow()[PARTS[id].slot] === id;
    // the courier on the left shows a part while it is picked, fitted or not
    const showParts = () => app.menuLook(preview, tab === "part" && sel ? { ...partsNow(), [PARTS[sel].slot]: sel } : partsNow());
    function draw() {
      [...tabs.children].forEach((b) => b.classList.toggle("on", b.dataset.k === tab));
      list.textContent = "";
      for (const id in SHOP[tab]) {
        const it = SHOP[tab][id], mine = owns(tab, id), color = tab === "paint" ? hex(PAINTS[id].hex) : tab === "jersey" ? hex(JERSEYS[id].hex) : "#e9eef5";
        const worn = tab === "part" ? fitted(id) : save.data.look[tab] === id;
        list.append(el(`button.item${id === sel ? ".on" : ""}${worn ? ".worn" : ""}${mine ? "" : ".locked"}`, { "aria-label": nameOf(tab, id) || t(`col.${id}`), on: { click: () => { audio.tab(); sel = id; if (tab !== "part") preview[tab] = id; showParts(); if (tab === "bell") audio.bell(id); draw(); } } },
          el(".dot", { style: `background:${color}`, html: dotIcon[tab] ? ICON[dotIcon[tab]] : "" }), nameOf(tab, id),
          mine ? null : el("span.price", null, it.need ? icon("lock") : [el("i.coin"), " ", it.price])));
      }
      const it = SHOP[tab][sel], mine = owns(tab, sel), worn = tab === "part" ? fitted(sel) : save.data.look[tab] === sel;
      info.textContent = "";
      if (tab === "bike") {
        const bar = (v) => el("i", null, el("b", { style: `width:${Math.round(((v - 0.7) / 0.65) * 100)}%` }));
        info.append(el(".row", null, el("div.grow", null, el(".h2", null, t(`bike.${sel}`)), el(".sub", null, t(`bike.${sel}.sub`)))),
          el(".bars", null, t("garage.speed"), bar(BIKES[sel].speed), t("garage.handling"), bar(BIKES[sel].handling), t("garage.hold"), bar(BIKES[sel].hold)));
      } else if (tab === "part") {
        info.append(el(".row", null, el("div.grow", null, el(".h2", null, t(`part.${sel}`), el("span.chip", { style: "font-size:.6em;margin-left:.5em;vertical-align:middle" }, t(`garage.slot.${PARTS[sel].slot}`))), el(".sub", null, t(`part.${sel}.sub`)))));
      }
      const action = tab === "part"
        ? (mine ? btn(t(worn ? "garage.unfit" : "garage.fit"), () => { fitPart(sel); audio.click(); showParts(); app.checkAch(); draw(); }, worn ? "paper" : "mint")
          : canGet(tab, sel) ? btn([t("garage.buy"), " ", el("i.coin"), " ", it.price], () => { if (buy(tab, sel)) { if (!fitted(sel)) fitPart(sel); audio.buy(); showParts(); app.checkAch(); refreshCoins(); draw(); } }, "red")
          : el("span.sub", null, t("garage.poor", { n: it.price - save.data.coins })))
        : worn ? el("span.chip", null, t("garage.worn"))
        : mine ? btn(t("garage.wear"), () => { wear(tab, sel); audio.click(); showParts(); draw(); }, "mint")
        : it.need ? el("span.sub", null, t(`garage.need.${it.need}`), canGet(tab, sel) ? btn(t("garage.wear"), () => { buy(tab, sel); wear(tab, sel); audio.buy(); draw(); }, "mint small") : null)
        : canGet(tab, sel) ? btn([t("garage.buy"), " ", el("i.coin"), " ", it.price], () => { if (buy(tab, sel)) { wear(tab, sel); audio.buy(); showParts(); app.checkAch(); refreshCoins(); draw(); } }, "red")
        : el("span.sub", null, t("garage.poor", { n: it.price - save.data.coins }));
      if (tab === "part" && worn) info.append(el(".row", { style: "justify-content:flex-end;min-height:2.8em;gap:.6em" }, el("span.chip", null, t("garage.fitted")), action));
      else info.append(el(".row", { style: "justify-content:flex-end;min-height:2.8em" }, action));
    }
    draw();
    app.menuFocus("garage");
    return el(".screen.garage", null,
      el(".topbar", null, el("button.btn.round.paper", { html: ICON.back, on: { click: () => { audio.back(); app.menuLook(save.data.look); app.menuFocus("title"); app.nav("title"); } } }), el(".h1", { style: "color:#fff;text-shadow:0 .1em 0 rgba(30,24,60,.4)" }, t("garage.title")), el(".grow"), coins()),
      el(".label.panel.pop", null, tabs, list, info));
  };

  // ---------------------------------------------------------------- parcel book
  S.book = () => {
    const d = save.data, lvl = levelOf(), seen = PARCEL_IDS.filter((id) => d.seen[id]).length;
    const grid = el(".items.scroll", { style: "flex:1;min-height:0;grid-template-columns:repeat(auto-fill,minmax(7em,1fr))" }, PARCEL_IDS.map((id, i) => {
      const p = PARCELS[id], got = d.seen[id] || 0;
      return el(`.item.pop${got ? "" : ".unknown"}`, { style: `--i:${Math.min(i, 12) * 0.5}` }, el("img", { "data-thumb": id, alt: "", src: thumb(id) || undefined }),
        got ? t(`p.${id}`) : t("book.unknown"),
        el("span.price", null, got ? t("book.times", { n: got }) : p.home ? t("book.home", { route: routeName(p.home) }) : p.level > lvl ? t("book.level", { n: p.level }) : p.rare ? t("book.rare") : (p.silly ? t(`p.${id}.sub`) : " ")));
    }));
    startThumbs();
    setTimeout(() => fillThumbs(grid), 0);
    return el(".screen.dim", null, el(".topbar", null, backBtn(app), el(".h1", { style: "color:#fff" }, t("book.title")), el(".grow"), el("span.chip", null, t("book.count", { a: seen, b: PARCEL_IDS.length }))),
      el(".center", { style: "padding-top:.8em" }, el(".label.pop", { style: "width:min(52em,100%);height:100%" }, grid)));
  };

  // ---------------------------------------------------------------- settings
  S.settings = (props = {}) => {
    const s = save.data.settings;
    const slider = (key, onInput) => el("input", { type: "range", min: 0, max: 1, step: 0.05, value: s[key], "aria-label": t(`set.${key}`), on: { input: (e) => { s[key] = Number(e.target.value); save.write(); audio.volumes(); onInput?.(); } } });
    const seg = (opts, cur, set) => { const box = el(".seg"); const draw = () => { box.textContent = ""; for (const [v, label] of opts) box.append(el(`button${cur() === v ? ".on" : ""}`, { on: { click: () => { if (box.classList.contains("locked")) return; audio.tab(); set(v); save.write(); draw(); } } }, label)); }; box.redraw = draw; draw(); return box; };
    // battery saver draws at the cheapest quality: the player's own choice shows dimmed and comes back when it is off
    const quality = seg([["auto", t("set.q.auto")], ["low", t("set.q.low")], ["medium", t("set.q.medium")], ["high", t("set.q.high")]], () => s.quality, (v) => { s.quality = v; app.applyQuality(); });
    const lockQuality = () => { quality.classList.toggle("locked", !!s.saver); quality.setAttribute("aria-disabled", s.saver ? "true" : "false"); for (const b of quality.children) b.disabled = !!s.saver; };
    lockQuality();
    const back = props.from === "pause" ? () => app.pause(true) : () => app.nav("title");
    let sure = false; const reset = el("div");
    const drawReset = () => { reset.textContent = ""; reset.append(sure ? el(".row", null, el("span.grow", null, t("set.reset.sure")), btn(t("set.yes"), () => { save.reset(); app.reload(); }, "red small"), btn(t("set.no"), () => { sure = false; drawReset(); }, "paper small")) : el("button.sub", { style: "text-decoration:underline", on: { click: () => { sure = true; drawReset(); } } }, t("set.reset"))); };
    drawReset();
    return el(".screen.dim", null, el(".topbar", null, el("button.btn.round.paper", { html: ICON.back, on: { click: () => { audio.back(); back(); } } }), el(".h1", { style: "color:#fff" }, t("set.title"))),
      el(".center", null, el(".label.pop", null, tape(), el(".rows.scroll", { style: "min-height:0" },
        el(".row", null, el("span", { style: "width:6em" }, t("set.music")), slider("music")),
        el(".row", null, el("span", { style: "width:6em" }, t("set.sfx")), slider("sfx", () => audio.tally(4))),
        el(".row", null, el("span", { style: "width:6em" }, t("set.quality")), quality),
        el(".row.saver", null, el("span.grow", null, t("set.saver"), el("small.sub", null, t("set.saver.sub"))), seg([[true, t("set.on")], [false, t("set.off")]], () => !!s.saver, (v) => { s.saver = v; app.applyQuality(); quality.redraw(); lockQuality(); })),
        el(".row", null, el("span", { style: "width:6em" }, t("set.lang")), seg([["en", "English"], ["de", "Deutsch"]], () => getLang(), (v) => { s.lang = v; setLang(v); app.nav("settings", props, true); })),
        el(".row", null, el("span.grow", null, t("set.shake")), seg([[true, t("set.on")], [false, t("set.off")]], () => s.shake, (v) => (s.shake = v))),
        el(".row", null, el("span.grow", null, t("set.lefty")), seg([[true, t("set.on")], [false, t("set.off")]], () => s.lefty, (v) => (s.lefty = v))),
        props.from === "pause" ? null : reset))));
  };

  // ---------------------------------------------------------------- pause
  S.pause = () => el(".screen.dim", null, el(".center", null, el(".label.pop", { style: "width:min(20em,100%)" }, tape(), el(".rows", { style: "align-items:stretch;text-align:center" },
    el(".h1", null, t("hud.paused")),
    btn(t("hud.resume"), () => app.pause(false), "red", "play"),
    app.isRace() ? null : btn(t("hud.restart"), () => app.restart(), "paper", "again"),
    btn(t("menu.settings"), () => app.nav("settings", { from: "pause" }), "paper", "gear"),
    btn(t("hud.quit"), () => app.quit(), "paper", "back")))));

  // ---------------------------------------------------------------- results
  /** r: the ride's result, b: what save.bookRide returned, ctx: { kind, routeId, ranks } */
  S.results = ({ r, b, ctx }) => {
    finishThumbs();   // the parcels plop onto the pile as pictures
    const ok = r.why === "delivered" || (r.mode === "endless" && r.count > 0);
    const route = ctx.kind === "route" ? routeById(ctx.routeId) : null;
    const pile = el(".pile"), tally = el(".tally"), extras = el(".rows"), medals = el(".medals"), buttons = el(".footer", { style: "margin-top:.8em;visibility:hidden" });
    const first = ctx.kind === "first";
    const head = el(".head", null, el("span.bigstamp" + (ok ? ".good" : ""), null, t(first && r.count ? "res.delivered" : r.mode === "endless" ? "res.crash" : r.why === "delivered" ? (r.count ? "res.delivered" : "res.empty") : "res.time")), el(".grow", { style: "flex:1" }), medals);
    const line = (label, val, cls = "") => { const v = el("b", null, "0"); tally.append(el("span" + cls, null, label), v); if (cls) v.className = cls.slice(1); return v; };
    // where to ride next: a route this ride opened, else the one after it when it is open
    const idx = route ? ROUTES.indexOf(route) : -1;
    const nextId = b.opened[0] ?? (idx >= 0 && idx < ROUTES.length - 1 && routeOpen(ROUTES[idx + 1].id) && b.medal1 > 0 ? ROUTES[idx + 1].id : null);
    buttons.append(...(first && r.count ? [
      btn(t("res.goto", { name: routeName("oldtown") }), () => app.ride({ kind: "route", routeId: "oldtown" }), "red pulse", "play"),
      btn(t("res.menu"), () => app.toMenu(), "paper")] : [
      btn(t(ctx.kind === "race" ? "net.again" : "res.again"), () => app.rideAgain(), "red", "again"),
      nextId && ctx.kind === "route" ? btn(t("res.next"), () => app.ride({ kind: "route", routeId: nextId }), "sky", "play") : null,
      btn(t("res.menu"), () => app.toMenu(), "paper")]).filter(Boolean));
    const page = el(".screen.dim.results", null, el(".center", null, el(".label.pop.scroll", null, tape(), head, first && r.count ? el(".h2", { style: "margin:.2em 0 .1em" }, t("res.firstDone")) : null, pile, tally, extras, buttons)));
    (async () => {
      audio.stamp();
      await wait(450);
      for (let i = 0; i < r.delivered.length; i++) { // the parcels plop onto a pile, one by one
        const src = thumb(r.delivered[i].id);
        pile.append(src ? el("img", { src, alt: "" }) : el(".ph"));
        audio.tally(i); await wait(Math.max(45, 130 - i * 6));
      }
      const v1 = line(t("res.parcels"), r.count); v1.textContent = r.count;
      const v2 = line(t("res.height")); await countUp(v2, r.cm, 500, (v) => formatHeight(v), (s) => audio.tally(s));
      if (r.stats.dropped) { const v = line(t("res.dropped")); v.textContent = r.stats.dropped; }
      if (r.timeBonus) { const v = line(t("res.timeBonus")); await countUp(v, r.timeBonus, 300, (x) => "+" + Math.round(x)); }
      if (r.clean) { tally.append(el("span", { style: "color:var(--mint-d)" }, t("res.clean")), el("b", null, "✓")); audio.ducked(); await wait(200); }
      const vp = line(t("res.points"), 0, ".total"); await countUp(vp, r.points, 800, undefined, (s) => audio.tally(s));
      if (b.best && r.points > 0) { extras.append(el(".banner", { style: "background:var(--red)" }, icon("cup"), t("res.record"))); audio.ducked(); }
      if (route) { // medals slam in
        for (let k = 1; k <= 3; k++) { const won = b.medal1 >= k, fresh = won && medalFor(route, r.count) >= k; medals.append(star(won ? k : 0, fresh ? "win" : "")); if (fresh) { audio.medal(k); await wait(330); } }
        const next = b.medal1 < 3 ? route.medals[b.medal1] - r.count : 0;
        if (b.medal1 < 3 && next > 0) extras.append(el(".sub", null, t("res.need", { n: next, medal: t(`res.medal${b.medal1 + 1}`) })));
      }
      if (ctx.ranks) extras.append(el(".ranks", null, ctx.ranks.map((p, i) => el(`.rank${p.me ? ".me" : ""}`, null, el("span.n", null, i + 1), el("span.grow", null, p.name), p.done ? `${p.count} · ${formatHeight(p.cm)}` : t("net.dnf")))));
      const vc = line(t("res.coins")); vc.prepend(el("i.coin")); const num = el("span", null, " +0"); vc.textContent = ""; vc.append(el("i.coin"), num);
      await countUp(num, b.coins, 500, (x) => " +" + Math.round(x), () => audio.coin());
      refreshCoins();
      if (b.level1 > b.level0) { extras.append(el(".banner", { style: "background:var(--mint-d)" }, icon("cup"), t("res.level", { n: b.level1 }))); audio.level(); await wait(350); }
      for (const id of b.unlocked) { extras.append(el(".banner", null, el("img", { src: thumb(id) || undefined, alt: "" }), el("div", null, el("small", { style: "display:block;opacity:.7" }, t("res.unlock")), t(`p.${id}`)))); await wait(250); }
      if (b.opened.length) extras.append(el(".banner", { style: "background:var(--sky-d)" }, icon("pin"), b.opened.length > 1 ? t("res.opened2", { a: routeName(b.opened[0]), b: routeName(b.opened[1]) }) : t("res.opened", { name: routeName(b.opened[0]) })));
      if (b.firstTime) extras.append(el(".banner", { style: "background:var(--sun-d)" }, icon("wrench"), t("res.gift")));
      buttons.style.visibility = "";
      buttons.classList.add("pop");
    })();
    return page;
  };

  // ---------------------------------------------------------------- online
  S.online = (props = {}) => {
    const net = app.net, room = net.room;
    const page = el(".screen.dim");
    const leave = () => { audio.back(); net.leave(); app.nav("title"); };
    if (!room) {
      const name = el("input.name", { maxlength: 14, value: app.playerName(), on: { change: (e) => app.setName(e.target.value) } });
      const code = el("input.code", { maxlength: 4, placeholder: "ABCD", autocapitalize: "characters", autocomplete: "off", value: props.code || "", on: { input: (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "")) } });
      const status = el(".sub", { style: "min-height:1.2em;color:var(--red-d)" }, props.error ? t(`net.${props.error}`) : "");
      const busy = (b) => { status.style.color = ""; status.textContent = b ? t("net.connecting") : ""; };
      page.append(el(".topbar", null, backBtn(app), el(".h1", { style: "color:#fff" }, t("net.title"))),
        el(".center", null, el(".label.pop", null, tape(), el(".rows", null,
          el(".row", null, el("span", null, t("net.name")), name),
          btn(t("net.create"), () => { app.setName(name.value); busy(true); net.create(); }, "red", "flag"),
          el(".row", null, code, btn(t("net.join"), () => { if (code.value.length === 4) { app.setName(name.value); busy(true); net.join(code.value); } else audio.nope(); }, "sky")),
          status, el(".sub", null, t("menu.online.sub"))))));
      if (props.code && !props.error) setTimeout(() => { busy(true); net.join(props.code); }, 300);
      return page;
    }
    const me = room.players.find((p) => p.id === room.me), host = room.host === room.me;
    const routes = el(".seg", null, ROUTES.map((r) => el(`button${room.route === r.id ? ".on" : ""}`, { disabled: !host, on: { click: () => { audio.tab(); net.setRoute(r.id); } } }, routeName(r.id))));
    const copy = el("button.btn.small.paper", { html: ICON.copy, on: { click: () => { navigator.clipboard?.writeText(room.code).then(() => { copy.lastChild.textContent = t("net.copied"); }).catch(() => {}); } } }, t("net.copy"));
    page.append(el(".topbar", null, el("button.btn.round.paper", { html: ICON.back, "aria-label": t("net.leave"), on: { click: leave } }), el(".h1", { style: "color:#fff" }, t("net.title"))),
      el(".center", null, el(".label.pop", { style: "width:min(34em,100%)" }, tape(), el(".rows.scroll", { style: "min-height:0" },
        el(".row", null, el("div", null, el(".sub", null, t("net.code")), el(".h1", { style: "letter-spacing:.2em;font-size:2.6em" }, room.code)), el(".grow"), copy),
        el(".sub", null, t("net.invite")),
        el(".ranks", null, room.players.map((p) => el(`.rank${p.id === room.me ? ".me" : ""}`, null, el("span.dotc", { style: `background:${hex(JERSEYS[p.look?.jersey]?.hex ?? 0xff8a3c)}` }), el("span.grow", null, p.name), p.id === room.host ? el("span.chip", { style: "font-size:.8em" }, t("net.host")) : null, p.id === room.me ? el("span.sub", null, t("net.you")) : null))),
        el(".row", null, el("span", null, t("net.route")), routes),
        host ? el(".footer", null, btn(t("net.start"), () => net.start(), "big red pulse", "play")) : el(".sub", { style: "text-align:center" }, t("net.wait")),
        host && room.players.length < 2 ? el(".sub", { style: "text-align:center" }, t("net.solo")) : null))));
    return page;
  };

  S.loading = () => el(".loading", null, el(".loadbox"), el(".loadtext", null, t("load.building")), el(".loadbar", null, el("i", { id: "loadbar" })));

  function refreshCoins() { for (const n of document.querySelectorAll("[data-coins]")) n.textContent = save.data.coins; }
  return { S, refreshCoins };
}
