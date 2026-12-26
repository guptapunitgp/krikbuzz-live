import { useEffect, useState } from "react";
import { ArrowUpRight, PlayCircle } from "lucide-react";
import "../styles/videos.css";
const sources = [
  ["ICC", "International cricket", "https://www.icc-cricket.com/videos"],
  [
    "IPL",
    "League highlights",
    "https://www.iplt20.com/videos?category=highlights",
  ],
  ["BCCI", "Indian cricket", "https://www.bcci.tv/videos"],
];
type Clip = {
  id: string;
  series: string;
  title: string;
  date: string;
  result: string;
};
export function Videos() {
  const [official, change] = useState(false),
    [clips, set] = useState<Clip[]>(),
    [index, pick] = useState(0),
    [failed, error] = useState(false),
    [retry, refresh] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/recaps/index.json", { signal: ctrl.signal })
      .then((r) => r.json())
      .then(set)
      .catch(() => {
        if (!ctrl.signal.aborted) set([]);
      });
    return () => ctrl.abort();
  }, [retry]);
  const active = clips?.[index];
  return (
    <>
      <div className="tabs subnav" role="group" aria-label="Video categories">
        <button aria-pressed={!official} onClick={() => change(false)}>
          Match recaps
        </button>
        <button aria-pressed={official} onClick={() => change(true)}>
          Official channels
        </button>
      </div>
      {official ? (
        <article>
          <h2>Watch on the publisher’s site</h2>
          <p>
            Availability depends on your region. Some videos require sign-in.
          </p>
          {sources.map(([name, topic, url]) => (
            <a
              key={name}
              className="channel"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <b>{name}</b>
              {topic}
              <ArrowUpRight />
            </a>
          ))}
        </article>
      ) : !clips ? (
        <p role="status">Loading videos…</p>
      ) : !active ? (
        <p role="alert">
          Recaps unavailable.{" "}
          <button onClick={() => refresh(retry + 1)}>Retry</button>
        </p>
      ) : (
        <div className="cinema">
          <article>
            <video
              key={active.id + ":" + retry}
              aria-label={active.title + " animated innings recap"}
              controls
              playsInline
              muted
              preload="metadata"
              poster="/stadium.jpg"
              src={"/recaps/" + active.id + ".webm"}
              onError={() => error(true)}
            />
            {failed && (
              <p role="alert">
                Playback unavailable.{" "}
                <button
                  onClick={() => {
                    error(false);
                    refresh(retry + 1);
                  }}
                >
                  Retry
                </button>
              </p>
            )}
            <small>
              {active.series} · {active.date}
            </small>
            <h2>{active.title}</h2>
            <p>{active.result}</p>
            <p>
              Silent score animation from{" "}
              <a href="https://cricsheet.org/">Cricsheet</a> ·{" "}
              <a href="https://opendatacommons.org/licenses/by/1-0/">
                ODC Attribution
              </a>
            </p>
          </article>
          <div>
            <h2>Recap playlist</h2>
            {clips.map((clip, i) => (
              <button
                key={clip.id}
                aria-pressed={i === index}
                onClick={() => {
                  if (i !== index) {
                    pick(i);
                    error(false);
                  }
                }}
              >
                <PlayCircle />
                <div>
                  {clip.title}
                  <small>
                    {clip.series} · {clip.date}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
