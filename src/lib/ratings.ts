import { winProbability } from "./balancer";

/**
 * After-match rating suggestions
 * ------------------------------
 * Team part (Elo-style): every player on a team gets
 *     K × (result − expected) × marginFactor
 *   result      1 win · 0.5 draw · 0 loss
 *   expected    the team's win chance from the ratings when the match was saved,
 *               so beating a stronger team earns more, losing to a weaker one costs more
 *   margin      1 goal ×1 · 2 goals ×1.25 · 3 goals ×1.5 · 4+ goals ×1.75
 * Personal part: +0.05 per goal (max 0.15), +0.03 per assist (max 0.09),
 *               −0.05 per own goal, +0.1 for man of the match.
 * Winners always move at least +0.1 and losers at least −0.1. Everything is
 * rounded to 0.1 and the user can edit or skip each change before applying.
 */

export type Intensity = "low" | "normal" | "high";
export const INTENSITY_K: Record<Intensity, number> = { low: 0.2, normal: 0.4, high: 0.7 };

export interface RatingMatchPlayer {
  playerId: string;
  name: string;
  team: "A" | "B";
  /** Player's rating right now (what the change is applied to). */
  currentRating: number;
  /** Player's rating when the match was saved (used to judge team strength). */
  ratingAtTime: number;
  goals: number;
  assists: number;
  ownGoals: number;
  isMotm: boolean;
}

export interface RatingSuggestion {
  playerId: string;
  name: string;
  team: "A" | "B";
  currentRating: number;
  delta: number;
  newRating: number;
  reasons: string[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
export const clampRating = (n: number) => Math.min(10, Math.max(1, round1(n)));

export function marginFactor(goalDiff: number) {
  const d = Math.abs(goalDiff);
  return d <= 1 ? 1 : 1 + 0.25 * Math.min(d - 1, 3);
}

export function suggestRatingChanges(
  players: RatingMatchPlayer[],
  scoreA: number,
  scoreB: number,
  intensity: Intensity = "normal",
): RatingSuggestion[] {
  const K = INTENSITY_K[intensity];
  const sum = (t: "A" | "B") => players.filter((p) => p.team === t).reduce((s, p) => s + p.ratingAtTime, 0);
  const expectedA = winProbability(sum("A") - sum("B"));
  const resultA = scoreA > scoreB ? 1 : scoreA === scoreB ? 0.5 : 0;
  const factor = marginFactor(scoreA - scoreB);

  return players.map((p) => {
    const expected = p.team === "A" ? expectedA : 1 - expectedA;
    const result = p.team === "A" ? resultA : 1 - resultA;
    const reasons: string[] = [];

    let team = K * (result - expected) * factor;
    if (result === 1) {
      team = Math.max(team, 0.1);
      reasons.push(expected < 0.45 ? "Upset win" : "Win");
    } else if (result === 0) {
      team = Math.min(team, -0.1);
      reasons.push(expected > 0.55 ? "Upset loss" : "Loss");
    } else {
      reasons.push("Draw");
    }
    if (result !== 0.5 && factor > 1) reasons.push(`by ${Math.abs(scoreA - scoreB)}`);

    let personal = 0;
    if (p.goals > 0) {
      personal += Math.min(0.15, 0.05 * p.goals);
      reasons.push(`${p.goals} goal${p.goals > 1 ? "s" : ""}`);
    }
    if (p.assists > 0) {
      personal += Math.min(0.09, 0.03 * p.assists);
      reasons.push(`${p.assists} assist${p.assists > 1 ? "s" : ""}`);
    }
    if (p.ownGoals > 0) {
      personal -= 0.05 * p.ownGoals;
      reasons.push(`${p.ownGoals} own goal${p.ownGoals > 1 ? "s" : ""}`);
    }
    if (p.isMotm) {
      personal += 0.1;
      reasons.push("Man of the match");
    }

    const newRating = clampRating(p.currentRating + team + personal);
    return {
      playerId: p.playerId,
      name: p.name,
      team: p.team,
      currentRating: p.currentRating,
      delta: round1(newRating - p.currentRating),
      newRating,
      reasons,
    };
  });
}
