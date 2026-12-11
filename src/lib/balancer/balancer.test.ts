import { describe, expect, it } from "vitest";
import { balanceTeams, evaluateTeams, splitKey, type BalancePlayer, type Position } from "./index";

function make(ratings: number[], positions?: Position[]): BalancePlayer[] {
  return ratings.map((rating, i) => ({
    id: `p${String(i).padStart(2, "0")}`,
    name: `Player ${i}`,
    rating,
    position: positions?.[i] ?? "MID",
  }));
}

const tenPlayers = make(
  [9, 8.5, 8, 7, 6.5, 6, 5.5, 5, 4, 3],
  ["GK", "GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "FWD", "FWD"],
);

describe("balanceTeams", () => {
  it("puts every player on exactly one team with equal sizes", () => {
    const r = balanceTeams(tenPlayers, { seed: 1 });
    expect(r.teamA.length).toBe(5);
    expect(r.teamB.length).toBe(5);
    const ids = new Set([...r.teamA, ...r.teamB].map((p) => p.id));
    expect(ids.size).toBe(10);
  });

  it("produces close totals", () => {
    for (let seed = 0; seed < 30; seed++) {
      const r = balanceTeams(tenPlayers, { seed });
      expect(Math.abs(r.ratingDiff)).toBeLessThanOrEqual(1);
      expect(r.fairness).toBeGreaterThanOrEqual(80);
    }
  });

  it("splits the two goalkeepers", () => {
    for (let seed = 0; seed < 20; seed++) {
      const r = balanceTeams(tenPlayers, { seed });
      expect(r.statsA.byPosition.GK).toBe(1);
      expect(r.statsB.byPosition.GK).toBe(1);
    }
  });

  it("splits the two best players (stars)", () => {
    const players = make([10, 9.5, 5, 5, 5, 5, 5, 5, 4.5, 4.5]);
    for (let seed = 0; seed < 20; seed++) {
      const r = balanceTeams(players, { seed });
      const aHasTop = r.teamA.some((p) => p.id === "p00");
      const aHasSecond = r.teamA.some((p) => p.id === "p01");
      expect(aHasTop).not.toBe(aHasSecond);
    }
  });

  it("same seed gives the same teams", () => {
    const a = balanceTeams(tenPlayers, { seed: 42 });
    const b = balanceTeams(tenPlayers, { seed: 42 });
    expect(a.key).toBe(b.key);
  });

  it("shuffle gives different but still fair teams", () => {
    const players = make([8, 8, 7, 7, 7, 6, 6, 6, 5, 5, 5, 4]);
    const seen: string[] = [];
    for (let seed = 0; seed < 6; seed++) {
      const r = balanceTeams(players, { seed, avoidKeys: seen });
      expect(seen).not.toContain(r.key);
      expect(r.fairness).toBeGreaterThanOrEqual(80);
      seen.push(r.key);
    }
  });

  it("respects keep-apart and keep-together rules", () => {
    const links = [
      { a: "p00", b: "p01", type: "together" as const },
      { a: "p02", b: "p03", type: "apart" as const },
    ];
    for (let seed = 0; seed < 20; seed++) {
      const r = balanceTeams(tenPlayers, { seed, links, balancePositions: false });
      const inA = new Set(r.teamA.map((p) => p.id));
      expect(inA.has("p00")).toBe(inA.has("p01"));
      expect(inA.has("p02")).not.toBe(inA.has("p03"));
      expect(r.violations).toHaveLength(0);
    }
  });

  it("handles odd numbers of players", () => {
    const r = balanceTeams(make([7, 6, 6, 5, 5, 4, 4]), { seed: 3 });
    expect([r.teamA.length, r.teamB.length].sort()).toEqual([3, 4]);
    expect(r.warnings.some((w) => w.includes("Odd"))).toBe(true);
  });

  it("handles big groups (local search) quickly", () => {
    const ratings = Array.from({ length: 26 }, (_, i) => 3 + ((i * 37) % 70) / 10);
    const t0 = performance.now();
    const r = balanceTeams(make(ratings), { seed: 9 });
    const ms = performance.now() - t0;
    expect(r.exhaustive).toBe(false);
    expect(Math.abs(r.ratingDiff)).toBeLessThanOrEqual(1);
    expect(ms).toBeLessThan(4000);
  });

  it("20 players is exhaustive and fast enough", () => {
    const ratings = Array.from({ length: 20 }, (_, i) => 3 + ((i * 53) % 70) / 10);
    const t0 = performance.now();
    const r = balanceTeams(make(ratings), { seed: 5 });
    const ms = performance.now() - t0;
    expect(r.exhaustive).toBe(true);
    expect(r.searched).toBe(92378);
    expect(ms).toBeLessThan(3000);
  });

  it("rejects fewer than 2 players", () => {
    expect(() => balanceTeams(make([5]))).toThrow();
  });
});

describe("evaluateTeams / splitKey", () => {
  it("is symmetric", () => {
    const a = tenPlayers.slice(0, 5);
    const b = tenPlayers.slice(5);
    expect(splitKey(a, b)).toBe(splitKey(b, a));
    const e = evaluateTeams(a, b);
    expect(e.ratingDiff).toBeCloseTo(39 - 23.5);
    expect(e.winProbA).toBeGreaterThan(0.9);
  });
});
