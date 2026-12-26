import { z } from "zod";
import { catalog } from "./explore";
import { db } from "../infra/db";
import { model } from "../integrations/ai";
const params = z.object({
  format: z.string().max(16).default("T20"),
  gender: z.enum(["male", "female"]).default("male"),
  a: z.string().max(120).default(""),
  b: z.string().max(120).default(""),
});
export async function forecast(input: unknown, insight = false) {
  const { format, gender, a, b } = params.parse(input);
  const rows = (await catalog()).filter(
    (m) => m.gender === gender && m.format === format,
  );
  const teams = [...new Set<string>(rows.flatMap((m) => m.teams))].sort();
  if (!a || !b || a === b || !teams.includes(a) || !teams.includes(b))
    return { teams };
  const group = rows.filter((m) => m.winner && m.teams.includes(m.winner));
  const details = [a, b].map((team) => {
    const games = group.filter((m) => m.teams.includes(team)).slice(0, 10);
    const wins = games.filter((m) => m.winner === team).length;
    return {
      team,
      wins,
      played: games.length,
      form: games.map((m) => (m.winner === team ? "W" : "L")),
      latest: games[0]?.date,
    };
  });
  const games = group
    .filter((m) => m.teams.includes(a) && m.teams.includes(b))
    .slice(0, 10);
  const h2h = games.filter((m) => m.winner === a).length;
  const eligible = details.every((t) => t.played >= 5);
  const gap =
    details[0].wins * details[1].played - details[1].wins * details[0].played;
  const lean = !eligible
    ? "Insufficient recent results"
    : gap === 0
      ? "Even recent form"
      : (gap > 0 ? a : b) + " leads on recent form";
  const facts = [
    ...details.map(
      (t) =>
        t.team +
        " won " +
        t.wins +
        " of their last " +
        t.played +
        " decided games through " +
        (t.latest || "the archive") +
        ".",
    ),
    games.length
      ? "Last " +
        games.length +
        " head-to-head decisions: " +
        a +
        " " +
        h2h +
        ", " +
        b +
        " " +
        (games.length - h2h) +
        "."
      : "No head-to-head decisions found.",
    lean + ".",
    "Form excludes ties without a winner and no-results. Venue, lineups and toss are not considered.",
  ];
  let notes: string[] = [];
  if (insight && eligible) {
    const r = await model(
      'Rank the two most useful distinct pieces of evidence for this cricket form comparison. Select fact indices 0 to 2 only, return {"indices":[0,1]}.',
      { facts },
    );
    const ids = z.array(z.int().min(0).max(2)).length(2).safeParse(r.indices);
    if (ids.success && new Set(ids.data).size === 2)
      notes = ids.data.map((i) => facts[i]);
  }
  return { teams, details, lean, head: facts[2], notes };
}
export function upcoming(m: any, now = Date.now()) {
  if (
    m.phase !== "Upcoming" ||
    !m.id ||
    m.teams?.length !== 2 ||
    !m.dateTimeGMT
  )
    return false;
  const stamp = m.dateTimeGMT.replace(/Z$/, "") + "Z";
  return Number.isFinite(Date.parse(stamp)) && Date.parse(stamp) > now;
}
export async function realPick(user: string, input: unknown) {
  const { id, team } = z
    .object({ id: z.string().max(96), team: z.string().max(120) })
    .parse(input);
  const now = Date.now(),
    feed = await db("providers").findOne({ key: "real" });
  const fixture = feed?.matches?.find((m: any) => m.id === id);
  if (
    !feed ||
    feed.time < now - 900000 ||
    !fixture ||
    !upcoming(fixture, now) ||
    !fixture.teams.includes(team)
  )
    throw Object.assign(Error("This fixture is not open for predictions."), {
      status: 409,
    });
  await db("fixturePicks").insertOne({
    _id: user + "/" + id,
    user,
    match: id,
    team,
    name: fixture.name,
    time: now,
    result: null,
  });
  return { team };
}
