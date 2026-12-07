// Every text, in English and German.
import { save } from "./save.js";

const EN = {
  "title.tag": "Stack high. Lean smooth. Don't tip.",
  "menu.play": "Ride", "menu.routes": "Routes", "menu.endless": "Endless shift", "menu.daily": "Daily route", "menu.online": "Race friends",
  "menu.garage": "Garage", "menu.book": "Parcel book", "menu.settings": "Settings", "menu.back": "Back", "menu.level": "Level {n}",
  "menu.endless.sub": "Deliver, restack, keep the clock alive", "menu.daily.sub": "Same route for everyone today", "menu.online.sub": "Up to 8 couriers, one route",
  "menu.routes.sub": "Six districts, three medals each",
  "route.oldtown": "Old Town", "route.market": "Market Street", "route.park": "The Park", "route.harbour": "Harbour", "route.hills": "Hill Road", "route.night": "Night Shift",
  "route.oldtown.sub": "Cobbles, a town gate and a fountain", "route.market.sub": "Awnings, stalls and tight gaps", "route.park.sub": "Gravel, branches and a little jump",
  "route.harbour.sub": "Planks, side wind and a crane", "route.hills.sub": "Switchbacks down the mountain", "route.night.sub": "Neon, tram rails and wet streets",
  "route.locked": "Win bronze on {name} first", "route.best": "Best: {n} parcels · {h}", "route.none": "Not ridden yet", "route.go": "Ride!",
  "route.medals": "Bronze {a} · Silver {b} · Gold {c} parcels",
  "daily.title": "Daily route", "daily.today": "Today: {route}", "daily.best": "Your best today: {p} points", "daily.streak": "{n} days in a row", "daily.resets": "A new one in {t}",
  "twist.windy": "Windy", "twist.silly": "Only odd parcels", "twist.fragile": "Handle with care", "twist.heavy": "Heavy parcels", "twist.slippery": "Wet streets", "twist.golden": "Gold rush", "twist.double": "Twice the parcels",
  "twist.windy.sub": "Gusts everywhere", "twist.silly.sub": "No plain boxes today", "twist.fragile.sub": "Cakes, fish tanks and jelly", "twist.heavy.sub": "Anvils, crates and melons", "twist.slippery.sub": "Less grip in corners", "twist.golden.sub": "Golden parcels on the road", "twist.double.sub": "A parcel every few metres",
  "endless.title": "Endless shift", "endless.best": "Best: {p} points", "endless.how": "Three crashes and the shift is over. Hand parcels over at green bays to win time.",
  "hud.parcels": "parcels", "hud.duck": "DUCK!", "hud.tooTall": "TOO TALL!", "hud.go": "GO!", "hud.paused": "Paused", "hud.resume": "Ride on", "hud.restart": "Start again", "hud.quit": "Give up",
  "hud.lost1": "Lost one!", "hud.lost": "Lost {n}!", "hud.ducked": "Nice duck!", "hud.strap": "Strapped down!", "hud.crash": "Ouch!", "hud.bank": "+{p}", "hud.time": "Time's up!", "hud.bumped": "Hey!",
  "hud.brake": "Brake", "hud.duckBtn": "Duck", "hud.steer": "Drag to steer", "hud.last": "Last parcel!", "hud.wind": "Side wind",
  "hint.steer": "Steer gently: the tower follows late", "hint.duck": "Duck under low things", "hint.brake": "Brake before corners", "hint.keys": "← → steer · ↑ duck · ↓ brake", "hint.touch": "Drag left side to steer · buttons on the right",
  "res.delivered": "DELIVERED", "res.time": "TIME'S UP", "res.crash": "SHIFT OVER", "res.empty": "NOTHING LEFT", "res.parcels": "Parcels", "res.height": "Stack height", "res.timeBonus": "Time bonus", "res.clean": "Nothing dropped ×1.25",
  "res.points": "Points", "res.coins": "Coins", "res.record": "New record!", "res.again": "Again", "res.next": "Next route", "res.menu": "Menu", "res.level": "Level {n}!", "res.unlock": "New parcel on the road", "res.opened": "{name} is open",
  "res.medal1": "Bronze", "res.medal2": "Silver", "res.medal3": "Gold", "res.need": "{n} more for {medal}", "res.place": "Place {n}", "res.dropped": "Dropped", "res.share": "Tallest stack: {h}",
  "garage.title": "Garage", "garage.bike": "Bikes", "garage.paint": "Paint", "garage.jersey": "Jersey", "garage.hat": "Hats", "garage.bell": "Bell", "garage.buy": "Buy", "garage.wear": "Use", "garage.worn": "In use", "garage.poor": "{n} coins short",
  "garage.need.gold6": "Gold on all six routes", "garage.speed": "Speed", "garage.handling": "Steering", "garage.hold": "Grip on the stack", "garage.try": "Tap to hear it",
  "bike.city": "City bike", "bike.bmx": "BMX", "bike.cargo": "Cargo bike", "bike.racer": "Racer", "bike.penny": "Penny-farthing", "bike.tandem": "Tandem",
  "bike.city.sub": "Does everything well", "bike.bmx.sub": "Turns on a coin, holds less", "bike.cargo.sub": "Slow, but the stack sits firm", "bike.racer.sub": "Fast and nervous", "bike.penny.sub": "Very high up. Mind the bridges", "bike.tandem.sub": "Fast, firm, hard to turn",
  "hat.helmet": "Helmet", "hat.cap": "Cap", "hat.beanie": "Beanie", "hat.chef": "Chef's hat", "hat.tophat": "Top hat", "hat.viking": "Viking helmet", "hat.propeller": "Propeller cap", "hat.pirate": "Pirate hat", "hat.crown": "Crown",
  "col.red": "Red", "col.sky": "Sky blue", "col.sun": "Sunflower", "col.mint": "Mint", "col.pink": "Pink", "col.violet": "Violet", "col.cream": "Cream", "col.night": "Midnight", "col.gold": "Gold", "col.orange": "Orange", "col.teal": "Teal", "col.berry": "Berry", "col.lime": "Lime", "col.navy": "Navy", "col.white": "White", "col.black": "Black",
  "bell.ding": "Ding", "bell.honk": "Honk", "bell.squeak": "Squeak", "bell.cowbell": "Cowbell",
  "book.title": "Parcel book", "book.count": "{a} of {b} delivered", "book.unknown": "???", "book.level": "From level {n}", "book.times": "Delivered {n}×", "book.rare": "Rare",
  "p.box_s": "Small box", "p.box_m": "Box", "p.box_l": "Big box", "p.crate": "Crate", "p.mailbag": "Mail bag", "p.pizza": "Pizza", "p.plant": "Pot plant", "p.melon": "Melon", "p.tank": "Fish tank", "p.gnome": "Garden gnome", "p.tv": "Old TV",
  "p.cat": "Cat carrier", "p.cake": "Wedding cake", "p.balloons": "Balloons", "p.tuba": "Tuba", "p.jelly": "Jelly", "p.anvil": "Anvil", "p.clock": "Cuckoo clock", "p.duck": "Rubber duck", "p.disco": "Disco ball", "p.gold": "Golden parcel",
  "p.pizza.sub": "Flat and wide", "p.plant.sub": "Tall and leafy", "p.melon.sub": "Heavy and round", "p.tank.sub": "It sloshes", "p.gnome.sub": "Breaks easily", "p.tv.sub": "Heavier than it looks", "p.cat.sub": "It moves when it wants",
  "p.cake.sub": "Three wobbly tiers", "p.balloons.sub": "Catches every gust", "p.tuba.sub": "Top-heavy", "p.jelly.sub": "Never stops wobbling", "p.anvil.sub": "Why would anyone post this?", "p.clock.sub": "Cuckoo!", "p.duck.sub": "Squeak", "p.disco.sub": "Shiny", "p.gold.sub": "Worth a lot",
  "set.title": "Settings", "set.music": "Music", "set.sfx": "Sounds", "set.quality": "Picture", "set.q.auto": "Auto", "set.q.low": "Fast", "set.q.medium": "Balanced", "set.q.high": "Pretty", "set.lang": "Language", "set.shake": "Camera shake", "set.lefty": "Buttons on the left",
  "set.reset": "Erase progress", "set.reset.sure": "Really erase everything?", "set.on": "On", "set.off": "Off", "set.yes": "Erase", "set.no": "Keep",
  "net.title": "Race friends", "net.create": "Open a room", "net.join": "Join", "net.code": "Room code", "net.enter": "Type a code", "net.room": "Room", "net.you": "you", "net.host": "host", "net.start": "Start the race", "net.wait": "Waiting for the host…",
  "net.need": "Waiting for more couriers…", "net.route": "Route", "net.leave": "Leave", "net.connecting": "Connecting…", "net.full": "This room is full.", "net.none": "No room with this code.", "net.lost": "Connection lost.", "net.running": "This race has already started.", "net.old": "Please reload: the game was updated.",
  "net.invite": "Share the code, or invite friends on Toki.", "net.finish": "{name} is home! {s} seconds left", "net.results": "Race results", "net.again": "Back to the room", "net.dnf": "did not finish", "net.name": "Courier", "net.copy": "Copy", "net.copied": "Copied!", "net.solo": "You can start alone to try the route.",
  "ach.got": "Achievement", "load.building": "Building the city…", "load.tap": "Tap to start", "rotate.hint": "Works both ways: turn your phone if you like",
};

