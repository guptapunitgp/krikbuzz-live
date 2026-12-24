import { buckets } from "../packages/shared";
const squads = [
  "A Sharma|V Mehta|S Iyer|R Pant|K Yadav|H Patel|J Singh|R Kumar|S Khan|M Das|A Rao",
  "J Smith|T Head|M Green|A Brown|G Marsh|P Carey|S Starc|M Jones|A Ellis|T Lyon|J Lee",
].map((s) => s.split("|"));
export function start(cycle = 1, innings = 1, target = 0, max = 20) {
  return {
    cycle,
    innings,
    target,
    freeHit: false,
    max,
    team: innings === 1 ? "India" : "Australia",
    runs: 0,
    wickets: 0,
    legal: 0,
    extras: 0,
    stand: 0,
    best: 0,
    striker: 0,
    other: 1,
    fall: [] as string[],
    overs: [] as number[],
    six: 0,
    done: false,
    result: "",
    bat: squads[innings - 1].map((name) => ({
      name,
      r: 0,
      b: 0,
      four: 0,
      six: 0,
      out: false,
    })),
    bowl: squads[2 - innings]
      .slice(-5)
      .map((name) => ({ name, w: 0, r: 0, b: 0 })),
  };
}
export type State = ReturnType<typeof start>;
export function next(s?: State, max = 20) {
  if (!s) return start(1, 1, 0, max);
  if (!s.done) return structuredClone(s);
  return s.innings === 1
    ? start(s.cycle, 2, s.runs + 1, s.max)
    : start(s.cycle + 1, 1, 0, max);
}
export function outcome(seed: number) {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  const p = ((x ^ (x >>> 16)) >>> 0) % 100;
  return p < 29
    ? "0"
    : p < 62
      ? "1"
      : p < 72
        ? "2"
        : p < 73
          ? "3"
          : p < 85
            ? "4"
            : p < 91
              ? "6"
              : p < 96
                ? "W"
                : ["Wd", "Nb", "B", "Lb"][p - 96];
}
export function deliver(s: State, mark: string) {
  const freeHit = !!s.freeHit;
  if (freeHit && mark === "W") mark = "0";
  s.freeHit = mark === "Nb" || (freeHit && mark === "Wd");
  const index = Math.floor(s.legal / 6),
    a = s.bat[s.striker],
    bowler = s.bowl[index % 5];
  const illegal = ["Wd", "Nb"].includes(mark),
    bye = ["B", "Lb"].includes(mark);
  const batRuns = Number(mark) || 0,
    extra = +(illegal || bye),
    runs = batRuns + extra;
  function swap() {
    [s.striker, s.other] = [s.other, s.striker];
  }
  s.runs += runs;
  s.extras += extra;
  s.stand += runs;
  s.best = Math.max(s.best, s.stand);
  s.overs[index] = (s.overs[index] || 0) + runs;
  if (!illegal) {
    s.legal++;
    a.b++;
    bowler.b++;
  }
  if (!bye) bowler.r += runs;
  a.r += batRuns;
  if (mark === "4") a.four++;
  if (mark === "6") {
    a.six++;
    s.six++;
  }
  if (mark === "W") {
    a.out = true;
    bowler.w++;
    s.wickets++;
    s.stand = 0;
    s.fall.push(
      a.name + " " + s.runs + "/" + s.wickets + " (" + overs(s.legal) + ")",
    );
    if (s.wickets < 10) s.striker = s.wickets + 1;
  }
  if (!illegal && runs % 2) swap();
  const complete = !illegal && s.legal % 6 === 0;
  if (complete) swap();
  s.done =
    s.legal === s.max * 6 ||
    s.wickets === 10 ||
    (!!s.target && s.runs >= s.target);
  if (s.done && s.target)
    s.result =
      s.runs >= s.target
        ? "Australia won by " + (10 - s.wickets) + " wickets"
        : s.runs === s.target - 1
          ? "Match tied"
          : "India won by " + (s.target - 1 - s.runs) + " runs";
  return {
    mark,
    freeHit,
    over: index + 1,
    complete,
    batter: a.name,
    bowler: bowler.name,
    runs,
    score: s,
  };
}
export const overs = (n: number) => Math.floor(n / 6) + "." + (n % 6);
export const rate = (r: number, b: number) =>
  b ? ((6 * r) / b).toFixed(2) : "0.00";
export const points = (bucket: string, r: number) =>
  [10, 3, 0][
    Math.abs(buckets.indexOf(bucket as any) - (r <= 5 ? 0 : r <= 10 ? 1 : 2))
  ];
export function facts(s: State) {
  const top = [...s.bat].sort((x, y) => y.r - x.r)[0],
    bowler = [...s.bowl].sort((x, y) => y.w - x.w)[0];
  const fast = s.bat
    .filter((x) => x.b)
    .sort((x, y) => y.r / y.b - x.r / x.b)[0];
  const last = Math.floor(s.legal / 6);
  return {
    score:
      s.team +
      " " +
      s.runs +
      "/" +
      s.wickets +
      " after " +
      overs(s.legal) +
      " overs.",
    remaining: (s.done ? 0 : s.max * 6 - s.legal) + " legal balls remaining.",
    required:
      s.result ||
      (s.target
        ? "Required run rate: " +
          rate(Math.max(0, s.target - s.runs), s.max * 6 - s.legal) +
          "."
        : "No target yet."),
    scorer: top.r
      ? top.name + " leads with " + top.r + " runs."
      : "No batter has scored yet.",
    wickets: bowler.w
      ? bowler.name + " leads with " + bowler.w + " wickets."
      : "No wickets yet.",
    partnership: "Highest partnership: " + s.best + " runs.",
    rate: "Current run rate: " + rate(s.runs, s.legal) + ".",
    sixes: s.six + " sixes.",
    last: last
      ? "Over " + last + ": " + s.overs[last - 1] + " runs."
      : "No completed over.",
    chase:
      s.result ||
      (s.target
        ? Math.max(0, s.target - s.runs) +
          " needed from " +
          (s.max * 6 - s.legal) +
          " legal balls."
        : "No target yet."),
    strike: fast
      ? fast.name + " leads at " + ((100 * fast.r) / fast.b).toFixed(2) + "."
      : "No legal balls yet.",
    powerplay:
      "Powerplay: " +
      s.overs
        .slice(0, s.max === 20 ? 6 : s.max === 10 ? 3 : 10)
        .reduce((a, b) => a + b, 0) +
      " runs so far.",
  };
}
