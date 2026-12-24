import { heartbeat, incident } from "./operations";
import { real } from "./archive";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { api } from "./api";
import { hub } from "./hub";
import { env, connect, cache, log, flush } from "./db";
import { tick } from "./match";
import { work } from "./ai";
import { notify } from "./push";
import { register } from "./auth";

await connect();
if (process.argv.includes("--seed")) {
  await register(
    {
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      name: "Match admin",
    },
    "admin",
  );
  process.exit();
}
const role = env.ROLE || "all";
let room: Awaited<ReturnType<typeof hub>> | undefined;
const server = createServer(api(() => room?.peers.size || 0));
if (["all", "api"].includes(role)) {
  room = await hub(server);
  server.listen(Number(env.PORT || 4100), () => log.info("Match centre ready"));
}
let stopping = false;
async function loop(fn: () => Promise<void>, ms: number) {
  while (!stopping) {
    try {
      await fn();
    } catch (e: any) {
      incident("Worker retry");
      log.error({ kind: e.name, code: e.code }, "Worker retry");
    }
    await new Promise((r) => setTimeout(r, ms));
  }
}
void loop(() => heartbeat(role, room?.peers.size || 0), 5000);
if (
  ["sim", "all"].includes(role) &&
  env.CRICKET_KEY &&
  env.CRICKET_AUTHORIZED === "true"
)
  void loop(async () => {
    await real();
  }, 60000);
if (room) void loop(() => flush(room!.event), 90);
if (["all", "sim"].includes(role))
  void loop(async () => {
    const ball = await tick();
    if (ball) {
      void flush(room?.event).catch(() => log.warn("Outbox retry"));
      void notify(ball).catch(() => log.warn("Push failed"));
    }
  }, 80);
if (["all", "ai"].includes(role)) void loop(work, 500);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    stopping = true;
    room?.close();
    server.close();
    if (cache.isOpen) cache.destroy();
    await mongoose.disconnect();
    process.exit();
  });
