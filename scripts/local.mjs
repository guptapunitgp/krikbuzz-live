import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
const dir = resolve(".local/mongo");
mkdirSync(dir, { recursive: true });
const redis = existsSync(".local/redis/redis-server.exe")
  ? spawn(
      resolve(".local/redis/redis-server.exe"),
      ["--bind", "127.0.0.1", "--port", "16381"],
      { cwd: resolve(".local"), windowsHide: true },
    )
  : null;
const rs = await MongoMemoryReplSet.create({
  binary: {
    version: "7.0.24",
    systemBinary: process.env.MONGOMS_SYSTEM_BINARY,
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
      rs.getUri("krikbuzz") +
      "\n" +
      (redis ? "REDIS_URL=redis://127.0.0.1:16381\n" : ""),
  );
console.log("Local replica ready");
process.on("SIGINT", async () => {
  redis?.kill();
  await rs.stop({ doCleanup: false });
  process.exit();
});
