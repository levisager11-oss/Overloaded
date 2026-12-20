// Sound. Effects are made here from oscillators and noise; music are files in /music.
import { clamp } from "../util.js";
import { save } from "./save.js";

let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null, roll = null, wind = null, rain = null, surf = null;
const weather = { rain: 0, sea: 0 };
// The music loops: where the loop starts in the file and how long it is (seconds). Each file
// has a little of the loop's end before it and of its start after it, so the join is seamless.
const LOOPS = { ride: [0.3, 99.31279], menu: [0.3, 100.00107], night: [0.3, 106.6688], districts: [0.3, 96] };
const music = { src: null, gain: null, name: "", want: "", files: new Map(), ticket: 0 };

function boot() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 4; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // two loops that are always there and only change loudness: tyres and wind
  roll = loop(420, "bandpass", 0.9); wind = loop(900, "highpass", 0.4);
  // and two for the weather: rain on the docks, waves at the beach
  rain = loop(5200, "highpass", 0.3); surf = loop(380, "lowpass", 0.6);
  volumes();
  return true;
}
function loop(freq, type, q) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start();
  return { f, g };
}
function volumes() {
  if (!ctx) return;
  sfxBus.gain.value = save.data.settings.sfx;
  musicBus.gain.value = save.data.settings.music * 0.55;
}

/** A tone: freq (or [from, to]), seconds, type, loudness, when (seconds from now). */
function tone(freq, dur, type = "sine", vol = 0.2, when = 0, attack = 0.005) {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  if (Array.isArray(freq)) { o.frequency.setValueAtTime(freq[0], t); o.frequency.exponentialRampToValueAtTime(Math.max(20, freq[1]), t + dur); } else o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, freq, vol = 0.3, when = 0, type = "lowpass", q = 0.7, sweepTo = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loopStart = Math.random(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.03);
}
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568, 1760, 2093];

