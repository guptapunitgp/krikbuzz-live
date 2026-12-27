import { apiOrigin } from "../services/origin";
import { useState, useRef, useEffect } from "react";
import {
  Send,
  MessageSquare,
  Mic,
  Sparkles,
  Volume2,
  Target,
  Trophy,
} from "lucide-react";
import { api, ApiError } from "../services/live";
import { languages, buckets } from "../../../packages/shared";
import "../styles/fans.css";

const failure = (e: unknown) => {
  if (!(e instanceof ApiError))
    return "Connection interrupted. Check your connection and try again.";
  return (
    (
      {
        429: "Too many requests. Please wait before trying again.",
        422: "Message not sent. Please keep chat respectful and avoid links.",
        503: "Moderation is unavailable. Your message was not sent.",
        409: "That over has closed or already has your pick. Check My predictions.",
        401: "Please sign in again.",
      } as Record<number, string>
    )[e.status] || e.message
  );
};

export function ChatRoom({
  user,
  services,
  data,
  refresh,
  enter,
  loading,
}: any) {
  const [text, write] = useState(""),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [unread, mark] = useState(false);
  const [file, attach] = useState<File | null>(null),
    [tray, open] = useState(""),
    [preview, show] = useState("");
  useEffect(() => {
    show("");
    if (file) {
      const reader = new FileReader();
      reader.onload = () => show(String(reader.result));
      reader.readAsDataURL(file);
      return () => reader.abort();
    }
  }, [file]);
  const list = useRef<HTMLDivElement>(null),
    follow = useRef(true),
    input = useRef<HTMLInputElement>(null);
  function latest() {
    const node = list.current;
    if (node) node.scrollTop = node.scrollHeight;
    follow.current = true;
    mark(false);
  }
  useEffect(() => {
    if (follow.current) latest();
    else mark(true);
  }, [data[0]?._id]);
  async function send(sticker?: string) {
    if (!user) return enter();
    if ((!text.trim() && !sticker && !file) || busy) return;
    setBusy(true);
    fail("");
    try {
      await api("/chat", sticker ? { sticker } : file || { text: text.trim() });
      if (!sticker && !file) write("");
      if (!sticker) attach(null);
      open("");
      latest();
      refresh();
    } catch (e) {
      fail(
        file && e instanceof ApiError && e.status === 503
          ? "The photo or GIF could not be reviewed. It was not posted. Try again later."
          : failure(e),
      );
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }
  return (
    <article className="zone room">
      <h2>
        <MessageSquare /> Match room <small>DEMO</small>
      </h2>
      <p className="hint">
        {services.localRules
          ? "Local demo · Basic rule filter only. No AI moderation."
          : services.moderation
            ? "AI moderation · Messages may be sent to the configured AI service."
            : "Chat is read-only while moderation is unavailable."}{" "}
        Public messages are stored. Keep personal details private.
      </p>
      {busy && file && (
        <p role="status">Checking your upload before posting…</p>
      )}
      <div
        className="stream"
        ref={list}
        role="log"
        aria-label="Fan messages"
        tabIndex={0}
        onScroll={(e) => {
          const n = e.currentTarget;
          follow.current = n.scrollHeight - n.scrollTop - n.clientHeight < 40;
          if (follow.current) mark(false);
        }}
      >
        {!data.length && (
          <p className="empty">
            {loading
              ? "Loading the room…"
              : "No messages yet. Start the conversation."}
          </p>
        )}
        {[...data].reverse().map((x: any) => (
          <div key={x._id} className={"bubble" + (x.mine ? " mine" : "")}>
            <div>
              <b>{x.mine ? "You" : x.name}</b>{" "}
              <time>
                {new Date(x.time).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </time>
            </div>
            {x.media ? (
              <img
                className="chatmedia"
                crossOrigin="anonymous"
                src={apiOrigin + "/api/matches/demo/chat/media/" + x._id}
                alt={x.text}
                loading="lazy"
                onLoad={() => {
                  if (follow.current) latest();
                }}
              />
            ) : x.sticker ? (
              <div className="sticker">{x.sticker}</div>
            ) : (
              x.text
            )}
            {user?.role === "admin" && (
              <button
                onClick={async () => {
                  try {
                    await api("admin/chat/" + x._id, {}, "DELETE");
                    refresh();
                  } catch (e) {
                    fail(failure(e));
                  }
                }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
      {unread && <button onClick={latest}>New messages ↓</button>}
      {!user ? (
        <button className="green wide" onClick={enter}>
          Sign in to chat
        </button>
      ) : (
        services.moderation && (
          <>
            <div className="chips">
              {["Emoji", "Stickers", "Photo / GIF"].map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={tray === t}
                  onClick={() => open(tray === t ? "" : t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {tray === "Photo / GIF" &&
              (services.media ? (
                <>
                  <p className="hint">
                    Public upload · 2 MB max · GIF up to 48 frames. Images are
                    sent to Gemini for review. Only share content you have
                    permission to post.
                  </p>
                  <input
                    type="file"
                    aria-label="Select photo or GIF"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      attach(null);
                      if (
                        f.size > 2097152 ||
                        ![
                          "image/gif",
                          "image/jpeg",
                          "image/png",
                          "image/webp",
                        ].includes(f.type)
                      ) {
                        fail("Use a JPEG, PNG, WebP or GIF up to 2 MB.");
                        return;
                      }
                      fail("");
                      attach(f);
                    }}
                  />
                </>
              ) : (
                <p>
                  Photo and GIF review is unavailable. Try again when Gemini
                  quota is available.
                </p>
              ))}
            {file && (
              <div className="attachment">
                {preview && <img alt="Upload preview" src={preview} />}
                <button
                  disabled={busy}
                  onClick={() => {
                    attach(null);
                    open("");
                  }}
                >
                  Cancel upload
                </button>
              </div>
            )}
            {tray === "Stickers" && (
              <div className="chips">
                {["SIX!", "HOWZAT!", "WHAT A CATCH!", "WELL PLAYED!"].map(
                  (t) => (
                    <button
                      disabled={busy}
                      key={t}
                      className="sticker"
                      onClick={() => send(t)}
                    >
                      {t}
                    </button>
                  ),
                )}
              </div>
            )}
            {tray === "Emoji" && (
              <div className="chips">
                {[
                  "🔥",
                  "👏",
                  "🏏",
                  "💚",
                  "🇮🇳",
                  "🎯",
                  "🥳",
                  "😍",
                  "😮",
                  "😂",
                  "🤯",
                  "❤️",
                  "🙌",
                  "💪",
                  "🏆",
                ].map((x) => (
                  <button
                    disabled={busy || text.length + x.length > 280}
                    key={x}
                    onClick={() => {
                      write(text + x);
                      input.current?.focus();
                    }}
                  >
                    {x}
                  </button>
                ))}
              </div>
            )}
            <form
              className="compose"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <input
                ref={input}
                aria-label="Message"
                maxLength={280}
                placeholder={
                  file ? "Send selected attachment" : "Message the room…"
                }
                disabled={!!file}
                value={text}
                readOnly={busy}
                onChange={(e) => write(e.target.value)}
              />
              <button
                className="green"
                disabled={(!text.trim() && !file) || busy}
                aria-label="Send message"
              >
                {busy ? (
                  "Sending…"
                ) : file ? (
                  "Send photo / GIF"
                ) : (
                  <Send size={18} />
                )}
              </button>
            </form>
            <div className="limit">
              5 messages per 10 seconds · {text.length}/280
            </div>
          </>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export function AskRoom({
  user,
  services,
  lang,
  question,
  ask,
  thread,
  update,
  compact,
  enter,
  expand,
}: any) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [listening, listen] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    speech = useRef<any>(null);
  useEffect(
    () => () => {
      speech.current?.abort();
    },
    [],
  );
  async function send(text: string) {
    if (busy || !text.trim()) return;
    if (!user) {
      ask(text);
      return enter();
    }
    setBusy(true);
    fail("");
    try {
      const result = await api("/ask", { question: text.trim() });
      update((items: any[]) =>
        [{ ...result, question: text.trim() }, ...items].slice(0, 20),
      );
      ask("");
    } catch (e) {
      fail(failure(e));
    } finally {
      setBusy(false);
    }
  }
  function voice() {
    if (listening) return speech.current?.stop();
    const R =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!R)
      return fail(
        "Speech recognition is unavailable here. Type your question instead.",
      );
    try {
      const r = (speech.current = new R());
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
      r.onresult = (e: any) => {
        ask(e.results[0][0].transcript.slice(0, 240));
        input.current?.focus();
      };
      r.onerror = () =>
        fail("Microphone unavailable. Check browser permissions.");
      r.onend = () => listen(false);
      fail("");
      r.start();
      listen(true);
    } catch {
      listen(false);
      fail("Could not start the microphone.");
    }
  }
  return (
    <article className="zone askbox">
      <h2>
        <Sparkles /> Ask the match{" "}
        {compact && <button onClick={expand}>Open ›</button>}
      </h2>
      <p className="hint">
        Demo · Current innings{" "}
        {services.ai === "AI unavailable"
          ? "· Scorecard answers"
          : "· Questions may be sent to " + services.ai}
      </p>
      {!compact && (
        <div className="chips">
          {[
            "Current score?",
            "Who is batting?",
            "Who is the top scorer?",
            "Last ball?",
            "How many sixes?",
            "Current partnership?",
            "Summarize this innings",
          ].map((x) => (
            <button key={x} disabled={busy} onClick={() => send(x)}>
              {x}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(question);
        }}
      >
        <input
          ref={input}
          required
          maxLength={240}
          readOnly={busy}
          aria-label="Question"
          placeholder="Ask about players, runs or overs…"
          value={question}
          onChange={(e) => ask(e.target.value)}
        />
        <div className="flex">
          <button type="button" disabled={busy} onClick={voice}>
            <Mic size={16} />
            {listening ? "Stop" : "Voice"}
          </button>
          <button className="green" disabled={busy || !question.trim()}>
            <Send size={16} />
            {busy ? "Checking…" : "Ask"}
          </button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      {!user && (
        <button className="wide" onClick={enter}>
          Sign in to ask
        </button>
      )}
      <div aria-live="polite">
        {thread.slice(0, compact ? 1 : 20).map((x: any, i: number) => (
          <div className="exchange" key={thread.length - i}>
            <div className="bubble mine">{x.question}</div>
            <div className="bubble">
              {x.answer}
              {x.source && (
                <small>
                  Demo #{x.source.cycle} · {x.source.team} · Innings{" "}
                  {x.source.innings} · Ball ID {x.source.seq}
                </small>
              )}
              {"speechSynthesis" in window && (
                <button
                  onClick={() => {
                    speechSynthesis.cancel();
                    speechSynthesis.speak(
                      new SpeechSynthesisUtterance(x.answer),
                    );
                  }}
                >
                  <Volume2 size={16} /> Listen
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {!!thread.length && !compact && (
        <button
          onClick={() => {
            update([]);
            window.speechSynthesis?.cancel();
          }}
        >
          Clear conversation
        </button>
      )}
    </article>
  );
}

export function Prediction({
  s,
  user,
  history,
  enter,
  notify,
  refresh,
  compact,
}: any) {
  const [chosen, pick] = useState(""),
    [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  const over = (s?.overs.length || 0) + 1,
    round = [s?.cycle, s?.innings, over].join("/");
  const saved = history.find(
    (h: any) =>
      h.cycle === s?.cycle && h.innings === s?.innings && h.over === over,
  );
  const selected = buckets.find((x) => chosen === round + x);
  const locked = history.find(
    (h: any) =>
      h.cycle === s?.cycle && h.innings === s?.innings && h.status === "locked",
  );
  async function submit() {
    if (!user) return enter();
    if (!selected || busy || saved) return;
    setBusy(true);
    fail("");
    try {
      const result = await api("/predictions", {
        cycle: s.cycle,
        innings: s.innings,
        over,
        bucket: selected,
      });
      refresh(result);
      notify("Prediction saved");
    } catch (e) {
      fail(failure(e));
      refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="zone forecast">
      <h2>
        <Target /> Next over prediction
      </h2>
      {s && !s.done && over <= s.max ? (
        <>
          <small>
            {s.team} · Innings {s.innings} · Over {over}
          </small>
          <p>
            How many runs will {s.team} score in over {over}?
          </p>
          {!compact && s.overs.length > 0 && (
            <div className="trend">
              {s.overs.slice(-6).map((n: number, i: number) => (
                <div key={i}>
                  Ov {Math.max(1, over - 6) + i}
                  <b>{n}</b>
                </div>
              ))}
            </div>
          )}
          <div className="flex">
            {buckets.map((bucket) => (
              <button
                disabled={!!saved || busy}
                key={bucket}
                aria-pressed={(saved?.bucket || selected) === bucket}
                onClick={() => {
                  pick(round + bucket);
                  fail("");
                }}
              >
                {bucket}
              </button>
            ))}
            <button
              className="green submit"
              disabled={!!saved || busy || (!selected && !!user)}
              onClick={submit}
            >
              {saved
                ? "Saved · " + saved.bucket + " runs"
                : busy
                  ? "Saving…"
                  : user
                    ? "Submit prediction"
                    : "Sign in to submit"}
            </button>
          </div>
        </>
      ) : (
        <p>
          {s
            ? "Predictions reopen next innings."
            : "Waiting for the scoreboard…"}
        </p>
      )}
      <p className="hint">
        Locks at the first ball · 10 points for a hit, 3 for an adjacent range.
      </p>
      {locked && (
        <p role="status">
          Over {locked.over} · Your pick {locked.bucket} ·{" "}
          {s.overs[locked.over - 1]} runs so far
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export function PickHistory({ history }: any) {
  const settled = history.filter((x: any) => x.status === "settled");
  return (
    <article className="zone">
      <h2>
        <Trophy />
        My predictions
      </h2>
      <div className="trend">
        <div>
          Last 100 · Points
          <b>{settled.reduce((n: number, x: any) => n + x.points, 0)}</b>
        </div>
        <div>
          Exact hits
          <b>
            {settled.filter((x: any) => x.points === 10).length}/
            {settled.length}
          </b>
        </div>
      </div>
      {history.length === 0 && <p>Pick a range above to start.</p>}
      {history.map((x: any) => (
        <div className="pickrow" key={x._id}>
          <div>
            <b>
              Over {x.over} · {x.bucket} runs
            </b>
            <small>
              Demo #{x.cycle} · Innings {x.innings}
            </small>
          </div>
          <div>
            {x.actual != null ? x.actual + " runs · " : ""}
            {x.status === "settled" ? "+" + x.points + " pts" : x.status}
          </div>
        </div>
      ))}
    </article>
  );
}
