import { useState, useEffect } from "react";
import { api } from "../services/live";
import { overs, rate } from "../../../packages/shared/format";
export function Panels({ go, chat }: any) {
  const [leaders, set] = useState<any[] | null>(null),
    [messages, put] = useState<any[] | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      const [a, b] = await Promise.all([
        api("/leaderboard").catch(() => null),
        chat ? api("/chat").catch(() => null) : null,
      ]);
      if (active) {
        set(a);
        put(b);
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [chat]);
  return (
    <>
      <article>
        <h2>
          Leaderboard <button onClick={() => go(5)}>View all ›</button>
        </h2>
        {leaders?.length ? (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Fan</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {leaders.slice(0, 3).map((x, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{x.name}</td>
                  <td>{x.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>
            {leaders ? "No settled predictions yet." : "Standings unavailable"}
          </p>
        )}
      </article>
      {chat && (
        <article>
          <h2>
            Fan chat <button onClick={() => go(6)}>Open chat ›</button>
          </h2>
          {messages?.length ? (
            messages.slice(0,2).map((x) => (
              <p className="preview" key={x._id}>
                <b>{x.name}</b> {x.text}
              </p>
            ))
          ) : (
            <p>{messages ? "No messages yet" : "Chat unavailable"}</p>
          )}
        </article>
      )}
    </>
  );
}
export function Figures({ s }: any) {
  return (
    <div className="figcards">
      <article>
        <h2>{s.team} · Batting</h2>
        <table>
          <thead>
            <tr>
              {["Batter", "R", "B", "4s", "6s", "SR"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.bat.map((x: any, i: number) =>
              x.b || x.out || i === s.striker || i === s.other ? (
                <tr key={i}>
                  <td>
                    {x.name}
                    {i === s.striker ? " *" : x.out ? " †" : ""}
                  </td>
                  <td>{x.r}</td>
                  <td>{x.b}</td>
                  <td>{x.four}</td>
                  <td>{x.six}</td>
                  <td>{x.b ? ((100 * x.r) / x.b).toFixed(1) : "–"}</td>
                </tr>
              ) : null,
            )}
            <tr>
              <td>Extras</td>
              <td colSpan={5}>{s.extras}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td colSpan={3}>
                {s.runs}/{s.wickets} ({overs(s.legal)})
              </td>
              <td colSpan={2}>RR {rate(s.runs, s.legal)}</td>
            </tr>
          </tfoot>
        </table>
      </article>
      <article>
        <h2>Bowling</h2>
        <table>
          <thead>
            <tr>
              {["Bowler", "O", "R", "W", "Econ"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.bowl
              .filter((x: any) => x.b || x.r || x.w)
              .map((x: any) => (
                <tr key={x.name}>
                  <td>{x.name}</td>
                  <td>{overs(x.b)}</td>
                  <td>{x.r}</td>
                  <td>{x.w}</td>
                  <td>{rate(x.r, x.b)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </article>
    </div>
  );
}
