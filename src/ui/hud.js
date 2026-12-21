// What is on screen while riding: the stack counter, the clock, the spirit level that shows
// how close the tower is to tipping, warnings, and the touch controls.
import { el, ICON, star } from "./dom.js";
import { t } from "../game/i18n.js";
import { formatClock, formatHeight, clamp } from "../util.js";
import { input } from "../game/input.js";
import { save } from "../game/save.js";
import { VMAX } from "../sim/bike.js";

export function createHud(app) {
  const root = document.getElementById("hud"), touchRoot = document.getElementById("touch");
  let nodes = null, last = {}, toastN = 0, hintTimer = 0;

  function build({ medals, kind }) {
    root.textContent = ""; touchRoot.textContent = "";
    const n = {};
    n.speed = el(".speed");
    n.progressBar = el("i");
    n.count = el("span.n", null, "0"); n.cm = el("span.cm", null, "0.00 m");
    n.strap = el("i"); n.strapBar = el(".strapbar.hide", null, n.strap);
    n.pips = medals ? el(".pips", null, [1, 2, 3].map((m) => star(0, ""))) : null;
    n.plate = el("div", null, el(".plate", null, n.count, el("div", null, n.cm, el("small", null, t("hud.parcels"))), n.strapBar), n.pips);
    n.time = el("span", null, "0:00"); n.hearts = kind === "endless" ? el("span.hearts", { html: ICON.heart.repeat(3) }) : null;
    n.clock = el(`.clock${kind === "race" || kind === "first" ? ".hide" : ""}`, null, n.hearts, n.time);
    n.pause = el("button.btn.round.paper.tap", { html: ICON.pause, on: { click: () => app.pause(true) }, "aria-label": t("hud.paused") });
    n.level = el(".level", null, (n.bubble = el(".bubble")));
    n.sign = el(".sign.hide", null, el("div", null, (n.signText = el("b"))));
    n.toasts = el(".toasts");
    n.countdown = el(".count");
    n.wind = el(".wind.hide", { html: ICON.wind.repeat(3) });
    n.racers = el(".racers");
    n.hint = el(".hint.hide");
    n.coach = el(".coach.hide");
    root.append(n.coach, n.speed, el(".progress", null, n.progressBar), el(".hud-top", null, n.plate, el(".mid", null, n.clock), n.pause), n.wind, n.racers, n.sign, n.toasts, n.level, n.hint, n.countdown);
    // touch controls (only shown once a finger touches the screen, or on phones)
    const lefty = save.data.settings.lefty;
    touchRoot.className = lefty ? "lefty" : "";
    n.knob = el(".knob");
    n.zone = el(".zone", null, n.knob);
    n.brake = el("button.pad", { html: ICON.hand }, t("hud.brake"));
    n.duck = el("button.pad.duck", { html: ICON.down }, t("hud.duckBtn"));
    n.bell = el("button.pad.bell", { html: ICON.bell, "aria-label": t("garage.bell") });
    n.steerHint = el(".steerhint", { html: ICON.arrows }, t("hud.steer"));
    touchRoot.append(n.zone, el(".pads", null, n.bell, n.duck, n.brake), n.steerHint);
    input.bindTouch({ zone: n.zone, knob: n.knob, brakeBtn: n.brake, duckBtn: n.duck, bellBtn: n.bell });
    const coarse = matchMedia("(pointer: coarse)").matches;
    touchRoot.classList.toggle("hide", !coarse);
    n.zone.addEventListener("pointerdown", () => n.steerHint.classList.add("hide"), { once: true });
    window.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") touchRoot.classList.remove("hide"); }, { once: true });
    nodes = n; last = {}; n.medals = medals;
  }

  return {
    show(o) { build(o); root.classList.remove("hide"); },
    hide() { root.classList.add("hide"); touchRoot.classList.add("hide"); root.textContent = ""; touchRoot.textContent = ""; nodes = null; },
    update(v) {
      const n = nodes; if (!n) return;
      if (v.count !== last.count) {
        n.count.textContent = v.count; n.count.classList.remove("bump"); void n.count.offsetWidth; if (v.count > (last.count ?? 0)) n.count.classList.add("bump");
        if (n.pips) [...n.pips.children].forEach((s, i) => { const got = v.count >= n.medals[i]; s.setAttribute("class", `star ${got ? "m" + (i + 1) + " got" : ""}`); });
        last.count = v.count;
      }
      if (v.cm !== last.cm) { n.cm.textContent = formatHeight(v.cm); last.cm = v.cm; }
      const sec = Math.ceil(v.clock);
      if (sec !== last.sec) { n.time.textContent = formatClock(sec); n.clock.classList.toggle("low", sec <= 10 && v.state === "riding"); last.sec = sec; }
      if (n.hearts && v.hearts !== last.hearts) { [...n.hearts.children].forEach((h, i) => h.classList.toggle("off", i >= v.hearts)); last.hearts = v.hearts; }
      // (styles are only written when they change: every write can make the browser lay the page out again)
      const prog = `${(v.progress * 100).toFixed(1)}%`;
      if (prog !== last.prog) { n.progressBar.style.width = prog; last.prog = prog; }
      // the spirit level: the bubble runs to the side the tower leans to
      const bub = `translateX(${(clamp(v.roll, -1, 1) * 46).toFixed(1)}%) scale(${(1 + v.lean * 0.25).toFixed(2)})`, left = `${(50 + clamp(v.roll, -1, 1) * 40).toFixed(1)}%`;
      if (bub !== last.bub) { n.bubble.style.transform = bub; last.bub = bub; }
      if (left !== last.left) { n.bubble.style.left = left; last.left = left; }
      const zone = v.lean > 0.8 ? 2 : v.lean > 0.55 ? 1 : 0;
      if (zone !== last.zone) { n.level.classList.toggle("warn", zone === 1); n.level.classList.toggle("danger", zone === 2); last.zone = zone; }
      if ((v.count === 0) !== last.empty) { n.level.classList.toggle("hide", v.count === 0); last.empty = v.count === 0; }
      // low things ahead
      const g = v.gate && v.gate.duck && v.count + 1 > 0 ? v.gate : null, key = g ? (g.dist < 40 ? 1 : 0) : 0;
      if (key !== last.sign) { n.sign.classList.toggle("hide", !key); if (key) { n.signText.innerHTML = ICON.down + t("hud.duck"); } last.sign = key; }
      const strap = v.strap > 0;
      if (strap !== last.strapOn) { n.strapBar.classList.toggle("hide", !strap); last.strapOn = strap; }
      if (strap) { const sw = `${((v.strap / 9) * 100).toFixed(1)}%`; if (sw !== last.sw) { n.strap.style.width = sw; last.sw = sw; } }
      const w = Math.abs(v.wind) > 0.6 ? Math.sign(v.wind) : 0;
      if (w !== last.w) { n.wind.classList.toggle("hide", !w); n.wind.classList.toggle("l", w < 0); last.w = w; }
      const op = clamp((v.speed / VMAX - 0.82) * 2.2, 0, 0.5).toFixed(2);
      if (op !== last.op) { n.speed.style.opacity = op; last.op = op; }
    },
    toast(text, cls = "") {
      const n = nodes; if (!n) return;
      const e = el(`.toast${cls ? "." + cls : ""}`, { style: `margin-left:${((toastN++ % 3) - 1) * 4}em` }, text);
      n.toasts.append(e);
      while (n.toasts.children.length > 3) n.toasts.firstChild.remove();
      setTimeout(() => e.remove(), 1300);
    },
    count(text) { const n = nodes; if (!n) return; n.countdown.textContent = ""; if (text !== "") n.countdown.append(el("span", null, text)); },
    /** The first ride's step card: text, which step (0-based) of n. null hides it. */
    coach(text, step = 0, count = 5) {
      const n = nodes; if (!n) return;
      if (!text) { n.coach.classList.add("hide"); return; }
      n.coach.textContent = "";
      n.coach.append(el(".pips", null, Array.from({ length: count }, (_, i) => el(`i${i < step ? ".done" : i === step ? ".on" : ""}`))), el("b", null, text));
      n.coach.classList.remove("hide", "pop"); void n.coach.offsetWidth; n.coach.classList.add("pop");
    },
    hint(text, ms = 4200) { const n = nodes; if (!n) return; clearTimeout(hintTimer); n.hint.textContent = text; n.hint.classList.remove("hide"); hintTimer = setTimeout(() => nodes?.hint.classList.add("hide"), ms); },
    /** Online: who is where. list: [{ name, count, me, done }] sorted by place. */
    racers(list) { const n = nodes; if (!n) return; n.racers.textContent = ""; list.forEach((r, i) => n.racers.append(el(`div${r.me ? ".me" : ""}`, null, `${i + 1}.`, el("span", null, r.name), el("b", null, r.count)))); },
  };
}
