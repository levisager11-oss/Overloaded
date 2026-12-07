import { endlessTrack, dailyTrack, dailyPlan, ROUTES } from "../src/data/routes.js";
import { botRide } from "./bot.js";
for (const [label, o] of [["keys careless", { keys: true, careful: false }], ["keys careful", { keys: true }], ["smooth careful", {}]]) {
  for (const greed of [5, 8, 12]) {
    let line = `endless ${label.padEnd(15)} g${greed}:`;
    for (let seed = 1; seed <= 5; seed++) {
      const x = botRide(endlessTrack(seed * 31, 18), { mode: "endless", greed, seed, time: 60, maxTime: 3000, ...o });
      line += ` ${x.count}p ${x.points}pts ${x.time.toFixed(0)}s ${x.why[0]} d${x.stats.deliveries}c${x.stats.crashes} best${x.cm} |`;
    }
    console.log(line);
  }
}
for (let day = 20790; day < 20797; day++) {
  const plan = dailyPlan(day);
  const r = ROUTES.find((q) => q.id === plan.route);
  const t = dailyTrack(plan);
  let line = `daily ${day} ${plan.route} ${plan.twist}:`;
  for (const greed of [6, 9, 12]) { const x = botRide(t, { greed, seed: 3, time: r.time, keys: true }); line += ` g${greed} ${x.count}/${x.cm}cm ${x.points}pts ${x.why[0]} -${x.stats.dropped}`; }
  console.log(line);
}
