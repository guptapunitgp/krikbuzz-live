import { useState, useEffect } from "react";
import { api } from "../services/live";
export function FormGuide({ user, enter }: any) {
  const [format, choose] = useState("T20"),
    [gender, set] = useState("male"),
    [a, first] = useState(""),
    [b, second] = useState(""),
    [data, put] = useState<any>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [fixtures, show] = useState<any[]>([]),
    [history, store] = useState<any[]>([]),
    [reload, refresh] = useState(0);
  useEffect(() => {
    let ok = true;
    api("provider")
      .then((r) => {
        if (ok) show((r.matches || []).filter((m: any) => m.open));
      })
      .catch(() => {
        if (ok) show([]);
      });
    if (user)
      api("fixture-picks")
        .then((r) => {
          if (ok) store(r);
        })
        .catch(() => {});
    return () => {
      ok = false;
    };
  }, [user, reload]);
  useEffect(() => {
    let ok = true;
    fail("");
    put(null);
    api("form-guide?" + new URLSearchParams({ format, gender, a, b }))
      .then((r) => {
        if (ok) put(r);
      })
      .catch(() => {
        if (ok) fail("Form data unavailable.");
      });
    return () => {
      ok = false;
    };
  }, [format, gender, a, b]);
  return (
    <article className="zone guide">
      <h2>Real matches</h2>
      {!fixtures.length && (
        <p className="hint">
          No verified upcoming fixtures available for picks.
        </p>
      )}
      {fixtures.map((m) => (
        <div key={m.id}>
          <b>{m.name}</b>
          <div className="chips">
            {m.teams.map((team: string) => (
              <button
                disabled={history.some((p) => p.match === m.id)}
                key={team}
                onClick={async () => {
                  if (!user) return enter();
                  try {
                    await api("fixture-picks", { id: m.id, team });
                    refresh((n) => n + 1);
                  } catch (e: any) {
                    fail(e.message);
                  }
                }}
              >
                {team}
              </button>
            ))}
          </div>
        </div>
      ))}
      {history.map((h) => (
        <p key={h.match}>
          {h.name} · Your pick {h.team} ·{" "}
          {h.result || "Awaiting official result"}
        </p>
      ))}
      <h3>Compare team form</h3>
      <p className="hint">
        Explore a possible matchup using archived Cricsheet results. This is a
        form guide, not a win probability.
      </p>
      <div className="chips">
        <select
          disabled={busy}
          aria-label="Match format"
          value={format}
          onChange={(e) => {
            choose(e.target.value);
            first("");
            second("");
          }}
        >
          {["T20", "ODI", "Test", "ODM", "MDM"].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <select
          disabled={busy}
          aria-label="Competition category"
          value={gender}
          onChange={(e) => {
            set(e.target.value);
            first("");
            second("");
          }}
        >
          <option value="male">Men</option>
          <option value="female">Women</option>
        </select>
      </div>
      {[a, b].map((team, i) => (
        <select
          key={i}
          disabled={busy}
          aria-label={"Team " + (i + 1)}
          value={team}
          onChange={(e) => (i ? second : first)(e.target.value)}
        >
          <option value="">Choose team {i + 1}</option>
          {(data?.teams || [a, b].filter(Boolean)).map((t: string) => (
            <option disabled={t === (i ? a : b)} key={t}>
              {t}
            </option>
          ))}
        </select>
      ))}
      {data?.details && (
        <>
          <h3>{data.lean}</h3>
          {data.details.map((d: any) => (
            <div key={d.team}>
              {d.team} · {d.wins}/{d.played}
              <div className="formline">
                {d.form.map((x: string, i: number) => (
                  <span key={i} className={x}>
                    {x}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <p>{data.head}</p>
          <p className="hint">
            Newest first · Up to 10 decided games per team. No adjustment for
            pitch, toss or lineups.
          </p>
          {data.notes.length ? (
            <>
              <small>Gemini-selected evidence</small>
              {data.notes.map((t: string) => (
                <p key={t}>{t}</p>
              ))}
            </>
          ) : (
            data.details.every((d: any) => d.played >= 5) && (
              <button
                disabled={busy}
                onClick={async () => {
                  if (!user) return enter();
                  wait(true);
                  fail("");
                  try {
                    const r = await api("form-guide", { format, gender, a, b });
                    if (!r.notes?.length) fail("Gemini insights unavailable.");
                    else put(r);
                  } catch {
                    fail("Gemini insights unavailable.");
                  } finally {
                    wait(false);
                  }
                }}
              >
                {busy ? "Checking…" : "Ask Gemini about form"}
              </button>
            )
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
