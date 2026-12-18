import Link from "next/link";
import type { MatchListItem } from "@/lib/queries";
import { LocalDate } from "../local-date";

export function MatchCard({ match, admin = false }: { match: MatchListItem; admin?: boolean }) {
  const a = match.players.filter((p) => p.team === "A");
  const b = match.players.filter((p) => p.team === "B");
  const done = match.status === "completed" && match.scoreA !== null && match.scoreB !== null;
  const winner = done ? (match.scoreA! > match.scoreB! ? "A" : match.scoreA! < match.scoreB! ? "B" : "draw") : null;
  const motm = match.players.find((p) => p.isMotm)?.player.name;

  return (
    <Link
      href={`/matches/${match.id}`}
      className={`card block transition hover:border-pitch-600 ${match.status === "cancelled" ? "opacity-50" : ""}`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span>
          <LocalDate date={match.playedAt} />
          {match.title && <span className="ml-2 font-semibold text-zinc-200">{match.title}</span>}
        </span>
        <span className="flex gap-1">
          {match.status === "planned" && <Tag className="bg-sky-500/15 text-sky-300">{admin ? "Needs result" : "Upcoming"}</Tag>}
          {match.status === "cancelled" && <Tag className="bg-zinc-700 text-zinc-300">Cancelled</Tag>}
          {admin && done && match.ratingsStatus === "pending" && <Tag className="bg-amber-500/15 text-amber-300">Ratings pending</Tag>}
          {admin && done && match.ratingsStatus === "applied" && <Tag className="bg-pitch-500/15 text-pitch-400">Ratings updated</Tag>}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="min-w-0">
          <p className={`truncate font-bold ${winner === "A" ? "text-white" : "text-zinc-300"}`}>
            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-team-a" />
            {match.teamAName}
          </p>
          <p className="truncate text-xs text-zinc-500">{a.map((p) => p.player.name).join(", ")}</p>
        </div>
        <div className="rounded-xl bg-zinc-950 px-3 py-1.5 text-center text-xl font-extrabold tabular-nums">
          {done ? (
            <>
              <span className={winner === "A" ? "text-pitch-400" : ""}>{match.scoreA}</span>
              <span className="mx-1 text-zinc-600">–</span>
              <span className={winner === "B" ? "text-pitch-400" : ""}>{match.scoreB}</span>
            </>
          ) : (
            <span className="text-sm text-zinc-500">vs</span>
          )}
        </div>
        <div className="min-w-0 text-right">
          <p className={`truncate font-bold ${winner === "B" ? "text-white" : "text-zinc-300"}`}>
            {match.teamBName}
            <span className="ml-1.5 inline-block h-2.5 w-2.5 rounded-full bg-team-b" />
          </p>
          <p className="truncate text-xs text-zinc-500">{b.map((p) => p.player.name).join(", ")}</p>
        </div>
      </div>
      {motm && <p className="mt-2 text-center text-xs text-zinc-400">⭐ Man of the match: {motm}</p>}
    </Link>
  );
}

function Tag({ children, className }: { children: React.ReactNode; className: string }) {
  return <span className={`rounded-md px-1.5 py-0.5 font-semibold ${className}`}>{children}</span>;
}