const DE = {
  "title.tag": "Hoch stapeln. Sanft lenken. Nichts verlieren.",
  "menu.play": "Losfahren", "menu.routes": "Routen", "menu.endless": "Endlosschicht", "menu.daily": "Tagesroute", "menu.online": "Rennen mit Freunden",
  "menu.garage": "Garage", "menu.book": "Paketbuch", "menu.settings": "Einstellungen", "menu.back": "Zurück", "menu.level": "Stufe {n}",
  "menu.endless.sub": "Abliefern, neu stapeln, Uhr am Laufen halten", "menu.daily.sub": "Heute dieselbe Route für alle", "menu.online.sub": "Bis zu 8 Kuriere, eine Route",
  "menu.routes.sub": "Sechs Viertel, je drei Medaillen",
  "route.oldtown": "Altstadt", "route.market": "Marktgasse", "route.park": "Der Park", "route.harbour": "Hafen", "route.hills": "Bergstrasse", "route.night": "Nachtschicht",
  "route.oldtown.sub": "Kopfsteinpflaster, Stadttor und Brunnen", "route.market.sub": "Markisen, Stände und enge Lücken", "route.park.sub": "Kies, Äste und ein kleiner Sprung",
  "route.harbour.sub": "Planken, Seitenwind und ein Kran", "route.hills.sub": "In Kehren den Berg hinunter", "route.night.sub": "Neon, Tramschienen und nasse Strassen",
  "route.locked": "Hol zuerst Bronze auf „{name}“", "route.best": "Rekord: {n} Pakete · {h}", "route.none": "Noch nicht gefahren", "route.go": "Los!",
  "route.medals": "Bronze {a} · Silber {b} · Gold {c} Pakete",
  "daily.title": "Tagesroute", "daily.today": "Heute: {route}", "daily.best": "Dein Rekord heute: {p} Punkte", "daily.streak": "{n} Tage in Folge", "daily.resets": "Neue Route in {t}",
  "twist.windy": "Windig", "twist.silly": "Nur schräge Pakete", "twist.fragile": "Vorsicht, zerbrechlich", "twist.heavy": "Schwere Pakete", "twist.slippery": "Nasse Strassen", "twist.golden": "Goldrausch", "twist.double": "Doppelt so viele Pakete",
  "twist.windy.sub": "Überall Böen", "twist.silly.sub": "Heute keine normalen Kartons", "twist.fragile.sub": "Torten, Aquarien und Wackelpudding", "twist.heavy.sub": "Ambosse, Kisten und Melonen", "twist.slippery.sub": "Weniger Halt in Kurven", "twist.golden.sub": "Goldene Pakete auf der Strasse", "twist.double.sub": "Alle paar Meter ein Paket",
  "endless.title": "Endlosschicht", "endless.best": "Rekord: {p} Punkte", "endless.how": "Nach drei Stürzen ist Feierabend. Gib Pakete an den grünen Buchten ab und gewinne Zeit.",
  "hud.parcels": "Pakete", "hud.duck": "DUCKEN!", "hud.tooTall": "ZU HOCH!", "hud.go": "LOS!", "hud.paused": "Pause", "hud.resume": "Weiterfahren", "hud.restart": "Neu starten", "hud.quit": "Aufgeben",
  "hud.lost1": "Eins verloren!", "hud.lost": "{n} verloren!", "hud.ducked": "Schön geduckt!", "hud.strap": "Festgezurrt!", "hud.crash": "Autsch!", "hud.bank": "+{p}", "hud.time": "Zeit um!", "hud.bumped": "He!",
  "hud.brake": "Bremsen", "hud.duckBtn": "Ducken", "hud.steer": "Ziehen zum Lenken", "hud.last": "Letztes Paket!", "hud.wind": "Seitenwind",
  "hint.steer": "Sanft lenken: Der Turm folgt verzögert", "hint.duck": "Duck dich unter niedrigen Dingen", "hint.brake": "Brems vor Kurven", "hint.keys": "← → lenken · ↑ ducken · ↓ bremsen", "hint.touch": "Links ziehen zum Lenken · Knöpfe rechts",
  "res.delivered": "ZUGESTELLT", "res.time": "ZEIT UM", "res.crash": "FEIERABEND", "res.empty": "NICHTS MEHR DA", "res.parcels": "Pakete", "res.height": "Stapelhöhe", "res.timeBonus": "Zeitbonus", "res.clean": "Nichts verloren ×1.25",
  "res.points": "Punkte", "res.coins": "Münzen", "res.record": "Neuer Rekord!", "res.again": "Nochmal", "res.next": "Nächste Route", "res.menu": "Menü", "res.level": "Stufe {n}!", "res.unlock": "Neues Paket auf der Strasse", "res.opened": "„{name}“ ist offen",
  "res.medal1": "Bronze", "res.medal2": "Silber", "res.medal3": "Gold", "res.need": "Noch {n} für {medal}", "res.place": "Platz {n}", "res.dropped": "Verloren", "res.share": "Höchster Stapel: {h}",
  "garage.title": "Garage", "garage.bike": "Räder", "garage.paint": "Lack", "garage.jersey": "Trikot", "garage.hat": "Hüte", "garage.bell": "Klingel", "garage.buy": "Kaufen", "garage.wear": "Nehmen", "garage.worn": "In Gebrauch", "garage.poor": "Es fehlen {n} Münzen",
  "garage.need.gold6": "Gold auf allen sechs Routen", "garage.speed": "Tempo", "garage.handling": "Lenkung", "garage.hold": "Halt für den Stapel", "garage.try": "Tippen zum Anhören",
  "bike.city": "Stadtrad", "bike.bmx": "BMX", "bike.cargo": "Lastenrad", "bike.racer": "Rennrad", "bike.penny": "Hochrad", "bike.tandem": "Tandem",
  "bike.city.sub": "Kann alles gut", "bike.bmx.sub": "Wendig, hält aber weniger", "bike.cargo.sub": "Langsam, dafür sitzt der Stapel fest", "bike.racer.sub": "Schnell und nervös", "bike.penny.sub": "Sehr weit oben. Achtung, Brücken", "bike.tandem.sub": "Schnell, fest, schwer zu lenken",
  "hat.helmet": "Helm", "hat.cap": "Kappe", "hat.beanie": "Mütze", "hat.chef": "Kochmütze", "hat.tophat": "Zylinder", "hat.viking": "Wikingerhelm", "hat.propeller": "Propellerkappe", "hat.pirate": "Piratenhut", "hat.crown": "Krone",
  "col.red": "Rot", "col.sky": "Himmelblau", "col.sun": "Sonnengelb", "col.mint": "Mint", "col.pink": "Rosa", "col.violet": "Violett", "col.cream": "Creme", "col.night": "Mitternacht", "col.gold": "Gold", "col.orange": "Orange", "col.teal": "Petrol", "col.berry": "Beere", "col.lime": "Limette", "col.navy": "Marineblau", "col.white": "Weiss", "col.black": "Schwarz",
  "bell.ding": "Kling", "bell.honk": "Hupe", "bell.squeak": "Quietsch", "bell.cowbell": "Kuhglocke",
  "book.title": "Paketbuch", "book.count": "{a} von {b} zugestellt", "book.unknown": "???", "book.level": "Ab Stufe {n}", "book.times": "{n}× zugestellt", "book.rare": "Selten",
  "p.box_s": "Kleiner Karton", "p.box_m": "Karton", "p.box_l": "Grosser Karton", "p.crate": "Kiste", "p.mailbag": "Postsack", "p.pizza": "Pizza", "p.plant": "Topfpflanze", "p.melon": "Melone", "p.tank": "Aquarium", "p.gnome": "Gartenzwerg", "p.tv": "Alter Fernseher",
  "p.cat": "Katzenbox", "p.cake": "Hochzeitstorte", "p.balloons": "Ballone", "p.tuba": "Tuba", "p.jelly": "Wackelpudding", "p.anvil": "Amboss", "p.clock": "Kuckucksuhr", "p.duck": "Gummiente", "p.disco": "Discokugel", "p.gold": "Goldenes Paket",
  "p.pizza.sub": "Flach und breit", "p.plant.sub": "Hoch und buschig", "p.melon.sub": "Schwer und rund", "p.tank.sub": "Es schwappt", "p.gnome.sub": "Geht leicht kaputt", "p.tv.sub": "Schwerer, als er aussieht", "p.cat.sub": "Bewegt sich, wann sie will",
  "p.cake.sub": "Drei wacklige Etagen", "p.balloons.sub": "Fängt jede Böe", "p.tuba.sub": "Kopflastig", "p.jelly.sub": "Hört nie auf zu wackeln", "p.anvil.sub": "Wer verschickt so etwas?", "p.clock.sub": "Kuckuck!", "p.duck.sub": "Quiek", "p.disco.sub": "Glänzt", "p.gold.sub": "Viel wert",
  "set.title": "Einstellungen", "set.music": "Musik", "set.sfx": "Geräusche", "set.quality": "Bild", "set.q.auto": "Auto", "set.q.low": "Schnell", "set.q.medium": "Ausgewogen", "set.q.high": "Schön", "set.lang": "Sprache", "set.shake": "Kamerawackeln", "set.lefty": "Knöpfe links",
  "set.reset": "Fortschritt löschen", "set.reset.sure": "Wirklich alles löschen?", "set.on": "An", "set.off": "Aus", "set.yes": "Löschen", "set.no": "Behalten",
  "net.title": "Rennen mit Freunden", "net.create": "Raum öffnen", "net.join": "Beitreten", "net.code": "Raumcode", "net.enter": "Code eingeben", "net.room": "Raum", "net.you": "du", "net.host": "Gastgeber", "net.start": "Rennen starten", "net.wait": "Warten auf den Gastgeber…",
  "net.need": "Warten auf weitere Kuriere…", "net.route": "Route", "net.leave": "Verlassen", "net.connecting": "Verbinden…", "net.full": "Dieser Raum ist voll.", "net.none": "Kein Raum mit diesem Code.", "net.lost": "Verbindung verloren.", "net.running": "Dieses Rennen läuft schon.", "net.old": "Bitte neu laden: Das Spiel wurde aktualisiert.",
  "net.invite": "Teile den Code oder lade Freunde auf Toki ein.", "net.finish": "{name} ist im Ziel! Noch {s} Sekunden", "net.results": "Rennergebnis", "net.again": "Zurück in den Raum", "net.dnf": "nicht im Ziel", "net.name": "Kurier", "net.copy": "Kopieren", "net.copied": "Kopiert!", "net.solo": "Du kannst auch allein starten und die Route ausprobieren.",
  "ach.got": "Erfolg", "load.building": "Die Stadt wird gebaut…", "load.tap": "Tippen zum Starten", "rotate.hint": "Geht hoch und quer: Dreh dein Handy, wenn du magst",
};

