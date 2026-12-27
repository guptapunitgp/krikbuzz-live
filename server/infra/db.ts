import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile();
import mongoose from "mongoose";
import { createClient } from "redis";
import pino from "pino";
export const log = pino(),
  env = process.env;
export const db = (name: string) =>
  mongoose.connection.db!.collection<any>(name);
if (!env.ORIGIN && env.RENDER_EXTERNAL_URL) env.ORIGIN = new URL(env.RENDER_EXTERNAL_URL).origin;
// An API key alone does not establish free-tier eligibility.
if (env.GEMINI_BILLING_DISABLED !== "true") delete env.GEMINI_API_KEY;
export const cache = createClient({
  RESP: 2,
  url: env.REDIS_URL,
  disableOfflineQueue: true,
});
cache.on("error", () => log.warn("Redis unavailable"));
export async function connect() {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32)
    throw Error("Set JWT_SECRET (32+ random characters)");
  await mongoose.connect(env.MONGO_URI!);
  const indexes: Record<string, string> = {
    state: "key",
    providers: "key",
    users: "email",
    balls: "matchId seq",
    picks: "matchId cycle innings over user",
    jobs: "seq",
    push: "endpoint",
    archive: "file",
  };
  for (const [table, fields] of Object.entries(indexes))
    await db(table).createIndex(
      Object.fromEntries(fields.split(" ").map((x) => [x, 1 as const])),
      { unique: true },
    );
  await db("incidents").createIndex({ at: 1 }, { expireAfterSeconds: 604800 });
  await db("outbox").createIndex({ due: 1 });
  await db("instances").createIndex({ seen: 1 }, { expireAfterSeconds: 60 });
  await db("firebaseExchanges").createIndex(
    { expires: 1 },
    { expireAfterSeconds: 0 },
  );
  await db("users").createIndex(
    { googleSub: 1 },
    { unique: true, sparse: true },
  );
  await db("users").createIndex({ id: 1 }, { unique: true });
  await db("balls").createIndex({ "score.done": 1, seq: -1 });
  await db("calls").createIndex({ cycle: 1, status: 1, seq: 1 });
  await db("calls").createIndex({ user: 1, seq: -1 });
  await db("picks").createIndex({ matchId: 1, user: 1, points: 1 });
  await db("chat").createIndex({ matchId: 1, time: -1 });
  await db("jobs").createIndex({ due: 1 });
  await db("archive").createIndex({ date: -1, series: 1 });
  await db("archive").createIndex({ date: -1, file: 1 });
  await db("state").updateOne(
    { key: "demo" },
    { $setOnInsert: { seq: 0, due: 0 } },
    { upsert: true },
  );
  if (env.REDIS_URL)
    void cache.connect().catch(() => log.warn("Redis startup failed"));
}
export const channel = () => "krikbuzz:" + mongoose.connection.name;
export async function enqueue(
  event: any,
  session: mongoose.ClientSession,
  user?: string,
) {
  const eventId = crypto.randomUUID();
  await db("outbox").insertOne(
    { event: { ...event, eventId }, due: Date.now(), user },
    { session },
  );
}
export async function flush(local?: (event: any) => void) {
  if (env.REDIS_URL ? !cache.isReady : !local) return;
  for (let i = 0; i < 32; i++) {
    const job = await db("outbox").findOneAndUpdate(
      { due: { $lte: Date.now() } },
      { $set: { due: Date.now() + 10000 } },
      { sort: { due: 1 }, returnDocument: "after" },
    );
    if (!job) return;
    if (env.REDIS_URL)
      await cache.publish(channel(), JSON.stringify(job.event));
    else local!(job.event);
    await db("outbox").deleteOne({ _id: job._id });
  }
}
export async function limit(key: string, n: number, ms: number) {
  if (cache.isReady)
    return !!(await cache.eval(
      `local t=redis.call('TIME')
 local now=t[1]*1000+math.floor(t[2]/1000)
 redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',now-ARGV[1])
 if redis.call('ZCARD',KEYS[1])>=tonumber(ARGV[2]) then return 0 end
 redis.call('ZADD',KEYS[1],now,ARGV[3])
 redis.call('PEXPIRE',KEYS[1],ARGV[1])
 return 1`,
      { keys: [key], arguments: [String(ms), String(n), crypto.randomUUID()] },
    ));
  if (env.REDIS_URL) return false;
  const now = Date.now();
  const r = await db("limits").findOneAndUpdate(
    { _id: key },
    [
      {
        $set: {
          times: {
            $filter: {
              input: { $ifNull: ["$times", []] },
              cond: { $gt: ["$$this", now - ms] },
            },
          },
        },
      },
      { $set: { ok: { $lt: [{ $size: "$times" }, n] } } },
      {
        $set: {
          times: {
            $cond: ["$ok", { $concatArrays: ["$times", [now]] }, "$times"],
          },
        },
      },
    ],
    { upsert: true, returnDocument: "after" },
  );
  return r?.ok;
}
