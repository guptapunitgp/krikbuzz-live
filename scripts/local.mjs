import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { homedir } from "node:os";
import { createConnection } from "node:net";
import mongoose from "mongoose";

export function listening(port) {
  return new Promise((done) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    function finish(result) {
      socket.destroy();
      done(result);
    }
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(2000, () => finish(true));
  });
}
export async function startLocal() {
  const cached = resolve(
    homedir(),
    ".cache/mongodb-binaries/mongod-x64-win32-7.0.24.exe",
  );
  const alreadyRunning = await listening(27191);
  if (alreadyRunning) {
    const conn = mongoose.createConnection(
      "mongodb://127.0.0.1:27191/krikbuzz?replicaSet=rs0",
      { serverSelectionTimeoutMS: 4000 },
    );
    try {
      await conn.asPromise();
      await conn.db.admin().ping();
      console.log(
        "MongoDB replica already running on port 27191. Skipping duplicate startup.",
      );
    } catch {
      console.error(
        "Port 27191 is occupied but the rs0 replica is unavailable. Check the existing service before retrying.",
      );
      process.exitCode = 1;
    } finally {
      await conn.close();
    }
    if (process.exitCode) process.exit(process.exitCode);
  }
  const redisRunning = await listening(16381);
  if (redisRunning)
    console.log("Port 16381 already in use. Skipping local Redis startup.");
  if (
    alreadyRunning &&
    existsSync(".env") &&
    (redisRunning || !existsSync(".local/redis/redis-server.exe"))
  )
    return { redis: redisRunning, stop: async () => {} };

  const dir = resolve(".local/mongo");
  mkdirSync(dir, { recursive: true });
  const redis =
    !redisRunning && existsSync(".local/redis/redis-server.exe")
      ? spawn(
          resolve(".local/redis/redis-server.exe"),
          ["--bind", "127.0.0.1", "--port", "16381"],
          { cwd: resolve(".local"), windowsHide: true },
        )
      : null;
  const rs = alreadyRunning
    ? null
    : await MongoMemoryReplSet.create({
        binary: {
          version: "7.0.24",
          systemBinary:
            process.env.MONGOMS_SYSTEM_BINARY ||
            (existsSync(cached) ? cached : undefined),
        },
        instanceOpts: [{ port: 27191, dbPath: dir }],
        replSet: { count: 1, name: "rs0", storageEngine: "wiredTiger" },
      });
  if (!existsSync(".env"))
    writeFileSync(
      ".env",
      "JWT_SECRET=" +
        randomBytes(48).toString("hex") +
        "\nORIGIN=http://localhost:4100\nMONGO_URI=" +
        (rs?.getUri("krikbuzz") ??
          "mongodb://127.0.0.1:27191/krikbuzz?replicaSet=rs0") +
        "\n" +
        (redis || redisRunning ? "REDIS_URL=redis://127.0.0.1:16381\n" : ""),
    );
  console.log("Local replica ready");
  const stop = async () => {
    redis?.kill();
    await rs?.stop({ doCleanup: false });
  };
  if (import.meta.main) {
    process.once("SIGINT", () => void stop().then(() => process.exit()));
  }
  return { redis: redisRunning || !!redis, stop };
}
if (import.meta.main) await startLocal();
