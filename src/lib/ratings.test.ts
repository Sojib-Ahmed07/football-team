import { describe, expect, it } from "vitest";
import { clampRating, marginFactor, suggestRatingChanges, type RatingMatchPlayer } from "./ratings";

function team(side: "A" | "B", ratings: number[], start = 0): RatingMatchPlayer[] {
  return ratings.map((r, i) => ({
    playerId: `${side}${start + i}`,
    name: `${side}${i}`,
    team: side,
    currentRating: r,
    ratingAtTime: r,
    goals: 0,
    assists: 0,
    ownGoals: 0,
    isMotm: false,
  }));
}

const even = [...team("A", [7, 6, 5, 5, 4]), ...team("B", [7, 6, 5, 5, 4])];

describe("suggestRatingChanges", () => {
  it("raises winners and lowers losers in an even match", () => {
    const s = suggestRatingChanges(even, 3, 2);
    for (const p of s) {
      if (p.team === "A") expect(p.delta).toBeCloseTo(0.2);
      else expect(p.delta).toBeCloseTo(-0.2);
    }
  });

  it("barely moves anyone on an even draw", () => {
    const s = suggestRatingChanges(even, 2, 2);
    expect(s.every((p) => p.delta === 0)).toBe(true);
  });

  it("gives more for a big win", () => {
    const small = suggestRatingChanges(even, 2, 1)[0].delta;
    const big = suggestRatingChanges(even, 6, 1)[0].delta;
    expect(big).toBeGreaterThan(small);
  });

  it("rewards an upset more than an expected win", () => {
    const uneven = [...team("A", [5, 5, 5, 5, 5]), ...team("B", [7, 7, 7, 7, 7])];
    const upset = suggestRatingChanges(uneven, 2, 1).find((p) => p.team === "A")!;
    const expected = suggestRatingChanges(uneven, 1, 2).find((p) => p.team === "B")!;
    expect(upset.delta).toBeGreaterThan(expected.delta);
    expect(upset.reasons).toContain("Upset win");
    // favourite still gains at least the minimum for a win
    expect(expected.delta).toBeGreaterThanOrEqual(0.1);
  });

  it("adds personal bonuses", () => {
    const players = even.map((p, i) => (i === 0 ? { ...p, goals: 2, isMotm: true } : p));
    const s = suggestRatingChanges(players, 3, 2);
    expect(s[0].delta).toBeCloseTo(0.2 + 0.1 + 0.1);
    expect(s[0].reasons).toEqual(["Win", "2 goals", "Man of the match"]);
  });

  it("never goes outside 1 – 10", () => {
    const players = [...team("A", [10, 10]), ...team("B", [1, 1])];
    const s = suggestRatingChanges(players, 0, 10, "high");
    expect(s.every((p) => p.newRating >= 1 && p.newRating <= 10)).toBe(true);
  });

  it("helpers", () => {
    expect(marginFactor(1)).toBe(1);
    expect(marginFactor(-3)).toBe(1.5);
    expect(marginFactor(9)).toBe(1.75);
    expect(clampRating(10.4)).toBe(10);
    expect(clampRating(0.2)).toBe(1);
  });
});
