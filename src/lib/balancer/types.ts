export type Position = "GK" | "DEF" | "MID" | "FWD";
export const POSITIONS: Position[] = ["GK", "DEF", "MID", "FWD"];

export interface BalancePlayer {
  id: string;
  name: string;
  rating: number; // 1 - 10
  position: Position;
  /** Display only, ignored by the algorithm. */
  photoUrl?: string | null;
}

export interface PlayerLinkRule {
  a: string;
  b: string;
  type: "apart" | "together";
}

/** How close to "perfect" a split must be to count as fair enough to pick when shuffling. */
export type Strictness = "strict" | "normal" | "relaxed";

export interface BalanceOptions {
  seed?: number;
  links?: PlayerLinkRule[];
  /** Split keys already shown to the user; the shuffle avoids repeating them while it can. */
  avoidKeys?: string[];
  strictness?: Strictness;
  /** Spread goalkeepers and outfield positions evenly (default true). */
  balancePositions?: boolean;
}

export interface TeamStats {
  count: number;
  total: number;
  average: number;
  best: number;
  byPosition: Record<Position, number>;
}

export interface Evaluation {
  statsA: TeamStats;
  statsB: TeamStats;
  /** teamA total - teamB total */
  ratingDiff: number;
  /** 0..1, estimated chance Team A wins */
  winProbA: number;
  /** 0..100, 100 = perfectly even */
  fairness: number;
  cost: number;
  breakdown: CostBreakdown;
  violations: string[];
}

export interface CostBreakdown {
  total: number;
  depth: number;
  positions: number;
  links: number;
}

export interface BalanceResult extends Evaluation {
  teamA: BalancePlayer[];
  teamB: BalancePlayer[];
  key: string;
  seed: number;
  /** How many different splits were fair enough to pick from. */
  poolSize: number;
  /** How many splits were checked in total. */
  searched: number;
  exhaustive: boolean;
  warnings: string[];
}
