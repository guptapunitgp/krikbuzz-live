import { api } from "../services/live";
import { apiOrigin } from "../services/origin";
import { useEffect, useState } from "react";
import "../styles/news.css";
type Feed = {
  source?: string;
  items: { url: string; title: string; published: number }[];
  checked: number | null;
  delayed: boolean;
};
const date = (n: number) =>
  new Date(n).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }) + " IST";
export function RecordedResults({
  open,
}: {
  open: (match: { file: string }) => void;
}) {
  const [results, storeResults] = useState<any[]>([]);
  useEffect(() => {
    let current = true;
    api("archive")
      .then((rows) => {
        if (current && Array.isArray(rows)) storeResults(rows.slice(0, 6));
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  return (
    <>
      {!!results.length && (
        <section aria-label="Archived results">
          <h2>From the match archive</h2>
          <p>
            Recorded results from{" "}
            <a style={{ display: "inline" }} href="https://cricsheet.org/">
              Cricsheet
            </a>{" "}
            · Open a scorecard for the innings breakdown.
          </p>
          {results.map((m) => (
            <button key={m.file} className="list" onClick={() => open(m)}>
              <small>
                {m.date} · {m.series}
              </small>
              <b>{m.teams.join(" vs ")}</b>
              <span>{m.result}</span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
export function News({ open }: { open: (match: { file: string }) => void }) {
  const [feed, set] = useState<Feed>(),
    [error, fail] = useState(false),
    [query, search] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      try {
        const r = await fetch(apiOrigin + "/api/news", {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(15000),
          ]),
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!Array.isArray(data.items)) throw Error();
        set(data);
        fail(false);
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    }
    const visible = () => {
      if (!document.hidden) void read();
    };
    void read();
    const timer = setInterval(visible, 60000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  const items = feed?.items.filter((x) =>
    x.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <article className="cricket-news">
      <h2>Latest cricket news</h2>
      <p>{feed?.source || "Cricket headlines"} · Hourly updates while online</p>
      <div role="status">
        {feed?.checked ? (
          <>
            {(error || feed.delayed) && "Updates delayed · "}Last checked{" "}
            {date(feed.checked)}
          </>
        ) : error || feed ? (
          "Headlines unavailable. We’ll retry automatically."
        ) : (
          "Loading headlines…"
        )}
      </div>
      {!!feed?.items.length && (
        <>
          <input
            type="search"
            aria-label="Search cricket headlines"
            placeholder="Search teams, players or tournaments"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {items?.length === 0 && (
            <p>
              No headlines match your search.{" "}
              <button onClick={() => search("")}>Clear search</button>
            </p>
          )}
          {items?.map((x) => (
            <a
              className="news-story"
              key={x.url}
              href={x.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <time dateTime={new Date(x.published).toISOString()}>
                {feed?.source === "GDELT" && "Indexed "}
                {date(x.published)} · {new URL(x.url).hostname}
              </time>
              <strong>{x.title} ↗</strong>
            </a>
          ))}
        </>
      )}
      <a
        href="https://www.icc-cricket.com/news"
        target="_blank"
        rel="noopener noreferrer"
      >
        ICC news ↗
      </a>
      <a
        href="https://www.bbc.com/sport/cricket"
        target="_blank"
        rel="noopener noreferrer"
      >
        BBC Sport cricket ↗
      </a>
      <RecordedResults open={open} />
    </article>
  );
}
