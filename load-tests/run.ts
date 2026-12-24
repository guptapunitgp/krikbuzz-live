import { mkdirSync, writeFileSync } from "node:fs";
const receipts: {
  client: number;
  seq: number;
  latency: number;
  replay: boolean;
}[] = [];
const deliveries = 12;
import WebSocket from "ws";
const urls = (
  process.env.URLS || "http://localhost:4100,http://localhost:4101"
).split(",");
const start = ((await (await fetch(urls[0] + "/api/matches")).json()) as any)[0]
  .seq;
const latency: number[] = [],
  times = new Map<number, number>();
const timeout = setTimeout(() => {
  throw Error("timeout");
}, 60000);
await Promise.all(
  Array.from(
    { length: 50 },
    (_, i) =>
      new Promise<void>((resolve, reject) => {
        let last = start,
          replay = false;
        function open() {
          const ws = new WebSocket(
            urls[i % urls.length].replace("http", "ws") +
              "/ws?matchId=demo&since=" +
              last,
          );
          ws.on("error", reject);
          ws.on("message", (raw) => {
            const b = JSON.parse(raw.toString());
            if (b.type !== "ball") return;
            if (b.seq !== ++last) return reject(Error("gap or duplicate"));
            times.set(last, b.time);
            const elapsed = Date.now() - b.time;
            if (b.matchId !== "demo" || !Number.isFinite(elapsed))
              return reject(Error("Invalid ball"));
            receipts.push({ client: i, seq: b.seq, latency: elapsed, replay });
            if (!replay) latency.push(elapsed);
            replay = false;
            if (
              (i < 10 && last === start + 2) ||
              (i >= 10 && i < 20 && last === start + 8)
            ) {
              ws.close();
              replay = true;
              setTimeout(open, 3200);
            }
            if (last === start + deliveries) {
              ws.close();
              resolve();
            }
          });
        }
        open();
      }),
  ),
);
clearTimeout(timeout);
const interval = Math.max(
  ...Array.from(
    { length: deliveries - 1 },
    (_, i) => times.get(start + i + 2)! - times.get(start + i + 1)!,
  ),
);
latency.sort((a, b) => a - b);
const summary = {
  start,
  clients: 50,
  received: receipts.length,
  replayed: receipts.filter((x) => x.replay).length,
  p50: latency[Math.ceil(latency.length * 0.5) - 1],
  p95: latency[Math.ceil(latency.length * 0.95) - 1],
  p99: latency[Math.ceil(latency.length * 0.99) - 1],
  maxMs: Math.max(...latency),
  interval,
};
console.log(summary);
mkdirSync(".local", { recursive: true });
writeFileSync(".local/receipts.json", JSON.stringify({ summary, receipts }));
if (Math.max(...latency) >= 1000 || interval > 3000) process.exitCode = 1;
