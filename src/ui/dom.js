// Small helpers for building the screens, and the icons.
export function el(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split(".");
  const e = document.createElement(name || "div");
  if (cls.length) e.className = cls.join(" ");
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === "on") for (const ev in v) e.addEventListener(ev, v[ev]);
    else if (k === "style") e.style.cssText = v;
    else if (k === "html") e.innerHTML = v;       // only ever our own icons
    else if (k === "class") e.className += " " + v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const STAR_PATH = "M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.8z";
export const ICON = {
  bike: svg('<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-8h6l3 8M9.5 8.5l3.5 8 3-8M8 8.5h3M15 6h2.5"/>'),
  pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),
  loop: svg('<path d="M7.500 8C4 8 2.500 10 2.500 12s1.500 4 5 4c4.500 0 4.500-8 9-8 3.500 0 5 2 5 4s-1.500 4-5 4c-4.500 0-4.500-8-9-8z"/>'),
  day: svg('<rect x="3.500" y="5" width="17" height="15" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
  flag: svg('<path d="M5 21V4M5 4h10l-2 4 2 4H5"/><circle cx="18.500" cy="17.500" r="2.500"/>'),
  wrench: svg('<path d="M14.500 6.500a4.500 4.500 0 0 0-5.800 5.800L3.500 17.500v3h3l5.200-5.200a4.500 4.500 0 0 0 5.800-5.800l-3 3-2.500-.5-.5-2.500z"/>'),
  book: svg('<path d="M4 5.500A2.500 2.500 0 0 1 6.500 3H20v15H6.500A2.500 2.500 0 0 0 4 20.500zM4 20.500A2.500 2.500 0 0 0 6.500 23H20M9 8h6"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>'),
  back: svg('<path d="M14 5l-7 7 7 7"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  play: svg('<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>'),
  lock: svg('<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>'),
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.300-8-11.200C4 6.600 6.300 4.500 8.900 4.500c1.300 0 2.500.6 3.100 1.700.6-1.100 1.800-1.700 3.100-1.700 2.600 0 4.900 2.100 4.900 5.300C20 15.700 12 21 12 21z"/></svg>',
  down: svg('<path d="M12 4v15M5.500 12.500L12 19l6.500-6.500"/>', 'stroke-width="3.400"'),
  wind: svg('<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/>'),
  bell: svg('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4M12 3v2"/>'),
  hand: svg('<circle cx="12" cy="12" r="8.500"/><path d="M8.500 8.500l7 7M15.500 8.500l-7 7"/>'),
  cup: svg('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4.500a2.500 2.500 0 0 0 2.700 4M17 5.500h2.500a2.500 2.500 0 0 1-2.700 4M12 14v4M8.500 20.500h7"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  again: svg('<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4.500v4.500h4.500"/>'),
  arrows: svg('<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>'),
  box: svg('<path d="M3.500 8L12 3.500 20.500 8v8.500L12 21l-8.500-4.500zM3.500 8L12 12.500 20.500 8M12 12.500V21"/>'),
  hat: svg('<path d="M3 17.500h18M6.500 17.500V11a5.500 5.500 0 0 1 11 0v6.500"/>'),
  shirt: svg('<path d="M8.500 4L4 6.500 5.500 10.500 8 9.500V20h8V9.500l2.500 1L20 6.500 15.500 4a3.500 3.500 0 0 1-7 0z"/>'),
  face: svg('<circle cx="12" cy="12" r="8.500"/><path d="M8.500 10v.6M15.500 10v.6M8 14.200c1.100 1.600 2.400 2.300 4 2.300s2.900-.7 4-2.300"/>'),
  hair: svg('<path d="M4.500 20v-8a7.500 7.500 0 0 1 15 0v8"/><path d="M8.500 20v-6c3.500 0 6-1.500 7-4 .3 1.500 0 2.500 0 4v6"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" stroke-width="3.200"/>'),
  drop: svg('<path d="M12 3.500s6 6.300 6 10.500a6 6 0 0 1-12 0c0-4.200 6-10.500 6-10.500z"/>'),
};
export const star = (level = 0, cls = "") => el(`span`, { html: `<svg class="star ${level ? "m" + level : ""} ${cls}" viewBox="0 0 24 24"><path d="${STAR_PATH}"/></svg>` }).firstChild;
export const icon = (name) => el("span", { html: ICON[name], style: "display:contents" });

/** Counts a number up inside an element. */
export function countUp(node, to, ms = 700, fmt = (v) => Math.round(v), onStep) {
  const t0 = performance.now(); let last = -1;
  return new Promise((done) => {
    const f = (now) => {
      const k = Math.min(1, (now - t0) / ms), v = to * (1 - Math.pow(1 - k, 3));
      node.textContent = fmt(v);
      const step = Math.floor(k * 12); if (step !== last) { last = step; onStep?.(step); }
      if (k < 1) requestAnimationFrame(f); else done();
    };
    requestAnimationFrame(f);
  });
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
