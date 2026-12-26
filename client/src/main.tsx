import { Videos } from "./components/Videos";
import { Clapperboard } from "lucide-react";
import { MatchHeader } from "./components/MatchHeader";
import { Search, CircleUserRound } from "lucide-react";
import { labels } from "./i18n/languages";
import { Operations } from "./components/Operations";
import { Store } from "./components/Store";
import { Featured, Historical, Explore } from "./components/Explore";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Radio,
  Trophy,
  History,
  ShoppingBag,
  Bell,
  User,
  Sun,
  ChartColumn,
  Mic,
  Send,
  MessageSquare,
  Sparkles,
  Target,
} from "lucide-react";
import { languages, buckets, modes } from "../../packages/shared";
import { rate, overs } from "../../packages/shared/format";
import { api, useLive } from "./services/live";
import { get, set } from "idb-keyval";
import "./styles/style.css";
import "./styles/match.css";
import "./styles/polish.css";
import "./styles/sections.css";
import { Panels, Figures } from "./components/LivePanels";
import { House, CalendarDays } from "lucide-react";
const clock = (time: number) =>
  new Date(time).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" });
const english = [
  "Match centre",
  "Scorecard",
  "Analytics",
  "Highlights",
  "Predictions",
  "Leaderboard",
  "Fan chat",
  "Ask the match",
  "Archive",
  "Matches",
  "Store",
  "Alerts",
  "Profile",
  "Discover",
  "Videos",
];
const icons = [
  House,
  ChartColumn,
  ChartColumn,
  Sparkles,
  Target,
  Trophy,
  MessageSquare,
  Sparkles,
  History,
  CalendarDays,
  ShoppingBag,
  Bell,
  User,
  History,
  Clapperboard,
];
function Brand() {
  return (
    <span className="brand">
      <i>K</i>Krikbuzz <em>Live</em>
    </span>
  );
}
const GoogleButton = React.lazy(() => import("./components/GoogleButton"));
function App() {
  const [pending, loading] = useState(false);
  const [services, service] = useState<any>({}),
    [problem, issue] = useState("");
  useEffect(() => {
    const check = () =>
      api("services")
        .then(service)
        .catch(() => service({ ai: "Service unavailable" }));
    check();
    const id = setInterval(check, 60000);
    return () => clearInterval(id);
  }, []);
  const { balls, status, signal } = useLive(),
    b = balls.at(-1),
    s = b?.score;
  const [page, go] = useState(0),
    [note, msg] = useState(""),
    [lang, language] = useState(localStorage.lang || "English"),
    [user, login] = useState<any>(null),
    [signup, join] = useState(false),
    [question, ask] = useState(""),
    [answer, say] = useState(""),
    [data, put] = useState<any[]>([]),
    [history, picks] = useState<any[]>([]),
    [q, search] = useState(""),
    [offset, skip] = useState(0),
    [record, show] = useState<any>(),
    [refresh, reload] = useState(0),
    [admin, stats] = useState<any>();
  const [detail, detailSet] = useState<any>();
  const open = (m: any) =>
    run(async () => {
      const path = "archive/" + m.file;
      const r = await api(path).catch(() => get(path));
      if (!r) throw Error("Match unavailable offline");
      void set(path, r).catch(() => {});
      detailSet(r);
      window.scrollTo(0, 0);
    });
  const run = async (fn: () => Promise<any>) => {
    try {
      await fn();
    } catch (e: any) {
      msg(e.message);
    }
  };
  useEffect(() => {
    if (note) {
      const t = setTimeout(() => msg(""), 4500);
      return () => clearTimeout(t);
    }
  }, [note]);
  useEffect(() => {
    if (localStorage.token)
      api("profile")
        .then((u) => {
          login(u);
          if (u.language) language(u.language);
        })
        .catch(() => {});
  }, []);
  useEffect(() => {
    put([]);
    detailSet(null);
    issue("");
    show(null);
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    let ok = true;
    const path = (
      {
        3: "/summaries",
        5: "/leaderboard",
        6: "/chat",
        8: "archive?q=" + encodeURIComponent(q) + "&page=" + offset,
        9: "provider",
      } as any
    )[page];
    loading(!!path);
    const load = () => {
      if (path)
        api(path)
          .then((r) => {
            if (ok) {
              issue("");
              put(page === 9 ? [r] : r);
              if (page === 8) void set(path, r).catch(() => {});
            }
          })
          .catch(async () => {
            const cached = await get(path).catch(() => null);
            if (ok) {
              issue(
                cached
                  ? "Offline · saved results"
                  : "Data unavailable. Retrying automatically.",
              );
              put(cached || []);
            }
          })
          .finally(() => {
            if (ok) loading(false);
          });
      if (user && [0, 4].includes(page))
        api("/predictions")
          .then(picks)
          .catch(() => {});
      if (user?.role === "admin" && page === 12)
        api("admin")
          .then(stats)
          .catch(() => {});
    };
    load();
    const t = setInterval(load, 10000);
    return () => {
      ok = false;
      clearInterval(t);
    };
  }, [page, q, offset, signal, user, refresh]);
  const [showFeed, setFeed] = useState(false),
    [searching, toggleSearch] = useState(false);
  const sections = labels(lang, english);
  const [catalog, setCatalog] = useState({
    q: "",
    view: "Results",
    id: 0,
    group: "All",
  });
  const browse = (view: string, group = "All") => {
    toggleSearch(false);
    detailSet(null);
    setCatalog({ q: "", view, group, id: catalog.id + 1 });
    go(13);
    window.scrollTo(0, 0);
  };
  const [phase, setPhase] = useState("All");
  const button = (i: number, short = false) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "active" : ""}
        onClick={() => {
          toggleSearch(false);
          go(i);
          if (i === 0) {
            setFeed(false);
            detailSet(null);
          }
        }}
      >
        <Icon size={18} />
        {short && lang === "English"
          ? (
              {
                0: "Home",
                9: "Matches",
                4: "Predict",
                6: "Chat",
                7: "Ask AI",
              } as any
            )[i]
          : sections[i]}
      </button>
    );
  };
  const complete = async (token: string) => {
    localStorage.token = token;
    const u = await api("profile");
    login(u);
    localStorage.low = String(!!u.low);
    if (u.language) language(u.language);
    go(0);
  };
  const google = (remove = false) =>
    services.firebase ? (
      <React.Suspense fallback={<p>Loading Google sign-in…</p>}>
        <GoogleButton
          complete={complete}
          config={services.firebase}
          remove={remove}
        />
      </React.Suspense>
    ) : remove ? (
      <p>Google verification unavailable.</p>
    ) : null;
  const time = b ? clock(b.time) + " IST" : "";
  const over = s?.overs.length + 1;
  const [pick, choose] = useState(""),
    [visible, reveal] = useState(false);
  const round = [s?.cycle, s?.innings, over].join("/");
  const saved = history.find(
    (h) => h.cycle === s?.cycle && h.innings === s?.innings && h.over === over,
  );
  const selected = buckets.find((x) => pick === round + x);
  const predict = (
    <article>
      <h2>
        <Target />
        Next over prediction
      </h2>
      <small>OVER {over} · 10 POINTS FOR A HIT</small>
      <p>How many runs will they score?</p>
      {s && !s.done && over <= s.max ? (
        <div className="flex">
          {buckets.map((bucket) => (
            <button
              key={bucket}
              disabled={!!saved}
              aria-pressed={(saved?.bucket || selected) === bucket}
              onClick={() => choose(round + bucket)}
            >
              {bucket}
            </button>
          ))}
          <button
            className="green submit"
            disabled={!!saved || !selected}
            onClick={() =>
              user
                ? run(async () => {
                    await api("/predictions", {
                      cycle: s.cycle,
                      innings: s.innings,
                      over,
                      bucket: selected,
                    });
                    reload(refresh + 1);
                    msg("Prediction saved");
                  })
                : go(12)
            }
          >
            {saved
              ? "Prediction locked"
              : user
                ? "Submit prediction"
                : "Sign in to submit"}
          </button>
        </div>
      ) : (
        <p>Predictions locked</p>
      )}
      <p>Locks on the first delivery · Virtual points</p>
    </article>
  );
  const assistant = (
    <article className="askbox">
      <h2>
        <Sparkles />
        Ask the match
      </h2>
      <p>Demo innings · Stored stats · {services.ai}</p>
      <p>
        Questions may be sent to the configured AI provider. Avoid personal
        details.
      </p>
      {page === 7 && (
        <div className="flex">
          {["Current score?", "Who is the top scorer?", "How many sixes?"].map(
            (q) => (
              <button key={q} onClick={() => ask(q)}>
                {q}
              </button>
            ),
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!user) return go(12);
          run(async () => say((await api("/ask", { question })).answer));
        }}
      >
        <input
          aria-label="Question"
          required
          placeholder="Who is the top scorer?"
          value={question}
          onChange={(e) => ask(e.target.value)}
        />
        <div className="flex">
          <button
            type="button"
            onClick={() => {
              const R =
                (window as any).SpeechRecognition ||
                (window as any).webkitSpeechRecognition;
              if (!R) return msg("Voice unavailable. Type a question.");
              const r = new R();
              r.lang =
                [
                  "en",
                  "hi",
                  "hi",
                  "ta",
                  "te",
                  "kn",
                  "bn",
                  "mr",
                  "gu",
                  "pa",
                  "ml",
                  "or",
                ][languages.indexOf(lang)] + "-IN";
              r.onresult = (e: any) => ask(e.results[0][0].transcript);
              r.onerror = () => msg("Microphone unavailable");
              r.start();
            }}
          >
            <Mic size={16} />
            Voice
          </button>
          <button className="green">
            <Send size={16} />
            Ask
          </button>
        </div>
      </form>
      {answer && (
        <p>
          {answer}{" "}
          {"speechSynthesis" in window && (
            <button
              onClick={() =>
                speechSynthesis.speak(new SpeechSynthesisUtterance(answer))
              }
            >
              Listen
            </button>
          )}
        </p>
      )}
    </article>
  );
  const feed = (
    <article
      className="deliveries"
      tabIndex={0}
      aria-label="Ball by ball commentary"
    >
      <h2>
        <Radio />
        Ball by ball
      </h2>
      {[...balls]
        .slice(user?.low ? -6 : -48)
        .reverse()
        .map((x) => (
          <div className="row" key={x.seq}>
            <small>{overs(x.score.legal)}</small>
            <strong data-mark={x.mark}>{x.mark}</strong>
            <div>
              {x.commentary?.[lang] ||
                x.commentary?.English ||
                x.bowler +
                  " to " +
                  x.batter +
                  ", " +
                  ((
                    {
                      W: "wicket!",
                      Wd: "wide",
                      Nb: "no-ball",
                      B: "bye",
                      Lb: "leg bye",
                    } as any
                  )[x.mark] || x.runs + (x.runs === 1 ? " run" : " runs"))}
            </div>
          </div>
        ))}
    </article>
  );
  return (
    <>
      <aside>
        <h2>
          <Brand />
        </h2>
        {sections.map((_, i) => button(i))}
      </aside>
      <main className={page === 0 && !detail ? "match-page" : ""}>
        <header
          className={searching ? "open-search" : page === 12 ? "settings" : ""}
        >
          <b>
            <Brand />
          </b>
          <button
            className="mobile-search"
            title="Search and settings"
            aria-label="Toggle search"
            aria-expanded={searching}
            onClick={() => toggleSearch(!searching)}
          >
            <Search size={22} />
          </button>
          <span role="status">● {status}</span>
          <form
            role="search"
            className="global"
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              setCatalog({
                view: f.kind.value,
                group: "All",
                q: f.term.value.trim(),
                id: catalog.id + 1,
              });
              detailSet(null);
              toggleSearch(false);
              go(13);
              window.scrollTo(0, 0);
            }}
          >
            <select name="kind" aria-label="Search type">
              <option value="Results">Matches</option>
              <option>Teams</option>
              <option>Players</option>
              <option>Series</option>
            </select>
            <input
              aria-label="Global search"
              type="search"
              name="term"
              placeholder="Search cricket"
              maxLength={80}
            />
            <button>Search</button>
          </form>
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => language((localStorage.lang = e.target.value))}
          >
            {languages.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            aria-label="Theme"
            onClick={() => {
              localStorage.theme = document.body.classList.toggle("light")
                ? "light"
                : "dark";
            }}
          >
            <Sun size={18} />
          </button>
          <button aria-label="Alerts" onClick={() => go(11)}>
            <Bell size={18} />
          </button>
          <button
            className="account"
            aria-label={user?.name || "Sign in"}
            onClick={() => go(12)}
          >
            <CircleUserRound size={25} />
            <span>{user?.name || "Sign in"}</span>
          </button>
        </header>
        <nav className={searching ? "all-nav expanded" : "all-nav"}>
          {[0, 13, 9, 8, 14, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12].map((i) =>
            button(i),
          )}
        </nav>
        {page !== 13 && (
          <nav className="quick-nav" aria-label="Cricket sections">
            {[0, 9, 14, 13, 8].map((n, i) => (
              <button
                key={n}
                aria-current={page === n ? "page" : undefined}
                onClick={() => {
                  go(n);
                  setFeed(false);
                  detailSet(null);
                }}
              >
                {lang === "English"
                  ? ["Live", "Matches", "Videos", "Discover", "Archive"][i]
                  : sections[n]}
              </button>
            ))}
            <button onClick={() => browse("Series")}>Series</button>
            <button onClick={() => browse("Teams")}>Teams</button>
            <button onClick={() => browse("Players")}>Players</button>
            <button onClick={() => browse("Results", "IPL")}>IPL table</button>
          </nav>
        )}
        <h1>{sections[page]}</h1>
        {pending && !data.length && (
          <div role="status" className="skeleton">
            Loading…
          </div>
        )}
        {problem && (
          <p role="alert">
            {problem} <button onClick={() => reload(refresh + 1)}>Retry</button>
          </p>
        )}
        {s && page !== 0 && (
          <button
            className="mini"
            onClick={() => {
              setFeed(false);
              go(0);
            }}
          >
            Demo · {s.team} {s.runs}/{s.wickets} ({overs(s.legal)}) · {time}
          </button>
        )}
        {[0, 13].includes(page) && detail && (
          <article>
            <button onClick={() => detailSet(null)}>← Back</button>
            <Historical key={detail.file} m={detail} Replay={Replay} />
          </article>
        )}
        {page === 14 && <Videos />}
        {page === 13 && (
          <div hidden={!!detail}>
            <Explore
              key={catalog.id}
              initial={catalog}
              teams={user?.teams}
              open={open}
            />
          </div>
        )}

        {page === 0 && !detail && (
          <div className={"grid hub" + (showFeed ? " commentary" : "")}>
            <div className="core">
              {s ? (
                <MatchHeader
                  ball={b}
                  recent={balls.slice(-6)}
                  lang={lang}
                  status={status}
                  go={go}
                  showFeed={showFeed}
                  setFeed={setFeed}
                />
              ) : (
                <article>Waiting for a delivery…</article>
              )}
              {s && !showFeed && <Figures s={s} />}
              {showFeed && feed}
              <Store ball={b} status={status} />
              <div className="match-extras">
                <p>
                  Updated {time} · {status}
                </p>
                <div className="row recent">
                  Recent{" "}
                  {balls.slice(-6).map((x) => (
                    <strong key={x.seq} data-mark={x.mark}>
                      {x.mark}
                    </strong>
                  ))}
                </div>
                <div className="tabs">
                  {[3, 6, 7, 11].map((i) => button(i))}
                </div>
                <Featured teams={user?.teams} open={open} />
              </div>
              {!showFeed && feed}
            </div>
            <div className="side">
              {predict}
              <Panels go={go} chat />
              {assistant}
            </div>
          </div>
        )}
        {s && page === 1 && (
          <article>
            <h2>
              {s.team} · Extras {s.extras}
            </h2>
            <table>
              <thead>
                <tr>
                  <th>Batting</th>
                  <th>R</th>
                  <th>B</th>
                  <th>4s</th>
                  <th>6s</th>
                  <th>SR</th>
                </tr>
              </thead>
              <tbody>
                {s.bat.map((x: any, i: number) => (
                  <tr key={i}>
                    <td>
                      {x.name}
                      {x.out ? " out" : i === s.striker ? " *" : ""}
                    </td>
                    <td>{x.r}</td>
                    <td>{x.b}</td>
                    <td>{x.four}</td>
                    <td>{x.six}</td>
                    <td>{x.b ? ((100 * x.r) / x.b).toFixed(1) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h2>Bowling</h2>
            {s.bowl.map((x: any) => (
              <p key={x.name}>
                {x.name} · {x.w}/{x.r} ({overs(x.b)})
              </p>
            ))}
            Fall of wickets · {s.fall.join(", ")}
          </article>
        )}
        {s && page === 2 && (
          <article>
            Partnership {s.stand} · Best {s.best} · Sixes {s.six}
            <h2>Runs by over</h2>
            {s.overs.map((r: number, i: number) => (
              <p key={i}>
                {i + 1}{" "}
                <meter min="0" max={Math.max(...s.overs, 10)} value={r} /> {r}
              </p>
            ))}
          </article>
        )}
        {page === 3 && (
          <>
            <Replay
              rows={balls.map(
                (x) =>
                  x.bowler +
                  " → " +
                  x.batter +
                  " · " +
                  x.mark +
                  " · " +
                  x.score.runs +
                  "/" +
                  x.score.wickets,
              )}
            />
            {data.map((x) => (
              <article key={x.seq}>
                Cycle {x.cycle} · {x.score?.team} {x.score?.runs}/
                {x.score?.wickets} {x.score?.result}
                {x.summary?.map((y: string) => (
                  <p key={y}>{y}</p>
                ))}
              </article>
            ))}
          </>
        )}
        {page === 4 && (
          <>
            {predict}
            <Panels go={go} chat={false} />
            {button(5)}
            {history.map((h) => (
              <p key={h._id}>
                #{h.cycle} · Innings {h.innings} · Over {h.over} · {h.bucket} ·{" "}
                {h.status} {h.points}
              </p>
            ))}
          </>
        )}
        {page === 5 && (
          <article>
            {!pending &&
              !problem &&
              !data.length &&
              "No settled predictions yet."}
            {data.map((x, i) => (
              <p key={i}>
                #{i + 1} {x.name} {x._id === user?.id ? "(you)" : ""} ·{" "}
                {x.points} pts · {x.correct} correct · {x.accuracy}%
              </p>
            ))}
          </article>
        )}
        {page === 6 && (
          <article className="conversation">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (!user) return go(12);
                run(async () => {
                  await api("/chat", { text: f.message.value });
                  f.reset();
                  reload(refresh + 1);
                });
              }}
            >
              <input
                required
                name="message"
                disabled={!services.moderation}
                maxLength={280}
                aria-label="Message"
                placeholder="Cheer your team 🏏"
                aria-describedby="privacy"
              />
              <p id="privacy">
                Messages are public and stored. AI moderation may send text to
                Google Gemini. Keep private information out of chat.
              </p>
              <button disabled={!services.moderation}>Send message</button>
              {!services.moderation && (
                <p role="status">
                  Chat is read-only while moderation is unavailable.
                </p>
              )}
            </form>
            {!pending && !problem && !data.length && <p>No messages yet</p>}
            {data.map((x) => (
              <p key={x._id}>
                <b>{x.name}</b> <small>{clock(x.time)} IST</small>
                <br />
                {x.text}
                {user?.role === "admin" && (
                  <button
                    onClick={() =>
                      run(async () => {
                        await api("admin/chat/" + x._id, {}, "DELETE");
                        reload(refresh + 1);
                      })
                    }
                  >
                    Remove
                  </button>
                )}
              </p>
            ))}
          </article>
        )}
        {page === 7 && assistant}
        {page === 8 && (
          <article className="directory">
            <a href="https://cricsheet.org/">Cricsheet</a> ·{" "}
            <a href="https://opendatacommons.org/licenses/by/1-0/">
              ODC Attribution
            </a>{" "}
            · Historical
            {!record && (
              <>
                <h2>Match archive</h2>
                <div
                  className="tabs subnav"
                  role="group"
                  aria-label="Match year"
                >
                  <button
                    aria-pressed={!q}
                    onClick={() => {
                      search("");
                      skip(0);
                    }}
                  >
                    All years
                  </button>
                  {Array.from({ length: 7 }, (_, i) =>
                    String(new Date().getUTCFullYear() - i),
                  ).map((y) => (
                    <button
                      key={y}
                      aria-pressed={q === y + "-"}
                      onClick={() => {
                        search(y + "-");
                        skip(0);
                      }}
                    >
                      {y}
                    </button>
                  ))}
                </div>
                <div className="tabs subnav">
                  <button onClick={() => browse("Series")}>
                    Tournaments & series
                  </button>
                  <button onClick={() => browse("Results", "IPL")}>
                    IPL standings
                  </button>
                  <button onClick={() => browse("Records")}>Records</button>
                </div>
              </>
            )}
            <input
              aria-label="Search archive"
              placeholder="Team, player, series, format or date"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                skip(0);
                show(null);
              }}
            />
            {record ? (
              <>
                <button onClick={() => show(null)}>Back</button>
                <Historical key={record.file} m={record} Replay={Replay} />
              </>
            ) : (
              <>
                {data.map((x) => (
                  <button
                    className="list"
                    key={x.file}
                    onClick={() =>
                      run(async () => {
                        const path = "archive/" + x.file;
                        const r = await api(path).catch(() => get(path));
                        if (!r) throw Error("Unavailable offline");
                        show(r);
                        set(path, r);
                      })
                    }
                  >
                    <small>
                      {x.date} · {x.series} · {x.format}
                    </small>
                    <b>{x.teams?.join(" vs ")}</b>
                    <div>
                      {x.scores
                        ?.map(
                          (s: any) => s.team + " " + s.runs + "/" + s.wickets,
                        )
                        .join(" · ")}
                    </div>
                    {x.result}
                  </button>
                ))}
                {!pending && !problem && !data.length && (
                  <p>No matches found</p>
                )}
                <button disabled={!offset} onClick={() => skip(offset - 1)}>
                  Previous
                </button>
                <button
                  disabled={data.length < 15}
                  onClick={() => skip(offset + 1)}
                >
                  Next
                </button>
              </>
            )}
          </article>
        )}
        {page === 9 && (
          <article>
            <div className="tabs subnav" role="group" aria-label="Match status">
              {["All", "In progress", "Upcoming", "Recent"].map((t) => (
                <button
                  key={t}
                  aria-pressed={phase === t}
                  onClick={() => setPhase(t)}
                >
                  {t}
                </button>
              ))}
              <button onClick={() => go(8)}>Archive</button>
            </div>
            {phase === "All" && (
              <p>{button(0)} India vs Australia · Simulator</p>
            )}
            <div>
              {button(13)}
              <p>Official resources · external</p>
              <div className="tabs">
                <a
                  target="_blank"
                  rel="noopener"
                  href="https://www.icc-cricket.com/rankings"
                >
                  ICC rankings ↗
                </a>
                <a
                  target="_blank"
                  rel="noopener"
                  href="https://www.icc-cricket.com/news"
                >
                  ICC news ↗
                </a>
                <a
                  target="_blank"
                  rel="noopener"
                  href="https://www.icc-cricket.com/fixtures-results"
                >
                  ICC fixtures ↗
                </a>
              </div>
            </div>
            <p>
              {data[0]?.status || "Waiting for real-world coverage"}{" "}
              {data[0]?.time &&
                new Date(data[0].time).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                }) + " IST"}
            </p>
            {data[0]?.matches &&
              !data[0].matches.some(
                (m: any) => phase === "All" || phase === m.phase,
              ) && <p>No provider matches for this filter.</p>}
            {data[0]?.matches
              ?.filter((m: any) => phase === "All" || phase === m.phase)
              .map((m: any) => (
                <p key={m.name}>
                  {m.phase} · {m.date} · {m.name} · {m.status}{" "}
                  {m.score?.map((x: any, i: number) => (
                    <span key={i}>
                      {" "}
                      {x.inning} {x.r}/{x.w} ({x.o}){" "}
                    </span>
                  ))}
                </p>
              ))}
            {["Indian Premier League", "international", "club"].map((x) => (
              <button
                key={x}
                onClick={() => {
                  search(x);
                  skip(0);
                  go(8);
                }}
              >
                {x} archive
              </button>
            ))}
          </article>
        )}
        {page === 10 && <Store ball={b} status={status} back={() => go(0)} />}
        {page === 11 && (
          <article>
            <h2>Live score on lock screen</h2>
            {!services.push && (
              <p>
                Device push unavailable until the server has VAPID credentials.
              </p>
            )}
            Browser push · Timing depends on your device
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                run(async () => {
                  if (!user) return go(12);
                  const { key } = await api("vapid");
                  if (!key || !("PushManager" in window))
                    throw Error(
                      "Push unavailable. Check VAPID setup and browser support.",
                    );
                  const manager = (await navigator.serviceWorker.ready)
                    .pushManager;
                  const sub = await manager.getSubscription();
                  if (f.mode.value === "Off") {
                    if (sub) {
                      await api("push", { endpoint: sub.endpoint }, "DELETE");
                      await sub.unsubscribe();
                    }
                  } else {
                    const p =
                      sub ||
                      (await manager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: key,
                      }));
                    await api("push", {
                      ...p.toJSON(),
                      mode: f.mode.value,
                      team: f.team.value,
                    });
                  }
                  msg("Alerts updated");
                });
              }}
            >
              <select name="team" aria-label="Match preference">
                <option value="Both">Demo match</option>
                <option value="Favourites">Favourite teams only</option>
              </select>
              <select name="mode" aria-label="Notification mode">
                {[...modes, "Off"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <button disabled={!services.push}>Save for demo</button>
            </form>
          </article>
        )}
        {page === 12 && (
          <article>
            {user ? (
              <>
                <h2>{user.name}</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = e.currentTarget;
                    run(async () => {
                      const p = await api(
                        "profile",
                        {
                          language: lang,
                          teams: f.teams.value,
                          low: f.low.checked,
                        },
                        "PUT",
                      );
                      localStorage.low = String(p.low);
                      login({ ...user, ...p });
                      msg("Saved");
                    });
                  }}
                >
                  <label>
                    Favourite teams
                    <input name="teams" defaultValue={user.teams} />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="low"
                      defaultChecked={user.low}
                    />{" "}
                    Low data
                  </label>
                  <button>Save preferences</button>
                </form>
                <button
                  onClick={() =>
                    run(async () => {
                      await api("auth/logout", {});
                      delete localStorage.low;
                      delete localStorage.token;
                      location.reload();
                    })
                  }
                >
                  Log out
                </button>
                <details>
                  <summary>Delete my account</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (user.provider === "google") return;
                      const f = e.currentTarget;
                      run(async () => {
                        await api(
                          "profile",
                          { password: f.pass.value },
                          "DELETE",
                        );
                        delete localStorage.token;
                        delete localStorage.low;
                        delete localStorage.lang;
                        location.reload();
                      });
                    }}
                  >
                    <p>
                      This permanently removes your account, predictions, linked
                      messages and alert subscriptions. Messages saved before
                      account linking may remain.
                    </p>
                    {user.provider !== "google" && (
                      <label>
                        Current password
                        <input
                          name="pass"
                          type="password"
                          autoComplete="current-password"
                          required
                          minLength={8}
                        />
                      </label>
                    )}
                    <label>
                      <input type="checkbox" required /> I understand this
                      cannot be undone.
                    </label>
                    {user.provider === "google" ? (
                      google(true)
                    ) : (
                      <button>Delete permanently</button>
                    )}
                  </form>
                </details>
                {admin && (
                  <>
                    <Operations
                      data={admin}
                      refresh={() => reload(refresh + 1)}
                      chat={() => go(6)}
                    />
                  </>
                )}
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const body = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  run(async () => {
                    const r = await api(
                      "auth/" + (signup ? "signup" : "login"),
                      body,
                    );
                    await complete(r.token);
                  });
                }}
              >
                <div className="welcome">
                  <Brand />
                  <h2>{signup ? "Create your account" : "Welcome back"}</h2>
                  <p>Follow live scores, predict and chat with fans.</p>
                  <div className="switch">
                    {[true, false].map((v) => (
                      <button
                        type="button"
                        key={String(v)}
                        aria-pressed={signup === v}
                        onClick={() => join(v)}
                      >
                        {v ? "Sign up" : "Sign in"}
                      </button>
                    ))}
                  </div>
                </div>
                {google()}
                {signup && (
                  <input
                    required
                    name="name"
                    aria-label="Name"
                    placeholder="Name"
                  />
                )}
                <input
                  required
                  type="email"
                  name="email"
                  aria-label="Email"
                  placeholder="Email"
                />
                <input
                  required
                  type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={8}
                  name="password"
                  aria-label="Password"
                  placeholder="Password · 8 characters minimum"
                />
                <label>
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={() => reveal(!visible)}
                  />{" "}
                  Show password
                </label>
                <button className="green">
                  {signup ? "Sign up" : "Login"}
                </button>
                <button type="button" onClick={() => go(0)}>
                  View scores as guest →
                </button>
              </form>
            )}
          </article>
        )}
        <footer>
          Historical data by <a href="https://cricsheet.org/">Cricsheet</a> ·{" "}
          <a href="https://opendatacommons.org/licenses/by/1-0/">
            ODC Attribution
          </a>
          <br />
          Every Ball. Every Language. Every Fan.
        </footer>
      </main>
      <div className="bottom">
        {[0, 9, 4, 6, 7].map((i) => button(i, true))}
      </div>
      {note && <output role="alert">{note}</output>}
    </>
  );
}
function Replay({ rows }: { rows: string[] }) {
  const [i, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (playing && i >= rows.length - 1) {
      play(false);
      return;
    }
    if (playing) {
      const t = setInterval(
        () => seek((x) => Math.min(rows.length - 1, x + 1)),
        1400 / speed,
      );
      return () => clearInterval(t);
    }
  }, [playing, speed, rows.length, i]);
  return (
    <article>
      <h2>Delivery replay · {i + 1}</h2>
      <p key={i} className="motion">
        {rows[i]}
      </p>
      <input
        aria-label="Timeline"
        type="range"
        min="0"
        max={rows.length - 1}
        value={i}
        onChange={(e) => seek(+e.target.value)}
      />
      <button onClick={() => seek(0)}>Restart</button>
      <button disabled={!i} onClick={() => seek(i - 1)}>
        ‹
      </button>
      <button
        onClick={() => {
          if (i === rows.length - 1) seek(0);
          play(!playing);
        }}
      >
        {playing ? "Pause" : "Play"}
      </button>
      <button disabled={i >= rows.length - 1} onClick={() => seek(i + 1)}>
        ›
      </button>
      <button onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}>
        {speed}×
      </button>
    </article>
  );
}
document.body.classList.toggle("light", localStorage.theme === "light");
createRoot(document.getElementById("root")!).render(<App />);
