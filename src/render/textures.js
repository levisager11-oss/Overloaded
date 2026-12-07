// Road surfaces, painted once onto small canvases and repeated along the road.
import * as THREE from "three";
import { rng } from "../util.js";

function canvasTex(size, paint, aniso) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  paint(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
function speckle(g, s, r, n, a, b, alpha = 0.5, size = 2) {
  for (let i = 0; i < n; i++) {
    const v = a + (b - a) * r();
    g.fillStyle = `rgba(${v | 0},${v | 0},${(v * 1.05) | 0},${alpha})`;
    const w = 1 + r() * size;
    g.fillRect(r() * s, r() * s, w, w);
  }
}

/** One material per surface. The texture covers 4 × 4 metres. */
export function roadMaterials(aniso = 4) {
  const r = rng(11);
  const mk = (paint, rough, extra = {}) => new THREE.MeshStandardMaterial({ map: canvasTex(256, paint, aniso), roughness: rough, metalness: 0, ...extra });
  const asphalt = (base) => (g, s) => {
    g.fillStyle = rgb(...base); g.fillRect(0, 0, s, s);
    speckle(g, s, r, 2600, 60, 150, 0.22, 2);
    speckle(g, s, r, 500, 170, 230, 0.2, 1.5);
  };
  const cobble = (g, s) => {
    g.fillStyle = "#5d5a66"; g.fillRect(0, 0, s, s);
    const n = 8, cell = s / n;
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) {
      const ox = (y % 2) * cell * 0.5;
      const v = 150 + r() * 50, w = r() * 14 - 7;
      g.fillStyle = rgb(v + 8 + w, v + w * 0.4, v - 6);
      roundRect(g, x * cell + ox + 2, y * cell + 2, cell - 4, cell - 4, cell * 0.28);
      g.fillStyle = "rgba(255,255,255,0.18)";
      roundRect(g, x * cell + ox + 4, y * cell + 3, cell - 10, cell * 0.3, cell * 0.14);
    }
  };
  const bricks = (g, s) => {
    g.fillStyle = "#9c6f5a"; g.fillRect(0, 0, s, s);
    const rows = 12, bh = s / rows, bw = s / 6;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 6; x++) {
      const ox = (y % 2) * bw * 0.5;
      const k = r();
      g.fillStyle = rgb(206 + k * 30, 140 + k * 26, 104 + k * 20);
      roundRect(g, x * bw + ox + 1.5, y * bh + 1.5, bw - 3, bh - 3, 3);
    }
    speckle(g, s, r, 500, 90, 140, 0.12, 2);
  };
  const gravel = (g, s) => {
    g.fillStyle = "#d8c7a0"; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const v = r();
      g.fillStyle = rgb(190 + v * 55, 172 + v * 50, 130 + v * 50);
      g.beginPath(); g.ellipse(r() * s, r() * s, 1.5 + r() * 3, 1.2 + r() * 2.4, r() * 3, 0, 7); g.fill();
    }
    speckle(g, s, r, 400, 110, 150, 0.25, 1.5);
  };
  const planks = (g, s) => {
    // boards lie across the road: lines along x
    const n = 8, bh = s / n;
    for (let y = 0; y < n; y++) {
      const k = r();
      g.fillStyle = rgb(196 + k * 26, 150 + k * 22, 98 + k * 18);
      g.fillRect(0, y * bh, s, bh);
      g.strokeStyle = "rgba(110,70,35,0.25)"; g.lineWidth = 1;
      for (let i = 0; i < 4; i++) { const yy = y * bh + 4 + r() * (bh - 8); g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(s * 0.3, yy + r() * 5 - 2.5, s * 0.6, yy + r() * 5 - 2.5, s, yy); g.stroke(); }
      g.fillStyle = "rgba(60,36,18,0.75)"; g.fillRect(0, y * bh, s, 2.5);
      g.fillStyle = "rgba(70,50,40,0.8)";
      for (const x of [18, s / 2 - 12, s / 2 + 12, s - 18]) { g.beginPath(); g.arc(x, y * bh + bh / 2, 2.2, 0, 7); g.fill(); }
    }
    g.fillStyle = "rgba(60,36,18,0.7)"; g.fillRect(s / 2 - 1.5, 0, 3, s);
  };
  const sand = (g, s) => {
    g.fillStyle = "#f0dca4"; g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(200,170,110,0.35)"; g.lineWidth = 3;
    for (let y = 0; y < s; y += 16) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin((x / s) * Math.PI * 4 + y) * 3); g.stroke(); }
    speckle(g, s, r, 900, 200, 250, 0.3, 1.5);
  };
  return [
    mk(asphalt([112, 116, 134]), 0.86),
    mk(cobble, 0.8),
    mk(gravel, 0.95),
    mk(planks, 0.78),
    mk(asphalt([62, 68, 92]), 0.16, { metalness: 0.1 }),
    mk(sand, 0.95),
    mk(bricks, 0.82),
  ];
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
}

/** A soft round dot, for glows and dust. */
export function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
