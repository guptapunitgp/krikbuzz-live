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
import { rate, overs } from "../../server/engine";
import { api, useLive } from "./live";
import { get, set } from "idb-keyval";
import "./style.css";
const clock = (time: number) =>
  new Date(time).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" });
const sections = [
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
];
const icons = [
  Radio,
  ChartColumn,
  ChartColumn,
  Sparkles,
  Target,
  Trophy,
  MessageSquare,
  Sparkles,
  History,
  Radio,
  ShoppingBag,
  Bell,
  User,
];
function App() {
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
    const load = () => {
      if (path)
        api(path)
          .then((r) => {
            if (ok) {
              issue("");
              put(page === 9 ? [r] : r);
              if (page === 8) set(path, r);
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
  const button = (i: number) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "active" : ""}
        onClick={() => go(i)}
      >
        <Icon size={18} />
        {sections[i]}
      </button>
    );
  };
  const time = b ? clock(b.time) + " IST" : "";
  const over = s?.overs.length + 1;
  const predict = (
    <article>
      <h2>
        <Target />
        Predict the over
      </h2>
      <small>OVER {over} · 10 POINTS FOR A HIT</small>
      <p>How many runs will they score?</p>
      {s && !s.done && over <= s.max ? (
        <div className="flex">
          {buckets.map((bucket) => (
            <button
              key={bucket}
              disabled={history.some(
                (h) =>
                  h.cycle === s.cycle &&
                  h.innings === s.innings &&
                  h.over === over,
              )}
              onClick={() =>
                user
                  ? run(async () => {
                      await api("/predictions", {
                        cycle: s.cycle,
                        innings: s.innings,
                        over,
                        bucket,
                      });
                      reload(refresh + 1);
                      msg("Prediction saved");
                    })
                  : go(12)
              }
            >
              {bucket}
            </button>
          ))}
        </div>
      ) : (
        <p>Predictions locked</p>
      )}
      <p>Locks on the first delivery · Virtual points</p>
    </article>
  );
  const assistant = (
    <article>
      <h2>
        <Sparkles />
        Ask the match
      </h2>
      <p>Demo innings · Stored stats · {services.ai}</p>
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
    <article>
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
                  )[x.mark] || x.runs + " runs")}
            </div>
          </div>
        ))}
    </article>
  );
  return (
    <>
      <aside>
        <h2>
          <img width="32" src="/ball.svg" alt="" />
          Krikbuzz <em>LIVE</em>
        </h2>
        {sections.map((_, i) => button(i))}
      </aside>
      <main>
        <header>
          <b>
            Krikbuzz <em>LIVE</em>
          </b>
          <span role="status">● {status}</span>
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
            onClick={() => document.body.classList.toggle("light")}
          >
            <Sun size={18} />
          </button>
          <button aria-label="Alerts" onClick={() => go(11)}>
            <Bell size={18} />
          </button>
          <button onClick={() => go(12)}>{user?.name || "Sign in"}</button>
        </header>
        <nav>{sections.map((_, i) => button(i))}</nav>
        <h1>{sections[page]}</h1>
        {problem && <p role="alert">{problem}</p>}
        {s && page !== 0 && (
          <button className="mini" onClick={() => go(0)}>
            Demo · {s.team} {s.runs}/{s.wickets} ({overs(s.legal)}) · {time}
          </button>
        )}
        {page === 0 && (
          <div className="grid">
            <div>
              {s ? (
                <section>
                  <small>
                    ● SIMULATED · {s.max === 20 ? "T20" : "ODI"} · INNINGS{" "}
                    {s.innings} · #{s.cycle}
                  </small>
                  <h2>
                    India <i>vs</i> Australia
                  </h2>
                  <div className="big">
                    {s.team === "India" ? "IND" : "AUS"}{" "}
                    <b>
                      {s.runs}/{s.wickets}
                    </b>{" "}
                    <i>({overs(s.legal)})</i>
                  </div>
                  <p>
                    CRR {rate(s.runs, s.legal)}　
                    {s.target
                      ? "Target " +
                        s.target +
                        " · RRR " +
                        rate(
                          Math.max(0, s.target - s.runs),
                          s.max * 6 - s.legal,
                        )
                      : "Extras " + s.extras}{" "}
                    · {time}
                  </p>
                  <b>
                    {s.result ||
                      s.bat[s.striker].name +
                        " * " +
                        s.bat[s.striker].r +
                        "　" +
                        s.bat[s.other].name +
                        " " +
                        s.bat[s.other].r}
                  </b>
                  <div className="row">
                    Recent{" "}
                    {balls.slice(-6).map((x) => (
                      <strong key={x.seq} data-mark={x.mark}>
                        {x.mark}
                      </strong>
                    ))}
                  </div>
                  <a
                    href={
                      "https://wa.me/?text=" +
                      encodeURIComponent(
                        "Krikbuzz demo " +
                          s.team +
                          " " +
                          s.runs +
                          "/" +
                          s.wickets +
                          " " +
                          location.origin,
                      )
                    }
                  >
                    Share via WhatsApp ↗
                  </a>
                </section>
              ) : (
                <article>Waiting for a delivery…</article>
              )}
              <div className="tabs">{[1, 2, 3, 6].map(button)}</div>
              {feed}
            </div>
            <div>
              {predict}
              {assistant}
              {button(5)}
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
            {!data.length && "No settled predictions yet."}
            {data.map((x, i) => (
              <p key={i}>
                #{i + 1} {x.name} {x._id === user?.id ? "(you)" : ""} ·{" "}
                {x.points} pts · {x.correct} correct · {x.accuracy}%
              </p>
            ))}
          </article>
        )}
        {page === 6 && (
          <article>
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
              />
              <button disabled={!services.moderation}>Send</button>
              {!services.moderation && (
                <p role="status">
                  Chat is read-only while moderation is unavailable.
                </p>
              )}
            </form>
            {!data.length && <p>No messages yet</p>}
            {data.map((x) => (
              <p key={x._id}>
                {x.name?.[0]} · {x.name} {clock(x.time)} IST — {x.text}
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
          <article>
            <a href="https://cricsheet.org/">Cricsheet</a> ·{" "}
            <a href="https://opendatacommons.org/licenses/by/1-0/">
              ODC Attribution
            </a>{" "}
            · Historical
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
                <h2>{record.teams.join(" vs ")}</h2>
                {record.innings.map((x: any, i: number) => {
                  const ds = x.overs.flatMap((o: any) => o.deliveries);
                  return (
                    <div key={i}>
                      <h2>
                        {x.team} ·{" "}
                        {ds.reduce((a: number, d: any) => a + d.runs.total, 0)}{" "}
                        runs
                      </h2>
                      <ArchiveStats ds={ds} />
                      <Replay
                        rows={ds.map(
                          (d: any) =>
                            d.bowler +
                            " → " +
                            d.batter +
                            " · " +
                            (d.wickets ? "W" : d.runs.total),
                        )}
                      />
                    </div>
                  );
                })}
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
                    {x.date} · {x.series} · {x.teams?.join(" vs ")} · {x.result}
                  </button>
                ))}
                {!data.length && <p>No matches found</p>}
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
            {button(0)} India vs Australia · Simulator
            <p>
              {data[0]?.status || "Waiting for real-world coverage"}{" "}
              {data[0]?.time &&
                new Date(data[0].time).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                }) + " IST"}
            </p>
            {data[0]?.matches?.map((m: any) => (
              <p key={m.name}>
                {m.date} · {m.name} · {m.status}{" "}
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
        {page === 10 && (
          <article>
            <h2>Match Day Store</h2>External checkout · No Krikbuzz fee
            {[
              "www.swiggy.com",
              "www.zomato.com",
              "www.swiggy.com/instamart",
              "blinkit.com",
            ].map((x, i) => (
              <p key={x}>
                {i < 2 ? "Food" : "Groceries"} ·{" "}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={"https://" + x}
                >
                  {x} ↗
                </a>
              </p>
            ))}
          </article>
        )}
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
                      team: "Both",
                    });
                  }
                  msg("Alerts updated");
                });
              }}
            >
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
                {admin && (
                  <>
                    <pre>{JSON.stringify(admin, null, 2)}</pre>
                    <button onClick={() => run(() => api("/simulate", {}))}>
                      Add delivery
                    </button>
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
                    localStorage.token = r.token;
                    const u = await api("profile");
                    login(u);
                    localStorage.low = String(!!u.low);
                    if (u.language) language(u.language);
                    go(0);
                  });
                }}
              >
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
                  type="password"
                  minLength={8}
                  name="password"
                  aria-label="Password"
                  placeholder="Password · 8 characters minimum"
                />
                <button className="green">
                  {signup ? "Sign up" : "Login"}
                </button>
                <button type="button" onClick={() => join(!signup)}>
                  {signup ? "Already registered" : "Create account"}
                </button>
              </form>
            )}
          </article>
        )}
        <footer>Every Ball. Every Language. Every Fan.</footer>
      </main>
      <div className="bottom">{[0, 4, 6, 8, 12].map(button)}</div>
      {note && <output role="alert">{note}</output>}
    </>
  );
}
function Replay({ rows }: { rows: string[] }) {
  const [i, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (playing) {
      const t = setInterval(
        () => seek((x) => Math.min(rows.length - 1, x + 1)),
        1400 / speed,
      );
      return () => clearInterval(t);
    }
  }, [playing, speed, rows.length]);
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
      <button onClick={() => play(!playing)}>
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
createRoot(document.getElementById("root")!).render(<App />);

