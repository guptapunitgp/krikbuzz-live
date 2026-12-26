import { facts, rate, overs, type State } from "./engine";

export function inningsAnswers(s: State, ball: any) {
  const a = s.bat[s.striker],
    partner = s.bat[s.other];
  const fours = s.bat.reduce((n, p) => n + p.four, 0);
  const active = s.overs.length;
  const player = (p: typeof a) => p.name + " " + p.r + " (" + p.b + ")";
  const current = s.overs[active - 1] ?? 0;
  return {
    ...facts(s),
    pace: s.done
      ? s.result || "Innings complete."
      : !s.legal
        ? "Waiting for a legal delivery."
        : s.target
          ? facts(s).chase + " " + facts(s).rate + " " + facts(s).required
          : "At the current run rate, " +
            s.team +
            " would reach about " +
            Math.round((s.runs * s.max * 6) / s.legal) +
            " runs in " +
            s.max +
            " overs. This assumes the same pace and no early finish.",
    recent:
      "Recent over totals (including any unfinished over): " +
      s.overs.slice(-5).join(", ") +
      ".",

    batting: s.done
      ? "Innings complete."
      : s.team +
        " • " +
        player(a) +
        " on strike and " +
        player(partner) +
        " at the other end.",
    bowling: "Last delivery bowled by " + ball.bowler + ".",
    latest:
      ball.bowler +
      " to " +
      ball.batter +
      " • " +
      ((
        {
          W: "Wicket",
          Nb: "No-ball",
          Wd: "Wide",
          B: "Bye",
          Lb: "Leg bye",
        } as Record<string, string>
      )[ball.mark] ??
        (ball.runs === 0
          ? "Dot ball"
          : ball.runs + (ball.runs === 1 ? " run" : " runs"))),
    lastWicket: s.fall.at(-1) || "No wickets have fallen.",
    fallen: s.wickets + " wickets down. " + s.fall.join(" · "),
    extras: s.extras + " extras for " + s.team + ".",
    boundaries:
      fours +
      " fours and " +
      s.six +
      " sixes • " +
      (4 * fours + 6 * s.six) +
      " runs in boundaries.",
    liveStand: s.done
      ? "Innings complete."
      : "Current partnership: " + s.stand + " runs.",
    currentOver: active
      ? "Over " +
        active +
        " • " +
        current +
        " runs" +
        (ball.complete || s.done ? "." : " so far.")
      : "No deliveries yet.",
    target: s.target
      ? "Target for " + s.team + ": " + s.target + "."
      : "No target yet. This is the first innings.",
    summary: [
      facts(s).score,
      facts(s).scorer,
      facts(s).rate,
      s.result || (s.target ? facts(s).chase : ""),
    ]
      .filter(Boolean)
      .join(" "),
    format:
      s.team +
      " batting • Innings " +
      s.innings +
      " • " +
      s.max +
      " overs per side.",
  };
}
export function specificQuestion(q: string, s: State) {
  const over = q.match(/\bover\s*(\d+)\b|\b(\d+)(?:st|nd|rd|th)? over\b/i);
  if (
    over &&
    !/wicket|ball|boundary|six|four|after|first|last|rate|powerplay|bowler/i.test(
      q,
    )
  ) {
    const n = Number(over[1] || over[2]);
    return s.overs[n - 1] === undefined
      ? "That over has not been played in this innings."
      : "Over " +
          n +
          " • " +
          s.overs[n - 1] +
          " runs" +
          (n === s.overs.length && !s.done && s.legal < n * 6
            ? " so far."
            : ".");
  }
  const names = [...s.bat, ...s.bowl].filter((p) =>
    q
      .toLowerCase()
      .split(/[^a-z]+/)
      .includes(p.name.split(" ").at(-1)!.toLowerCase()),
  );
  if (names.length !== 1) return;
  const p = names[0];
  if ("w" in p)
    return (
      p.name +
      " • " +
      p.w +
      " wickets, " +
      p.r +
      " runs conceded in " +
      overs(p.b) +
      " overs. Economy " +
      rate(p.r, p.b) +
      "."
    );
  if (!p.b && !p.out && p !== s.bat[s.striker] && p !== s.bat[s.other])
    return p.name + " has not batted yet.";
  return (
    p.name +
    " • " +
    p.r +
    " runs from " +
    p.b +
    " balls" +
    (p.out ? " (out)" : " (not out)") +
    ". " +
    p.four +
    " fours, " +
    p.six +
    " sixes" +
    (p.b ? ". Strike rate " + ((100 * p.r) / p.b).toFixed(1) : "") +
    "."
  );
}
