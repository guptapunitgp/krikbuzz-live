import { z } from "zod";
import mongoose from "mongoose";
import { db } from "../infra/db";
const conflict = (message: string) =>
  Object.assign(Error(message), { status: 409 });
const schema = z.object({
  seq: z.int().min(1),
  kind: z.enum(["delivery", "winner", "runs", "sixes", "wicket"]),
  choice: z.string().max(16),
  line: z.int().min(1).max(1000).optional(),
});
export async function makeCall(user: string, body: unknown) {
  const p = schema.parse(body);
  return mongoose.connection.transaction(async (session) => {
    const row = await db("state").findOneAndUpdate(
      { key: "demo", seq: p.seq },
      { $inc: { revision: 1 } },
      { session },
    );
    const s = row?.score;
    if (!s || s.done)
      throw conflict("New delivery received. Check the score and try again.");
    const options =
      p.kind === "delivery"
        ? ["Dot", "Boundary", "Wicket", "Other"]
        : p.kind === "winner"
          ? ["India", "Australia", "Tie"]
          : ["Yes", "No"];
    if (!options.includes(p.choice)) throw conflict("Choose a valid outcome.");
    const line = p.kind === "runs" || p.kind === "sixes" ? p.line : undefined;
    if (
      (p.kind === "runs" || p.kind === "sixes") &&
      (!line || line <= (p.kind === "runs" ? s.runs : s.six))
    )
      throw conflict("Your target must exceed the current total.");
    const key = [
      user,
      s.cycle,
      p.kind,
      p.kind === "winner" ? 0 : s.innings,
      ["wicket", "delivery"].includes(p.kind) ? p.seq : 0,
    ].join("/");
    const call = {
      _id: key,
      user,
      cycle: s.cycle,
      innings: s.innings,
      seq: p.seq,
      kind: p.kind,
      choice: p.choice,
      line: line ?? null,
      team: s.team,
      status: "pending",
    };
    try {
      await db("calls").insertOne(call, { session });
    } catch (e: any) {
      if (e.code === 11000) throw conflict("You already made this prediction.");
      throw e;
    }
    return call;
  });
}
export async function settleCalls(b: any, session: mongoose.ClientSession) {
  const s = b.score;
  const actual =
    b.mark === "W"
      ? "Wicket"
      : ["4", "6"].includes(b.mark)
        ? "Boundary"
        : b.mark === "0"
          ? "Dot"
          : "Other";
  const pending = await db("calls")
    .find(
      { cycle: b.cycle, status: "pending", seq: { $lt: b.seq } },
      { session },
    )
    .toArray();
  for (const p of pending) {
    let result: string;
    if (p.kind === "delivery") result = actual;
    else if (p.kind === "wicket") result = b.mark === "W" ? "Yes" : "No";
    else if (p.kind === "winner") {
      if (!s.done || s.innings !== 2) continue;
      result =
        s.runs >= s.target
          ? "Australia"
          : s.runs === s.target - 1
            ? "Tie"
            : "India";
    } else {
      const hit = (p.kind === "runs" ? s.runs : s.six) >= p.line;
      if (!hit && !s.done) continue;
      result = hit ? "Yes" : "No";
    }
    await db("calls").updateOne(
      { _id: p._id },
      {
        $set: {
          result,
          status: result === p.choice ? "correct" : "missed",
          settledSeq: b.seq,
        },
      },
      { session },
    );
  }
}
