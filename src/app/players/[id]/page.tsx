import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { POSITION_LABEL, PositionBadge, RatingBadge } from "@/components/badges";
import { LocalDate } from "@/components/local-date";
import { FormChips, ResultChip, streakText } from "@/components/stats/form-chips";
import { RatingChart, type RatingPoint } from "@/components/stats/rating-chart";
import { getPlayer, getRatingHistory, listPlayers, listStatRows } from "@/lib/queries";
import { computePlayerStats, computeRelations, resultFor } from "@/lib/stats";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const player = await getPlayer((await params).id);
  return { title: player?.name ?? "Player" };
}

const REASON: Record<string, string> = { match: "after match", manual: "edited", revert: "undone" };

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const player = await getPlayer(id);
  if (!player) notFound();

  const [rows, history, everyone] = await Promise.all([
    listStatRows(),
    getRatingHistory(id),
    listPlayers({ includeArchived: true }),
  ]);
  const stats = computePlayerStats(rows).get(id);
  const { teammates, opponents } = computeRelations(rows, id);
  const people = new Map(everyone.map((p) => [p.id, p]));

  const points: RatingPoint[] = history.length
    ? [
        { date: history[0].createdAt.toISOString(), rating: history[0].oldRating },
        ...history.map((h) => {
          const d = Math.round((h.newRating - h.oldRating) * 10) / 10;
          return {
            date: h.createdAt.toISOString(),
            rating: h.newRating,
            note: `${d > 0 ? "+" : ""}${d.toFixed(1)} ${REASON[h.reason]}`,
          };
        }),
      ]
    : [];

  const mine = rows
    .filter((r) => r.playerId === id)
    .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime())
    .slice(0, 10);

  const bestTeammates = teammates.filter((t) => t.played >= 2).slice(0, 5);
  const toughest = [...opponents].filter((o) => o.played >= 2).sort((a, b) => a.winRate - b.winRate || b.played - a.played).slice(0, 5);

  const tiles = stats
    ? [
        { label: "Played", value: stats.played },
        { label: "W · D · L", value: `${stats.wins} · ${stats.draws} · ${stats.losses}` },
        { label: "Win rate", value: `${Math.round(stats.winRate * 100)}%` },
        { label: "Points / game", value: stats.pointsPerGame.toFixed(2) },
        { label: "Goals", value: stats.goals },
        { label: "Assists", value: stats.assists },
        { label: "Man of the match", value: stats.motm },
        { label: "Best win streak", value: stats.longestWinStreak },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Link href="/players" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white">
        <ChevronLeft className="h-4 w-4" /> Players
      </Link>

      <header className="card flex flex-wrap items-center gap-4">
        <Avatar name={player.name} photoUrl={player.photoUrl} size={88} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold">{player.name}</h1>
          {player.nickname && <p className="text-zinc-400">“{player.nickname}”</p>}
          <p className="mt-1 flex items-center gap-2 text-sm text-zinc-400">
            <PositionBadge position={player.position} /> {POSITION_LABEL[player.position]}
            {player.archived && <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs">Archived</span>}
          </p>
        </div>
        <div className="text-center">
          <RatingBadge rating={player.rating} size="lg" />
          <p className="mt-1 text-[10px] uppercase tracking-wide text-zinc-500">Rating</p>
        </div>
      </header>

      {stats ? (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="card">
                <p className="label">{t.label}</p>
                <p className="text-2xl font-extrabold tabular-nums">{t.value}</p>
              </div>
            ))}
          </section>

          <section className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Form (newest first)</p>
              <FormChips form={stats.form} size="md" />
            </div>
            <p className="text-sm text-zinc-300">{streakText(stats.currentStreak)}</p>
          </section>
        </>
      ) : (
        <p className="card text-center text-sm text-zinc-400">No completed matches yet.</p>
      )}

      <section className="card space-y-3">
        <h2 className="font-bold">Rating history</h2>
        {points.length > 1 ? (
          <RatingChart points={points} />
        ) : (
          <p className="text-sm text-zinc-400">No rating changes yet. They appear here after matches or edits.</p>
        )}
      </section>

      {(bestTeammates.length > 0 || toughest.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2">
          <RelationList
            title="Best teammates"
            hint="Win rate when on the same team (2+ games)"
            items={bestTeammates.map((t) => ({ ...t, person: people.get(t.otherId) }))}
          />
          <RelationList
            title="Toughest opponents"
            hint={`${player.name}'s win rate against them (2+ games)`}
            items={toughest.map((t) => ({ ...t, person: people.get(t.otherId) }))}
          />
        </section>
      )}

      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="label">Recent matches</h2>
          <ul className="space-y-2">
            {mine.map((r) => {
              const res = resultFor(r);
              const teamName = r.team === "A" ? r.teamAName : r.teamBName;
              const my = r.team === "A" ? r.scoreA : r.scoreB;
              const their = r.team === "A" ? r.scoreB : r.scoreA;
              return (
                <li key={r.matchId}>
                  <Link href={`/matches/${r.matchId}`} className="card flex items-center gap-3 p-3 hover:border-pitch-600">
                    <ResultChip result={res} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {my}–{their} <span className="font-normal text-zinc-400">for {teamName}</span>
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        <LocalDate date={r.playedAt} />
                        {r.title ? ` · ${r.title}` : ""}
                      </p>
                    </div>
                    <span className="text-right text-xs text-zinc-400">
                      {r.goals > 0 && <span className="mr-2">⚽ {r.goals}</span>}
                      {r.assists > 0 && <span className="mr-2">🅰️ {r.assists}</span>}
                      {r.isMotm && <span>⭐</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function RelationList({
  title,
  hint,
  items,
}: {
  title: string;
  hint: string;
  items: { otherId: string; played: number; wins: number; draws: number; losses: number; winRate: number; person?: { name: string; photoUrl: string | null } }[];
}) {
  return (
    <div className="card space-y-2">
      <div>
        <h2 className="font-bold">{title}</h2>
        <p className="text-xs text-zinc-500">{hint}</p>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-500">Not enough games yet.</p>
      ) : (
        <ul className="space-y-1">
          {items.map((i) => (
            <li key={i.otherId}>
              <Link href={`/players/${i.otherId}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-zinc-800">
                <Avatar name={i.person?.name ?? "?"} photoUrl={i.person?.photoUrl} size={28} />
                <span className="flex-1 truncate text-sm">{i.person?.name ?? "Unknown"}</span>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {i.wins}-{i.draws}-{i.losses}
                </span>
                <span className="w-10 text-right text-sm font-bold tabular-nums">{Math.round(i.winRate * 100)}%</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
