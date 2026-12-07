// Small maths helpers shared by the simulation and the renderer.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach: moves a toward b with time constant 1/rate. */
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
export function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

/** A small seeded random generator (mulberry32). */
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 1:23.4 from seconds. */
export function formatTime(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}
export function formatClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}
/** 4.25 m from centimetres. */
/** 4.25 m (4,25 m in German: the page's language is set by i18n.js). */
export const formatHeight = (cm) => {
  const s = (cm / 100).toFixed(2);
  return `${typeof document !== "undefined" && document.documentElement.lang === "de" ? s.replace(".", ",") : s} m`;
};

/** The UTC day, counted from 1 January 1970 (so yesterday is always today - 1). */
export const utcDay = (d = new Date()) => Math.floor(d.getTime() / 864e5);
