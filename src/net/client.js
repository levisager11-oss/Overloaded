// Racing friends: a thin line to the relay (a small server that only passes messages on
// between the couriers of one room and keeps the room's list).
const local = import.meta.env.DEV ? new URLSearchParams(location.search).get("relay") : null;   // development: a relay on this computer
export const RELAY = local || "wss://overloaded-relay.levisager.workers.dev";
export const NET_VERSION = 1;
/** What this game knows beyond NET_VERSION (2: the routes added in 2.0). The relay lets a room ride those only when everyone knows them. */
export const NET_FEATURES = 2;
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const randomCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");

/**
 * h: { hello() → { name, look }, onRoom(room | null, error?), onStart(msg), onState(id, s),
 *      onFirst(msg), onResults(list), onGone(id), onLeave() (the player left the room) }
 */
export function createNet(h) {
  let ws = null, closing = false, tries = 0;
  const net = {
    room: null,
    get on() { return !!ws && ws.readyState === 1; },
    create() { tries = 0; open(randomCode(), true); },
    join(code) { code = String(code).toUpperCase(); if (new RegExp(`^[${LETTERS}]{4}$`).test(code)) open(code, false); else h.onRoom(null, "none"); },
    leave() { const was = !!net.room; closing = true; try { ws?.close(1000); } catch { /* gone already */ } ws = null; net.room = null; if (was) h.onLeave?.(); },
    send(m) { if (net.on) try { ws.send(JSON.stringify(m)); } catch { /* dropped */ } },
    setRoute(id) { net.send({ t: "route", id }); },
    start() { net.send({ t: "start" }); },
    state(s) { net.send(s); },
    finish(r) { net.send({ t: "fin", ...r }); },
    lobby() { net.send({ t: "lobby" }); },
  };
  function open(code, create) {
    net.leave(); closing = false;
    let got = false;
    try { ws = new WebSocket(`${RELAY}/room/${code}?create=${create ? 1 : 0}&v=${NET_VERSION}&f=${NET_FEATURES}`); }
    catch { h.onRoom(null, "lost"); return; }
    const sock = ws;
    sock.onopen = () => sock.send(JSON.stringify({ t: "hello", ...h.hello() }));
    sock.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (!m || typeof m !== "object") return;
      if (m.t === "room") { got = true; tries = 0; net.room = { code: m.code, me: m.me, host: m.host, route: m.route, phase: m.phase, players: Array.isArray(m.players) ? m.players : [] }; h.onRoom(net.room); }
      else if (m.t === "s") h.onState(m.id, m);
      else if (m.t === "start") h.onStart(m);
      else if (m.t === "first") h.onFirst(m);
      else if (m.t === "results") h.onResults(Array.isArray(m.list) ? m.list : []);
      else if (m.t === "gone") h.onGone(m.id);
      else if (m.t === "no") { closing = true; net.room = null; h.onRoom(null, ["full", "none", "running", "old"].includes(m.why) ? m.why : "lost"); }
    };
    sock.onclose = () => {
      if (sock !== ws || closing) return;
      ws = null;
      // a taken code when opening a room: try another one
      if (create && !got && tries++ < 3) return open(randomCode(), true);
      net.room = null; h.onRoom(null, "lost");
    };
    sock.onerror = () => {};
  }
  return net;
}
