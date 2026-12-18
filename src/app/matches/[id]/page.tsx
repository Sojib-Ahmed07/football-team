import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MatchDetail, type MatchDetailData } from "@/components/matches/match-detail";
import { MatchView } from "@/components/matches/match-view";
import { isAdmin } from "@/lib/auth";
import { getMatch } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Match" };

const ORDER = { GK: 0, DEF: 1, MID: 2, FWD: 3 } as const;

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [admin, match] = await Promise.all([isAdmin(), getMatch(id)]);
  if (!match) notFound();

  const data: MatchDetailData = {
    id: match.id,
    title: match.title,
    playedAt: match.playedAt.toISOString(),
    status: match.status,
    scoreA: match.scoreA,
    scoreB: match.scoreB,
    teamAName: match.teamAName,
    teamBName: match.teamBName,
    notes: match.notes,
    ratingsStatus: match.ratingsStatus,
    ratingDiff: match.ratingDiff,
    players: match.players
      .map((mp) => ({
        playerId: mp.playerId,
        name: mp.player.name,
        photoUrl: mp.player.photoUrl,
        team: mp.team,
        position: mp.positionAtTime,
        ratingAtTime: mp.ratingAtTime,
        currentRating: mp.player.rating,
        goals: mp.goals,
        assists: mp.assists,
        ownGoals: mp.ownGoals,
        isMotm: mp.isMotm,
      }))
      .sort((a, b) => ORDER[a.position] - ORDER[b.position] || b.ratingAtTime - a.ratingAtTime),
    // Rating bookkeeping is only for the admin.
    ratingChanges: !admin ? [] : match.ratingChanges.map((c) => ({
      playerId: c.playerId,
      oldRating: c.oldRating,
      newRating: c.newRating,
      reason: c.reason,
    })),
  };

  if (!admin) return <MatchView match={data} />;

  // key: a fresh form per match (but not on refresh, so the rating popup stays open)
  return <MatchDetail key={match.id} match={data} />;
}
