// Stress test in whole EP equivalents. Assumptions are scenarios, not forecasts.
import assert from "node:assert/strict";
const scenarios = ["stable", "revenue -90%", "zero revenue", "withdrawal burst", "growth"];
const target = (gram) => Math.round((gram * 10000 * 10) / (80 * 9));
assert.deepEqual(
  [1, 5, 10, 50, 100, 500, 1000].map(target),
  [139, 694, 1389, 6944, 13889, 69444, 138889],
);
function run(start, days, scenario) {
  const teams = [0, 1, 5, 10, 50, 100, 500, 1000].map((spent, i) => ({
    spent,
    weight: [60, 15, 10, 7, 4, 2, 1, 1][i],
    score: 100 + i * 8,
    balance: 0,
  }));
  let fund = 0,
    reserve = 0,
    liability = 0,
    issued = 0,
    net = 0,
    ideal = 0;
  for (let day = 1; day <= days; day++) {
    const active = scenario === "growth" ? start * (1 + Math.floor(day / 30)) : start;
    // No deposit flows. Only realized ad income, including a loss of all income.
    const income =
      start *
      (scenario === "zero revenue" ? 0 : scenario === "revenue -90%" && day > 10 ? 10 : 100);
    reserve += (income * 7) / 10;
    fund += income / 2;
    const pool = Math.min(fund, reserve - liability, active * 100);
    const scores = teams.reduce((n, t) => n + t.score * t.weight, 0);
    for (const t of teams) {
      const players = (active * t.weight) / 100;
      const gross = [60, 30, 10].reduce(
        (n, share) => n + Math.floor((pool * share * t.score) / active / scores),
        0,
      );
      const reward = Math.min(gross, 1000) * players;
      t.balance += reward;
      liability += reward;
      fund -= reward;
      issued += reward;
      ideal += target(t.spent) * players;
    }
    assert(reserve >= liability && fund >= 0 && reserve - liability >= fund);
    if (day % 30 === 0 || scenario === "withdrawal burst") {
      // Reserve all qualifying requests before any transfer completes.
      const held = teams.reduce(
        (s, t) => s + (t.balance >= (10000 * active * t.weight) / 100 ? t.balance : 0),
        0,
      );
      assert(held <= liability && held <= reserve);
      for (const t of teams) if (t.balance >= (10000 * active * t.weight) / 100) t.balance = 0;
      const sent = held - Math.ceil(held / 10);
      liability -= held;
      reserve -= sent;
      net += sent;
    }
    assert(liability === teams.reduce((n, t) => n + t.balance, 0) && reserve >= liability);
  }
  return { start, days, scenario, issued, net, ideal, liability, reserve };
}
const runs = [];
for (const n of [100, 1000, 10000, 100000])
  for (const days of [30, 80, 180, 365]) for (const s of scenarios) runs.push(run(n, days, s));
console.table(runs);
console.log(
  runs.length,
  "covered scenarios,",
  runs.filter((r) => r.issued >= r.ideal).length,
  "met theoretical gross target",
);
