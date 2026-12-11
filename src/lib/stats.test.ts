import { describe, expect, it } from "vitest";
import { computePartnerships, computePlayerStats, computeRelations, resultFor, type StatRow } from "./stats";

let n = 0;
function match(day: number, scoreA: number, scoreB: number, a: string[], b: string[], extra: Partial<Record<string, Partial<StatRow>>> = {}): StatRow[] {
  const matchId = `m${++n}`;
  const playedAt = new Date(2026, 0, day);
  return [
    ...a.map((p) => ({ matchId, playedAt, scoreA, scoreB, team: "A" as const, playerId: p, goals: 0, assists: 0, ownGoals: 0, isMotm: false, ...extra[p] })),
    ...b.map((p) => ({ matchId, playedAt, scoreA, scoreB, team: "B" as const, playerId: p, goals: 0, assists: 0, ownGoals: 0, isMotm: false, ...extra[p] })),
  ];
}

// Ali & Babu always together; Ali: W, W, D, L, W (chronological)
const rows = [
  ...match(1, 3, 1, ["ali", "babu"], ["cam", "dan"], { ali: { goals: 2, isMotm: true } }),
  ...match(2, 2, 0, ["ali", "babu"], ["cam", "dan"], { babu: { goals: 1, assists: 1 } }),
  ...match(3, 1, 1, ["cam", "dan"], ["ali", "babu"]),
  ...match(4, 0, 2, ["ali", "babu"], ["cam", "dan"], { ali: { ownGoals: 1 } }),
  ...match(5, 4, 2, ["dan", "ali"], ["cam", "babu"], { ali: { goals: 1 } }),
];

describe("stats", () => {
  it("resultFor", () => {
    expect(resultFor({ scoreA: 2, scoreB: 1, team: "A" })).toBe("W");
    expect(resultFor({ scoreA: 2, scoreB: 1, team: "B" })).toBe("L");
    expect(resultFor({ scoreA: 1, scoreB: 1, team: "B" })).toBe("D");
  });

  it("computes a player's record, form and streaks", () => {
    const ali = computePlayerStats(rows).get("ali")!;
    expect([ali.played, ali.wins, ali.draws, ali.losses]).toEqual([5, 3, 1, 1]);
    expect(ali.winRate).toBeCloseTo(0.6);
    expect(ali.pointsPerGame).toBe(2);
    expect(ali.goals).toBe(3);
    expect(ali.ownGoals).toBe(1);
    expect(ali.motm).toBe(1);
    expect(ali.form).toEqual(["W", "L", "D", "W", "W"]); // newest first
    expect(ali.currentStreak).toEqual({ result: "W", count: 1 });
    expect(ali.longestWinStreak).toBe(2);
    expect(ali.longestUnbeaten).toBe(3);
    expect(ali.goalDiffPerGame).toBeCloseTo((2 + 2 + 0 - 2 + 2) / 5);
  });

  it("finds partnerships", () => {
    const pairs = computePartnerships(rows, 2);
    const ab = pairs.find((p) => p.a === "ali" && p.b === "babu")!;
    expect([ab.played, ab.wins, ab.draws, ab.losses]).toEqual([4, 2, 1, 1]);
    // dan & ali only played together once -> filtered out
    expect(pairs.some((p) => [p.a, p.b].sort().join() === "ali,dan")).toBe(false);
  });

  it("teammates and opponents", () => {
    const { teammates, opponents } = computeRelations(rows, "ali");
    expect(teammates.find((t) => t.otherId === "babu")!.played).toBe(4);
    const vsCam = opponents.find((o) => o.otherId === "cam")!;
    expect([vsCam.played, vsCam.wins]).toEqual([5, 3]);
  });
});
