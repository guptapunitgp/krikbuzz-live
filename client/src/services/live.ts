import { apiOrigin } from "./origin";
import { useState, useEffect } from "react";
import { get, set } from "idb-keyval";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api(
  path: string,
  data?: any,
  method = data ? "POST" : "GET",
) {
  const token = localStorage.token;
  const r = await fetch(
    apiOrigin + "/api/" + (path.startsWith("/") ? "matches/demo" : "") + path,
    {
      method,
      signal: AbortSignal.timeout(data instanceof File ? 40000 : 25000),
      headers: {
        "Content-Type": data instanceof File ? data.type : "application/json",
        Authorization: "Bearer " + (token || ""),
      },
      body: data instanceof File ? data : JSON.stringify(data),
    },
  );
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    if (
      token &&
      token === localStorage.token &&
      r.status === 401 &&
      j?.error === "Sign in required"
    ) {
      delete localStorage.token;
      delete localStorage.low;
      window.dispatchEvent(new Event("session-expired"));
    }
    throw new ApiError(r.status, j?.error || r.statusText);
  }
  return j;
}
export function useLive() {
  const [balls, update] = useState<any[]>([]),
    [status, statusSet] = useState("Connecting"),
    [signal, bump] = useState(0);
  useEffect(() => {
    let disposed = false,
      connecting = false;
    let rows: any[] = [],
      delay = 500,
      ws: WebSocket,
      timer: number;
    function save() {
      if (disposed) return;
      rows = rows.slice(-48);
      update([...rows]);
      void set("balls", rows).catch(() => {});
    }
    async function connect() {
      if (disposed || connecting || !navigator.onLine) {
        if (!navigator.onLine) statusSet("Offline");
        return;
      }
      connecting = true;
      statusSet(navigator.onLine ? "Connecting" : "Offline");
      if (!rows.length)
        try {
          rows = await api(
            localStorage.low === "true" ? "/recent?low=1" : "/recent",
          );
          save();
        } catch {}
      connecting = false;
      if (disposed || !navigator.onLine) return;
      ws = new WebSocket(
        apiOrigin.replace("http", "ws") +
          "/ws?matchId=demo&since=" +
          (rows.at(-1)?.seq || 0),
      );
      ws.onopen = () => {
        delay = 500;
        statusSet("Synchronizing");
      };
      ws.onmessage = (e) => {
        const b = JSON.parse(e.data);
        if (b.type === "ball") {
          const last = rows.at(-1)?.seq || 0;
          if (b.seq <= last) return;
          if (b.seq !== last + 1) return ws.close();
          rows.push(b);
          statusSet(Date.now() - b.time < 7000 ? "Connected" : "Catching up");
          save();
        } else if (b.type === "commentary") {
          rows = rows.map((x) =>
            x.seq === b.seq ? { ...x, ...b, type: "ball" } : x,
          );
          save();
        } else bump((x) => x + 1);
      };
      ws.onclose = () => {
        if (disposed) return;
        statusSet(navigator.onLine ? "Reconnecting" : "Offline");
        if (!navigator.onLine) return;
        timer = window.setTimeout(connect, delay + Math.random() * 400);
        delay = Math.min(15000, delay * 2);
      };
    }
    const staleTimer = window.setInterval(() => {
      if (ws?.readyState === 1 && Date.now() - (rows.at(-1)?.time || 0) > 10000)
        statusSet("Delayed · cached score");
    }, 3000);
    get("balls")
      .catch(() => [])
      .then((x) => {
        if (disposed) return;
        rows = x || [];
        update(rows);
        connect();
      });
    const offline = () => {
      clearTimeout(timer);
      statusSet("Offline");
      ws?.close();
    };
    const online = () => {
      clearTimeout(timer);
      if (!ws || ws.readyState === 3) connect();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(staleTimer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      ws?.close();
    };
  }, []);
  return { balls, status, signal };
}
