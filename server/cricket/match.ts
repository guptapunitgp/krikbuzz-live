import { settleCalls } from "./calls";
import mongoose from "mongoose";
import { db, enqueue, env } from "../infra/db";
import { next, outcome, deliver, points } from "./engine";
import { pick, buckets } from "../../packages/shared";
export const current = () => db("state").findOne({ key: "demo" });
export const conflict = (error: string) =>
  Object.assign(Error(error), { status: 409 });
export async function tick(force = false) {
  const ball = await mongoose.connection.transaction(async (session) => {
    const opts = { session };
    const row = await db("state").findOneAndUpdate(
      { key: "demo", ...(force ? {} : { due: { $lte: Date.now() } }) },
      { $inc: { seq: 1 }, $set: { due: Date.now() + 2500 } },
      { session, returnDocument: "after" },
    );
    if (!row) return;
    const seq = row.seq,
      s = next(
        row.score,
        env.FORMAT === "ODI" ? 50 : env.FORMAT === "T10" ? 10 : 20,
      );
    const b = {
      type: "ball",
      matchId: "demo",
      seq,
      time: Date.now(),
      cycle: s.cycle,
      innings: s.innings,
      ...deliver(s, outcome(seq)),
    };
    await db("state").updateOne({ key: "demo" }, { $set: { score: s } }, opts);
    await db("balls").insertOne({ ...b }, opts);
    await db("jobs").insertOne({ seq, due: 0, attempts: 0 }, opts);
    const filter = {
      cycle: s.cycle,
      innings: s.innings,
      over: b.over,
      matchId: "demo",
    };
    for (const bucket of buckets)
      await db("picks").updateMany(
        { ...filter, bucket, points: null },
        {
          $set:
            b.complete || s.done
              ? {
                  status: "settled",
                  actual: s.overs[b.over - 1],
                  points: points(bucket, s.overs[b.over - 1]),
                }
              : { status: "locked" },
        },
        opts,
      );
    if (s.done)
      await db("picks").updateMany(
        { cycle: s.cycle, innings: s.innings, points: null },
        { $set: { status: "void" } },
        opts,
      );
    await settleCalls(b, session);
    await enqueue(b, session);
    if (b.complete || s.done)
      await enqueue({ type: "leaderboard", matchId: "demo" }, session);
    return b;
  });
  return ball;
}
export async function predict(user: any, input: any) {
  const p = pick.parse(input);
  return mongoose.connection.transaction(async (session) => {
    const row = await db("state").findOneAndUpdate(
      { key: "demo" },
      { $inc: { revision: 1 } },
      { session },
    );
    const s = next(
      row!.score,
      env.FORMAT === "ODI" ? 50 : env.FORMAT === "T10" ? 10 : 20,
    );
    if (
      p.innings !== s.innings ||
      p.over !== s.overs.length + 1 ||
      p.over > s.max ||
      (input.cycle !== undefined && input.cycle !== s.cycle)
    )
      throw conflict("Over locked or unavailable");
    const record = {
      ...p,
      matchId: "demo",
      cycle: s.cycle,
      user: user.id,
      name: user.name,
      status: "pending",
      points: null,
    };
    await db("picks").insertOne(record, { session });
    return record;
  });
}
export async function board() {
  return db("picks")
    .aggregate([
      { $match: { matchId: "demo", status: "settled" } },
      {
        $group: {
          _id: "$user",
          name: { $first: "$name" },
          points: { $sum: "$points" },
          correct: { $sum: { $cond: [{ $eq: ["$points", 10] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { points: -1, correct: -1, _id: 1 } },
      {
        $set: {
          accuracy: {
            $round: [
              { $multiply: [100, { $divide: ["$correct", "$total"] }] },
              1,
            ],
          },
        },
      },
    ])
    .toArray();
}
