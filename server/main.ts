import { configurePush } from "./integrations/pushConfig";
import { startNews } from "./integrations/news";
import { heartbeat, incident } from "./infra/operations";
import { real } from "./cricket/archive";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { api } from "./transport/api";
import { hub } from "./transport/hub";
import { env, connect, cache, log, flush } from "./infra/db";
import { tick } from "./cricket/match";
import { work } from "./integrations/ai";
import { notify } from "./integrations/push";
import { register } from "./auth/auth";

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
await configurePush();
const role = env.ROLE || "all";
let room: Awaited<ReturnType<typeof hub>> | undefined;
const server = createServer(api(() => room?.peers.size || 0));
if (["all", "api"].includes(role)) {
  room = await hub(server);
  server.once("listening", startNews);
  const port = Number(env.PORT || 4100);
  server.once("error", (err: NodeJS.ErrnoException) => {
    log.error(
      err.code === "EADDRINUSE"
        ? "Port " +
            port +
            " is already in use. Check http://localhost:" +
            port +
            "/api/health before starting another server."
        : "Server startup failed: " + err.code,
    );
    process.exit(1);
  });
  server.listen(
    port,
    env.KRIKBUZZ_LOCAL === "1" ? "127.0.0.1" : undefined,
    () => log.info("Match centre ready at " + env.ORIGIN),
  );
}
let localCleanup: (() => Promise<void>) | undefined;
export function onLocalStop(cleanup: () => Promise<void>) {
  localCleanup = cleanup;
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
    await localCleanup?.();
    process.exit();
  });
