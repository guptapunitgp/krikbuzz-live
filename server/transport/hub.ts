import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";
import { db, env, cache, log, channel } from "../infra/db";
import { current } from "../cricket/match";
export const since = (s: unknown) =>
  typeof s === "string" && /^\d+$/.test(s) && Number.isSafeInteger(+s)
    ? +s
    : NaN;
export async function hub(server: Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  type Peer = {
    ws: WebSocket;
    last: number;
    busy: boolean;
    alive: boolean;
    queue: Map<number, any>;
  };
  const peers = new Set<Peer>();
  let high = (await current())!.seq;
  function send(p: Peer, data: any) {
    if (p.ws.bufferedAmount > 1024 * 1024 || p.queue.size > 2000) {
      p.ws.terminate();
      return false;
    }
    if (p.ws.readyState !== 1) return false;
    p.ws.send(JSON.stringify(data));
    return true;
  }
  async function drain(p: Peer) {
    if (p.busy || p.last >= high) return;
    p.busy = true;
    try {
      while (p.last < high && p.ws.readyState === 1) {
        const mark = high;
        if (!p.queue.has(p.last + 1)) {
          const rows = await db("balls")
            .find({ matchId: "demo", seq: { $gt: p.last, $lte: mark } })
            .sort({ seq: 1 })
            .limit(100)
            .toArray();
          for (const r of rows) p.queue.set(r.seq, r);
          if (!p.queue.has(p.last + 1)) break;
        }
        while (p.queue.has(p.last + 1)) {
          if (!send(p, p.queue.get(p.last + 1))) return;
          p.queue.delete(++p.last);
        }
        if (p.ws.bufferedAmount > 262144)
          await new Promise((r) => setTimeout(r, 30));
      }
    } catch {
      p.ws.terminate();
    } finally {
      p.busy = false;
    }
  }
  const seen = new Set<string>();
  function event(e: any) {
    if (e.eventId) {
      if (seen.has(e.eventId)) return;
      seen.add(e.eventId);
      if (seen.size > 4096) seen.delete(seen.values().next().value!);
    }
    if (e.matchId !== "demo") return;
    if (e.type === "ball") high = Math.max(high, e.seq);
    for (const p of peers) {
      if (e.type !== "ball") send(p, e);
      else if (e.seq > p.last) {
        p.queue.set(e.seq, e);
        void drain(p);
      }
    }
  }
  const sub = cache.duplicate();
  sub.on("error", () => log.warn("Hub using Mongo recovery"));
  if (env.REDIS_URL)
    void sub
      .connect()
      .then(() => sub.subscribe(channel(), (v) => event(JSON.parse(v))))
      .catch(() => log.warn("Subscription failed"));
  server.on("upgrade", (req, socket, head) => {
    let url: URL;
    try {
      url = new URL(req.url!, "http://localhost");
    } catch {
      return socket.destroy();
    }
    const last = since(url.searchParams.get("since") ?? "0");
    if (
      url.pathname !== "/ws" ||
      url.searchParams.get("matchId") !== "demo" ||
      isNaN(last) ||
      (req.headers.origin &&
        req.headers.origin !== env.ORIGIN &&
        !(
          env.KRIKBUZZ_LOCAL === "1" &&
          req.headers.origin === "http://127.0.0.1:4110"
        ))
    )
      return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      const p: Peer = { ws, last, busy: false, alive: true, queue: new Map() };
      peers.add(p);
      ws.on("error", () => ws.terminate())
        .on("close", () => peers.delete(p))
        .on("pong", () => (p.alive = true))
        .on("message", () => ws.close(1008));
      void drain(p);
    });
  });
  const recovery = setInterval(async () => {
    try {
      high = Math.max(high, (await current())!.seq);
      for (const p of peers) void drain(p);
    } catch {
      log.warn("Recovery delayed");
    }
  }, 300);
  const heartbeat = setInterval(() => {
    for (const p of peers) {
      if (!p.alive) p.ws.terminate();
      else {
        p.alive = false;
        p.ws.ping();
      }
    }
  }, 20000);
  return {
    peers,
    event,
    close() {
      clearInterval(recovery);
      clearInterval(heartbeat);
      for (const p of peers) p.ws.terminate();
      wss.close();
      if (sub.isOpen) sub.destroy();
    },
  };
}
