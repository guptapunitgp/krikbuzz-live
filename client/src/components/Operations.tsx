import { useState } from "react";
import { api } from "../services/live";
export function Operations({ data, refresh, chat }: any) {
  const [panel, select] = useState("Scoring");
  const [busy, set] = useState(false),
    [notice, tell] = useState("");
  async function task(path: string) {
    set(true);
    try {
      await api(path, {});
      tell(
        path === "admin/import"
          ? "Archive refresh started"
          : "Delivery recorded",
      );
      refresh();
    } catch (e: any) {
      tell(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <details>
      <summary>Admin dashboard</summary>
      <div className="tabs subnav" role="group" aria-label="Operations">
        {["Scoring", "Health", "Moderation", "Archive", "Incidents"].map(
          (t) => (
            <button
              key={t}
              aria-pressed={t === panel}
              onClick={() => select(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {panel === "Scoring" && (
        <>
          <h2>Simulator · {data.simulator}</h2>
          <p>
            Cycle {data.cycle} · Sequence {data.seq} ·{" "}
            {data.last &&
              new Date(data.last).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}{" "}
            IST
          </p>
          <button disabled={busy} onClick={() => task("/simulate")}>
            Add delivery
          </button>
        </>
      )}
      {panel === "Health" && (
        <>
          <h2>Service health</h2>
          <p>
            MongoDB {data.mongo} · Redis{" "}
            {data.redis ? "connected" : "unavailable"} ·{" "}
            {data.storage?.toLocaleString("en-IN")} stored deliveries
          </p>
          {data.instances?.map((n: any) => (
            <p key={n._id}>
              {n.role} · {n._id.slice(0, 8)} · {n.connections} WebSockets
            </p>
          ))}
          <p>
            AI queue {data.queue} · Pending broadcasts {data.backlog} · Gemini
            attempts {data.geminiAttempts} / {data.geminiLimit} daily app cap
          </p>
          <p>
            {data.provider} · {data.providerCalls} cricket API requests today
          </p>
        </>
      )}
      {panel === "Moderation" && (
        <>
          <h2>Moderation</h2>
          {data.moderation.map((m: any) => (
            <p key={String(m._id)}>
              {m._id ? "Accepted" : "Rejected"} · {m.count}
            </p>
          ))}
          <button onClick={chat}>Manage chat</button>
        </>
      )}
      {panel === "Archive" && (
        <>
          <h2>Archive · {data.archive} matches</h2>
          <p>{data.importStatus || "No import run from this dashboard"}</p>
          {data.importReady ? (
            <button disabled={busy} onClick={() => task("admin/import")}>
              Refresh from server ZIP
            </button>
          ) : (
            <p>Import running or server ZIP unavailable</p>
          )}
        </>
      )}
      <p role="status">{notice}</p>
      {panel === "Incidents" && (
        <>
          <h2>Recent errors</h2>
          {!data.incidents?.length && <p>No recorded errors</p>}
          {data.incidents?.map((e: any) => (
            <p key={e._id}>
              {new Date(e.at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST · {e.kind}
            </p>
          ))}
        </>
      )}
    </details>
  );
}
