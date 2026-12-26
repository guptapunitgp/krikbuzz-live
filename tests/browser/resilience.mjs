import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { randomBytes } from "node:crypto";
import WebSocket from "ws";
assert.equal(process.env.COMPOSE_PROJECT_NAME, "krikbuzzcheck");
const compose = (...args) =>
  execFileSync("docker", ["compose", ...args], {
    stdio: "inherit",
    timeout: 90000,
  });
const port = 4200,
  base = "/api/matches/demo";
async function api(path, method = "GET", data, token, second = false) {
  const r = await fetch("http://localhost:" + (port + Number(second)) + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(6000),
  });
  assert(r.ok, path + " " + r.status);
  return r.status === 204 ? null : r.json();
}
const get = async () => (await api("/api/matches"))[0];
const account = () =>
  api("/api/auth/signup", "POST", {
    email: crypto.randomUUID() + "@example.com",
    password: randomBytes(18).toString("hex"),
    name: "Integration test",
  });
const a = await account(),
  b = await account();
await api(
  "/api/profile",
  "PUT",
  { teams: "India", language: "Tamil", low: true },
  a.token,
);
let now = await get();
assert(now.score);
if (now.score.overs.length >= now.score.max) {
  console.log("Waiting for next innings");
  do {
    await delay(2500);
    now = await get();
  } while (now.score.overs.length >= now.score.max);
}
const pick = {
  innings: now.score.innings,
  over: now.score.overs.length + 1,
  bucket: "6-10",
};
await Promise.all([
  api(base + "/predictions", "POST", pick, a.token),
  api(base + "/predictions", "POST", pick, b.token, true),
]);
const start = now.seq;
let last = start,
  err;
const socket = new WebSocket(
  "ws://localhost:4201/ws?matchId=demo&since=" + last,
);
socket.on("message", (raw) => {
  const msg = JSON.parse(raw.toString());
  if (msg.type === "ball" && msg.seq !== ++last) err = "gap or duplicate";
});
socket.on("error", (e) => (err = e.message));
await delay(3000);
try {
  compose("stop", "redis");
  await delay(6500);
} finally {
  compose("start", "redis");
}
await delay(4500);
socket.close();
assert(!err, err);
assert(last >= start + 5);
console.log("Redis interruption, ordered deliveries:", last - start);
compose("restart", "api", "second", "simulator");
for (let n = 0; n < 25; n++) {
  await delay(1000);
  try {
    if ((await get()).seq > last) break;
  } catch {}
}
assert((await get()).seq > last);
assert.equal(
  (await api("/api/profile", "GET", undefined, a.token, true)).language,
  "Tamil",
);
for (const user of [a, b])
  assert.equal(
    (await api(base + "/predictions", "GET", undefined, user.token))[0].bucket,
    pick.bucket,
  );
const replay = (await api(base + "/balls?since=" + start)).balls;
assert(replay.length >= last - start);
replay.forEach((ball, i) => assert.equal(ball.seq, start + i + 1));
console.log(
  "Verified both sessions, preferences, predictions and replay after container restart",
  start,
  replay.at(-1).seq,
);
