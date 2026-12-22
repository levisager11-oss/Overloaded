// Dev only: all the little pictures of the garage, the wardrobe and the parcel book on one page.
import { createMaterials } from "../src/render/engine.js";
import { makeThumbs, wantThumbs, lookKey, parcelKey, fillThumbs } from "../src/ui/thumbs.js";
import { SHOP, DEFAULT_LOOK } from "../src/data/bikes.js";
import { PARCEL_IDS } from "../src/data/parcels.js";
const look = { ...DEFAULT_LOOK, hair: "curly", skin: "honey", jersey: "teal", paint: "sky" }, keys = [];
for (const kind of ["bike", "part", "bell", "hat", "hair", "face", "wear"]) for (const id in SHOP[kind]) keys.push(lookKey(kind, id, look));
for (const id of PARCEL_IDS) keys.push(parcelKey(id));
for (const k of keys) { const i = document.createElement("img"); i.dataset.thumb = k; i.title = k; document.getElementById("g").append(i); }
makeThumbs(createMaterials()); wantThumbs(keys);
const wait = setInterval(() => { fillThumbs(); if ([...document.images].every((i) => i.src)) { clearInterval(wait); window.__ready = true; } }, 200);
