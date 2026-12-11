import { describe, expect, it } from "vitest";
import { balanceTeams, type BalancePlayer, type Position } from "./index";
import { createRng } from "./random";

function squad(spec: [number, Position][]): BalancePlayer[] {
  return spec.map(([rating, position], i) => ({ id: `p${String(i).padStart(2, "0")}`, name: `P${i}`, rating, position }));
}
const seeds = Array.from({ length: 25 }, (_, i) => i + 1);
const gk = (r: ReturnType<typeof balanceTeams>) => [r.statsA.byPosition.GK, r.statsB.byPosition.GK].sort().join("-");

describe("goalkeepers", () => {
  const outfield: [number, Position][] = [
    [8, "DEF"], [7, "DEF"], [6, "MID"], [6, "MID"], [5, "FWD"], [5, "FWD"], [4, "MID"],
  ];
  it("0 keepers: works, no keeper warning", () => {
    const r = balanceTeams(squad(outfield), { seed: 1 });
    expect(r.teamA.length + r.teamB.length).toBe(7);
    expect(r.warnings.join(" ")).not.toMatch(/goalkeeper/i);
  });
  it("1 keeper: warns", () => {
    const r = balanceTeams(squad([[6, "GK"], ...outfield]), { seed: 1 });
    expect(r.warnings.join(" ")).toMatch(/one goalkeeper/i);
  });
  it.each(seeds)("2 keepers are never on the same team (seed %i)", (seed) => {
    // even when the keepers are the two best players
    const r = balanceTeams(squad([[9.5, "GK"], [9, "GK"], ...outfield, [3, "DEF"]]), { seed, strictness: "relaxed" });
    expect(gk(r)).toBe("1-1");
  });
  it.each(seeds)("3 keepers split 2-1 (seed %i)", (seed) => {
    const r = balanceTeams(squad([[7, "GK"], [6, "GK"], [5, "GK"], ...outfield]), { seed });
    expect(gk(r)).toBe("1-2");
  });
  it.each(seeds)("4 keepers split 2-2 (seed %i)", (seed) => {
    const r = balanceTeams(squad([[7, "GK"], [6, "GK"], [5, "GK"], [4, "GK"], ...outfield, [5, "MID"]]), { seed });
    expect(gk(r)).toBe("2-2");
  });
  it("keepers split even with 'Spread positions' off is not enforced (by design)", () => {
    // just make sure it runs; with the option off, keepers are treated like anyone else
    const r = balanceTeams(squad([[7, "GK"], [6, "GK"], ...outfield, [3, "DEF"]]), { seed: 2, balancePositions: false });
    expect(r.teamA.length).toBe(5);
  });
  it("a 'together' rule on two keepers wins over the keeper split", () => {
    const players = squad([[7, "GK"], [6, "GK"], ...outfield, [3, "DEF"]]);
    const r = balanceTeams(players, { seed: 3, links: [{ a: "p00", b: "p01", type: "together" }] });
    expect(gk(r)).toBe("0-2");
    expect(r.violations).toHaveLength(0);
  });
});

