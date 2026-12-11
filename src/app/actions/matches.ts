"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { matches, matchPlayers, players, ratingChanges } from "@/db/schema";
import { clampRating } from "@/lib/ratings";

export type MatchActionResult = { ok: boolean; message?: string; id?: string };

const uuid = z.string().uuid();
const goalsInt = z.coerce.number().int().min(0).max(99);

function refresh(matchId?: string) {
  revalidatePath("/", "layout");
  if (matchId) revalidatePath(`/matches/${matchId}`);
}

function firstIssue(e: z.ZodError) {
  return e.issues[0]?.message ?? "Invalid input.";
}

/* ------------------------------------------------------------------ */
/* Create a match from the team generator                              */
/* ------------------------------------------------------------------ */

const createSchema = z
  .object({
    title: z.string().trim().max(80).optional(),
    playedAt: z.coerce.date().optional(),
    teamAName: z.string().trim().min(1).max(40).default("Team A"),
    teamBName: z.string().trim().min(1).max(40).default("Team B"),
    teamA: z.array(uuid).min(1, "Team A is empty."),
    teamB: z.array(uuid).min(1, "Team B is empty."),
  })
  .refine((v) => new Set([...v.teamA, ...v.teamB]).size === v.teamA.length + v.teamB.length, {
    message: "A player can't be on both teams.",
  });

export async function createMatch(input: z.input<typeof createSchema>): Promise<MatchActionResult> {
  await requireAdmin();
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const { teamA, teamB, title, playedAt, teamAName, teamBName } = parsed.data;

  const db = getDb();
  const ids = [...teamA, ...teamB];
  const rows = await db.select().from(players).where(inArray(players.id, ids));
  if (rows.length !== ids.length) return { ok: false, message: "Some players no longer exist. Refresh and try again." };

  const byId = new Map(rows.map((p) => [p.id, p]));
  const total = (list: string[]) => list.reduce((s, id) => s + byId.get(id)!.rating, 0);
  const matchId = crypto.randomUUID();

  await db.batch([
    db.insert(matches).values({
      id: matchId,
      title: title || null,
      playedAt: playedAt ?? new Date(),
      teamAName,
      teamBName,
      ratingDiff: Math.round((total(teamA) - total(teamB)) * 100) / 100,
    }),
    db.insert(matchPlayers).values(
      ids.map((id) => ({
        matchId,
        playerId: id,
        team: teamA.includes(id) ? ("A" as const) : ("B" as const),
        ratingAtTime: byId.get(id)!.rating,
        positionAtTime: byId.get(id)!.position,
      })),
    ),
  ]);

  refresh();
  return { ok: true, id: matchId, message: "Match saved." };
}

/* ------------------------------------------------------------------ */
/* Result: score + per-player stats                                    */
/* ------------------------------------------------------------------ */

const resultSchema = z.object({
  matchId: uuid,
  scoreA: goalsInt,
  scoreB: goalsInt,
  title: z.string().trim().max(80).optional(),
  playedAt: z.coerce.date().optional(),
  teamAName: z.string().trim().min(1).max(40),
  teamBName: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(500).optional(),
  motmPlayerId: uuid.nullable().optional(),
  players: z.array(
    z.object({
      playerId: uuid,
      goals: goalsInt,
      assists: goalsInt,
      ownGoals: goalsInt,
    }),
  ),
});

export async function saveMatchResult(input: z.input<typeof resultSchema>): Promise<MatchActionResult> {
  await requireAdmin();
  const parsed = resultSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const d = parsed.data;
  const db = getDb();

  const [match] = await db.select().from(matches).where(eq(matches.id, d.matchId));
  if (!match) return { ok: false, message: "Match not found." };

  await db.batch([
    db
      .update(matches)
      .set({
        scoreA: d.scoreA,
        scoreB: d.scoreB,
        status: "completed",
        title: d.title || null,
        playedAt: d.playedAt ?? match.playedAt,
        teamAName: d.teamAName,
        teamBName: d.teamBName,
        notes: d.notes || null,
      })
      .where(eq(matches.id, d.matchId)),
    ...d.players.map((p) =>
      db
        .update(matchPlayers)
        .set({
          goals: p.goals,
          assists: p.assists,
          ownGoals: p.ownGoals,
          isMotm: d.motmPlayerId === p.playerId,
        })
        .where(and(eq(matchPlayers.matchId, d.matchId), eq(matchPlayers.playerId, p.playerId))),
    ),
  ]);

  refresh(d.matchId);
  return {
    ok: true,
    message:
      match.ratingsStatus === "applied"
        ? "Result updated. Ratings were already applied: revert and re-apply them if the result changed."
        : "Result saved.",
  };
}

/* ------------------------------------------------------------------ */
/* Ratings after the match                                             */
/* ------------------------------------------------------------------ */

const applySchema = z.object({
  matchId: uuid,
  changes: z.array(z.object({ playerId: uuid, delta: z.number().min(-3).max(3) })),
});

export async function applyMatchRatings(input: z.input<typeof applySchema>): Promise<MatchActionResult> {
  await requireAdmin();
  const parsed = applySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const { matchId } = parsed.data;
  const db = getDb();

  // Claim the match atomically: only one request can flip it to "applied",
  // so a double tap or a second tab can never apply the same ratings twice.
  const [claimed] = await db
    .update(matches)
    .set({ ratingsStatus: "applied" })
    .where(and(eq(matches.id, matchId), eq(matches.status, "completed"), sql`${matches.ratingsStatus} <> 'applied'`))
    .returning({ id: matches.id });
  if (!claimed) {
    const [m] = await db.select().from(matches).where(eq(matches.id, matchId));
    if (!m) return { ok: false, message: "Match not found." };
    if (m.status !== "completed") return { ok: false, message: "Enter the result first." };
    return { ok: false, message: "Ratings for this match were already applied." };
  }

  const participants = await db
    .select({ id: players.id, rating: players.rating })
    .from(matchPlayers)
    .innerJoin(players, eq(players.id, matchPlayers.playerId))
    .where(eq(matchPlayers.matchId, matchId));
  const current = new Map(participants.map((p) => [p.id, p.rating]));

  const updates = parsed.data.changes
    .filter((c) => current.has(c.playerId))
    .map((c) => {
      const oldRating = current.get(c.playerId)!;
      return { playerId: c.playerId, oldRating, newRating: clampRating(oldRating + c.delta) };
    })
    .filter((u) => u.newRating !== u.oldRating);

  try {
    if (updates.length) {
      await db.batch([
        db.insert(ratingChanges).values(updates.map((u) => ({ ...u, matchId, reason: "match" as const }))),
        ...updates.map((u) => db.update(players).set({ rating: u.newRating }).where(eq(players.id, u.playerId))),
      ]);
    }
  } catch (e) {
    // Release the claim so the user can try again.
    await db.update(matches).set({ ratingsStatus: "pending" }).where(eq(matches.id, matchId));
    throw e;
  }

  refresh(matchId);
  return {
    ok: true,
    message: updates.length ? `Updated ${updates.length} rating${updates.length === 1 ? "" : "s"}.` : "No ratings changed.",
  };
}

export async function skipMatchRatings(matchId: string): Promise<MatchActionResult> {
  await requireAdmin();
  const id = uuid.safeParse(matchId);
  if (!id.success) return { ok: false, message: "Unknown match." };
  await getDb()
    .update(matches)
    .set({ ratingsStatus: "skipped" })
    .where(and(eq(matches.id, id.data), sql`${matches.ratingsStatus} <> 'applied'`));
  refresh(id.data);
  return { ok: true, message: "Ratings left unchanged." };
}

/** Undo the rating changes a match made (players' later manual changes are kept). */
export async function revertMatchRatings(matchId: string): Promise<MatchActionResult> {
  await requireAdmin();
  const id = uuid.safeParse(matchId);
  if (!id.success) return { ok: false, message: "Unknown match." };
  const db = getDb();
  const reverted = await revertInternal(id.data);
  if (reverted === null) return { ok: false, message: "Nothing to revert." };
  await db.update(matches).set({ ratingsStatus: "pending" }).where(eq(matches.id, id.data));
  refresh(id.data);
  return { ok: true, message: `Reverted ${reverted} rating change${reverted === 1 ? "" : "s"}.` };
}

async function revertInternal(matchId: string): Promise<number | null> {
  const db = getDb();
  const changes = await db
    .select({
      id: ratingChanges.id,
      playerId: ratingChanges.playerId,
      oldRating: ratingChanges.oldRating,
      newRating: ratingChanges.newRating,
      current: players.rating,
    })
    .from(ratingChanges)
    .innerJoin(players, eq(players.id, ratingChanges.playerId))
    .where(and(eq(ratingChanges.matchId, matchId), eq(ratingChanges.reason, "match")));
  if (!changes.length) {
    const [m] = await db.select({ s: matches.ratingsStatus }).from(matches).where(eq(matches.id, matchId));
    return m?.s === "applied" ? 0 : null;
  }

  const rows = changes.map((c) => ({
    playerId: c.playerId,
    oldRating: c.current,
    newRating: clampRating(c.current - (c.newRating - c.oldRating)),
  }));

  await db.batch([
    db.delete(ratingChanges).where(inArray(ratingChanges.id, changes.map((c) => c.id))),
    db.insert(ratingChanges).values(rows.map((r) => ({ ...r, matchId, reason: "revert" as const }))),
    ...rows.map((r) => db.update(players).set({ rating: r.newRating }).where(eq(players.id, r.playerId))),
  ]);
  return rows.length;
}

/* ------------------------------------------------------------------ */
/* Cancel / delete                                                     */
/* ------------------------------------------------------------------ */

export async function setMatchCancelled(matchId: string, cancelled: boolean): Promise<MatchActionResult> {
  await requireAdmin();
  const id = uuid.safeParse(matchId);
  if (!id.success) return { ok: false, message: "Unknown match." };
  const db = getDb();
  const [m] = await db.select().from(matches).where(eq(matches.id, id.data));
  if (!m) return { ok: false, message: "Match not found." };
  if (cancelled && m.ratingsStatus === "applied") {
    return { ok: false, message: "Revert this match's rating changes before cancelling it." };
  }
  await db
    .update(matches)
    .set({ status: cancelled ? "cancelled" : m.scoreA !== null ? "completed" : "planned" })
    .where(eq(matches.id, id.data));
  refresh(id.data);
  return { ok: true, message: cancelled ? "Match cancelled." : "Match restored." };
}

export async function deleteMatch(matchId: string, revertRatings: boolean): Promise<MatchActionResult> {
  await requireAdmin();
  const id = uuid.safeParse(matchId);
  if (!id.success) return { ok: false, message: "Unknown match." };
  if (revertRatings) await revertInternal(id.data);
  await getDb().delete(matches).where(eq(matches.id, id.data));
  refresh();
  return { ok: true, message: "Match deleted." };
}
