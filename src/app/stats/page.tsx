import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Leaderboard, type LeaderRow } from "@/components/stats/leaderboard";
import { listPlayers, listStatRows } from "@/lib/queries";
import { computePartnerships, computePlayerStats, type PlayerStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Stats" };

export default async function StatsPage() {
  const [players, rows] = await Promise.all([listPlayers(), listStatRows()]);
  const stats = computePlayerStats(rows);
  const matchCount = new Set(rows.map((r) => r.matchId)).size;
  const byId = new Map(players.map((p) => [p.id, p]));

  const leaderRows: LeaderRow[] = players.map((p) => {
    const s = stats.get(p.id);
    return {
      id: p.id,
      name: p.name,
      photoUrl: p.photoUrl,
      position: p.position,
      rating: p.rating,
      played: s?.played ?? 0,
      wins: s?.wins ?? 0,
      draws: s?.draws ?? 0,
      losses: s?.losses ?? 0,
      winRate: s?.winRate ?? 0,
      pointsPerGame: s?.pointsPerGame ?? 0,
      goals: s?.goals ?? 0,
      assists: s?.assists ?? 0,
      motm: s?.motm ?? 0,
      form: s?.form ?? [],
    };
  });

  const active = [...stats.values()].filter((s) => byId.has(s.playerId));
  const minForRate = Math.min(3, Math.max(1, ...active.map((s) => s.played)));
  const top = (pick: (s: PlayerStats) => number, eligible = active) =>
    [...eligible].sort((a, b) => pick(b) - pick(a) || a.played - b.played)[0];
  const formPoints = (s: PlayerStats) => s.form.reduce((t, r) => t + (r === "W" ? 3 : r === "D" ? 1 : 0), 0);

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  // Each highlight only shows when someone actually has a non-zero value.
  const highlights = active.length
    ? [
        { title: "Top scorer", s: top((s) => s.goals), value: (s: PlayerStats) => plural(s.goals, "goal"), score: (s: PlayerStats) => s.goals },
        { title: "Most assists", s: top((s) => s.assists), value: (s: PlayerStats) => plural(s.assists, "assist"), score: (s: PlayerStats) => s.assists },
        { title: "Man of the match", s: top((s) => s.motm), value: (s: PlayerStats) => `${s.motm}× ⭐`, score: (s: PlayerStats) => s.motm },
        {
          title: "Best win rate",
          s: top((s) => s.winRate, active.filter((s) => s.played >= minForRate)),
          value: (s: PlayerStats) => `${Math.round(s.winRate * 100)}% (${plural(s.played, "game")})`,
          score: (s: PlayerStats) => s.winRate,
        },
        { title: "In form", s: top(formPoints), value: (s: PlayerStats) => `${formPoints(s)} pts in last ${s.form.length}`, score: formPoints },
        {
          title: "Longest win streak",
          s: top((s) => s.longestWinStreak),
          value: (s: PlayerStats) => plural(s.longestWinStreak, "win"),
          score: (s: PlayerStats) => s.longestWinStreak,
        },
      ].filter((h) => h.s && h.score(h.s) > 0)
    : [];

  const minTogether = matchCount >= 6 ? 3 : 2;
  const pairs = computePartnerships(rows, minTogether)
    .filter((p) => byId.has(p.a) && byId.has(p.b))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold">Stats</h1>
        <p className="text-sm text-zinc-400">From {matchCount} completed match{matchCount === 1 ? "" : "es"}. Tap a player for their profile.</p>
      </header>

      {matchCount === 0 ? (
        <div className="card text-center text-zinc-400">
          No results yet. Save a match and enter the score to see stats.{" "}
          <Link href="/teams" className="font-semibold text-pitch-400 underline">
            Make teams
          </Link>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {highlights.map((h) => {
              const p = byId.get(h.s.playerId)!;
              return (
                <Link key={h.title} href={`/players/${p.id}`} className="card flex items-center gap-3 hover:border-pitch-600">
                  <Avatar name={p.name} photoUrl={p.photoUrl} size={44} />
                  <div className="min-w-0">
                    <p className="label">{h.title}</p>
                    <p className="truncate font-bold">{p.name}</p>
                    <p className="truncate text-xs text-zinc-400">{h.value(h.s)}</p>
                  </div>
                </Link>
              );
            })}
          </section>

          <Leaderboard rows={leaderRows} />

          <section className="card space-y-2">
            <div>
              <h2 className="font-bold">Best partnerships</h2>
              <p className="text-xs text-zinc-500">Pairs with the best win rate on the same team ({minTogether}+ games together)</p>
            </div>
            {pairs.length === 0 ? (
              <p className="text-sm text-zinc-500">Not enough games together yet.</p>
            ) : (
              <ul className="grid gap-1 sm:grid-cols-2">
                {pairs.map((pr) => {
                  const a = byId.get(pr.a)!;
                  const b = byId.get(pr.b)!;
                  return (
                    <li key={`${pr.a}-${pr.b}`} className="flex items-center gap-2 rounded-lg bg-zinc-950/60 px-3 py-2">
                      <span className="flex -space-x-2">
                        <Avatar name={a.name} photoUrl={a.photoUrl} size={28} className="ring-2 ring-zinc-900" />
                        <Avatar name={b.name} photoUrl={b.photoUrl} size={28} className="ring-2 ring-zinc-900" />
                      </span>
                      <span className="flex-1 truncate text-sm">
                        {a.name} &amp; {b.name}
                      </span>
                      <span className="text-xs text-zinc-500 tabular-nums">
                        {pr.wins}-{pr.draws}-{pr.losses}
                      </span>
                      <span className="w-10 text-right text-sm font-bold tabular-nums">{Math.round(pr.winRate * 100)}%</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
