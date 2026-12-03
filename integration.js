import "dotenv/config";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:" + (process.env.PORT || 3000) + "/api/";
async function call(a, p, token = "", fail = false) {
  let r = await fetch(base + a, {
      method: p ? "POST" : "GET",
      headers: { Authorization: token, "Content-Type": "application/json" },
      body: p && JSON.stringify({ request: crypto.randomUUID(), ...p }),
    }),
    data = await r.json();
  assert.equal(r.ok, !fail, a + JSON.stringify(data).slice(0, 120));
  return data;
}
let admin = (
  await call("login", {
    username: "admin",
    password: process.env.ADMIN_PASSWORD,
    admin: true,
  })
).token;
let A = (a, p, f) => call(a, p, admin, f),
  username = "test" + Date.now(),
  password = crypto.randomUUID();
await A("create", { username, password, balance: 100 });
await call("login", { username, password: "bad" }, "", true);
let token = (await call("login", { username, password })).token,
  U = (a, p, f) => call(a, p, token, f),
  user = (await U("state")).me.id;
await U("Deposit", { user, amount: 1, before: 10000 }, true);
let adjustment = {
  user,
  amount: 50,
  before: 10000,
  request: crypto.randomUUID(),
};
await A("Deposit", adjustment);
await A("Deposit", adjustment, true);
await A("Withdraw", { user, amount: 50, before: 15000 });
await A("Withdraw", { user, amount: 101, before: 10000 }, true);
let demo = (await call("demo", {})).token;
for (let [result, expected] of [
  ["A", 10950],
  ["B", 9950],
  ["Cancelled", 9950],
  ["No result", 9950],
]) {
  let title = crypto.randomUUID(),
    fields = {
      title,
      sport: "Cricket",
      A: "One",
      B: "Two",
      date: "2030-01-01",
      close: new Date(Date.now() + 600000).toISOString(),
      rate: 95,
      min: 1,
      max: 100,
      status: "Open",
    };
  await A("match", fields);
  let match = (await U("state")).matches.find((m) => m.title === title).id;
  let bet = {
    match,
    amount: 10,
    pick: "A",
    rate: 95,
    request: crypto.randomUUID(),
  };
  await U("bet", bet);
  await U("bet", bet, true);
  await call("bet", { ...bet, amount: 1 }, demo);
  assert.equal((await U("state")).me.exposure, 1000);
  await A("match", { ...fields, match, status: "Closed", rate: 50 });
  await U("bet", { ...bet, request: crypto.randomUUID() }, true);
  let settle = { match, result, count: 1 };
  await A("settle", settle);
  await A("settle", settle, true);
  let d = await U("state");
  assert.equal(d.me.balance, expected);
  assert.equal(d.me.exposure, 0);
  assert.equal(
    d.ledger.reduce((n, t) => n + t.amount, 0),
    expected,
  );
  assert.equal(d.users.length, 1);
  assert.equal((await call("state", null, demo)).me.exposure, 0);
}
console.log("API integration passed");
