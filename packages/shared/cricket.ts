export function inningsCard(x: any) {
  const bat = new Map<string, any>(),
    bowl = new Map<string, any>(),
    fall: string[] = [],
    stands: number[] = [],
    overs: number[] = [],
    events: any[] = [];
  const batter = (name: string) => {
    if (!bat.has(name))
      bat.set(name, { name, r: 0, b: 0, four: 0, six: 0, out: false });
    return bat.get(name);
  };
  let runs = x.penalty_runs?.pre || 0,
    wickets = 0,
    balls = 0,
    stand = 0,
    extras = runs;
  for (const o of x.overs || []) {
    let total = 0;
    for (const d of o.deliveries) {
      const a = batter(d.batter),
        e = d.extras || {},
        n = d.runs.batter;
      batter(d.non_striker);
      const b = bowl.get(d.bowler) || { name: d.bowler, r: 0, b: 0, w: 0 };
      a.r += n;
      a.b += +!e.wides;
      if (!d.runs.non_boundary) {
        a.four += +(n === 4);
        a.six += +(n === 6);
      }
      b.r += n + (e.wides || 0) + (e.noballs || 0);
      if (!e.wides && !e.noballs) {
        b.b++;
        balls++;
      }
      runs += d.runs.total;
      total += d.runs.total;
      extras += d.runs.extras;
      stand += d.runs.total;
      for (const w of d.wickets || []) {
        if (
          [
            "caught",
            "caught and bowled",
            "lbw",
            "bowled",
            "stumped",
            "hit wicket",
          ].includes(w.kind)
        )
          b.w++;
        if (!["retired hurt", "retired not out"].includes(w.kind)) {
          wickets++;
          batter(w.player_out).out = true;
          fall.push(
            runs + "/" + wickets + " · " + w.player_out + " (" + w.kind + ")",
          );
        }
        stands.push(stand);
        stand = 0;
      }
      bowl.set(d.bowler, b);
      const boundary = !d.runs.non_boundary && [4, 6].includes(n);
      const milestone = [50, 100, 150, 200, 250, 300].find(
        (m) => a.r >= m && a.r - n < m,
      );
      events.push({
        over: o.over + 1,
        wicket: !!d.wickets,
        runs,
        balls,
        key: !!(boundary || d.wickets || milestone),
        line:
          d.bowler +
          " → " +
          d.batter +
          " · " +
          d.runs.total +
          " runs " +
          Object.keys(e).join(" ") +
          (d.wickets
            ? " · " + d.wickets.map((w: any) => w.kind).join(", ")
            : "") +
          (milestone ? " · " + milestone + " for " + a.name : "") +
          " · " +
          runs +
          "/" +
          wickets,
      });
    }
    overs.push(total);
  }
  runs += x.penalty_runs?.post || 0;
  extras += x.penalty_runs?.post || 0;
  if (stand || !fall.length) stands.push(stand);
  return {
    team: x.team,
    runs,
    wickets,
    balls,
    extras,
    overs,
    events,
    fall,
    stands,
    bat: [...bat.values()],
    bowl: [...bowl.values()],
  };
}
export function digest(info: any, innings: any[]) {
  const cards = innings.filter((x: any) => !x.super_over).map(inningsCard);
  const people = new Map<string, any>();
  function player(name: string) {
    const id = info.registry?.people?.[name];
    if (!id) return;
    if (!people.has(id))
      people.set(id, {
        name,
        id,
        r: 0,
        b: 0,
        w: 0,
        conceded: 0,
        legal: 0,
        outs: 0,
        high: 0,
        six: 0,
      });
    return people.get(id);
  }
  for (const name of Object.values(info.players || {}).flat())
    player(String(name));
  for (const c of cards) {
    for (const a of c.bat) {
      const p = player(a.name);
      if (p) {
        p.r += a.r;
        p.b += a.b;
        p.outs += +a.out;
        p.high = Math.max(p.high, a.r);
        p.six += a.six;
      }
    }
    for (const a of c.bowl) {
      const p = player(a.name);
      if (p) {
        p.w += a.w;
        p.legal += a.b;
        p.conceded += a.r;
      }
    }
  }
  const scores = cards.map(({ team, runs, balls, wickets }) => ({
    team,
    runs,
    balls,
    wickets,
  }));
  return {
    scores,
    people: [...people.values()],
    season: String(info.season),
    gender: info.gender,
    category:
      info.team_type === "international"
        ? "International"
        : info.event?.name === "Indian Premier League" ||
            /league|premier|big bash|hundred|super smash|blast/i.test(
              info.event?.name || "",
            )
          ? "League"
          : "Domestic",
    stage: info.event?.stage || "",
    winner:
      info.outcome.winner || info.outcome.eliminator || info.outcome.bowl_out,
    adjusted: !!info.outcome.method,
    quota: (info.overs || 0) * (info.balls_per_over || 6),
  };
}
export function standings(matches: any[]) {
  const teams = new Map<string, any>();
  for (const m of matches) {
    if (m.stage) continue;
    for (const name of m.teams) {
      const row = teams.get(name) || {
        name,
        played: 0,
        w: 0,
        l: 0,
        pts: 0,
        r: 0,
        b: 0,
        against: 0,
        defended: 0,
        incomplete: false,
      };
      row.played++;
      if (!m.winner) row.pts++;
      else if (name === m.winner) {
        row.pts += 2;
        row.w++;
      } else row.l++;
      const target = m.innings?.[1]?.target,
        quota = target
          ? Math.floor(target.overs) * 6 + Math.round((target.overs % 1) * 10)
          : m.quota;
      if (
        m.adjusted &&
        (!target?.runs ||
          !quota ||
          !m.scores[1] ||
          (m.scores[1].balls < quota &&
            m.winner !== m.scores[1].team &&
            m.scores[1].wickets !== 10))
      )
        row.incomplete = true;
      else if (m.winner || m.result === "tie")
        for (const x of m.scores) {
          const first = m.adjusted && x === m.scores[0],
            runs = first ? target.runs - 1 : x.runs,
            balls = first || x.wickets === 10 ? quota : x.balls;
          if (x.team === name) {
            row.r += runs;
            row.b += balls;
          } else {
            row.against += runs;
            row.defended += balls;
          }
        }
      teams.set(name, row);
    }
  }
  return [...teams.values()]
    .map((t) => ({
      ...t,
      nrr:
        t.b && t.defended && !t.incomplete
          ? 6 * (t.r / t.b - t.against / t.defended)
          : null,
    }))
    .sort((a, b) => b.pts - a.pts || b.w - a.w || (b.nrr ?? 0) - (a.nrr ?? 0));
}