export const audio = {
  /** Browsers only allow sound after a tap or key: call this from one. */
  unlock() { if (boot() && ctx.state === "suspended" && !document.hidden) ctx.resume(); if (ctx && music.want !== music.name) audio.music(music.want); },
  volumes,
  // ---- the ride
  pick(n = 1, silly = false) { const f = NOTES[Math.min(NOTES.length - 1, n - 1)]; tone(f, 0.16, "triangle", 0.22); tone(f * 1.5, 0.2, "sine", 0.12, 0.05); noise(0.07, 1800, 0.12, 0, "bandpass", 1.2); if (silly) { tone(f * 2, 0.25, "sine", 0.1, 0.11); tone(f * 2.5, 0.3, "sine", 0.08, 0.17); } },
  thud(power = 1) { noise(0.16, 260, 0.34 * power, 0, "lowpass"); tone([150, 60], 0.14, "sine", 0.3 * power); },
  shed(n = 1) { for (let i = 0; i < Math.min(n, 4); i++) { noise(0.13, 420 - i * 40, 0.28, i * 0.07, "bandpass", 0.9); tone([210 - i * 20, 90], 0.12, "triangle", 0.16, i * 0.07); } },
  crash() { noise(0.5, 2600, 0.5, 0, "lowpass", 0.5, 200); tone([220, 50], 0.4, "sawtooth", 0.2); for (let i = 0; i < 5; i++) tone(900 + Math.random() * 1600, 0.07, "square", 0.05, 0.08 + i * 0.07); },
  duck() { noise(0.22, 500, 0.16, 0, "bandpass", 0.8, 2400); },
  ducked() { tone([700, 1400], 0.12, "sine", 0.16); tone([1050, 2100], 0.14, "sine", 0.1, 0.07); },
  whoosh() { noise(0.3, 900, 0.18, 0, "bandpass", 0.7, 300); },
  bump(kind) { if (kind === "rails") { tone(1800, 0.05, "square", 0.06); tone(1500, 0.05, "square", 0.06, 0.09); noise(0.12, 300, 0.25); } else { noise(0.14, 200, 0.3); tone([120, 70], 0.12, "sine", 0.25); } },
  land() { noise(0.12, 240, 0.28); tone([110, 60], 0.1, "sine", 0.22); },
  strap() { for (let i = 0; i < 6; i++) tone(500 + i * 130, 0.04, "square", 0.07, i * 0.03); tone(1320, 0.3, "triangle", 0.14, 0.2); },
  tick(n) { tone(n <= 3 ? 1320 : 880, 0.07, "square", 0.1); },
  count(go) { if (go) { tone(1046, 0.4, "triangle", 0.25); tone(1568, 0.5, "sine", 0.15, 0.02); } else tone(523, 0.16, "triangle", 0.22); },
  /** The tower creaks when it leans close to the edge. k: 0..1 how close. */
  creak(k = 1) { const f = 150 + Math.random() * 60; noise(0.28, 900 + Math.random() * 400, 0.09 * k, 0, "bandpass", 7, 600); tone([f, f * 0.78], 0.26, "sawtooth", 0.03 * k, 0, 0.04); tone([f * 2.01, f * 1.6], 0.2, "triangle", 0.025 * k, 0.04, 0.03); },
  meow() { tone([720, 980], 0.12, "sawtooth", 0.07); tone([980, 560], 0.28, "sawtooth", 0.07, 0.12); },
  bank() { [0, 2, 4, 5].forEach((k, i) => tone(NOTES[k], 0.2, "triangle", 0.2, i * 0.07)); noise(0.25, 5000, 0.1, 0.1, "highpass"); },
  bell(kind = "ding") {
    if (kind === "honk") { tone([230, 200], 0.22, "sawtooth", 0.22); tone([345, 300], 0.22, "square", 0.08); }
    else if (kind === "squeak") { tone([900, 1900], 0.09, "sine", 0.2); tone([1900, 800], 0.12, "sine", 0.18, 0.09); }
    else if (kind === "cowbell") { tone(560, 0.3, "square", 0.14); tone(845, 0.3, "square", 0.1); }
    else { tone(2093, 0.5, "sine", 0.2); tone(2637, 0.6, "sine", 0.12); tone(2093, 0.5, "sine", 0.16, 0.16); tone(2637, 0.6, "sine", 0.1, 0.16); }
  },
  wind() { noise(0.9, 400, 0.12, 0, "bandpass", 0.5, 1400); },
  splash(power = 1) { noise(0.35, 1800, 0.3 * power, 0, "bandpass", 0.8, 500); noise(0.2, 4000, 0.12 * power, 0.04, "highpass"); for (let i = 0; i < 3; i++) tone(900 + Math.random() * 900, 0.05, "sine", 0.04, 0.05 + i * 0.05); },
  /** The ride's background: rain 0..1, sea 0..1. */
  weather(rainK = 0, seaK = 0) { weather.rain = rainK; weather.sea = seaK; },
  // ---- screens
  click() { tone([520, 780], 0.06, "triangle", 0.14); },
  back() { tone([520, 340], 0.07, "triangle", 0.12); },
  tab() { tone(660, 0.04, "triangle", 0.1); },
  nope() { tone([200, 150], 0.14, "square", 0.1); },
  buy() { [0, 2, 4, 7].forEach((k, i) => tone(NOTES[k], 0.14, "triangle", 0.2, i * 0.06)); noise(0.2, 6000, 0.08, 0.2, "highpass"); },
  stamp() { noise(0.12, 300, 0.4); tone([180, 70], 0.14, "sine", 0.35); },
  tally(i = 0) { tone(NOTES[Math.min(10, i)] , 0.06, "triangle", 0.12); },
  coin() { tone(1568, 0.06, "square", 0.07); tone(2093, 0.18, "square", 0.07, 0.06); },
  medal(n) { const base = [0, 3, 5][n - 1] ?? 0; [0, 2, 4].forEach((k, i) => tone(NOTES[base + k], 0.35, "triangle", 0.2, i * 0.09)); tone(NOTES[base + 4] * 2, 0.6, "sine", 0.1, 0.3); },
  fanfare(good = true) { if (good) [0, 2, 4, 7, 4, 7].forEach((k, i) => { tone(NOTES[k], 0.22, "triangle", 0.2, i * 0.11); tone(NOTES[k] / 2, 0.22, "square", 0.05, i * 0.11); }); else [4, 2, 1, 0].forEach((k, i) => tone(NOTES[k] / 2, 0.3, "triangle", 0.18, i * 0.16)); },
  level() { [0, 2, 4, 5, 7, 9].forEach((k, i) => tone(NOTES[k], 0.2, "triangle", 0.16, i * 0.07)); },
  /** Called every frame while riding: speed 0..1, rough 0..1 (cobbles), gust 0..1. */
  ride(speed, rough, gust, on = true) {
    if (!ctx) return;
    const t = ctx.currentTime;
    roll.g.gain.setTargetAtTime(on ? clamp(speed * (0.05 + rough * 0.16), 0, 0.2) : 0, t, 0.08);
    roll.f.frequency.setTargetAtTime(260 + speed * 500 + rough * 500, t, 0.1);
    wind.g.gain.setTargetAtTime(on ? clamp(speed * speed * 0.045 + Math.abs(gust) * 0.12, 0, 0.2) : 0, t, 0.12);
    wind.f.frequency.setTargetAtTime(600 + speed * 900, t, 0.2);
    rain.g.gain.setTargetAtTime(weather.rain * 0.06, t, 0.4);
    // waves come and go every few seconds
    surf.g.gain.setTargetAtTime(weather.sea * (0.03 + 0.045 * Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1))), t, 0.3);
  },
  /** Plays /music/<name>.mp3 as an endless loop ("" = silence). Fades between tracks. */
  music(name) {
    music.want = name;
    if (!ctx || name === music.name) return;
    music.name = name;
    const ticket = ++music.ticket;
    if (music.src) {
      const old = music.src, og = music.gain;
      og.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      setTimeout(() => { try { old.stop(); } catch { /* stopped */ } old.disconnect(); og.disconnect(); }, 1100);
      music.src = null; music.gain = null;
    }
    if (!name || !LOOPS[name]) return;
    let file = music.files.get(name);
    if (!file) { file = fetch(`${import.meta.env.BASE_URL}music/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("no music")))); music.files.set(name, file); }
    file.then((bytes) => ctx.decodeAudioData(bytes.slice(0))).then((buf) => {
      if (ticket !== music.ticket) return;                 // another track was asked for meanwhile
      const [start, len] = LOOPS[name];
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; src.loop = true; src.loopStart = start; src.loopEnd = Math.min(buf.duration, start + len);
      g.gain.value = 0; g.gain.setTargetAtTime(music.low ? 0.35 : 1, ctx.currentTime + 0.05, 0.4);
      src.connect(g); g.connect(musicBus);
      src.start(0, start);
      music.src = src; music.gain = g;
    }).catch(() => { music.files.delete(name); if (ticket === music.ticket) music.name = ""; });
  },
  /** Quieter music while something else should be heard (pause, results). */
  duckMusic(on) { music.low = on; if (music.gain && ctx) music.gain.gain.setTargetAtTime(on ? 0.35 : 1, ctx.currentTime, 0.2); },
  pauseAll(on) { if (!ctx) return; if (on) ctx.suspend(); else ctx.resume(); },
};
document.addEventListener("visibilitychange", () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });
