import { createRng, randomSeed } from "./random";
import {
  POSITIONS,
  type BalanceOptions,
  type BalancePlayer,
  type BalanceResult,
  type CostBreakdown,
  type Evaluation,
  type PlayerLinkRule,
  type Position,
  type Strictness,
  type TeamStats,
} from "./types";

export * from "./types";
export { randomSeed } from "./random";

/**
 * How the balancer decides a split is "fair"
 * -------------------------------------------
 * Every possible split gets a cost (lower = fairer). The cost adds up:
 *   1. total     - difference between the two teams' rating totals
 *   2. depth     - are the stars split? (top-2 players) and is the spread of
 *                  ratings similar? (stops "2 stars + 3 weak" vs "5 average")
 *   3. positions - one keeper per side, defenders/mids/forwards spread evenly
 *   4. links     - "keep apart" / "keep together" rules (heavy penalty)
 *
 * Up to 20 players every split is checked (exact). Above that, a randomised
 * local search is used. Then, instead of always returning the single best
 * split (which would give the same teams every week), we take every split
 * whose cost is within a small tolerance of the best one and pick one at
 * random. That is what "Shuffle" does: new teams, still fair.
 */

const WEIGHTS = {
  total: 1,
  stars: 0.35,
  spread: 0.5,
  gk: 4,
  outfield: 1.2,
  link: 25,
};

const TOLERANCE: Record<Strictness, number> = {
  strict: 0.3,
  normal: 0.75,
  relaxed: 1.5,
};

/** Rating-sum difference that maps to ~73% win chance. */
const WIN_SCALE = 3;
const EXHAUSTIVE_LIMIT = 20;
const RESTARTS = 300;

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

function emptyPositions(): Record<Position, number> {
  return { GK: 0, DEF: 0, MID: 0, FWD: 0 };
}

export function teamStats(team: BalancePlayer[]): TeamStats {
  const byPosition = emptyPositions();
  let total = 0;
  let best = 0;
  for (const p of team) {
    total += p.rating;
    best = Math.max(best, p.rating);
    byPosition[p.position]++;
  }
  return {
    count: team.length,
    total: round(total),
    average: team.length ? round(total / team.length) : 0,
    best,
    byPosition,
  };
}

export function winProbability(ratingDiff: number) {
  return 1 / (1 + Math.exp(-ratingDiff / WIN_SCALE));
}

export function fairnessScore(winProbA: number) {
  return Math.round(100 - Math.abs(winProbA - 0.5) * 200);
}

function stdDev(values: number[]) {
  if (values.length === 0) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length);
}

function topSum(sortedDesc: number[], k: number) {
  let s = 0;
  for (let i = 0; i < Math.min(k, sortedDesc.length); i++) s += sortedDesc[i];
  return s;
}

/** Core cost function, shared by the search and by manual edits. */
function scoreTeams(
  teamA: BalancePlayer[],
  teamB: BalancePlayer[],
  links: PlayerLinkRule[],
  balancePositions: boolean,
): { breakdown: CostBreakdown; cost: number; violations: string[] } {
  const ra = teamA.map((p) => p.rating).sort((x, y) => y - x);
  const rb = teamB.map((p) => p.rating).sort((x, y) => y - x);
  const sumA = ra.reduce((s, v) => s + v, 0);
  const sumB = rb.reduce((s, v) => s + v, 0);

  const total = WEIGHTS.total * Math.abs(sumA - sumB);
  const depth =
    WEIGHTS.stars * Math.abs(topSum(ra, 2) - topSum(rb, 2)) +
    WEIGHTS.spread * Math.abs(stdDev(ra) - stdDev(rb));

  let positions = 0;
  if (balancePositions) {
    const pa = emptyPositions();
    const pb = emptyPositions();
    for (const p of teamA) pa[p.position]++;
    for (const p of teamB) pb[p.position]++;
    for (const pos of POSITIONS) {
      const all = pa[pos] + pb[pos];
      const excess = Math.max(0, Math.abs(pa[pos] - pb[pos]) - (all % 2));
      positions += excess * (pos === "GK" ? WEIGHTS.gk : WEIGHTS.outfield);
    }
  }

  const violations: string[] = [];
  let linkCost = 0;
  if (links.length) {
    const side = new Map<string, "A" | "B">();
    for (const p of teamA) side.set(p.id, "A");
    for (const p of teamB) side.set(p.id, "B");
    for (const l of links) {
      const sa = side.get(l.a);
      const sb = side.get(l.b);
      if (!sa || !sb) continue; // one of them isn't playing
      const broken = l.type === "apart" ? sa === sb : sa !== sb;
      if (broken) {
        linkCost += WEIGHTS.link;
        violations.push(`${l.a}:${l.b}:${l.type}`);
      }
    }
  }

  const breakdown = { total: round(total), depth: round(depth), positions: round(positions), links: linkCost };
  return { breakdown, cost: total + depth + positions + linkCost, violations };
}

