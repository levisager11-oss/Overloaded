// Controls. Keys: arrows / A D steer, down / S / space brakes, up / W / shift ducks.
// Touch: drag the left half sideways to steer; the right half has brake and duck buttons.
import { clamp } from "../util.js";

const keys = new Set();
const touch = { steerId: null, x0: 0, steer: 0, brake: false, duck: false };
const once = { bell: false, pause: false };
let pad = { steer: 0, brake: false, duck: false };

const STEER_KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "KeyB" || e.code === "Enter") once.bell = true;
  if (e.code === "Escape" || e.code === "KeyP") once.pause = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code) && !/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());

function gamepad() {
  const g = navigator.getGamepads?.()[0];
  if (!g) { pad.steer = 0; pad.brake = pad.duck = false; return; }
  const x = g.axes[0] || 0;
  pad.steer = Math.abs(x) > 0.12 ? x : (g.buttons[15]?.pressed ? 1 : 0) - (g.buttons[14]?.pressed ? 1 : 0);
  pad.brake = !!(g.buttons[0]?.pressed || g.buttons[6]?.pressed);
  pad.duck = !!(g.buttons[1]?.pressed || g.buttons[2]?.pressed || g.buttons[7]?.pressed);
  if (g.buttons[9]?.pressed && !pad.start) once.pause = true;
  pad.start = !!g.buttons[9]?.pressed;
}

let kSteer = 0;
export const input = {
  touchUsed: false,
  /** The state for one step of the ride. dt in seconds (keys ramp up so taps steer gently). */
  read(dt) {
    gamepad();
    let want = 0;
    for (const k in STEER_KEYS) if (keys.has(k)) want += STEER_KEYS[k];
    want = clamp(want, -1, 1);
    kSteer += clamp(want - kSteer, -dt * (want === 0 ? 9 : 5.5), dt * (want === 0 ? 9 : 5.5));
    const steer = clamp(kSteer + touch.steer + pad.steer, -1, 1);
    return {
      steer,
      brake: keys.has("ArrowDown") || keys.has("KeyS") || keys.has("Space") || touch.brake || pad.brake,
      duck: keys.has("ArrowUp") || keys.has("KeyW") || keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.duck || pad.duck,
    };
  },
  take(what) { if (what === "pause") gamepad(); const v = once[what]; once[what] = false; return v; },
  any() { return keys.size > 0 || touch.steerId !== null || touch.brake || touch.duck; },
  touch,
  /**
   * Wires the touch controls: zone is the steering area (an element), brakeBtn and duckBtn
   * are the buttons, knob shows where the thumb is.
   */
  bindTouch({ zone, knob, brakeBtn, duckBtn, bellBtn }) {
    const RANGE = 70; // pixels of thumb travel for full lock
    const show = () => { if (knob) { knob.style.opacity = touch.steerId === null ? "" : "1"; knob.style.setProperty("--kx", `${touch.steer * 100}%`); } };
    zone.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; input.touchUsed = true; touch.steerId = e.pointerId; touch.x0 = e.clientX; touch.steer = 0; zone.setPointerCapture(e.pointerId); if (knob) { const r = zone.getBoundingClientRect(); knob.style.left = `${e.clientX - r.left}px`; knob.style.top = `${e.clientY - r.top}px`; } show(); });
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId !== touch.steerId) return;
      let dx = e.clientX - touch.x0;
      if (Math.abs(dx) > RANGE) { touch.x0 += dx - Math.sign(dx) * RANGE; dx = Math.sign(dx) * RANGE; }   // the centre follows a thumb that overshoots
      const v = dx / RANGE;
      touch.steer = Math.sign(v) * Math.pow(Math.abs(v), 1.3);
      show();
    });
    const end = (e) => { if (e.pointerId === touch.steerId) { touch.steerId = null; touch.steer = 0; show(); } };
    zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);
    const hold = (el, key) => {
      if (!el) return;
      const set = (v) => (e) => { e.preventDefault(); if (v) input.touchUsed = true; touch[key] = v; el.classList.toggle("on", v); };
      el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); set(true)(e); });
      el.addEventListener("pointerup", set(false)); el.addEventListener("pointercancel", set(false)); el.addEventListener("lostpointercapture", set(false));
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    };
    hold(brakeBtn, "brake"); hold(duckBtn, "duck");
    bellBtn?.addEventListener("pointerdown", (e) => { e.preventDefault(); once.bell = true; });
  },
  reset() { keys.clear(); touch.steerId = null; touch.steer = 0; touch.brake = touch.duck = false; kSteer = 0; once.bell = once.pause = false; },
};
