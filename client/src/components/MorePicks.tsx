import { useState, useEffect } from "react";
import { api } from "../services/live";
import { Sparkles } from "lucide-react";
const types: Record<string, string> = {
  delivery: "Next ball",
  wicket: "Wicket next ball",
  winner: "Match winner",
  runs: "Innings runs",
  sixes: "Total sixes",
};
export function MorePicks({ user, ball, enter }: any) {
  const [kind, select] = useState("delivery"),
    [line, set] = useState(""),
    [choice, pick] = useState(""),
    [items, put] = useState<any[]>([]),
    [busy, wait] = useState(false),
    [notice, say] = useState(""),
    [refresh, reload] = useState(0);
  const s = ball?.score;
  useEffect(() => {
    let ok = true;
    if (user)
      api("/calls")
        .then((rows) => {
          if (ok) put(rows);
        })
        .catch(() => {
          if (ok) say("Could not load your calls.");
        });
    return () => {
      ok = false;
    };
  }, [ball?.seq, user, refresh]);
  if (!s) return null;
  const current = kind === "runs" ? s.runs : s.six;
  const custom = ["runs", "sixes"].includes(kind);
  const target = Number(line) || current + (kind === "runs" ? 10 : 1);
  const existing = items.find(
    (p) =>
      p.kind === kind &&
      p.cycle === s.cycle &&
      (kind === "winner" || p.innings === s.innings) &&
      (custom || kind === "winner" || p.seq === ball.seq),
  );
  const options =
    kind === "winner"
      ? ["India", "Australia", "Tie"]
      : kind === "delivery"
        ? ["Dot", "Boundary", "Wicket", "Other"]
        : ["Yes", "No"];
  async function submit() {
    if (!user) return enter();
    if (busy || !choice) return;
    wait(true);
    say("");
    try {
      await api("/calls", {
        kind,
        choice,
        seq: ball.seq,
        line: custom ? target : undefined,
      });
      reload((n) => n + 1);
      say("Saved. The result will appear below.");
      pick("");
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <article className="zone calls">
      <h2>More predictions</h2>
      <div className="chips">
        {Object.entries(types).map(([key, name]) => (
          <button
            key={key}
            aria-pressed={kind === key}
            onClick={() => {
              select(key);
              pick("");
              set("");
              say("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <p>
        {kind === "winner"
          ? "Who will win this demo match?"
          : kind === "delivery"
            ? "What happens on the next delivery?"
            : kind === "wicket"
              ? "Will the next delivery take a wicket?"
              : "Will " +
                s.team +
                " reach this many " +
                (kind === "runs" ? "runs" : "sixes") +
                " this innings?"}
      </p>
      {custom && (
        <label>
          Choose a target · Currently {current}
          <input
            aria-label="Prediction target"
            type="number"
            min={current + 1}
            max={1000}
            value={existing?.line ?? line}
            disabled={!!existing}
            placeholder={String(target)}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      )}
      <div className="chips">
        {options.map((x) => (
          <button
            key={x}
            disabled={busy || !!existing || s.done}
            aria-pressed={(existing?.choice || choice) === x}
            onClick={() => pick(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <button
        disabled={
          !!existing ||
          s.done ||
          busy ||
          (!choice && !!user) ||
          (custom &&
            (!Number.isInteger(target) || target <= current || target > 1000))
        }
        className="green wide"
        onClick={submit}
      >
        {existing
          ? "Saved · " + existing.choice
          : user
            ? "Lock my pick"
            : "Sign in to play"}
      </button>
      <p className="hint">
        Demo only · Personal results. Only next-over picks earn leaderboard
        points.
      </p>
      {notice && <p role="status">{notice}</p>}
      {items.length > 0 && (
        <>
          <h3>Recent calls</h3>
          {items.slice(0, 8).map((x) => (
            <div key={x._id} className="pickrow">
              <div>
                {types[x.kind]} {x.line ? x.line + "+" : ""} · {x.choice}
                <small>
                  Demo #{x.cycle} · Ball ID {x.seq}
                </small>
              </div>
              <div>
                {x.result && x.result + " · "}
                {x.status}
              </div>
            </div>
          ))}
        </>
      )}
    </article>
  );
}
