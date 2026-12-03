import React, { useState as state } from "react";
import { Link } from "react-router-dom";
import { use, money, date, time, sum } from "./shared";
import { Bet, SearchBox } from "./user";
export function Dialog({ kind, id, initial }) {
  let d = use(),
    m = d.matches.find((x) => x.id === id),
    u = d.users.find((x) => x.id === id),
    notes = d.notes.filter((n) => n.user === d.me.id);
  return (
    <>
      <h2>{kind.toUpperCase()}</h2>
      {kind === "Place your bet" ? (
        m ? (
          <Bet m={m} />
        ) : (
          <p>Match unavailable</p>
        )
      ) : kind === "Notifications" ? (
        <>
          <button onClick={() => d.act("read")}>Mark all read</button>
          {!notes.length && <p>No notifications</p>}
          {notes.map((n) => (
            <p key={n.id}>
              {n.read ? "" : "● "}
              {n.message} · {time(n.at)}
            </p>
          ))}
        </>
      ) : kind === "Details" ? (
        <pre>{JSON.stringify(initial, null, 2)}</pre>
      ) : kind === "User" ? (
        <>
          <p>
            {d.bets.filter((b) => b.user === id).length} predictions ·{" "}
            {d.bets.filter((b) => b.user === id && b.status === "Won").length}{" "}
            won ·{" "}
            {d.bets.filter((b) => b.user === id && b.status === "Lost").length}{" "}
            lost
          </p>
          <pre>{JSON.stringify(u, null, 2)}</pre>
          <Records type="bets" user={id} />
          <Records type="transactions" user={id} />
        </>
      ) : kind === "Predictions" ? (
        <Records type="bets" match={id} />
      ) : (
        <Form kind={kind} m={m} u={u} />
      )}
    </>
  );
}
const local = (x) =>
  new Date(Date.parse(x) - new Date(x).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
function Form({ kind, m, u }) {
  let { s, bets, act, T } = use(),
    [v, V] = state(
      () =>
        ({
          Create: {
            username: "",
            password: "",
            confirm: "",
            balance: 0,
            contact: "",
            status: "Active",
          },
          Edit: {
            username: u?.username,
            contact: u?.contact,
            status: u?.status,
          },
          Reset: { password: "", confirm: "" },
          Password: { current: "", password: "", confirm: "" },
          Deposit: { amount: "", remark: "" },
          Withdraw: { amount: "", remark: "" },
          Match: {
            title: m?.title || "",
            image: m?.image || "",
            sport: m?.sport || "Cricket",
            A: m?.A || "",
            B: m?.B || "",
            date: m?.date || "",
            close: m?.close ? local(m.close) : "",
            rate: m?.rate ?? s.rate,
            min: m?.min ?? s.min,
            max: m?.max ?? s.max,
            status: m?.status || "Draft",
          },
          Settle: { result: "A" },
          Settings: Object.fromEntries(
            Object.entries(s).filter(([k]) => !["id", "_id"].includes(k)),
          ),
          Broadcast: { message: "" },
        })[kind],
    ),
    set = (k, x) => V((old) => ({ ...old, [k]: x }));
  let wallet = ["Deposit", "Withdraw"].includes(kind),
    pending = bets.filter((b) => b.match === m?.id && b.status === "Live"),
    summary = wallet
      ? u.username +
        " · " +
        money(u.balance) +
        " → " +
        money(
          u.balance +
            (kind === "Deposit" ? 1 : -1) * Math.round(100 * v.amount),
        )
      : kind === "Settle"
        ? m.title +
          " · " +
          (m[v.result] || v.result) +
          " · " +
          pending.length +
          " predictions · Payout " +
          money(
            sum(
              pending.filter((b) => b.pick === v.result),
              "possible",
            ),
          ) +
          " · Refund " +
          money(v.result.length > 1 ? sum(pending, "stake") : 0)
        : "";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if ("confirm" in v && v.password !== v.confirm)
          return T("Passwords do not match");
        if (summary && !confirm(summary + " — Confirm?")) return;
        act(
          wallet ? kind : kind.toLowerCase(),
          {
            ...v,
            user: u?.id,
            match: m?.id,
            before: u?.balance,
            count: pending.length,
            close: v.close ? new Date(v.close).toISOString() : undefined,
          },
          kind === "Password"
            ? "Password updated. Sign in again."
            : "Saved successfully",
        );
      }}
    >
      {Object.entries(v).map(([k, x]) => {
        let options =
            k === "status"
              ? kind === "Match"
                ? ["Draft", "Open", "Suspended", "Closed"]
                : ["Active", "Suspended"]
              : k === "result"
                ? ["A", "B", "Cancelled", "No result"]
                : null,
          img = ["image", "logo", "loginLogo", "favicon"].includes(k),
          type = ["password", "confirm", "current"].includes(k)
            ? "password"
            : k === "date"
              ? "date"
              : k === "close"
                ? "datetime-local"
                : typeof x === "boolean"
                  ? "checkbox"
                  : [
                        "balance",
                        "amount",
                        "rate",
                        "min",
                        "max",
                        "demoBalance",
                      ].includes(k)
                    ? "number"
                    : k.endsWith("Url")
                      ? "url"
                      : "text";
        return (
          <div key={k}>
            <label htmlFor={"f" + k}>
              {{
                A: "Team A",
                B: "Team B",
                title: "Tournament",
                close: "Closing time (local)",
                rate: "Toss rate %",
                min: "Minimum stake",
                max: "Maximum stake",
                confirm: "Confirm password",
                current: "Current password",
                telegramUrl: "Telegram URL for deposit, withdrawal and contact",
              }[k] || k.replace(/[A-Z]/g, (c) => " " + c)}
            </label>
            {options ? (
              <select
                id={"f" + k}
                value={x}
                onChange={(e) => set(k, e.target.value)}
              >
                {options.map((o) => (
                  <option key={o} value={o}>
                    {k === "result" ? m[o] || o : o}
                  </option>
                ))}
              </select>
            ) : type === "checkbox" ? (
              <input
                id={"f" + k}
                type="checkbox"
                checked={x}
                onChange={(e) => set(k, e.target.checked)}
              />
            ) : (
              <input
                id={"f" + k}
                type={type}
                step={type === "number" ? ".01" : undefined}
                required={
                  !img &&
                  !["remark", "contact", "announcement"].includes(k) &&
                  type !== "url"
                }
                value={x}
                onChange={(e) => set(k, e.target.value)}
              />
            )}
            {img && (
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  let f = e.target.files[0];
                  if (!f) return;
                  if (f.size > 670000) return T("Use an image under 670 KB");
                  let r = new FileReader();
                  r.onload = () => set(k, r.result);
                  r.readAsDataURL(f);
                }}
              />
            )}
          </div>
        );
      })}
      <p>{summary}</p>
      <button className="primary wide">Confirm {kind}</button>
    </form>
  );
}
function exportCSV(rows) {
  let keys = Object.keys(rows[0]),
    quote = (x) =>
      '"' +
      String(x ?? "")
        .replace(/^[=+@\-\t\r]/, "'$&")
        .replaceAll('"', '""') +
      '"',
    a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        [keys, ...rows.map((r) => keys.map((k) => r[k]))]
          .map((r) => r.map(quote).join(","))
          .join("\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.download = "transactions.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Records({ type, user, match }) {
  let d = use(),
    [q, Q] = state(""),
    [from, F] = state(""),
    [to, E] = state(""),
    [status, S] = state(""),
    [who, W] = state(""),
    [page, P] = state(0),
    people = ["users", "wallet"].includes(type),
    bet = type === "bets",
    name = (id) => d.users.find((u) => u.id === id)?.username || id;
  let rows = people
    ? d.users
        .filter((u) => u.role === "user")
        .map((u) => ({
          id: u.id,
          username: u.username,
          balance: money(u.balance),
          exposure: money(u.exposure),
          status: u.status,
          at: u.at,
        }))
    : bet
      ? d.bets.map((b) => {
          let m = d.matches.find((x) => x.id === b.match);
          return {
            id: b.id,
            user: b.user,
            username: name(b.user),
            match: b.match,
            tournament: m.title,
            teams: m.A + " vs " + m.B,
            pick: m[b.pick],
            stake: money(b.stake),
            rate: b.rate,
            possible: money(b.possible),
            payout: money(b.payout),
            status: b.status,
            at: b.at,
            settled: b.settled,
          };
        })
      : d.ledger.map((t) => ({
          ...t,
          username: name(t.user),
          operator: name(t.by),
          status: t.type,
          credit: money(Math.max(0, t.amount)),
          debit: money(Math.max(0, -t.amount)),
          before: money(t.before),
          after: money(t.after),
          amount: money(t.amount),
        }));
  let list = rows.filter(
      (r) =>
        (!user || r.user === user) &&
        (!match || r.match === match) &&
        (!who || r.user === who) &&
        (!status || r.status === status) &&
        (!from || local(r.at) >= from) &&
        (!to || local(r.at).slice(0, 10) <= to) &&
        q
          .toLowerCase()
          .split(" ")
          .every((w) => Object.values(r).join(" ").toLowerCase().includes(w)),
    ),
    last = Math.max(0, Math.ceil(list.length / 10) - 1),
    i = Math.min(page, last);
  return (
    <article>
      <h3>
        {type.toUpperCase()} · {list.length}
      </h3>
      <SearchBox
        value={q}
        set={(x) => {
          Q(x);
          P(0);
        }}
        placeholder="Search username, ID, tournament or team…"
      />
      <div className="filters">
        <select
          aria-label="Status or type"
          value={status}
          onChange={(e) => S(e.target.value)}
        >
          <option value="">All types</option>
          {[...new Set(rows.map((r) => r.status))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {!people && !user && (
          <select
            aria-label="User"
            value={who}
            onChange={(e) => W(e.target.value)}
          >
            <option value="">All users</option>
            {d.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.username}
              </option>
            ))}
          </select>
        )}
        <input
          aria-label="From"
          type="date"
          value={from}
          onChange={(e) => F(e.target.value)}
        />
        <input
          aria-label="Through"
          type="date"
          value={to}
          onChange={(e) => E(e.target.value)}
        />
        {type === "transactions" && (
          <button disabled={!list.length} onClick={() => exportCSV(list)}>
            Export CSV
          </button>
        )}
      </div>
      <div className="overflow-auto">
        {list.length ? (
          <table>
            <thead>
              <tr>
                <th>Actions</th>
                {Object.keys(list[0]).map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.slice(i * 10, i * 10 + 10).map((r) => (
                <tr key={r.id}>
                  <td>
                    {(people
                      ? ["User", "Deposit", "Withdraw", "Edit", "Reset"]
                      : ["Details"]
                    ).map((kind) => (
                      <button
                        key={kind}
                        onClick={() => d.M({ kind, id: r.id, initial: r })}
                      >
                        {kind === "Reset"
                          ? "Reset password"
                          : kind === "Edit"
                            ? "Edit / suspend"
                            : kind}
                      </button>
                    ))}
                  </td>
                  {Object.keys(list[0]).map((k) => (
                    <td key={k}>{r[k]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No matching records.</p>
        )}
      </div>
      <div className="row">
        <button disabled={!i} onClick={() => P(i - 1)}>
          Previous
        </button>
        {i + 1} / {last + 1}
        <button disabled={i >= last} onClick={() => P(i + 1)}>
          Next
        </button>
      </div>
    </article>
  );
}
export function Admin() {
  let d = use(),
    { page, M, act, bets, matches, ledger } = d,
    users = d.users.filter((u) => u.role === "user"),
    total = (k) =>
      money(
        Math.abs(
          sum(
            ledger.filter((t) => t.type === k),
            "amount",
          ),
        ),
      ),
    stats = {
      "Registered users": users.length,
      Active: users.filter((u) => u.status === "Active").length,
      Suspended: users.filter((u) => u.status === "Suspended").length,
      Available: money(sum(users, "balance")),
      Exposure: money(sum(users, "exposure")),
      Predictions: bets.length,
      "Open matches": matches.filter((m) => m.status === "Open").length,
      "Awaiting result": matches.filter((m) => m.status === "Closed").length,
      Deposits: total("Deposit"),
      Withdrawals: total("Withdraw"),
      Stakes: total("Bet"),
      Payouts: total("Won"),
      Refunds: total("Refund"),
    },
    [archive, Z] = state(false);
  function summary(m) {
    let bs = bets.filter((b) => b.match === m.id);
    return (
      <p>
        {bs.length} predictions · {new Set(bs.map((b) => b.user)).size}{" "}
        participants ·{" "}
        {["A", "B"]
          .map(
            (k) =>
              m[k] +
              " " +
              money(
                sum(
                  bs.filter((b) => b.pick === k),
                  "stake",
                ),
              ),
          )
          .join(" · ")}{" "}
        · Pending{" "}
        {money(
          sum(
            bs.filter((b) => b.status === "Live"),
            "stake",
          ),
        )}
      </p>
    );
  }
  return (
    <>
      <h2 className="capitalize mb-5">{page}</h2>
      {["dashboard", "reports"].includes(page) && (
        <div className="cards">
          {Object.entries(stats).map(([k, v]) => (
            <article key={k}>
              <label>{k}</label>
              <h2>{v}</h2>
            </article>
          ))}
        </div>
      )}
      {page === "dashboard" && (
        <>
          <button onClick={() => M({ kind: "Create" })}>Create user</button>
          <button onClick={() => M({ kind: "Match" })}>Create match</button>
          <Link to="/admin/wallet">Add / deduct balance</Link>
          <Link to="/admin/results">Declare result</Link>
          {Object.entries({
            "Recent users": users.map((u) => u.username),
            "Recent predictions": bets.map(
              (b) =>
                d.users.find((u) => u.id === b.user)?.username +
                " · " +
                money(b.stake) +
                " · " +
                b.status,
            ),
            "Wallet adjustments": ledger
              .filter((t) => ["Deposit", "Withdraw"].includes(t.type))
              .map((t) => t.type + " " + money(t.amount)),
            "Active and awaiting result": matches
              .filter((m) => ["Open", "Closed"].includes(m.status))
              .map((m) => m.title + " · " + m.status),
          }).map(([k, v]) => (
            <article key={k}>
              <h3>{k}</h3>
              {v.slice(0, 6).map((x, i) => (
                <p key={i}>{x}</p>
              ))}
              {!v.length && "None yet"}
            </article>
          ))}
        </>
      )}
      {page === "users" && (
        <button className="primary" onClick={() => M({ kind: "Create" })}>
          Create user
        </button>
      )}
      {["users", "wallet", "bets", "transactions"].includes(page) && (
        <Records type={page} />
      )}
      {page === "matches" && (
        <>
          <button className="primary" onClick={() => M({ kind: "Match" })}>
            Create match
          </button>
          <button onClick={() => Z(!archive)}>
            {archive ? "Current" : "Archived"}
          </button>
        </>
      )}
      {["matches", "results", "bets", "reports"].includes(page) &&
        matches
          .filter((m) =>
            page === "results"
              ? !m.result
              : page === "matches"
                ? !!m.archived === archive
                : true,
          )
          .map((m) => (
            <article key={m.id}>
              <label>
                {m.title} · {m.status}
              </label>
              <h3>
                {m.A} vs {m.B}
              </h3>
              <p>
                {m.close && new Date(m.close).toLocaleString()} · {m.rate}%{" "}
                {m.result && (m[m.result] || m.result)}
              </p>
              {summary(m)}
              <button onClick={() => M({ kind: "Predictions", id: m.id })}>
                Predictions
              </button>
              {!m.result ? (
                <>
                  <button onClick={() => M({ kind: "Match", id: m.id })}>
                    Edit / publish / close
                  </button>
                  <button onClick={() => M({ kind: "Settle", id: m.id })}>
                    Declare result / cancel
                  </button>
                </>
              ) : (
                !m.archived && (
                  <button onClick={() => act("archive", { match: m.id })}>
                    Archive
                  </button>
                )
              )}
            </article>
          ))}
      {page === "results" && !matches.some((m) => !m.result) && (
        <p>No matches awaiting a result.</p>
      )}
      {page === "reports" &&
        ["Day", "Week starting Monday", "Month", "User"].map((k) => (
          <article key={k}>
            <h3>{k}</h3>
            {Object.entries(
              Object.groupBy(bets, (b) => {
                let t = new Date(b.at);
                if (k === "User")
                  return users.find((u) => u.id === b.user)?.username;
                if (k.startsWith("Week"))
                  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
                return local(t).slice(0, k === "Month" ? 7 : 10);
              }),
            ).map(([x, bs]) => (
              <p key={x}>
                {x} · {bs.length} predictions · {money(sum(bs, "stake"))} staked
                · {money(sum(bs, "payout"))} returned
              </p>
            ))}
          </article>
        ))}
      {page === "notifications" && (
        <>
          <Form kind="Broadcast" />
          {d.notes.map((n) => (
            <p key={n.id}>
              {n.at} · {n.message}
            </p>
          ))}
        </>
      )}
      {page === "settings" && (
        <article>
          <Form kind="Settings" />
          <button onClick={() => M({ kind: "Password" })}>
            Change password
          </button>
          <button onClick={() => M({ kind: "Details", initial: d.audit })}>
            Audit log
          </button>
        </article>
      )}
    </>
  );
}
