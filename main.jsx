import React, {
  useState as state,
  useEffect,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";
import axios from "axios";
import { io } from "socket.io-client";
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
import { Context, money } from "./shared";
import { Login, Balance, Home, History, Profile } from "./user";
import { Admin, Dialog } from "./admin";
const socket = io(),
  api = axios.create({ baseURL: "/api" });
api.interceptors.request.use((c) => {
  c.headers.Authorization = sessionStorage.token || "";
  return c;
});
const pages = [
    "Dashboard",
    "Users",
    "Wallet",
    "Matches",
    "Bets",
    "Results",
    "Transactions",
    "Reports",
    "Notifications",
    "Settings",
  ],
  tabs = ["Home", "Bets", "Passbook", "Profile"];
let busy = false,
  seq = 0,
  offset = 0,
  lastNote = null;
function App() {
  let nav = useNavigate(),
    path = useLocation().pathname,
    [d, D] = state(),
    [s, S] = state(),
    [modal, M] = state(),
    [toast, T] = state(""),
    [side, H] = state(innerWidth > 950),
    [now, N] = state(Date.now());
  function clear() {
    seq++;
    lastNote = null;
    delete sessionStorage.token;
    D(null);
    M(null);
    nav(location.pathname.startsWith("/admin") ? "/admin/login" : "/login");
  }
  async function refresh() {
    let i = ++seq;
    try {
      let data = (await api.get(sessionStorage.token ? "/state" : "/config"))
        .data;
      if (i !== seq) return;
      if (data.me) {
        offset = data.now - Date.now();
        let note = data.notes.find((n) => n.user === data.me.id);
        if (
          lastNote?.user === data.me.id &&
          note &&
          !note.read &&
          note.id !== lastNote.id
        )
          T(note.message);
        lastNote = { user: data.me.id, id: note?.id };
        D(data);
        S(data.settings[0]);
      } else S(data);
    } catch (e) {
      if (i !== seq) return;
      if (e.response?.status === 401) {
        clear();
        refresh();
      }
      T(e.response?.data.error || "Cannot connect. Check the server.");
    }
  }
  useEffect(() => {
    refresh();
    socket.on("refresh", refresh);
    socket.on("connect", refresh);
    let t = setInterval(() => N(Date.now() + offset), 1000),
      expiry = setInterval(refresh, 60000);
    return () => {
      clearInterval(expiry);
      clearInterval(t);
      socket.off("refresh", refresh);
      socket.off("connect", refresh);
    };
  }, []);
  useEffect(() => {
    if (s) {
      document.title = s.name;
      document.querySelector("link[rel=icon]").href = s.favicon;
    }
  }, [s]);
  useEffect(() => {
    let t = setTimeout(() => T(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    M(null);
    window.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") M(null);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  async function act(a, p = {}, message = "Saved") {
    if (busy) return;
    busy = true;
    try {
      let { data } = await api.post("/" + a, {
        ...p,
        request: crypto.randomUUID(),
      });
      if (data.token) {
        sessionStorage.token = data.token;
        nav(data.role === "admin" ? "/admin/dashboard" : "/home");
      }
      if (["password", "logout"].includes(a)) clear();
      M(null);
      T(message);
      await refresh();
    } catch (e) {
      T(e.response?.data.error || e.message);
      if (e.response?.status === 401) clear();
    } finally {
      busy = false;
    }
  }
  let go = (url) =>
    url
      ? window.open(url, "_blank", "noopener,noreferrer")
      : T("The administrator has not configured this link yet.");
  let me = d?.me,
    admin = me?.role === "admin",
    page = path.split("/").pop() || (admin ? "dashboard" : "home"),
    unread = d?.notes.filter((n) => !n.read && n.user === me.id).length;
  return (
    <Context.Provider value={{ ...d, s, act, go, M, T, now, page, admin }}>
      {!s || (sessionStorage.token && !me) ? (
        <main>Loading…</main>
      ) : !me ? (
        <Login admin={path.startsWith("/admin")} />
      ) : (
        <>
          <header>
            <section>
              {admin && (
                <button aria-label="Menu" onClick={() => H(!side)}>
                  <Menu />
                </button>
              )}
              <img width="162" src={s.logo} alt={s.name} />
              {!admin && (
                <nav>
                  {tabs.map((x) => (
                    <Link
                      key={x}
                      className={page === x.toLowerCase() ? "active" : ""}
                      to={"/" + x.toLowerCase()}
                    >
                      {x}
                    </Link>
                  ))}
                </nav>
              )}
              <div className="push" />
              <button
                aria-label="Notifications"
                onClick={() => M({ kind: "Notifications" })}
              >
                <Bell />
                {unread || ""}
              </button>
              {!admin && (
                <>
                  <button className="blue" onClick={() => nav("/passbook")}>
                    <Wallet /> {money(me.balance)}
                  </button>
                  <button className="red" onClick={() => nav("/bets")}>
                    <Lock /> {money(me.exposure)}
                  </button>
                </>
              )}
            </section>
          </header>
          {admin && side && (
            <aside>
              {pages.map((x) => (
                <Link
                  key={x}
                  className={page === x.toLowerCase() ? "active" : ""}
                  onClick={() => innerWidth <= 950 && H(false)}
                  to={"/admin/" + x.toLowerCase()}
                >
                  {x}
                </Link>
              ))}
              <button onClick={() => act("logout", {}, "Signed out")}>
                Logout
              </button>
            </aside>
          )}
          <main className={admin && side ? "shift" : ""}>
            {s.announcement && <article>{s.announcement}</article>}
            {admin ? (
              <Admin key={page} />
            ) : page === "bets" ? (
              <History />
            ) : page === "passbook" ? (
              <>
                <Balance />
                <History ledger />
              </>
            ) : page === "profile" ? (
              <Profile />
            ) : (
              <Home />
            )}
            <footer>Practice only · Virtual credits have no cash value</footer>
          </main>
          {modal && (
            <div
              className="shade"
              onMouseDown={(e) => e.target === e.currentTarget && M(null)}
            >
              <article role="dialog" aria-modal="true">
                <button
                  aria-label="Close"
                  className="close"
                  onClick={() => M(null)}
                >
                  <X />
                </button>
                <Dialog {...modal} />
              </article>
            </div>
          )}
        </>
      )}
      {toast && (
        <button className="toast" role="status" onClick={() => T("")}>
          {toast} <X />
        </button>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
