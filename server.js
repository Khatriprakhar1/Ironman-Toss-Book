import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { createServer } from "node:http";
import { run, defaults, check, publicUser } from "./engine.js";
const { JWT_SECRET: key, MONGO_URI, PORT = 3000 } = process.env;
check(key?.length >= 32, "Set JWT_SECRET to at least 32 random characters");
await mongoose.connect(MONGO_URI);
console.log("MongoDB connected:", mongoose.connection.host);
console.log("Database:", mongoose.connection.name);
const model = (name) =>
  mongoose.model(
    name,
    new mongoose.Schema(
      { _id: String },
      { strict: false, id: false, versionKey: false },
    ),
    name,
  );
const tables = Object.fromEntries(
  ["users", "matches", "bets", "ledger", "notes", "audit", "settings"].map(
    (k) => [k, model(k)],
  ),
);
const requests = model("requests");
await Promise.all([...Object.values(tables), requests].map((t) => t.init()));
async function load(session, write = false) {
  let d = {};
  for (let [k, t] of Object.entries(tables))
    d[k] = (await t.find({}).sort({ order: -1 }).session(session).lean()).map(
      ({ _id, ...x }) => ({ ...x, id: _id }),
    );
  if (!d.settings.length) d.settings.push({ id: "config", ...defaults });
  return d;
}
async function update(fn) {
  return mongoose.connection.transaction(async (session) => {
    await requests.updateOne(
      { _id: "revision" },
      { $inc: { n: 1 } },
      { upsert: true, session },
    );
    let d = await load(session),
      old = new Map(
        Object.values(d)
          .flat()
          .map((x) => [x.id, JSON.stringify(x)]),
      );
    let result = await fn(d, session);
    for (let [k, t] of Object.entries(tables)) {
      let ops = d[k]
        .filter((x) => k === "settings" || old.get(x.id) !== JSON.stringify(x))
        .map((x) => ({
          replaceOne: { filter: { _id: x.id }, replacement: x, upsert: true },
        }));
      if (ops.length) await t.bulkWrite(ops, { session });
    }
    return result;
  });
}
if (process.argv[2] === "seed") {
  await update((d) => {
    let admin = run(d, "seed", { password: process.env.ADMIN_PASSWORD });
    let close = new Date(Date.now() + 7363000).toISOString();
    run(
      d,
      "match",
      {
        title: "CSA",
        sport: "CRICKET",
        A: "DOLPHIN",
        B: "BOLAND/ ROCKS",
        date: close.slice(0, 10),
        close,
        status: "Open",
        rate: 95,
        min: 1,
        max: 10000,
      },
      admin,
    );
    if (process.env.SAMPLE_PASSWORD)
      run(d, "sample", { password: process.env.SAMPLE_PASSWORD }, admin);
  });
  console.log("Initialized");
  await mongoose.disconnect();
  process.exit();
}
const app = express(),
  server = createServer(app),
  io = new Server(server);
app.use("/api", (_, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "5mb" }));
function auth(req, d) {
  let t;
  try {
    t = jwt.verify(req.headers.authorization || "", key);
  } catch {}
  let v = d.users.find(
    (x) =>
      t?.id &&
      x.id === t.id &&
      x.version === t.version &&
      x.status === "Active",
  );
  if (!v || (v.role !== "admin" && d.settings[0].maintenance))
    throw Object.assign(Error("Please sign in again"), { status: 401 });
  return v;
}
app.get("/api/config", async (req, res) =>
  res.json((await tables.settings.findById("config").lean()) || defaults),
);
app.get("/api/state", async (req, res) =>
  res.json(
    await mongoose.connection.transaction(async (session) => {
      let d = await load(session),
        v = auth(req, d),
        admin = v.role === "admin",
        ids = d.users
          .filter((x) => (admin ? x.role !== "demo" : x === v))
          .map((x) => x.id);
      for (let k of ["bets", "ledger", "notes"])
        d[k] = d[k].filter((x) => ids.includes(x.user));
      d.users = d.users.filter((x) => ids.includes(x.id)).map(publicUser);
      if (!admin) {
        d.audit = [];
        d.matches = d.matches.filter(
          (m) => m.status === "Open" || d.bets.some((b) => b.match === m.id),
        );
      }
      return { ...d, me: publicUser(v), now: Date.now() };
    }),
  ),
);
app.post("/api/:action", async (req, res) => {
  let a = req.params.action,
    p = req.body,
    login = ["login", "demo"].includes(a);
  check(!["seed", "sample"].includes(a));
  let result = await update(async (d, session) => {
    let actor = login ? null : auth(req, d);
    if (!login) {
      check(typeof p.request === "string" && p.request.length <= 80);
      await requests.create([{ _id: actor.id + p.request }], { session });
    }
    let v = run(d, a, p, actor);
    return login
      ? {
          token: jwt.sign({ id: v.id, version: v.version }, key, {
            expiresIn: "8h",
          }),
          role: v.role,
        }
      : { ok: true };
  });
  res.json(result);
  io.emit("refresh");
});
app.use(express.static("dist"));
app.get(/.*/, (_, res) => res.sendFile(process.cwd() + "/dist/index.html"));
app.use((e, req, res, next) =>
  res
    .status(e.status || 400)
    .json({
      error: e.code === 11000 ? "Already submitted" : e.message.slice(0, 180),
    }),
);
setInterval(async () => {
  try {
    let now = new Date().toISOString(),
      filter = { status: { $in: ["Open", "Suspended"] }, close: { $lte: now } };
    if (await tables.matches.exists(filter)) {
      await update((d) => {
        for (let m of d.matches)
          if (["Open", "Suspended"].includes(m.status) && m.close <= now)
            m.status = "Closed";
      });
      io.emit("refresh");
    }
  } catch (e) {
    console.error(e.message);
  }
}, 1000);
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
