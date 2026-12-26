import { useState, useEffect } from "react";
import { get, set } from "idb-keyval";
import { api } from "../services/live";
import {
  inningsAnalysis,
  inningsCard,
  longFormState,
} from "../../../packages/shared/cricket";
import { overs } from "../../../packages/shared/format";
const defaults = {
  group: "All",
  view: "Results",
  q: "",
  season: "",
  format: "",
  value: "",
  page: 0,
};
const numbers = (r: number, b: number, m = 1) =>
  b ? ((m * r) / b).toFixed(2) : "—";
function score(m: any) {
  return m.scores
    ?.map((s: any) => s.team + " " + s.runs + "/" + s.wickets)
    .join(" · ");
}
export function Featured({ teams, open }: any) {
  const [rows, put] = useState<any[]>([]);
  useEffect(() => {
    let ok = true;
    api(
      "explore?group=" +
        (teams ? "Following" : "All") +
        "&teams=" +
        encodeURIComponent(teams || ""),
    )
      .then((r) => {
        if (ok) put(r.rows.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, [teams]);
  if (!rows.length) return null;
  return (
    <div className="featured" aria-label="Featured archive results">
      {rows.map((m) => (
        <button key={m.file} onClick={() => open(m)}>
          <small>
            {teams ? "FOLLOWING" : "ARCHIVE"} · {m.date}
          </small>
          <b>{m.teams.join(" vs ")}</b>
          <span>{m.result}</span>
        </button>
      ))}
    </div>
  );
}
export function Explore({ teams, open, initial }: any) {
  const [filters, change] = useState({
      ...defaults,
      view: initial.view as string,
      group: initial.group || "All",
      q: initial.q as string,
    }),
    [response, put] = useState<any>(),
    [error, fail] = useState("");
  const { group, view, value, q, format, season, page } = filters;
  const data =
    response?.filters === filters && response.teams === teams
      ? response.value
      : null;
  const update = (o: any) => change({ ...filters, page: 0, ...o });
  useEffect(() => {
    let ok = true;
    const path =
      "explore?" +
      new URLSearchParams({
        ...filters,
        page: String(page),
        teams: group === "Following" ? teams || "" : "",
      });
    put(null);
    fail("");
    const id = setTimeout(async () => {
      try {
        const r = await api(path);
        if (ok) {
          if (
            group === "IPL" &&
            !season &&
            r.seasons.length > 1 &&
            view === "Results"
          ) {
            update({ season: r.seasons[0] });
            return;
          }
          put({ filters, teams, value: r });
          void set(path, r).catch(() => {});
        }
      } catch {
        const r = await get(path).catch(() => null);
        if (ok) {
          put({ filters, teams, value: r });
          fail(r ? "Offline · saved archive" : "Could not load archive");
        }
      }
    }, 200);
    return () => {
      ok = false;
      clearTimeout(id);
    };
  }, [filters, teams]);
  const people = ["Players", "Records"].includes(view);
  return (
    <article className="directory">
      <div className="tabs" role="group" aria-label="Competition">
        {[
          "All",
          "International",
          "League",
          "Domestic",
          "Women",
          "IPL",
          "Following",
        ].map((g) => (
          <button
            aria-pressed={g === group}
            className={g === group ? "active" : ""}
            key={g}
            onClick={() => change({ ...defaults, group: g })}
          >
            {g}
          </button>
        ))}
      </div>
      {group === "Following" && (
        <p>
          {teams ||
            "Save comma-separated team names in Profile to follow their results."}
        </p>
      )}
      <div className="tabs">
        {["Results", "Series", "Teams", "Players", "Records"].map((v) => (
          <button
            key={v}
            aria-pressed={v === view}
            className={v === view ? "active" : ""}
            onClick={() => update({ view: v, value: "", q: "" })}
          >
            {v}
          </button>
        ))}
      </div>
      {value ? (
        <button onClick={() => update({ value: "" })}>← {view}</button>
      ) : (
        <input
          type="search"
          maxLength={80}
          aria-label="Search catalogue"
          placeholder={
            view === "Results"
              ? "Team, venue, date, player or event"
              : "Search " + view.toLowerCase()
          }
          value={q}
          onChange={(e) => update({ q: e.target.value })}
        />
      )}
      <select
        aria-label="Format"
        value={format}
        onChange={(e) => update({ format: e.target.value, value: "" })}
      >
        <option value="">All formats</option>
        {(data?.formats || [format]).filter(Boolean).map((s: string) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select
        aria-label="Season"
        value={season}
        onChange={(e) => update({ season: e.target.value, value: "" })}
      >
        {(group !== "IPL" || view !== "Results") && (
          <option value="">All seasons</option>
        )}
        {(data?.seasons || [season]).filter(Boolean).map((s: string) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <p>
        Historical · <a href="https://cricsheet.org/">Cricsheet</a> ·{" "}
        <a href="https://opendatacommons.org/licenses/by/1-0/">
          ODC Attribution
        </a>{" "}
        · Imported matches only
      </p>
      {error && (
        <p role="alert">
          {error} <button onClick={() => update({ page })}>Retry</button>
        </p>
      )}
      {!data && !error && <p>Loading…</p>}
      {!!data?.table.length && (
        <>
          <h2>IPL · League standings</h2>
          <p>Season {season || data.seasons[0]}</p>
          <p>Archive calculation, potentially incomplete. Playoffs excluded.</p>
          <table>
            <thead>
              <tr>
                {["Team", "P", "W", "L", "Pts", "NRR"].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.table.map((t: any) => (
                <tr key={t.name}>
                  <td>
                    <button
                      onClick={() =>
                        update({ view: "Teams", value: t.name, q: "" })
                      }
                    >
                      {t.name}
                    </button>
                  </td>
                  <td>{t.played}</td>
                  <td>{t.w}</td>
                  <td>{t.l}</td>
                  <td>{t.pts}</td>
                  <td>{t.nrr?.toFixed(3) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {data?.records.map(({ key, player }: any) => (
        <button
          className="list"
          key={key}
          onClick={() => update({ value: player.id })}
        >
          {
            (
              {
                r: "Most runs",
                w: "Most wickets",
                high: "Highest innings",
                six: "Most sixes",
              } as any
            )[key]
          }{" "}
          · {player.name} · {player[key]}
        </button>
      ))}
      {data?.profile && (
        <Profile p={data.profile} people={people} team={view === "Teams"} />
      )}
      {data && <p>{data.total.toLocaleString("en-IN")} results</p>}
      {data?.rows.map((m: any) =>
        m.file ? (
          <button key={m.file} className="list fixture" onClick={() => open(m)}>
            <small>
              {m.date} · {m.format} · {m.gender} · {m.series}
            </small>
            <b>{score(m) || m.teams.join(" vs ")}</b>
            {m.result}
          </button>
        ) : (
          <button
            className="list"
            key={m.id}
            onClick={() => update({ value: m.id })}
          >
            {m.name} · {m.n} matches{" "}
            {people ? " · " + m.r + " runs · " + m.w + " wickets" : ""}
          </button>
        ),
      )}
      <button disabled={!page} onClick={() => update({ page: page - 1 })}>
        Previous
      </button>{" "}
      {page + 1}{" "}
      <button
        disabled={!data || (page + 1) * 15 >= data.total}
        onClick={() => update({ page: page + 1 })}
      >
        Next
      </button>
    </article>
  );
}
function Profile({ p, people, team }: any) {
  return (
    <section>
      <small>ARCHIVE · {p.n} MATCHES</small>
      <h2>{p.name}</h2>
      {team && (
        <p>
          {p.wins} wins · {numbers(p.wins, p.n, 100)}% of matches
        </p>
      )}
      {people && (
        <>
          <b>
            {p.r} runs · {p.w} wickets
          </b>
          <p>
            Best {p.high} · Average {numbers(p.r, p.outs)} · SR{" "}
            {numbers(p.r, p.b, 100)} · {p.six} sixes
          </p>
          <p>
            {p.legal} legal balls · {p.conceded} conceded · Runs per six balls{" "}
            {numbers(p.conceded, p.legal, 6)}
          </p>
        </>
      )}
    </section>
  );
}
function Insights({ x, m, index }: any) {
  const [report, show] = useState<string[] | undefined>(m.reports?.[index]);
  const [busy, wait] = useState(false),
    [err, fail] = useState("");
  const facts = inningsAnalysis(x);
  return (
    <details>
      <summary>Innings analysis</summary>
      {facts.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {report ? (
        <>
          <h3>AI-selected highlights</h3>
          {report.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </>
      ) : (
        facts.length >= 3 && (
          <button
            disabled={busy}
            onClick={async () => {
              if (!localStorage.token)
                return fail("Sign in to request AI highlights.");
              wait(true);
              fail("");
              try {
                const selected = await api("archive/" + m.file + "/report", {
                  index,
                });
                show(selected);
              } catch (e: any) {
                fail(e.message);
              } finally {
                wait(false);
              }
            }}
          >
            {busy ? "Selecting…" : "Select three highlights with AI"}
          </button>
        )
      )}
      <p role="status">{err}</p>
    </details>
  );
}
export function Historical({ m, Replay }: any) {
  const info = m.info || {},
    [key, setKey] = useState(false),
    [index, select] = useState(0),
    [panel, switchTo] = useState("Overview");
  const x = m.innings[index],
    card = x && inningsCard(x);
  const state =
    card && ["Test", "MDM"].includes(m.format)
      ? longFormState(m.innings, index)
      : null;
  const rows: any[] = card?.events.filter((e: any) => !key || e.key) || [];
  const labels = m.innings.map(
    (i: any, n: number) => i.team + " " + (i.super_over ? "Super over" : n + 1),
  );
  return (
    <div className="historical">
      <small>
        HISTORICAL · {m.date} · {m.series} · {m.format}
      </small>
      <h2>{m.teams.join(" vs ")}</h2>
      <b>
        {m.result} {info.outcome?.method}{" "}
        {info.outcome?.by &&
          Object.entries(info.outcome.by)
            .map(([unit, n]) => String(n) + " " + unit)
            .join(" and ")}{" "}
        {info.outcome?.eliminator &&
          " · Eliminator won by " + info.outcome.eliminator}
      </b>
      <p>
        {info.venue} {info.city}{" "}
        {info.toss &&
          " · " + info.toss.winner + " chose to " + info.toss.decision}
      </p>
      <div className="tabs subnav" role="group" aria-label="Match sections">
        {[
          "Overview",
          "Info & squads",
          "Scorecard",
          "Graphs",
          "Overs",
          "Ball by ball",
        ].map((t) => (
          <button
            key={t}
            aria-pressed={t === panel}
            onClick={() => switchTo(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {(panel === "Overview" || panel === "Info & squads") && (
        <details key={panel} open={panel === "Info & squads"}>
          <summary>Match officials & participants</summary>
          {Object.entries(info.officials || {}).map(([k, v]: any) => (
            <p key={k}>
              {k.replaceAll("_", " ")} · {v.join(", ")}
            </p>
          ))}
          {Object.entries(info.players || {}).map(([k, v]: any) => (
            <p key={k}>
              {k} · {v.length === 11 ? "Playing XI" : "Recorded participants"} ·{" "}
              {v.join(", ")}
            </p>
          ))}
        </details>
      )}
      {!labels.length && <p>No innings recorded by the source.</p>}
      <div className="tabs" role="group" aria-label="Innings">
        {labels.map((s: string, i: number) => (
          <button
            aria-pressed={i === index}
            className={i === index ? "active" : ""}
            key={i}
            onClick={() => {
              select(i);
              setKey(false);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {card && (
        <div key={index}>
          <section>
            <h2>
              {card.team} · {card.runs}/{card.wickets}
            </h2>
            {card.balls} legal balls · {card.extras} extras{" "}
            {x.declared && " · Declared"} {x.forfeited && " · Forfeited"}{" "}
            {index === 2 &&
              m.innings[1].team === x.team &&
              m.format === "Test" &&
              " · Follow-on"}{" "}
            {state && index > 0 && (
              <p>
                Aggregate difference for {x.team} at innings end ·{" "}
                {state.delta > 0 ? "+" : ""}
                {state.delta} runs
              </p>
            )}
            {(x.target?.runs || state?.target) &&
              " · Target " + (x.target?.runs || state?.target)}
          </section>
          {(panel === "Overview" || panel === "Scorecard") && (
            <>
              <table>
                <thead>
                  <tr>
                    {["Batter", "R", "B", "4", "6", "SR"].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {card.bat.map((a: any) => (
                    <tr key={a.name}>
                      <td>
                        {a.name}
                        {a.out ? "" : " *"}
                      </td>
                      <td>{a.r}</td>
                      <td>{a.b}</td>
                      <td>{a.four}</td>
                      <td>{a.six}</td>
                      <td>{numbers(a.r, a.b, 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table>
                <thead>
                  <tr>
                    {["Bowler", "Balls", "R", "W", "R/6"].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {card.bowl.map((a: any) => (
                    <tr key={a.name}>
                      <td>{a.name}</td>
                      <td>{a.b}</td>
                      <td>{a.r}</td>
                      <td>{a.w}</td>
                      <td>{numbers(a.r, a.b, 6)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Fall of wickets · {card.fall.join(", ") || "None"}</p>
              <p>Partnership runs · {card.stands.join(" · ")}</p>
            </>
          )}
          {(panel === "Overview" || panel === "Graphs") && (
            <>
              {" "}
              <Insights x={x} m={m} index={index} />
              <h2>Score progression</h2>
              {card.events.length > 0 && (
                <svg
                  width="100%"
                  viewBox="0 0 400 118"
                  role="img"
                  aria-label={
                    card.runs +
                    " runs from " +
                    card.balls +
                    " legal balls. Wickets marked in red."
                  }
                >
                  {[10, 60, 110].map((y) => (
                    <path
                      key={y}
                      stroke="var(--border)"
                      d={"M5 " + y + " H395"}
                    />
                  ))}
                  <polyline
                    fill="none"
                    stroke="var(--green)"
                    strokeWidth="2"
                    points={
                      "5,110 " +
                      card.events
                        .map(
                          (e: any) =>
                            5 +
                            (390 * e.balls) / Math.max(1, card.balls) +
                            "," +
                            (110 - (100 * e.runs) / Math.max(1, card.runs)),
                        )
                        .join(" ")
                    }
                  />
                  {card.events.map((e: any, i: number) =>
                    e.wicket ? (
                      <circle
                        key={i}
                        cx={5 + (390 * e.balls) / Math.max(1, card.balls)}
                        cy={110 - (100 * e.runs) / Math.max(1, card.runs)}
                        r="3"
                        fill="#ef5350"
                      />
                    ) : null,
                  )}
                </svg>
              )}
              <details>
                <summary>Run rate by over</summary>
                {card.events
                  .filter(
                    (e: any, i: number) => card.events[i + 1]?.over !== e.over,
                  )
                  .map((e: any) => (
                    <p key={e.over}>
                      Over {e.over} · {numbers(e.runs, e.balls, 6)} per six
                      balls{" "}
                      <meter
                        min="0"
                        max={Math.max(20, (6 * e.runs) / Math.max(1, e.balls))}
                        value={(6 * e.runs) / Math.max(1, e.balls)}
                      />
                    </p>
                  ))}
              </details>
              <h2>Innings comparison</h2>
              {m.innings.map((i: any, n: number) => {
                const c = inningsCard(i);
                return (
                  <p key={n}>
                    {labels[n]} · {c.runs}/{c.wickets} ·{" "}
                    {numbers(c.runs, c.balls, 6)} per six balls
                    <meter
                      min="0"
                      max={Math.max(
                        1,
                        ...(m.scores || []).map((v: any) => v.runs),
                        c.runs,
                      )}
                      value={c.runs}
                    />
                  </p>
                );
              })}
            </>
          )}
          {(panel === "Overview" || panel === "Overs") && (
            <details key={panel} open={panel === "Overs"}>
              <summary>Runs by over</summary>
              {card.overs.map((r: number, i: number) => (
                <p key={i}>
                  {i + 1}{" "}
                  <meter min="0" max={Math.max(...card.overs, 1)} value={r} />{" "}
                  {r}
                </p>
              ))}
            </details>
          )}
          {(panel === "Overview" || panel === "Ball by ball") && (
            <>
              {" "}
              <label>
                <input
                  type="checkbox"
                  checked={key}
                  onChange={(e) => setKey(e.target.checked)}
                />{" "}
                Highlights only
              </label>
              {rows.length ? (
                <>
                  <Replay key={String(key)} rows={rows.map((e) => e.line)} />
                  <details key={panel} open={panel === "Ball by ball"}>
                    <summary>Delivery log</summary>
                    {rows.map((e, i) => (
                      <p key={i}>
                        {info.balls_per_over === 6
                          ? overs(e.balls)
                          : e.balls + " balls"}{" "}
                        · {e.line}
                      </p>
                    ))}
                  </details>
                </>
              ) : (
                <p>No recorded deliveries in this selection</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
