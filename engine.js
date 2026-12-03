import bcrypt from "bcrypt";
import { randomUUID as id } from "node:crypto";
export const defaults = {
  name: "Ironman Toss Book",
  logo: "/logo.png",
  loginLogo: "/login.png",
  favicon: "/login.png",
  telegramUrl: "https://t.me/toss_betss",
  whatsappUrl: "",
  supportUrl: "",
  forgotAccessUrl: "",
  matchIdUrl: "",
  scoreUrl: "",
  rate: 95,
  min: 1,
  max: 10000,
  demoEnabled: true,
  demoBalance: 1.25,
  maintenance: false,
  announcement: "",
};
export function check(ok, msg = "Invalid input") {
  if (!ok) throw Error(msg);
}
const str = (x, n = 120) => {
  check(typeof x === "string" && x.trim() && x.length <= n);
  return x.trim();
};
const cents = (x) => {
  check(
    /^\d{1,9}(\.\d{1,2})?$/.test(String(x)),
    "Enter a valid amount with up to two decimals",
  );
  return Math.round(Number(x) * 100);
};
const hash = (p) => {
  check(
    typeof p === "string" && p.length >= 8 && Buffer.byteLength(p) <= 72,
    "Use at least 8 characters and at most 72 bytes",
  );
  return bcrypt.hashSync(p, 10);
};
const image = (x) => {
  check(
    typeof x === "string" &&
      x.length < 900000 &&
      (!x ||
        /^(https:\/\/|\/[^/]|data:image\/(png|jpeg|webp);base64,)/.test(x)),
    "Choose a smaller PNG, JPEG or WebP",
  );
  return x;
};
export const open = (m) =>
  m.status === "Open" && Date.parse(m.close) > Date.now();