/** Evaluate any two teams (used after the user drags/moves players by hand). */
export function evaluateTeams(
  teamA: BalancePlayer[],
  teamB: BalancePlayer[],
  opts: Pick<BalanceOptions, "links" | "balancePositions"> = {},
): Evaluation {
  const { breakdown, cost, violations } = scoreTeams(
    teamA,
    teamB,
    opts.links ?? [],
    opts.balancePositions ?? true,
  );
  const statsA = teamStats(teamA);
  const statsB = teamStats(teamB);
  const ratingDiff = round(statsA.total - statsB.total);
  const winProbA = winProbability(ratingDiff);
  return {
    statsA,
    statsB,
    ratingDiff,
    winProbA: round(winProbA, 3),
    fairness: fairnessScore(winProbA),
    cost: round(cost, 3),
    breakdown,
    violations,
  };
}

/** Stable identity of a split regardless of which side is called A or B. */
export function splitKey(teamA: { id: string }[], teamB: { id: string }[]) {
  const a = teamA.map((p) => p.id).sort();
  const b = teamB.map((p) => p.id).sort();
  if (a.length === 0) return `|${b.join(",")}`;
  if (b.length === 0) return `|${a.join(",")}`;
  return a[0] < b[0] ? `${a.join(",")}|${b.join(",")}` : `${b.join(",")}|${a.join(",")}`;
}

interface Candidate {
  members: Uint8Array; // 1 = side X, 0 = side Y
  cost: number;
}

function sides(players: BalancePlayer[], members: Uint8Array) {
  const x: BalancePlayer[] = [];
  const y: BalancePlayer[] = [];
  players.forEach((p, i) => (members[i] ? x : y).push(p));
  return [x, y] as const;
}

/** Enumerate every split (player 0 is always on side X, so mirror images aren't counted twice). */
function searchExhaustive(
  players: BalancePlayer[],
  cost: (m: Uint8Array) => number,
): Candidate[] {
  const n = players.length;
  const sizes = n % 2 === 0 ? [n / 2] : [Math.floor(n / 2), Math.ceil(n / 2)];
  const out: Candidate[] = [];
  const members = new Uint8Array(n);

  for (const size of sizes) {
    const k = size - 1; // choose k more from indices 1..n-1
    const idx = Array.from({ length: k }, (_, i) => i + 1);
    for (;;) {
      members.fill(0);
      members[0] = 1;
      for (const i of idx) members[i] = 1;
      out.push({ members: members.slice(), cost: cost(members) });

      // next combination
      let i = k - 1;
      while (i >= 0 && idx[i] === n - k + i) i--;
      if (i < 0) break;
      idx[i]++;
      for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
    }
  }
  return out;
}

