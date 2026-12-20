// A quick check of the room rules. Start the relay locally first:
//   npx wrangler dev --port 8787 --local --var MIN_RACE_S:0
const U = "ws://localhost:8787";
const open = (code, create, v = 1, f = 0) => new Promise((res) => {
  const ws = new WebSocket(`${U}/room/${code}?create=${create}&v=${v}${f ? `&f=${f}` : ""}`, { headers: { Origin: "http://localhost:5199" } });
  const c = { ws, log: [], closed: null };
  ws.onmessage = (e) => c.log.push(JSON.parse(e.data));
  ws.onopen = () => res(c);
  ws.onclose = (e) => { c.closed = e.code; res(c); };
  ws.onerror = () => { c.closed = -1; res(c); };
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const last = (c, t) => [...c.log].reverse().find((m) => m.t === t);
const A = await open("TEST", 1); A.ws.send(JSON.stringify({ t: "hello", name: "Anna<b>", look: { bike: "city", paint: "red", jersey: "orange", hat: "helmet", bell: "ding", x: "DROP" } }));
await wait(300);
console.log("A room:", JSON.stringify(last(A, "room")));
const X = await open("TEST", 1); await wait(300); console.log("second create on same code closed with:", X.closed);
const N = await open("NQPE", 0); await wait(300); console.log("join missing:", JSON.stringify(N.log), N.closed);
const O = await open("TEST", 0, 9); await wait(300); console.log("old version:", JSON.stringify(O.log));
const B = await open("TEST", 0); B.ws.send(JSON.stringify({ t: "hello", name: "Ben", look: {} }));
await wait(300);
console.log("B room players:", last(B, "room").players.map((p) => p.name), "host", last(B, "room").host, "me", last(B, "room").me);
B.ws.send(JSON.stringify({ t: "route", id: "night" })); await wait(200); console.log("route after non-host tried:", last(A, "room").route);
A.ws.send(JSON.stringify({ t: "route", id: "park" })); await wait(200); console.log("route after host set:", last(B, "room").route);
B.ws.send(JSON.stringify({ t: "start" })); await wait(200); console.log("start by non-host:", !!last(A, "start"));
A.ws.send(JSON.stringify({ t: "start" })); await wait(200); console.log("start:", JSON.stringify(last(B, "start")), "phase", last(B, "room").phase);
const L = await open("TEST", 0); await wait(300); console.log("join while racing:", JSON.stringify(L.log));
A.ws.send(JSON.stringify({ t: "s", x: 1.5, y: 0, z: 3, h: 0.2, lean: 0.1, duck: 0, v: 9, roll: 0.05, pitch: 0, down: 0, items: ["box_m", "cake", "<x>", "constructor", "__proto__", "toString"] })); await wait(200);
console.log("B got s:", JSON.stringify(last(B, "s")), "A echo:", !!last(A, "s"));
A.ws.send(JSON.stringify({ t: "fin", count: 6, cm: 310, points: 500, time: 88.2 })); await wait(200);
console.log("first:", JSON.stringify(last(B, "first")));
B.ws.send(JSON.stringify({ t: "fin", count: 7, cm: 350, points: 600, time: 95 })); await wait(300);
console.log("results:", JSON.stringify(last(A, "results")), "phase", last(A, "room").phase);
A.ws.close(); await wait(400);
console.log("after host left: host", last(B, "room").host, "players", last(B, "room").players.length, "gone", JSON.stringify(last(B, "gone")));
B.ws.close(); await wait(400);
const J = await open("TEST", 0); await wait(300); console.log("join emptied room:", JSON.stringify(J.log));
// routes from 2.0: only while everyone in the room knows them (f=2); an older game is told to reload
const N1 = await open("NEWR", 1, 1, 2); N1.ws.send(JSON.stringify({ t: "hello", name: "New", look: {} })); await wait(300);
const O1 = await open("NEWR", 0); O1.ws.send(JSON.stringify({ t: "hello", name: "Old", look: {} })); await wait(300);
N1.ws.send(JSON.stringify({ t: "route", id: "docks" })); await wait(200); console.log("docks with an older game in the room (want oldtown):", last(N1, "room").route);
O1.ws.close(); await wait(400);
N1.ws.send(JSON.stringify({ t: "route", id: "docks" })); await wait(200); console.log("docks with only new games (want docks):", last(N1, "room").route);
const O2 = await open("NEWR", 0); await wait(300); console.log("older game joining a docks room (want old):", JSON.stringify(O2.log), O2.closed);
const N2 = await open("NEWR", 0, 1, 2); N2.ws.send(JSON.stringify({ t: "hello", name: "New2", look: {} })); await wait(300); console.log("new game joining (want docks, 2 players):", last(N2, "room").route, last(N2, "room").players.length);
N1.ws.close(); N2.ws.close(); await wait(300);
process.exit(0);
