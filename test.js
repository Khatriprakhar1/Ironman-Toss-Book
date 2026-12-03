import assert from "node:assert/strict";
import { run, defaults } from "./engine.js";
const d = {
  users: [],
  matches: [],
  ledger: [],
  audit: [],
  notes: [],
  bets: [],
  settings: [{ ...defaults }],
};
const admin = run(d, "seed", { password: "test-only-admin" });
const A = (a, p) => run(d, a, p, admin);
A("create", { username: "fan", password: "test-only-fan", balance: 500 });
const v = d.users[0];
assert.throws(() => run(d, "settings", {}, v));
assert.throws(() => A("Withdraw", { user: v.id, amount: 501, before: 50000 }));
for (let result of ["A", "B", "Cancelled", "No result"]) {
  A("match", {
    title: "CSA",
    A: "One",
    B: "Two",
    sport: "Cricket",
    date: "2030-01-01",
    close: new Date(Date.now() + 60000),
    rate: 95,
    min: 1,
    max: 500,
    status: "Open",
  });
  let m = d.matches[0],
    match = m.id,
    p = { match, pick: "A", amount: 100, rate: 95 },
    before = v.balance;
  run(d, "bet", p, v);
  assert.equal(v.exposure, 10000);
  assert.equal(v.balance, before - 10000);
  m.rate = 60;
  m.close = new Date(0).toISOString();
  assert.throws(() => run(d, "bet", p, v), /closed/);
  A("settle", { match, result, count: 1 });
  assert.equal(v.exposure, 0);
  assert.equal(v.balance, before + ({ A: 9500, B: -10000 }[result] || 0));
  assert.throws(() => A("settle", { match, result, count: 0 }));
  assert.equal(
    d.ledger.reduce((n, x) => n + x.amount, 0),
    v.balance,
  );
}
console.log("Wallet, authorization, deadline and settlement checks passed");
