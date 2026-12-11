import "server-only";
import { and, asc, count, desc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { matchPlayers, matches, playerLinks, players, ratingChanges } from "@/db/schema";
import type { StatRow } from "./stats";

export async function listPlayers({ includeArchived = false } = {}) {
  const db = getDb();
  const q = db.select().from(players).orderBy(desc(players.rating), asc(players.name));
  return includeArchived ? q : q.where(eq(players.archived, false));
}

export async function listLinks() {
  return getDb().select().from(playerLinks);
}

export async function dashboardStats() {
  const db = getDb();
  const [[active], [archived], [matchCount]] = await Promise.all([
    db.select({ n: count() }).from(players).where(eq(players.archived, false)),
    db.select({ n: count() }).from(players).where(eq(players.archived, true)),
    db.select({ n: count() }).from(matches),
  ]);
  return { activePlayers: active.n, archivedPlayers: archived.n, matches: matchCount.n };
}

export type MatchWithPlayers = Awaited<ReturnType<typeof getMatch>>;

export async function getMatch(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = getDb();
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, id),
    with: {
      players: {
        with: { player: { columns: { id: true, name: true, nickname: true, rating: true, archived: true, photoUrl: true } } },
      },
      ratingChanges: true,
    },
  });
  return match ?? null;
}

export async function listMatches(limit = 100) {
  return getDb().query.matches.findMany({
    orderBy: desc(matches.playedAt),
    limit,
    with: {
      players: {
        columns: { team: true, goals: true, isMotm: true },
        with: { player: { columns: { name: true } } },
      },
    },
  });
}

export type MatchListItem = Awaited<ReturnType<typeof listMatches>>[number];

export type StatRowWithMatch = StatRow & { teamAName: string; teamBName: string; title: string | null };

/** One row per player per completed match: the input for all stats. */
export async function listStatRows(): Promise<StatRowWithMatch[]> {
  const rows = await getDb()
    .select({
      matchId: matches.id,
      playedAt: matches.playedAt,
      scoreA: matches.scoreA,
      scoreB: matches.scoreB,
      teamAName: matches.teamAName,
      teamBName: matches.teamBName,
      title: matches.title,
      team: matchPlayers.team,
      playerId: matchPlayers.playerId,
      goals: matchPlayers.goals,
      assists: matchPlayers.assists,
      ownGoals: matchPlayers.ownGoals,
      isMotm: matchPlayers.isMotm,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(and(eq(matches.status, "completed"), isNotNull(matches.scoreA), isNotNull(matches.scoreB)));
  return rows.map((r) => ({ ...r, scoreA: r.scoreA!, scoreB: r.scoreB! }));
}

export async function getPlayer(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await getDb().select().from(players).where(eq(players.id, id));
  return p ?? null;
}

export async function getRatingHistory(playerId: string) {
  return getDb()
    .select()
    .from(ratingChanges)
    .where(eq(ratingChanges.playerId, playerId))
    .orderBy(asc(ratingChanges.createdAt));
}