describe("tiny and extreme groups", () => {
  it("2 players -> 1 v 1", () => {
    const r = balanceTeams(squad([[9, "FWD"], [2, "DEF"]]), { seed: 1 });
    expect([r.teamA.length, r.teamB.length]).toEqual([1, 1]);
  });
  it("3 players -> 2 v 1", () => {
    const r = balanceTeams(squad([[5, "MID"], [5, "MID"], [5, "MID"]]), { seed: 1 });
    expect([r.teamA.length, r.teamB.length].sort()).toEqual([1, 2]);
  });
  it("1 player throws a clear error", () => {
    expect(() => balanceTeams(squad([[5, "MID"]]))).toThrow(/at least 2/);
  });
  it("everyone rated the same -> perfectly fair and still shuffles", () => {
    const players = squad(Array.from({ length: 10 }, () => [5, "MID"] as [number, Position]));
    const keys = new Set<string>();
    const seen: string[] = [];
    for (let s = 1; s <= 5; s++) {
      const r = balanceTeams(players, { seed: s, avoidKeys: seen, balancePositions: false });
      expect(r.fairness).toBe(100);
      keys.add(r.key);
      seen.push(r.key);
    }
    expect(keys.size).toBe(5);
  });
  it("one superstar among weak players goes with the weakest", () => {
    const players = squad([[10, "FWD"], [3, "MID"], [3, "MID"], [3, "DEF"], [2, "DEF"], [1, "MID"]]);
    const r = balanceTeams(players, { seed: 1, balancePositions: false });
    const star = r.teamA.some((p) => p.id === "p00") ? r.teamA : r.teamB;
    expect(star.some((p) => p.id === "p05")).toBe(true);
  });
  it("duplicate players in the input are counted once", () => {
    const p = squad([[5, "MID"], [6, "MID"], [7, "MID"], [8, "MID"]]);
    const r = balanceTeams([...p, p[0], p[1]], { seed: 1 });
    expect(r.teamA.length + r.teamB.length).toBe(4);
  });
  it("40 players (local search) stays fast and fair", () => {
    const rng = createRng(7);
    const pos: Position[] = ["DEF", "MID", "FWD"];
    const players = squad(Array.from({ length: 40 }, (_, i) => [Math.round((2 + rng.next() * 7) * 2) / 2, i < 2 ? "GK" : pos[i % 3]] as [number, Position]));
    const t = performance.now();
    const r = balanceTeams(players, { seed: 1 });
    expect(performance.now() - t).toBeLessThan(8000);
    expect(r.exhaustive).toBe(false);
    expect(Math.abs(r.ratingDiff)).toBeLessThanOrEqual(1);
    expect(gk(r)).toBe("1-1");
  });
});

describe("rules", () => {
  const players = squad([[8, "MID"], [7, "MID"], [6, "MID"], [5, "MID"], [4, "MID"], [3, "MID"]]);
  it("a rule with yourself is ignored", () => {
    const r = balanceTeams(players, { seed: 1, links: [{ a: "p00", b: "p00", type: "apart" }] });
    expect(r.violations).toHaveLength(0);
  });
  it("impossible rules (3 players all apart) don't crash and are reported", () => {
    const links = [
      { a: "p00", b: "p01", type: "apart" as const },
      { a: "p01", b: "p02", type: "apart" as const },
      { a: "p00", b: "p02", type: "apart" as const },
    ];
    const r = balanceTeams(players, { seed: 1, links });
    expect(r.violations.length).toBeGreaterThan(0);
    expect(r.warnings.join(" ")).toMatch(/could not be satisfied/);
  });
  it("rules about players who aren't playing are ignored", () => {
    const r = balanceTeams(players, { seed: 1, links: [{ a: "p00", b: "zzz", type: "together" }] });
    expect(r.violations).toHaveLength(0);
  });
  it("keep-together for 4 of 6 players still makes 3 v 3 only if possible (it isn't): sizes win, rule reported", () => {
    const links = [
      { a: "p00", b: "p01", type: "together" as const },
      { a: "p01", b: "p02", type: "together" as const },
      { a: "p02", b: "p03", type: "together" as const },
    ];
    const r = balanceTeams(players, { seed: 1, links });
    expect([r.teamA.length, r.teamB.length]).toEqual([3, 3]);
    expect(r.violations.length).toBeGreaterThan(0);
  });
});

describe("shuffle", () => {
  it("warns once every fair split has been shown", () => {
    const players = squad([[5, "MID"], [5, "MID"], [5, "MID"], [5, "MID"]]); // only 3 possible splits
    const seen: string[] = [];
    let warned = false;
    for (let s = 1; s <= 6; s++) {
      const r = balanceTeams(players, { seed: s, avoidKeys: seen });
      seen.push(r.key);
      if (r.warnings.some((w) => /seen every fair split/.test(w))) warned = true;
    }
    expect(new Set(seen).size).toBe(3);
    expect(warned).toBe(true);
  });
});
