import React, { useState as state } from "react";
import { Link } from "react-router-dom";
import { use, money, date, time, sum } from "./shared";
import {
  User,
  Lock,
  Eye,
  MessageCircle,
  Send,
  CircleHelp,
  Wallet,
  Bell,
  Clock,
  LayoutGrid,
  Activity,
  Search,
  X,
  Trophy,
  Receipt,
  Medal,
  TrendingDown,
  CheckCircle,
  Menu,
} from "lucide-react";
import "./style.css";
export function Login({ admin }) {
  let { s, act, go } = use(),
    [show, V] = state(false);
  return (
    <div className="login">
      <article>
        <img src={s.loginLogo} width="80" alt={s.name} />
        <h1>
          {admin ? "Admin" : "Welcome"} <span> {admin ? "Login" : "Back"}</span>
        </h1>
        <p>Sign-in with your account</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(
              "login",
              { ...Object.fromEntries(new FormData(e.target)), admin },
              "Login successful",
            );
          }}
        >
          <label htmlFor="username">Username</label>
          <div className="input">
            <User />
            <input
              id="username"
              name="username"
              placeholder="CRICKET_FAN_01"
              required
            />
          </div>
          <div className="row">
            <label htmlFor="password">Password</label>
            <button
              type="button"
              className="plain blue"
              onClick={() => go(s.forgotAccessUrl)}
            >
              FORGOT ACCESS?
            </button>
          </div>
          <div className="input">
            <Lock />
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              aria-label="Show password"
              onClick={() => V(!show)}
            >
              <Eye />
            </button>
          </div>
          <button className="primary wide">Login to Account</button>
        </form>
        {!admin && s.demoEnabled && (
          <button
            className="outline wide"
            onClick={() =>
              act(
                "demo",
                {},
                "Demo Login successful · You have been logged in as a demo user.",
              )
            }
          >
            Sign in with Demo ID
          </button>
        )}
        <label>Contact us for new ID</label>
        <div>
          {[MessageCircle, Send, CircleHelp].map((Icon, i) => (
            <button
              key={i}
              aria-label={["WhatsApp", "Telegram", "Help"][i]}
              onClick={() =>
                go([s.whatsappUrl, s.telegramUrl, s.supportUrl][i])
              }
            >
              <Icon />
            </button>
          ))}
        </div>
        <Link className="switch" to={admin ? "/login" : "/admin/login"}>
          {admin ? "User login" : "Admin login"}
        </Link>
      </article>
    </div>
  );
}
export function Balance() {
  let { me, bets, s, go } = use();
  return (
    <article>
      <div className="row">
        <label>Total balance</label>
        <label>Exposure</label>
      </div>
      <div className="row">
        <h2>{money(me.balance)}</h2>
        <strong className="red">{money(me.exposure)}</strong>
      </div>
      <small>
        ⓘ Active in{" "}
        {
          new Set(bets.filter((b) => b.status === "Live").map((b) => b.match))
            .size
        }{" "}
        markets
      </small>
      <div className="pair mt-4">
        <button className="primary" onClick={() => go(s.telegramUrl)}>
          ＋ Deposit
        </button>
        <button className="blue" onClick={() => go(s.telegramUrl)}>
          Withdraw
        </button>
      </div>
    </article>
  );
}
export function Home() {
  let { matches, now, s, go, me, M, act } = use(),
    list = matches.filter(
      (m) => m.status === "Open" && Date.parse(m.close) > now,
    );
  return (
    <>
      <Balance />
      <article>
        <label>Quick links</label>
        <div className="pair mt-4">
          <button className="quick" onClick={() => go(s.matchIdUrl)}>
            <LayoutGrid /> MATCH ID
          </button>
          <button className="quick" onClick={() => go(s.scoreUrl)}>
            <Activity /> SCORE
          </button>
        </div>
      </article>
      <div className="row my-5">
        <label>Available bets</label>
        <span>{list.length}</span>
      </div>
      <div className="cards">
        {list.map((m) => {
          let t = Math.ceil((Date.parse(m.close) - now) / 1000);
          return (
            <article className="match" key={m.id}>
              <div className="row">
                <label className="gold">
                  <Clock />{" "}
                  {[Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
                    .map((x, i) => String(x).padStart(2, "0") + "HMS"[i])
                    .join(" ")}
                </label>
                <button
                  aria-label="Match alerts"
                  className={me.alerts.includes(m.id) ? "active" : ""}
                  onClick={() =>
                    act("alert", { match: m.id }, "Match alerts updated")
                  }
                >
                  <Bell />
                </button>
              </div>
              <div className="league">
                {m.image ? <img src={m.image} /> : <b>{m.title.slice(0, 3)}</b>}
                <b>
                  {m.title}
                  <br />
                  <span>{m.sport.toUpperCase()}</span>
                </b>
              </div>
              <h3>{m.A}</h3>
              <div className="vs">
                <span>VS</span>
              </div>
              <h3>{m.B}</h3>
              <div className="pair">
                {[
                  ["End time", time(m.close)],
                  ["Toss rate", m.rate],
                ].map(([k, v]) => (
                  <div key={k}>
                    <label>{k}</label>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
              <button
                className="primary wide"
                onClick={() => M({ kind: "Place your bet", id: m.id })}
              >
                BET ON TOSS
              </button>
            </article>
          );
        })}
      </div>
      {!list.length && <p>No open matches right now.</p>}
    </>
  );
}
export function Bet({ m }) {
  let { me, act, now } = use(),
    [pick, P] = state(""),
    [amount, A] = state(""),
    n = Math.round(Number(amount) * 100) || 0,
    profit = Math.round((n * Math.round(m.rate * 100)) / 10000),
    valid =
      pick &&
      n > 0 &&
      n <= me.balance &&
      n >= 100 * m.min &&
      n <= 100 * m.max &&
      m.status === "Open" &&
      Date.parse(m.close) > now;
  return (
    <>
      <p>
        {m.A} vs {m.B}
      </p>
      {["A", "B"].map((k) => (
        <button
          key={k}
          className={"row wide my-2 " + (pick === k ? "active" : "")}
          onClick={() => P(k)}
        >
          {m[k]}
          <CheckCircle />
        </button>
      ))}
      <div className="row mt-5">
        <label>Amount</label>
        <small>Balance {money(me.balance)}</small>
      </div>
      <div className="input">
        <span>₹</span>
        <input
          aria-label="Amount"
          type="number"
          step=".01"
          placeholder="0"
          value={amount}
          onChange={(e) => A(e.target.value)}
        />
        <button
          className="active"
          onClick={() => A(Math.min(me.balance / 100, m.max))}
        >
          MAX
        </button>
      </div>
      <div className="flex gap-2 my-4">
        {[100, 500, 1000].map((x) => (
          <button
            className="flex-1"
            key={x}
            onClick={() => A((n + x * 100) / 100)}
          >
            +₹{x}
          </button>
        ))}
      </div>
      <small>
        Limits {m.min} – {m.max} · Rate {m.rate}%{" "}
        {n > me.balance ? "· Insufficient balance" : ""}
      </small>
      <div className="line">
        Your Choice <b>{m[pick] || "Pick a team"}</b>
      </div>
      <div className="line">
        Potential Return <span>{money(n + profit)}</span>
      </div>
      <div className="line">
        Potential Profit <span className="green">{money(profit)}</span>
      </div>
      <button
        disabled={!valid}
        className="primary wide my-5"
        onClick={() =>
          act(
            "bet",
            { match: m.id, pick, amount, rate: m.rate },
            "Prediction placed successfully",
          )
        }
      >
        CONFIRM BET  →
      </button>
      <button className="plain wide" onClick={() => A("")}>
        Reset amount
      </button>
    </>
  );
}
export function SearchBox({ value, set, placeholder }) {
  return (
    <div className="input search">
      <Search />
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
export function History({ ledger = false }) {
  let d = use(),
    [q, Q] = state(""),
    [f, F] = state(0),
    filters = ledger
      ? ["All activity", "Winnings", "Deposits", "Withdrawals"]
      : ["All", "Live", "Won", "Lost", "No result", "Cancelled"],
    list = (ledger ? d.ledger : d.bets).filter((b) => {
      let m = d.matches.find((x) => x.id === b.match);
      return (
        (!f ||
          (ledger
            ? b.type === ["", "Won", "Deposit", "Withdraw"][f]
            : b.status === filters[f])) &&
        [m?.title, m?.A, m?.B, b.remark, b.type, b.id]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())
      );
    });
  return (
    <>
      {!ledger && (
        <div className="pair">
          {["Won", "Lost"].map((x, i) => (
            <article key={x}>
              <label>Total {i ? "lost" : "wins"}</label>
              <h2 className={"row mt-6 " + (i ? "red" : "blue")}>
                {d.bets.filter((b) => b.status === x).length}
                {i ? <TrendingDown /> : <Medal />}
              </h2>
            </article>
          ))}
        </div>
      )}
      <SearchBox
        value={q}
        set={Q}
        placeholder={
          ledger ? "Search transactions…" : "Search league or teams…"
        }
      />
      <div className="filters">
        {filters.map((x, i) => (
          <button
            key={x}
            className={i === f ? "primary" : ""}
            onClick={() => F(i)}
          >
            {x}
          </button>
        ))}
      </div>
      {!list.length && <p>No matching records.</p>}
      {list.map((b, i) => {
        let m = d.matches.find((x) => x.id === b.match),
          credit = b.amount > 0;
        return (
          <React.Fragment key={b.id}>
            {date(list[i - 1]?.at) !== date(b.at) && (
              <label className="block my-4">{date(b.at)}</label>
            )}
            {ledger ? (
              <article className="transaction">
                {m ? <Trophy /> : <Receipt />}
                <div>
                  <b>
                    {b.type} {b.remark}
                  </b>
                  <p>{time(b.at)}</p>
                </div>
                <div className="push text-right">
                  <b className={credit ? "blue" : b.amount ? "red" : ""}>
                    {credit ? "+" : b.amount ? "−" : ""}
                    {money(Math.abs(b.amount))}
                  </b>
                  <p>{credit ? "CREDIT" : b.amount ? "DEBIT" : "SETTLED"}</p>
                </div>
              </article>
            ) : (
              <article>
                <div className="row">
                  <small>
                    <em>{b.status}</em> {time(b.at)}
                  </small>
                  <b>{money(b.stake)}</b>
                </div>
                <h3 className="mt-4">{m.title}</h3>
                {m.A} vs {m.B}
                <p>
                  Pick <span>{m[b.pick]}</span>  Rate <span>{b.rate}%</span>
                </p>
                <div className="line">
                  {b.status === "Live" ? "Potential return" : "Payout"}
                  <span>
                    {money(b.status === "Live" ? b.possible : b.payout)}
                  </span>
                </div>
                <div className="notice">
                  {{
                    Won: "This bet won — payout credited to your wallet.",
                    Lost: "This prediction lost.",
                    Live: "Awaiting the toss result.",
                  }[b.status] || "Stake refunded to your wallet."}
                </div>
              </article>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
}
export function Profile() {
  let { me, bets, M, act, s, go } = use(),
    wins = bets.filter((b) => b.status === "Won").length,
    lost = bets.filter((b) => b.status === "Lost").length;
  return (
    <article>
      <User />
      <h2>{me.username}</h2>
      <p>{me.id}</p>
      <p>
        {me.status} · Joined {date(me.at)}
      </p>
      <p>
        Available {money(me.balance)} · Exposure {money(me.exposure)}
      </p>
      <p>
        {bets.length} predictions · {wins} won · {lost} lost ·{" "}
        {((100 * wins) / (wins + lost || 1)).toFixed(1)}% wins among decided
        predictions
      </p>
      {me.role !== "demo" && (
        <button onClick={() => M({ kind: "Password" })}>Change password</button>
      )}
      <button onClick={() => go(s.telegramUrl)}>Contact admin</button>
      <button onClick={() => go(s.supportUrl)}>Help and support</button>
      <button onClick={() => act("logout", {}, "Signed out")}>Logout</button>
    </article>
  );
}
