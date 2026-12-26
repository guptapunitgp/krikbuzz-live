import { test, expect } from "vitest";
import { inningsCard, standings, digest } from "../../packages/shared/cricket";
test("a rain revision uses the final target and not the original total", () => {
  const rows = standings([
    {
      teams: ["A", "B"],
      winner: "A",
      adjusted: true,
      quota: 120,
      innings: [{}, { target: { runs: 121, overs: 15 } }],
      scores: [
        { team: "A", runs: 200, balls: 120 },
        { team: "B", runs: 105, balls: 90 },
      ],
    },
  ]);
  expect(rows[0].nrr).toBeCloseTo(1);
  expect(rows[1].nrr).toBeCloseTo(-1);
});
test("all out uses allocation, playoffs excluded and no result shares points", () => {
  const m = {
    teams: ["A", "B"],
    winner: "A",
    quota: 120,
    scores: [
      { team: "A", runs: 150, balls: 120 },
      { team: "B", runs: 100, wickets: 10, balls: 60 },
    ],
  };
  const row = standings([
    m,
    { ...m, stage: "Final" },
    { ...m, winner: null, result: "no result" },
  ])[0];
  expect(row).toMatchObject({ played: 2, pts: 3, nrr: 2.5 });
});
test("delivery totals include penalties and byes without charging bowlers", () => {
  const d = {
    batter: "A",
    non_striker: "B",
    bowler: "C",
    runs: { batter: 0, total: 1, extras: 1 },
  };
  const i = {
    team: "X",
    penalty_runs: { pre: 5 },
    overs: [
      {
        deliveries: [
          { ...d, extras: { byes: 1 } },
          { ...d, extras: { wides: 1 } },
          { ...d, extras: { noballs: 1 } },
          {
            ...d,
            runs: { batter: 0, total: 0, extras: 0 },
            wickets: [{ kind: "run out", player_out: "B" }],
          },
        ],
      },
    ],
  };
  const r = inningsCard(i);
  expect(r).toMatchObject({ balls: 2, wickets: 1, extras: 8, runs: 8 });
  expect(r.bowl[0]).toMatchObject({ r: 2, w: 0 });
  expect(
    digest({ outcome: { result: "draw" }, team_type: "international" }, [
      i,
      i,
      i,
      i,
      { ...i, super_over: true },
    ]).scores,
  ).toHaveLength(4);
});
import { longFormState } from "../../packages/shared/cricket";
import { start, deliver, next } from "../cricket/engine";
test("two innings declarations, follow-on threshold and fourth innings target", () => {
  const input = [
    ["A", 400],
    ["B", 200],
    ["B", 280],
    ["A", 81],
  ].map(([team, pre], i) => ({
    team,
    declared: i === 0,
    penalty_runs: { pre },
  }));
  expect(longFormState(input, 1, 5).mayFollow).toBe(true);
  expect(longFormState(input, 2).followOn).toBe(true);
  expect(longFormState(input, 3)).toMatchObject({ delta: 1, target: 81 });
});
test("ten over match uses 60 legal deliveries and permits a tie", () => {
  let s = start(1, 1, 0, 10);
  for (let i = 0; i < 60; i++) deliver(s, "0");
  s = next(s);
  for (let i = 0; i < 60; i++) deliver(s, "0");
  expect(s.result).toBe("Match tied");
});
