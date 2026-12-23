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
}, 35000);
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
            if (!replay) latency.push(Date.now() - b.time);
            replay = false;
            if (i < 10 && last === start + 2) {
              ws.close();
              replay = true;
              setTimeout(open, 3200);
            }
            if (last === start + 6) {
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
    { length: 5 },
    (_, i) => times.get(start + i + 2)! - times.get(start + i + 1)!,
  ),
);
console.log({
  start,
  clients: 50,
  received: 300,
  replayed: 10,
  maxMs: Math.max(...latency),
  interval,
});
if (Math.max(...latency) >= 1000 || interval > 3000) process.exitCode = 1;