/** Achievements: id → [English name, English text, German name, German text]. Also written to toki.json. */
export const ACH = {
  first: ["First delivery", "Deliver your first parcel", "Erste Zustellung", "Stell dein erstes Paket zu"],
  five: ["High five", "Deliver 5 parcels in one ride", "Fünf auf einmal", "Stell in einer Fahrt 5 Pakete zu"],
  ten: ["Tower of ten", "Deliver 10 parcels in one ride", "Zehnerturm", "Stell in einer Fahrt 10 Pakete zu"],
  fifteen: ["Skyscraper", "Deliver 15 parcels in one ride", "Wolkenkratzer", "Stell in einer Fahrt 15 Pakete zu"],
  clean: ["Not a scratch", "Finish a route with 5 parcels or more and drop none", "Kein Kratzer", "Beende eine Route mit mindestens 5 Paketen, ohne eins zu verlieren"],
  gold: ["Gold standard", "Win a gold medal", "Goldstandard", "Gewinne eine Goldmedaille"],
  gold6: ["Golden city", "Win gold on all six routes", "Goldene Stadt", "Gewinne Gold auf allen sechs Routen"],
  limbo: ["Limbo", "Duck under 5 things in one ride with 6 parcels or more", "Limbo", "Duck dich in einer Fahrt mit mindestens 6 Paketen unter 5 Dingen durch"],
  cat: ["Cat courier", "Deliver the cat", "Katzenkurier", "Stell die Katze zu"],
  cake: ["Still in one piece", "Deliver the wedding cake undamaged", "Noch ganz", "Stell die Hochzeitstorte unversehrt zu"],
  tall4: ["Four metres", "Deliver a stack 4 metres tall", "Vier Meter", "Stell einen 4 Meter hohen Stapel zu"],
  shift: ["Double shift", "Hand over parcels 6 times in one endless shift", "Doppelschicht", "Gib in einer Endlosschicht 6-mal Pakete ab"],
  daily3: ["Regular", "Ride the daily route 3 days in a row", "Stammkurier", "Fahr die Tagesroute 3 Tage in Folge"],
  winner: ["First home", "Win a race against friends", "Zuerst im Ziel", "Gewinne ein Rennen gegen Freunde"],
  collector: ["Seen it all", "Deliver every kind of parcel", "Alles gesehen", "Stell jede Art von Paket zu"],
  fleet: ["Fleet", "Own every bike", "Fuhrpark", "Besitze jedes Fahrrad"],
};

let lang = "en";
export function setLang(l) { lang = l === "de" ? "de" : "en"; document.documentElement.lang = lang; }
export function initLang() { setLang(save.data.settings.lang || ((navigator.language || "en").toLowerCase().startsWith("de") ? "de" : "en")); }
export const getLang = () => lang;
export function t(key, vars) {
  let s = (lang === "de" ? DE[key] : EN[key]) ?? EN[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return s;
}
export const achName = (id) => ACH[id]?.[lang === "de" ? 2 : 0] ?? id;
export const achText = (id) => ACH[id]?.[lang === "de" ? 3 : 1] ?? "";
export const TEXTS = { EN, DE };