/** Random restarts + greedy swaps. Used for big groups (> 20 players). */
function searchLocal(
  players: BalancePlayer[],
  cost: (m: Uint8Array) => number,
  rng: ReturnType<typeof createRng>,
): Candidate[] {
  const n = players.length;
  const found = new Map<string, Candidate>();

  for (let r = 0; r < RESTARTS; r++) {
    const order = rng.shuffle(Array.from({ length: n }, (_, i) => i));
    const sizeX = n % 2 === 0 ? n / 2 : rng.next() < 0.5 ? Math.floor(n / 2) : Math.ceil(n / 2);
    const m = new Uint8Array(n);
    for (let i = 0; i < sizeX; i++) m[order[i]] = 1;
    let current = cost(m);

    for (let improved = true; improved; ) {
      improved = false;
      let bestDelta = 0;
      let bestPair: [number, number] | null = null;
      for (let i = 0; i < n; i++) {
        if (!m[i]) continue;
        for (let j = 0; j < n; j++) {
          if (m[j]) continue;
          m[i] = 0;
          m[j] = 1;
          const c = cost(m);
          m[i] = 1;
          m[j] = 0;
          if (c - current < bestDelta - 1e-9) {
            bestDelta = c - current;
            bestPair = [i, j];
          }
        }
      }
      if (bestPair) {
        m[bestPair[0]] = 0;
        m[bestPair[1]] = 1;
        current += bestDelta;
        improved = true;
      }
    }

    // normalise so player 0 is on side X (mirror splits share one key)
    const norm = m[0] ? m : m.map((v) => 1 - v);
    const key = Array.from(norm).join("");
    if (!found.has(key)) found.set(key, { members: Uint8Array.from(norm), cost: current });
  }
  return [...found.values()];
}

export function balanceTeams(players: BalancePlayer[], options: BalanceOptions = {}): BalanceResult {
  const seed = options.seed ?? randomSeed();
  const rng = createRng(seed);
  const links = (options.links ?? []).filter((l) => l.a !== l.b);
  const balancePositions = options.balancePositions ?? true;
  const strictness = options.strictness ?? "normal";
  const warnings: string[] = [];

  const unique = [...new Map(players.map((p) => [p.id, p])).values()];
  if (unique.length < 2) {
    throw new Error("Select at least 2 players to make teams.");
  }
  if (unique.length % 2 === 1) {
    warnings.push("Odd number of players: one team has an extra player, so the smaller team gets slightly stronger players.");
  }
  const gkCount = unique.filter((p) => p.position === "GK").length;
  if (balancePositions && gkCount === 1) {
    warnings.push("Only one goalkeeper is playing. Consider rotating keepers on the other team.");
  }

  const cost = (m: Uint8Array) => {
    const [x, y] = sides(unique, m);
    return scoreTeams(x, y, links, balancePositions).cost;
  };

  const exhaustive = unique.length <= EXHAUSTIVE_LIMIT;
  const candidates = exhaustive ? searchExhaustive(unique, cost) : searchLocal(unique, cost, rng);

  let bestCost = Infinity;
  for (const c of candidates) bestCost = Math.min(bestCost, c.cost);
  const limit = bestCost + TOLERANCE[strictness];
  const pool = candidates.filter((c) => c.cost <= limit + 1e-9);

  // Prefer a split the user hasn't seen yet in this session.
  const avoid = new Set(options.avoidKeys ?? []);
  const fresh = avoid.size
    ? pool.filter((c) => {
        const [x, y] = sides(unique, c.members);
        return !avoid.has(splitKey(x, y));
      })
    : pool;
  const choices = fresh.length ? fresh : pool;
  if (!fresh.length && avoid.size && pool.length > 0) {
    warnings.push("You've seen every fair split for these players; teams may repeat. Try 'Relaxed' balance for more variety.");
  }

  const chosen = choices[rng.int(choices.length)];
  const [x, y] = sides(unique, chosen.members);
  // Randomly decide which side is called "A" so the list order never biases it.
  const flip = rng.next() < 0.5;
  const teamA = sortTeam(flip ? y : x);
  const teamB = sortTeam(flip ? x : y);

  const evaluation = evaluateTeams(teamA, teamB, { links, balancePositions });
  if (evaluation.violations.length) {
    warnings.push("Some keep-apart / keep-together rules could not be satisfied with these players.");
  }

  return {
    ...evaluation,
    teamA,
    teamB,
    key: splitKey(teamA, teamB),
    seed,
    poolSize: pool.length,
    searched: candidates.length,
    exhaustive,
    warnings,
  };
}

const POSITION_ORDER: Record<Position, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };

export function sortTeam(team: BalancePlayer[]) {
  return team
    .slice()
    .sort((a, b) => POSITION_ORDER[a.position] - POSITION_ORDER[b.position] || b.rating - a.rating);
}
