import { digest } from "../../packages/shared/cricket";
import mongoose from "mongoose";
import { enqueue } from "../infra/db";
import { z } from "zod";
import AdmZip from "adm-zip";
import { db, env, limit } from "../infra/db";
import { deflateSync, inflateSync } from "node:zlib";
export function unpack(row: any) {
  if (!row?.packed) return row;
  const { packed, ...summary } = row;
  const data = Buffer.isBuffer(packed) ? packed : packed.buffer;
  return {
    ...summary,
    ...JSON.parse(inflateSync(data, { maxOutputLength: 16000000 }).toString()),
  };
}
export function* archiveRows(path: string, compact = false) {
  const zip = new AdmZip(path),
    cut = new Date();
  cut.setUTCFullYear(cut.getUTCFullYear() - 6);
  const from = cut.toISOString().slice(0, 10),
    today = new Date().toISOString().slice(0, 10);

  for (const entry of zip.getEntries()) {
    const file = entry.entryName;
    if (!/^\d+\.json$/.test(file)) continue;
    const { info, innings } = JSON.parse(entry.getData().toString());
    const date = info.dates[0];
    if (date < from || date > today) continue;
    const series = info.event?.name || info.match_type,
      teams = info.teams,
      result = info.outcome.winner
        ? "Winner: " + info.outcome.winner
        : info.outcome.result || "No result";
    const search = [
      series,
      date,
      ...teams,
      ...Object.values(info.players || {}).flat(),
      info.match_type,
      result,
      info.team_type,
      info.gender,
      info.venue,
      info.city,
    ]
      .join(" ")
      .toLowerCase();
    yield {
      file,
      date,
      series,
      teams,
      result,
      format: info.match_type,
      ...digest(info, innings),
      search,
      ...(compact
        ? {
            ...(innings[1]?.target && info.outcome.method
              ? { innings: [{}, { target: innings[1].target }] }
              : {}),
            packed: deflateSync(JSON.stringify({ info, innings }), {
              level: 6,
            }),
          }
        : { info, innings }),
    };
  }
}
export async function ingest(path: string) {
  let n = 0;
  for (const row of archiveRows(path)) {
    await db("archive").updateOne(
      { file: row.file },
      { $set: row, $unset: { packed: 1 } },
      { upsert: true },
    );
    if (++n % 1000 === 0) console.log("Imported so far", n);
  }
  return n;
}
export async function real() {
  if (!env.CRICKET_KEY || env.CRICKET_AUTHORIZED !== "true")
    return { status: "Provider unavailable" };
  const col = db("providers"),
    cached = await col.findOne({ key: "real" });
  if (cached && cached.next > Date.now()) return cached;
  if (!(await limit("provider", 1, 900000)))
    return cached
      ? { ...cached, status: "Refresh unavailable · last known scores" }
      : { status: "Provider unavailable" };
  try {
    const usage = await db("usage").findOneAndUpdate(
      { _id: new Date().toISOString().slice(0, 10) },
      { $inc: { provider: 1 } },
      { upsert: true, returnDocument: "after" },
    );
    if (usage!.provider > 96) throw Error("Daily limit");
    const r = await fetch(
      "https://api.cricapi.com/v1/currentMatches?offset=0&apikey=" +
        encodeURIComponent(env.CRICKET_KEY),
      { signal: AbortSignal.timeout(5000) },
    );
    if (!r.ok) throw Error();
    const j = z
      .object({
        status: z.string(),
        data: z
          .array(
            z.object({
              id: z.string().nullish(),
              teams: z.array(z.string()).nullish(),
              dateTimeGMT: z.string().nullish(),
              matchWinner: z.string().nullish(),
              name: z.string(),
              date: z.string(),
              status: z.string(),
              matchStarted: z.boolean().optional(),
              matchEnded: z.boolean().optional(),
              score: z
                .array(
                  z.object({
                    inning: z.string(),
                    r: z.number(),
                    w: z.number(),
                    o: z.number(),
                  }),
                )
                .nullish(),
            }),
          )
          .max(200),
      })
      .parse(await r.json());
    if (j.status !== "success") throw Error();
    const snapshot = {
      status: "Delayed provider snapshots",
      time: Date.now(),
      next: Date.now() + (j.data.length ? 900000 : 3600000),
      matches: j.data.map((m: any) => ({
        id: m.id,
        teams: m.teams,
        dateTimeGMT: m.dateTimeGMT,
        winner: m.matchWinner,
        name: m.name,
        phase: m.matchEnded
          ? "Recent"
          : m.matchStarted === false
            ? "Upcoming"
            : m.matchStarted && m.matchEnded === false
              ? "In progress"
              : "Status supplied by provider",
        status: m.status,
        score: m.score,
        date: m.date,
      })),
    };
    await mongoose.connection.transaction(async (session) => {
      await col.updateOne(
        { key: "real" },
        { $set: snapshot },
        { session, upsert: true },
      );
      for (const m of snapshot.matches) {
        if (
          m.id &&
          m.phase === "Recent" &&
          m.winner &&
          m.teams?.includes(m.winner)
        )
          await db("fixturePicks").updateMany(
            { match: m.id, result: null },
            { $set: { result: m.winner } },
            { session },
          );
      }
      await enqueue(
        {
          type: "provider",
          matchId: "demo",
          source: "CricketData",
          time: snapshot.time,
        },
        session,
      );
    });
    return snapshot;
  } catch {
    return cached
      ? { ...cached, status: "Refresh unavailable · last known scores" }
      : { status: "Provider unavailable" };
  }
}