export function longFormState(innings: any[], index: number, days?: number) {
  const scores = innings.slice(0, index + 1).map(inningsCard);
  const current = scores[index];
  const delta = scores.reduce(
    (n, c) => n + (c.team === current.team ? c.runs : -c.runs),
    0,
  );
  const followOn = index === 2 && scores[1].team === current.team;
  const target = index === 3 ? current.runs - delta + 1 : undefined;
  const threshold =
    days === undefined
      ? undefined
      : days >= 5
        ? 200
        : days >= 3
          ? 150
          : days === 2
            ? 100
            : 75;
  const mayFollow =
    index === 1 && threshold !== undefined && -delta >= threshold;
  return { delta, followOn, target, mayFollow };
}

export function inningsAnalysis(x: any) {
  const c = inningsCard(x);
  const top = [...c.bat].sort((a, b) => b.r - a.r)[0],
    bowler = [...c.bowl].sort((a, b) => b.w - a.w || a.r - b.r)[0];
  const peak = Math.max(0, ...c.overs);
  const facts = [
    c.team +
      " made " +
      c.runs +
      " for " +
      c.wickets +
      " from " +
      c.balls +
      " legal balls.",
  ];
  if (top?.r)
    facts.push(top.name + " scored " + top.r + " from " + top.b + " balls.");
  if (bowler?.w)
    facts.push(bowler.name + " took " + bowler.w + " for " + bowler.r + ".");
  if (peak)
    facts.push(
      "Over " +
        (c.overs.indexOf(peak) + 1) +
        " produced " +
        peak +
        " runs, the innings peak.",
    );
  if (c.stands.length)
    facts.push("The largest stand was " + Math.max(...c.stands) + " runs.");
  const pp = x.powerplays?.find(
    (p: any) => p.type === "mandatory" && p.from === 0.1,
  );
  if (
    pp &&
    Number(pp.to) % 1 > 0 &&
    Math.round((Number(pp.to) % 1) * 10) === 6 &&
    c.overs.length > Math.floor(pp.to)
  ) {
    facts.push(
      "Mandatory powerplay: " +
        c.overs.slice(0, Math.floor(pp.to) + 1).reduce((a, b) => a + b, 0) +
        " runs.",
    );
  }
  return facts;
}
