/**
 * Player statistics, computed from completed matches.
 * Pure functions (no DB) so they are easy to test and reuse.
 */

export type Result = "W" | "D" | "L";

export interface StatRow {
  matchId: string;
  playedAt: Date;
  scoreA: number;
  scoreB: number;
  team: "A" | "B";
  playerId: string;
  goals: number;
  assists: number;
  ownGoals: number;
  isMotm: boolean;
}

export interface PlayerStats {
  playerId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  /** wins / played, 0..1 */
  winRate: number;
  /** average points per game (win 3, draw 1) */
  pointsPerGame: number;
  goals: number;
  assists: number;
  ownGoals: number;
  motm: number;
  goalsPerGame: number;
  /** team goals scored minus conceded, per game */
  goalDiffPerGame: number;
  /** newest first, up to 5 */
  form: Result[];
  currentStreak: { result: Result; count: number } | null;
  longestWinStreak: number;
  longestUnbeaten: number;
  lastPlayed: Date | null;
}

export function resultFor(row: Pick<StatRow, "scoreA" | "scoreB" | "team">): Result {
  const mine = row.team === "A" ? row.scoreA : row.scoreB;
  const theirs = row.team === "A" ? row.scoreB : row.scoreA;
  return mine > theirs ? "W" : mine < theirs ? "L" : "D";
}

const byDate = (a: StatRow, b: StatRow) => a.playedAt.getTime() - b.playedAt.getTime() || a.matchId.localeCompare(b.matchId);

function emptyStats(playerId: string): PlayerStats {
  return {
    playerId,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    winRate: 0,
    pointsPerGame: 0,
    goals: 0,
    assists: 0,
    ownGoals: 0,
    motm: 0,
    goalsPerGame: 0,
    goalDiffPerGame: 0,
    form: [],
    currentStreak: null,
    longestWinStreak: 0,
    longestUnbeaten: 0,
    lastPlayed: null,
  };
}

export function computePlayerStats(rows: StatRow[]): Map<string, PlayerStats> {
  const grouped = new Map<string, StatRow[]>();
  for (const r of rows) {
    const list = grouped.get(r.playerId) ?? [];
    list.push(r);
    grouped.set(r.playerId, list);
  }

  const out = new Map<string, PlayerStats>();
  for (const [playerId, list] of grouped) {
    list.sort(byDate);
    const s = emptyStats(playerId);
    let goalDiff = 0;
    let winRun = 0;
    let unbeatenRun = 0;
    const results: Result[] = [];

    for (const r of list) {
      const res = resultFor(r);
      results.push(res);
      s.played++;
      if (res === "W") s.wins++;
      else if (res === "D") s.draws++;
      else s.losses++;
      s.goals += r.goals;
      s.assists += r.assists;
      s.ownGoals += r.ownGoals;
      if (r.isMotm) s.motm++;
      goalDiff += r.team === "A" ? r.scoreA - r.scoreB : r.scoreB - r.scoreA;

      winRun = res === "W" ? winRun + 1 : 0;
      unbeatenRun = res === "L" ? 0 : unbeatenRun + 1;
      s.longestWinStreak = Math.max(s.longestWinStreak, winRun);
      s.longestUnbeaten = Math.max(s.longestUnbeaten, unbeatenRun);
    }

    s.winRate = s.wins / s.played;
    s.pointsPerGame = round2((s.wins * 3 + s.draws) / s.played);
    s.goalsPerGame = round2(s.goals / s.played);
    s.goalDiffPerGame = round2(goalDiff / s.played);
    s.form = results.slice(-5).reverse();
    s.lastPlayed = list[list.length - 1].playedAt;

    const last = results[results.length - 1];
    let count = 0;
    for (let i = results.length - 1; i >= 0 && results[i] === last; i--) count++;
    s.currentStreak = { result: last, count };

    out.set(playerId, s);
  }
  return out;
}

export interface PairStats {
  a: string;
  b: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
}

function groupByMatch(rows: StatRow[]) {
  const m = new Map<string, StatRow[]>();
  for (const r of rows) {
    const list = m.get(r.matchId) ?? [];
    list.push(r);
    m.set(r.matchId, list);
  }
  return m;
}

/** Every pair of players who played on the same team, with their record together. */
export function computePartnerships(rows: StatRow[], minGames = 2): PairStats[] {
  const pairs = new Map<string, PairStats>();
  for (const list of groupByMatch(rows).values()) {
    for (const side of ["A", "B"] as const) {
      const team = list.filter((r) => r.team === side).sort((x, y) => x.playerId.localeCompare(y.playerId));
      for (let i = 0; i < team.length; i++) {
        for (let j = i + 1; j < team.length; j++) {
          const key = `${team[i].playerId}|${team[j].playerId}`;
          const p = pairs.get(key) ?? { a: team[i].playerId, b: team[j].playerId, played: 0, wins: 0, draws: 0, losses: 0, winRate: 0 };
          const res = resultFor(team[i]);
          p.played++;
          if (res === "W") p.wins++;
          else if (res === "D") p.draws++;
          else p.losses++;
          pairs.set(key, p);
        }
      }
    }
  }
  return [...pairs.values()]
    .filter((p) => p.played >= minGames)
    .map((p) => ({ ...p, winRate: p.wins / p.played }))
    .sort((x, y) => y.winRate - x.winRate || y.played - x.played);
}

export interface Relation {
  otherId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
}

/** One player's record with each teammate and against each opponent. */
export function computeRelations(rows: StatRow[], playerId: string) {
  const teammates = new Map<string, Relation>();
  const opponents = new Map<string, Relation>();
  const bump = (map: Map<string, Relation>, otherId: string, res: Result) => {
    const r = map.get(otherId) ?? { otherId, played: 0, wins: 0, draws: 0, losses: 0, winRate: 0 };
    r.played++;
    if (res === "W") r.wins++;
    else if (res === "D") r.draws++;
    else r.losses++;
    r.winRate = r.wins / r.played;
    map.set(otherId, r);
  };
  for (const list of groupByMatch(rows).values()) {
    const me = list.find((r) => r.playerId === playerId);
    if (!me) continue;
    const res = resultFor(me);
    for (const other of list) {
      if (other.playerId === playerId) continue;
      bump(other.team === me.team ? teammates : opponents, other.playerId, res);
    }
  }
  const sort = (m: Map<string, Relation>) =>
    [...m.values()].sort((x, y) => y.winRate - x.winRate || y.played - x.played);
  return { teammates: sort(teammates), opponents: sort(opponents) };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
