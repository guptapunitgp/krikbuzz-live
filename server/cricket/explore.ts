import { z } from "zod";
import { db,env } from "../infra/db";
import { standings } from "../../packages/shared/cricket";
const filter = z.object({
  group: z
    .enum([
      "All",
      "International",
      "Domestic",
      "League",
      "Women",
      "IPL",
      "Following",
    ])
    .default("All"),
  view: z
    .enum(["Results", "Series", "Teams", "Players", "Records"])
    .default("Results"),
  value: z.string().max(250).default(""),
  format: z.string().max(20).default(""),
  season: z.string().max(30).default(""),
  q: z.string().max(80).default(""),
  teams: z.string().max(200).default(""),
  page: z.coerce.number().int().min(0).max(10000).default(0),
});
let snapshot: Promise<any[]> | undefined,
  expires = 0;
export async function catalog() {
  if (!snapshot || Date.now() > expires) {
    expires = Date.now() + (env.RENDER ? 3600000 : 300000);
    snapshot = db("archive")
      .find(
        { scores: { $exists: true } },
        { projection: { _id: 0, packed: 0, info: 0, "innings.overs": 0 } },
      )
      .sort({ date: -1, file: 1 })
      .toArray()
      .catch((e) => {
        snapshot = undefined;
        throw e;
      });
  }
  return snapshot;
}
export async function explore(input: any) {
  const { view, group, format, value, season, q, teams, page } =
    filter.parse(input);
  const fav = teams
    .toLowerCase()
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const pool = (await catalog()).filter(
    (m) =>
      group === "All" ||
      (group === "Women"
        ? m.gender === "female"
        : group === "IPL"
          ? m.series === "Indian Premier League"
          : group === "Following"
            ? m.teams.some((t: string) => fav.includes(t.toLowerCase()))
            : m.category === group),
  );
  const formats = [...new Set(pool.map((m) => m.format))].sort(),
    seasons = [...new Set(pool.map((m) => m.season))].sort().reverse();
  const matches = pool.filter(
    (m) => (!format || m.format === format) && (!season || m.season === season),
  );
  const groups = new Map<string, any>();
  const seriesKey = (m: any) =>
    [m.series, m.season, m.gender, m.format].join(" · ");
  const people = view === "Players" || view === "Records";
  const keys = (m: any): any[] =>
    people
      ? m.people
      : view === "Series"
        ? [{ id: seriesKey(m), name: seriesKey(m) }]
        : view === "Teams"
          ? m.teams.map((name: string) => ({ name, id: name }))
          : [];
  const rows = matches.filter((m) => {
    if (view === "Results") return m.search.includes(q.toLowerCase());
    let included = false;
    for (const p of keys(m)) {
      if (
        (value && p.id !== value) ||
        (!value && !p.name.toLowerCase().includes(q.toLowerCase()))
      )
        continue;
      included = true;
      const t = groups.get(p.id) || {
        id: p.id,
        name: p.name,
        n: 0,
        wins: 0,
        r: 0,
        b: 0,
        w: 0,
        outs: 0,
        high: 0,
        six: 0,
        conceded: 0,
        legal: 0,
      };
      t.n++;
      if (m.winner === p.name) t.wins++;
      if (people) {
        for (const k of ["r", "b", "w", "outs", "six", "conceded", "legal"])
          t[k] += p[k];
        t.high = Math.max(t.high, p.high);
      }
      groups.set(p.id, t);
    }
    return included;
  });
  const list =
    view === "Results" || value
      ? rows
      : [...groups.values()].sort((a, b) => (people ? b.r - a.r : b.n - a.n));
  const ipl = group === "IPL" && (!season ? seasons.length === 1 : true);
  const table = ipl && view === "Results" ? standings(matches) : [];
  const records =
    view === "Records" && !value
      ? ["r", "high", "w", "six"]
          .map((key) => ({
            key,
            player: [...groups.values()].sort((a, b) => b[key] - a[key])[0],
          }))
          .filter((x) => x.player)
      : [];
  return {
    formats,
    seasons,
    table,
    records,
    profile: groups.get(value),
    total: list.length,
    rows: list
      .slice(page * 15, page * 15 + 15)
      .map(({ people, search, innings, ...rest }) => rest),
  };
}
