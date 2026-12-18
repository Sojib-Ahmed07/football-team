import Link from "next/link";
import { ChevronLeft, Star } from "lucide-react";
import { PositionBadge, RatingBadge } from "../badges";
import { LocalDate } from "../local-date";
import type { MatchDetailData } from "./match-detail";

/** Read-only match page for visitors (admins get the editable MatchDetail). */
export function MatchView({ match }: { match: MatchDetailData }) {
  const names = { A: match.teamAName, B: match.teamBName };
  const cancelled = match.status === "cancelled";
  const done = match.status === "completed" && match.scoreA !== null && match.scoreB !== null;
  const winner = done ? (match.scoreA! > match.scoreB! ? "A" : match.scoreA! < match.scoreB! ? "B" : null) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/matches" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white">
          <ChevronLeft className="h-4 w-4" /> All matches
        </Link>
        <span className="text-sm text-zinc-400">
          <LocalDate date={match.playedAt} />
        </span>
      </div>

      {match.title && <h1 className="text-2xl font-extrabold">{match.title}</h1>}

      {cancelled && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-300">This match was cancelled.</div>
      )}

      {/* Scoreboard */}
      <section className="card grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
        <p className={`truncate text-center text-lg font-bold ${winner === "A" ? "text-white" : "text-zinc-300"}`}>
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-team-a" />
          {names.A}
        </p>
        <div className="rounded-xl bg-zinc-950 px-4 py-2 text-center text-3xl font-extrabold tabular-nums">
          {done ? (
            <>
              <span className={winner === "A" ? "text-pitch-400" : ""}>{match.scoreA}</span>
              <span className="mx-2 text-zinc-600">–</span>
              <span className={winner === "B" ? "text-pitch-400" : ""}>{match.scoreB}</span>
            </>
          ) : (
            <span className="text-base text-zinc-500">{cancelled ? "–" : "Upcoming"}</span>
          )}
        </div>
        <p className={`truncate text-center text-lg font-bold ${winner === "B" ? "text-white" : "text-zinc-300"}`}>
          {names.B}
          <span className="ml-1.5 inline-block h-2.5 w-2.5 rounded-full bg-team-b" />
        </p>
      </section>

      {/* Line-ups */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(["A", "B"] as const).map((side) => (
          <div key={side} className={`card space-y-2 border-t-4 ${side === "A" ? "border-team-a/60" : "border-team-b/60"}`}>
            <h2 className="font-bold">{names[side]}</h2>
            <ul className="space-y-1">
              {match.players
                .filter((p) => p.team === side)
                .map((p) => (
                  <li key={p.playerId}>
                    <Link
                      href={`/players/${p.playerId}`}
                      className="flex items-center gap-2 rounded-xl bg-zinc-950/60 p-2 hover:bg-zinc-800"
                    >
                      <PositionBadge position={p.position} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-400">
                        {p.goals > 0 && <span title="Goals">⚽ {p.goals}</span>}
                        {p.assists > 0 && <span title="Assists">🅰️ {p.assists}</span>}
                        {p.ownGoals > 0 && <span title="Own goals">OG {p.ownGoals}</span>}
                        {p.isMotm && <Star className="h-4 w-4 text-yellow-400" fill="currentColor" aria-label="Man of the match" />}
                      </span>
                      <RatingBadge rating={p.currentRating} size="sm" />
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>

      {match.notes && (
        <section className="card">
          <p className="label">Notes</p>
          <p className="whitespace-pre-line text-sm text-zinc-300">{match.notes}</p>
        </section>
      )}
    </div>
  );
}