function ArchiveStats({ ds }: { ds: any[] }) {
  const bat = new Map<string, number[]>(),
    bowl = new Map<string, number[]>(),
    fall: string[] = [],
    stands: number[] = [],
    runs: number[] = [];
  let score = 0,
    legal = 0,
    extras = 0,
    stand = 0;
  for (const d of ds) {
    const a = bat.get(d.batter) || [0, 0, 0, 0],
      b = bowl.get(d.bowler) || [0, 0, 0];
    const e = d.extras || {},
      n = d.runs.batter,
      index = Math.floor(legal / 6);
    a[0] += n;
    a[1] += +!e.wides;
    a[2] += +(n === 4 && !d.runs.non_boundary);
    a[3] += +(n === 6 && !d.runs.non_boundary);
    b[0] += n + (e.wides || 0) + (e.noballs || 0);
    if (!e.wides && !e.noballs) {
      legal++;
      b[1]++;
    }
    score += d.runs.total;
    extras += d.runs.extras;
    stand += d.runs.total;
    runs[index] = (runs[index] || 0) + d.runs.total;
    for (const w of d.wickets || []) {
      if (
        [
          "caught",
          "caught and bowled",
          "lbw",
          "bowled",
          "stumped",
          "hit wicket",
        ].includes(w.kind)
      )
        b[2]++;
      if (w.kind !== "retired hurt")
        fall.push(w.player_out + " " + score + " (" + w.kind + ")");
      stands.push(stand);
      stand = 0;
    }
    bat.set(d.batter, a);
    bowl.set(d.bowler, b);
  }
  return (
    <details>
      <summary>
        Scorecard · Extras {extras} · {overs(legal)} overs
      </summary>
      <h3>Batting · Runs / Balls / 4s / 6s</h3>
      {[...bat].map(([name, v]) => (
        <p key={name}>
          {name} · {v.join(" / ")}
        </p>
      ))}
      <h3>Bowling</h3>
      {[...bowl].map(([name, v]) => (
        <p key={name}>
          {name} · {v[2]}/{v[0]} ({overs(v[1])})
        </p>
      ))}
      <p>Fall · {fall.join(", ")}</p>
      <p>Partnerships · {[...stands, stand].join(", ")}</p>
      <p>Over totals · {runs.join(", ")}</p>
    </details>
  );
}