export const publicUser = ({ hash, ...u }) => u;
export function run(d, a, p, actor) {
  const { users, matches, bets, ledger, notes, audit } = d,
    s = d.settings[0],
    at = new Date().toISOString(),
    admin = actor?.role === "admin",
    by = actor?.id || "system";
  let u = users.find((x) => x.id === p.user),
    m = matches.find((x) => x.id === p.match);
  const add = (list, x) => {
    let row = { id: id(), at, order: (list[0]?.order || 0) + 1, ...x };
    list.unshift(row);
    return row;
  };
  const notify = (v, message) =>
    add(notes, { user: v.id, message, read: false });
  function pay(v, n, type, b, remark = "") {
    let before = v.balance;
    check(
      Number.isSafeInteger(before + n) && before + n >= 0,
      "Insufficient balance",
    );
    v.balance += n;
    add(ledger, {
      user: v.id,
      by,
      type,
      amount: n,
      before,
      after: v.balance,
      match: b?.match,
      bet: b?.id,
      remark,
    });
    notify(
      v,
      type + " · " + (n / 100).toFixed(2) + " virtual credits " + remark,
    );
  }
  function create(username, password, role, balance) {
    username = str(username, 40);
    check(
      /^[\w.-]+$/.test(username) &&
        !users.some((v) => v.username.toLowerCase() === username.toLowerCase()),
      "Invalid or duplicate username",
    );
    let v = add(users, {
      username,
      hash: password ? hash(password) : "",
      role,
      balance: 0,
      exposure: 0,
      status: "Active",
      version: 0,
      by,
      alerts: [],
    });
    if (balance) pay(v, balance, "Deposit", null, "Opening credits");
    return v;
  }
  if (a === "seed") {
    check(!users.length, "Already initialized");
    check(p.password);
    return create("admin", p.password, "admin", 0);
  }
  if (a === "demo") {
    check(s.demoEnabled && !s.maintenance, "Demo unavailable");
    let v = create(
      "demo-" + id().slice(0, 10),
      null,
      "demo",
      cents(s.demoBalance),
    );
    history(v);
    return v;
  }
  if (a === "login") {
    let v = users.find((x) => x.username === p.username);
    check(
      v &&
        v.hash &&
        typeof p.password === "string" &&
        bcrypt.compareSync(p.password, v.hash) &&
        v.status === "Active" &&
        (v.role === "admin") === !!p.admin,
      "Invalid credentials or inactive account",
    );
    check(admin || v.role === "admin" || !s.maintenance, "Maintenance");
    v.lastLogin = at;
    return v;
  }
  check(actor);
  if (a === "logout") {
    actor.version++;
    return;
  }
  if (a === "password") {
    check(
      bcrypt.compareSync(p.current || "", actor.hash),
      "Incorrect current password",
    );
    actor.hash = hash(p.password);
    actor.version++;
    return;
  }
  if (a === "read") {
    notes.filter((n) => n.user === by).forEach((n) => (n.read = true));
    return;
  }
  if (a === "alert") {
    check(m);
    actor.alerts = actor.alerts.includes(m.id)
      ? actor.alerts.filter((i) => i !== m.id)
      : [...actor.alerts, m.id];
    return;
  }
  if (a === "bet") {
    check(!admin && m && open(m), "Match closed");
    check(p.rate === m.rate, "Rate changed. Review and retry");
    check(["A", "B"].includes(p.pick), "Pick a team");
    let stake = cents(p.amount);
    check(
      stake >= cents(m.min) && stake <= cents(m.max),
      "Outside stake limits",
    );
    let profit = Math.round((stake * Math.round(m.rate * 100)) / 10000);
    let b = add(bets, {
      user: by,
      match: m.id,
      pick: p.pick,
      stake,
      rate: m.rate,
      profit,
      possible: stake + profit,
      status: "Live",
      payout: 0,
    });
    pay(actor, -stake, "Bet", b, m.title + " · " + m[p.pick]);
    actor.exposure += stake;
    return;
  }
  check(admin, "Admin access required");
  let before = u ? publicUser(u) : m || null;
  if (a === "create") {
    check(p.password);
    u = create(p.username, p.password, "user", cents(p.balance));
    u.contact = String(p.contact || "");
    u.status = p.status === "Suspended" ? p.status : "Active";
  } else if (a === "sample") {
    let v = create("cricket_fan_01", p.password, "user", 50000);
    history(v);
  } else if (["edit", "reset", "Deposit", "Withdraw"].includes(a)) {
    check(u && u.role === "user");
    if (a === "edit") {
      let name = str(p.username, 40);
      check(
        /^[\w.-]+$/.test(name) &&
          !users.some(
            (v) => v !== u && v.username.toLowerCase() === name.toLowerCase(),
          ),
        "Invalid or duplicate username",
      );
      Object.assign(u, {
        username: name,
        contact: String(p.contact || ""),
        status: p.status === "Suspended" ? p.status : "Active",
        version: u.version + 1,
      });
    } else if (a === "reset") {
      u.hash = hash(p.password);
      u.version++;
    } else {
      let n = cents(p.amount);
      check(
        n > 0 && p.before === u.balance,
        "Check amount and refresh balance",
      );
      pay(
        u,
        a === "Deposit" ? n : -n,
        a,
        null,
        String(p.remark || "").slice(0, 300),
      );
    }
  } else if (a === "settings") {
    before = { ...s };
    for (let k in defaults) {
      let x = p[k];
      if (k.endsWith("Url")) check(!x || /^https:\/\/[^\s]+$/.test(x));
      s[k] = ["logo", "loginLogo", "favicon"].includes(k)
        ? image(x)
        : typeof defaults[k] === "number"
          ? cents(x) / 100
          : typeof defaults[k] === "boolean"
            ? x === true
            : String(x);
    }
    check(s.name && s.min > 0 && s.max >= s.min && s.rate <= 1000);
  } else if (a === "match") {
    check(!p.match || (m && !m.result));
    let fields = {
      title: str(p.title),
      sport: str(p.sport),
      A: str(p.A),
      B: str(p.B),
      image: image(p.image || ""),
      date: str(p.date),
      close: new Date(p.close).toISOString(),
      rate: cents(p.rate) / 100,
      min: cents(p.min) / 100,
      max: cents(p.max) / 100,
      status: p.status,
    };
    check(
      fields.A !== fields.B &&
        fields.rate <= 1000 &&
        fields.min > 0 &&
        fields.max >= fields.min &&
        ["Draft", "Open", "Suspended", "Closed"].includes(fields.status),
    );
    if (m && bets.some((b) => b.match === m.id))
      check(
        m.A === fields.A && m.B === fields.B && fields.status !== "Draft",
        "Keep teams unchanged after a prediction",
      );
    if (!m) m = add(matches, {});
    else before = { ...m };
    Object.assign(m, fields);
    users
      .filter((v) => v.alerts.includes(m.id))
      .forEach((v) =>
        notify(v, m.title + " · " + m.status + " · " + m.rate + "%"),
      );
  } else if (a === "archive") {
    check(m?.result);
    m.archived = true;
  } else if (a === "settle") {
    let r = p.result;
    check(
      m && !m.result && ["A", "B", "Cancelled", "No result"].includes(r),
      "Already settled or invalid result",
    );
    let pending = bets.filter((b) => b.match === m.id && b.status === "Live");
    check(
      p.count ===
        pending.filter(
          (b) => users.find((v) => v.id === b.user).role !== "demo",
        ).length,
      "Predictions changed. Review again",
    );
    before = { ...m };
    let refund = r.length > 1;
    Object.assign(m, {
      result: r,
      status: refund ? r : "Settled",
      settled: at,
      by,
    });
    for (let b of pending) {
      let v = users.find((x) => x.id === b.user);
      v.exposure -= b.stake;
      b.status = refund ? r : b.pick === r ? "Won" : "Lost";
      b.settled = at;
      b.payout = refund ? b.stake : b.status === "Won" ? b.possible : 0;
      pay(
        v,
        b.payout,
        refund ? "Refund" : b.status,
        b,
        m.title + " · " + m[b.pick],
      );
    }
  } else if (a === "broadcast") {
    users.forEach((v) => notify(v, str(p.message, 500)));
  } else throw Error("Unknown action");
  add(audit, {
    by,
    action: a,
    before,
    after: u ? publicUser(u) : m || (a === "settings" ? s : null),
    user: u?.id,
    match: m?.id,
  });
  function history(v) {
    let h = matches.find((x) => x.sample);
    if (!h)
      h = add(matches, {
        sample: true,
        title: "ACC MEN’S CUP 2026",
        A: "INDIA A",
        B: "PAKISTAN A",
        status: "Settled",
        result: "B",
        archived: true,
        rate: 95,
      });
    let original = v.balance;
    pay(v, 100000, "Deposit", null, "Practice history");
    for (let [i, status] of [
      "Lost",
      "Won",
      "Won",
      "Cancelled",
      "Won",
    ].entries()) {
      let stake = i === 4 ? 38800 : 1000,
        pick = i ? "B" : "A",
        possible = stake * 1.95,
        payout = status === "Won" ? Math.round(possible) : i ? stake : 0;
      let match = h;
      if (i === 3) {
        match =
          matches.find((x) => x.sampleCancel) ||
          add(matches, {
            sampleCancel: true,
            title: h.title,
            A: h.A,
            B: h.B,
            status: "Cancelled",
            result: "Cancelled",
            archived: true,
            rate: 95,
          });
      }
      let b = add(bets, {
        user: v.id,
        match: match.id,
        pick,
        stake,
        rate: 95,
        possible: Math.round(possible),
        profit: Math.round(possible) - stake,
        status,
        payout,
        settled: at,
      });
      pay(v, -stake, "Bet", b, h.title);
      pay(v, payout, i === 3 ? "Refund" : status, b, h.title);
    }
    pay(v, original - v.balance, "Withdraw", null, "Practice history");
    notes.filter((n) => n.user === v.id).forEach((n) => (n.read = true));
  }
}
