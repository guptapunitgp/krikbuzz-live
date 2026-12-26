import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { db, env, cache } from "./db";
import { current } from "../cricket/match";
const instance = crypto.randomUUID();
export async function heartbeat(role: string, connections: number) {
  await db("instances").updateOne(
    { _id: instance },
    { $set: { role, connections, seen: new Date(), redis: cache.isReady } },
    { upsert: true },
  );
}
export function incident(kind: string) {
  void db("incidents")
    .insertOne({ kind, at: new Date(), instance })
    .catch(() => {});
}
const source = env.ARCHIVE_ZIP || ".local/all.zip";
export async function startImport() {
  if (!existsSync(source)) return false;
  const imports = db("imports"),
    id = crypto.randomUUID();
  await imports.updateOne(
    { _id: "archive" },
    { $setOnInsert: { lease: 0 } },
    { upsert: true },
  );
  const lock = await imports.findOneAndUpdate(
    { _id: "archive", lease: { $lte: Date.now() } },
    { $set: { id, status: "running", lease: Date.now() + 3600000 } },
  );
  if (!lock) return false;
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "scripts/import.ts", source],
    { stdio: "ignore", windowsHide: true },
  );
  const finish = (success: boolean) => {
    if (!success) incident("Import failed");
    void imports
      .updateOne(
        { _id: "archive", id },
        {
          $set: {
            lease: 0,
            status: success ? "completed" : "failed",
            at: new Date(),
          },
        },
      )
      .catch(() => incident("Import status unavailable"));
  };
  child.on("error", () => finish(false));
  child.on("exit", (code) => finish(code === 0));
  return true;
}
export async function operations() {
  const state = await current(),
    last = await db("balls").findOne({ matchId: "demo", seq: state?.seq });
  const instances = await db("instances")
    .find({ seen: { $gt: new Date(Date.now() - 20000) } })
    .toArray();
  const usage = await db("usage").findOne({
    _id: new Date().toISOString().slice(0, 10),
  });
  const info = await db("imports").findOne({ _id: "archive" });
  return {
    cycle: last?.cycle,
    simulator: last && Date.now() - last.time < 6000 ? "Active" : "Delayed",
    last: last?.time,
    instances,
    backlog: await db("outbox").estimatedDocumentCount(),
    geminiAttempts: usage?.calls || 0,
    geminiLimit: Number(env.AI_DAILY_LIMIT || 15),
    providerCalls: usage?.provider || 0,
    importReady: existsSync(source) && !(info?.lease > Date.now()),
    importStatus:
      info?.status === "running" && info.lease <= Date.now()
        ? "interrupted"
        : info?.status,
    incidents: await db("incidents")
      .find({})
      .sort({ at: -1 })
      .limit(10)
      .toArray(),
    storage: await db("balls").estimatedDocumentCount(),
  };
}
