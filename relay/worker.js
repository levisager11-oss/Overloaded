// The relay for racing friends in Overloaded: a Cloudflare Worker with one small Durable
// Object per room. It keeps the room's list (who is in, who hosts, which route), passes each
// courier's position on to the others, and decides when a race is over. It stores nothing
// about players beyond the name and bike they chose for the room, and forgets a room when
// the last courier leaves.
const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;
const ROUTES = ["oldtown", "market", "park", "harbour", "hills", "night"];
// Routes from game 2.0 on. A game that knows them says so with &f=2 when it connects; older games
// don't, so a room only rides one of these while everyone in it knows it, and an older game can't
// join a room that is set to one (it is told to reload).
const ROUTES_2 = ["docks", "site", "beach"];
const VERSION = 1, MAX_PLAYERS = 8, RACE_MAX_MS = 6 * 60 * 1000, AFTER_FIRST_S = 30, START_WAIT_MS = 4500;
const okOrigin = (o) => /^https:\/\/[a-z0-9-]+\.playtoki\.app$/.test(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/room\/([A-Z]{4})$/);
    if (!m) return new Response("Overloaded relay", { status: 200 });
    if (!CODE.test(m[1])) return new Response("Bad room code", { status: 400 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!okOrigin(req.headers.get("Origin") || "")) return new Response("Forbidden", { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

const num = (v, lo, hi) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);
// names of parcels and bike parts: plain words, never one that every JavaScript object has ("constructor")
const PROTO = new Set(Object.getOwnPropertyNames(Object.prototype));
const word = (v, max = 12) => (typeof v === "string" && v.length <= max && /^[a-z][a-z0-9_]*$/.test(v) && !PROTO.has(v) ? v : "");
const HELLO_MS = 15000;     // a socket that hasn't said hello by then is closed
const MIN_RACE_S = 50;      // no route can be ridden faster than this
const MAX_CM = 170;         // the tallest parcel, in centimetres
function cleanName(v) {
  const s = String(typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 14);
  return s || "Courier";
}
function cleanLook(v) {
  const o = v && typeof v === "object" ? v : {};
  return { bike: word(o.bike), paint: word(o.paint), jersey: word(o.jersey), hat: word(o.hat), bell: word(o.bell) };
}

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.minRace = Number(env?.MIN_RACE_S ?? MIN_RACE_S);   // tests run with --var MIN_RACE_S:0
    this.room = null; this.loaded = false;
    this.rate = new Map();
  }
  async load() {
    if (!this.loaded) { this.room = (await this.ctx.storage.get("room")) || null; this.loaded = true; }
    return this.room;
  }
  async store() {
    if (this.room) await this.ctx.storage.put("room", this.room);
    else { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  }
  /** Everyone who has said hello: [{ ws, id, name, look, f }] */
  players(except) {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const a = ws.deserializeAttachment();
      if (a && a.id) out.push({ ws, id: a.id, name: a.name, look: a.look, f: a.f || 1 });
    }
    return out.sort((a, b) => a.id - b.id);
  }
  send(ws, m) { try { ws.send(typeof m === "string" ? m : JSON.stringify(m)); } catch { /* gone */ } }
  broadcast(m, except) {
    const text = JSON.stringify(m);
    for (const p of this.players(except)) this.send(p.ws, text);
  }
  sendRoom(except, only) {
    const r = this.room, ps = this.players(except);
    const players = ps.map((p) => ({ id: p.id, name: p.name, look: p.look }));
    for (const p of ps) if (!only || p.ws === only) this.send(p.ws, { t: "room", code: r.code, me: p.id, host: r.host, route: r.route, phase: r.phase, players });
  }

  async fetch(req) {
    const url = new URL(req.url);
    const code = url.pathname.slice(-4), create = url.searchParams.get("create") === "1", v = Number(url.searchParams.get("v"));
    const f = Math.min(99, Math.max(1, Math.floor(Number(url.searchParams.get("f")) || 1)));
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    const refuse = (why, tell) => {
      server.accept();
      if (tell) server.send(JSON.stringify({ t: "no", why }));
      server.close(tell ? 4000 : 4001, why);
      return new Response(null, { status: 101, webSocket: client });
    };
    const room = await this.load();
    // sockets that never said hello don't keep a room full or taken
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a && !a.id && Date.now() - (a.at || 0) > HELLO_MS) await this.leave(ws, 4002);
    }
    const open = this.ctx.getWebSockets().length;
    if (v !== VERSION) return refuse("old", true);
    if (create) {
      if (room && open > 0) return refuse("taken", false);       // the game then tries another code
      this.room = { code, host: 0, route: "oldtown", phase: "lobby", seq: 0, seed: 0, firstAt: 0, fins: {} };
      await this.store();
    } else {
      if (!room || open === 0) return refuse("none", true);
      if (open >= MAX_PLAYERS) return refuse("full", true);
      if (room.phase === "race") return refuse("running", true);
      if (ROUTES_2.includes(room.route) && f < 2) return refuse("old", true);
    }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: 0, at: Date.now(), f });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, text) {
    if (typeof text !== "string" || text.length > 1500) return;
    // at most 40 messages a second from one courier
    const now = Date.now();
    let r = this.rate.get(ws);
    if (!r || now - r.t > 1000) { r = { t: now, n: 0 }; this.rate.set(ws, r); }
    if (++r.n > 40) return;
    let m;
    try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== "object") return;
    const room = await this.load();
    if (!room) { try { ws.close(4000, "none"); } catch { /* gone */ } return; }
    const me = ws.deserializeAttachment() || { id: 0 };

    if (m.t === "s") {                                           // where a courier is: on to the others
      if (!me.id || room.phase !== "race") return;
      const items = Array.isArray(m.items) ? m.items.slice(0, 40).map((x) => word(x)).filter(Boolean) : [];
      this.broadcast({ t: "s", id: me.id, x: num(m.x, -1e5, 1e5), y: num(m.y, -1e3, 1e3), z: num(m.z, -1e5, 1e5), h: num(m.h, -1e3, 1e3), lean: num(m.lean, -2, 2), duck: num(m.duck, 0, 1), v: num(m.v, 0, 40), roll: num(m.roll, -2, 2), pitch: num(m.pitch, -2, 2), down: m.down ? 1 : 0, fin: m.fin ? 1 : 0, items }, ws);
      return;
    }
    if (m.t === "hello") {
      if (me.id) return;
      room.seq++;
      ws.serializeAttachment({ id: room.seq, name: cleanName(m.name), look: cleanLook(m.look), f: me.f || 1 });
      if (!this.players().some((p) => p.id === room.host)) room.host = room.seq;
      await this.store();
      this.sendRoom();
      return;
    }
    if (!me.id) return;
    if (m.t === "lobby") return this.sendRoom(null, ws);
    if (m.t === "route") {
      if (me.id !== room.host || room.phase !== "lobby") return;
      if (!ROUTES.includes(m.id) && !(ROUTES_2.includes(m.id) && this.ctx.getWebSockets().every((w) => (w.deserializeAttachment()?.f || 1) >= 2))) return this.sendRoom(null, ws);
      room.route = m.id;
      await this.store();
      return this.sendRoom();
    }
    if (m.t === "start") {
      if (me.id !== room.host || room.phase !== "lobby") return;
      room.phase = "race"; room.seed = (Math.random() * 2 ** 31) | 0; room.firstAt = 0; room.fins = {}; room.startedAt = now;
      await this.store();
      await this.ctx.storage.setAlarm(Date.now() + RACE_MAX_MS);
      this.broadcast({ t: "start", route: room.route, seed: room.seed, wait: START_WAIT_MS });
      return this.sendRoom();
    }
    if (m.t === "fin") {
      if (room.phase !== "race" || room.fins[me.id]) return;
      // what the relay can check: how long the race has really been running, and how tall that many parcels can be
      const ridden = (now - (room.startedAt || now) - START_WAIT_MS) / 1000;
      if (this.minRace > 0 && ridden < this.minRace) return;
      const count = Math.round(num(m.count, 0, 99));
      room.fins[me.id] = { count, cm: Math.round(num(m.cm, 0, count * MAX_CM)), points: Math.round(num(m.points, 0, 1e5)), time: Math.max(num(m.time, 0, 3600), ridden - 8) };
      if (!room.firstAt) {
        room.firstAt = now;
        await this.ctx.storage.setAlarm(now + AFTER_FIRST_S * 1000);
        this.broadcast({ t: "first", id: me.id, left: AFTER_FIRST_S });
      }
      await this.store();
      if (this.players().every((p) => room.fins[p.id])) await this.results();
    }
  }

  /** The race is over: tallest delivered stack first, the faster courier on a tie. */
  async results(except) {
    const room = this.room;
    const list = this.players(except).map((p) => { const f = room.fins[p.id]; return { id: p.id, name: p.name, done: !!f && f.count > 0, count: f?.count ?? 0, cm: f?.cm ?? 0, points: f?.points ?? 0, time: f?.time ?? 0 }; });
    list.sort((a, b) => (b.done - a.done) || (b.cm - a.cm) || (a.time - b.time));
    room.phase = "lobby"; room.fins = {}; room.firstAt = 0;
    await this.ctx.storage.deleteAlarm();
    await this.store();
    this.broadcast({ t: "results", list }, except);
    this.sendRoom(except);
  }

  async leave(ws, code) {
    this.rate.delete(ws);
    try { ws.close(code === 1006 || !code ? 1000 : code, "bye"); } catch { /* closed already */ }
    const room = await this.load();
    if (!room) return;
    const me = ws.deserializeAttachment() || { id: 0 };
    const left = this.ctx.getWebSockets().filter((s) => s !== ws);
    if (!left.length) { this.room = null; return this.store(); }
    if (!me.id) return;
    const ps = this.players(ws);
    if (room.host === me.id && ps.length) room.host = ps[0].id;
    delete room.fins[me.id];
    await this.store();
    this.broadcast({ t: "gone", id: me.id }, ws);
    this.sendRoom(ws);
    if (room.phase === "race" && ps.length && ps.every((p) => room.fins[p.id])) await this.results(ws);
  }
  webSocketClose(ws, code) { return this.leave(ws, code); }
  webSocketError(ws) { return this.leave(ws, 1011); }

  async alarm() {
    const room = await this.load();
    if (room && room.phase === "race") await this.results();
  }
}
