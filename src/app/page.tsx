import Link from "next/link";
import { BarChart3, Link2, Shuffle, Trophy, Users } from "lucide-react";
import { MatchCard } from "@/components/matches/match-card";
import { IosInstallTip } from "@/components/pwa";
import { isAdmin } from "@/lib/auth";
import { dashboardStats, listMatches } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [admin, stats, recent] = await Promise.all([isAdmin(), dashboardStats(), listMatches(4)]);
  // Admins: things to finish. Visitors: upcoming games.
  const needsAttention = recent.filter(
    (m) => m.status === "planned" || (admin && m.status === "completed" && m.ratingsStatus === "pending"),
  );
  const cards = admin
    ? [
        { href: "/teams", title: "Make teams", text: "Pick who's playing and get fair teams in one tap.", icon: Shuffle, primary: true },
        { href: "/players", title: "Players", text: `${stats.activePlayers} in the squad. Add, rate and edit.`, icon: Users },
        { href: "/matches", title: "Matches", text: `${stats.matches} saved. Enter results and update ratings.`, icon: Trophy },
        { href: "/stats", title: "Stats", text: "Leaderboard, form, streaks and best partnerships.", icon: BarChart3 },
        { href: "/rules", title: "Pairing rules", text: "Keep certain players apart or together.", icon: Link2 },
      ]
    : [
        { href: "/players", title: "Players", text: `${stats.activePlayers} in the squad. Tap anyone for their profile.`, icon: Users, primary: true },
        { href: "/matches", title: "Matches", text: `${stats.matches} played. Scores, line-ups and scorers.`, icon: Trophy },
        { href: "/stats", title: "Stats", text: "Leaderboard, form, streaks and best partnerships.", icon: BarChart3 },
      ];
  return (
    <div className="space-y-8">
      <IosInstallTip />
      <section className="overflow-hidden rounded-3xl border border-pitch-700/50 bg-gradient-to-br from-pitch-900 via-zinc-900 to-zinc-950 p-6 sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-pitch-400">Weekly football</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">No more one-sided games.</h1>
        <p className="mt-3 max-w-xl text-zinc-300">
          Rate your players once. Every week, pick who showed up and get two teams that are genuinely even: stars split,
          keepers split, positions spread.
        </p>
        {admin ? (
          <Link href="/teams" className="btn-primary mt-6 px-6 py-3 text-base">
            <Shuffle className="h-5 w-5" /> Make teams now
          </Link>
        ) : (
          <Link href="/matches" className="btn-primary mt-6 px-6 py-3 text-base">
            <Trophy className="h-5 w-5" /> See the results
          </Link>
        )}
      </section>

      {needsAttention.length > 0 && (
        <section className="space-y-2">
          <h2 className={`label ${admin ? "text-amber-300" : ""}`}>{admin ? "Needs your attention" : "Upcoming"}</h2>
          {needsAttention.map((m) => (
            <MatchCard key={m.id} match={m} admin={admin} />
          ))}
        </section>
      )}

      <section className={`grid grid-cols-1 gap-3 ${admin ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <Stat label="Active players" value={stats.activePlayers} />
        {admin && <Stat label="Archived" value={stats.archivedPlayers} />}
        <Stat label="Matches saved" value={stats.matches} icon={<Trophy className="h-4 w-4" />} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ href, title, text, icon: Icon, primary }) => (
          <Link
            key={href}
            href={href}
            className={`card group transition hover:border-pitch-600 ${primary ? "border-pitch-700/60" : ""}`}
          >
            <Icon className="mb-3 h-6 w-6 text-pitch-400" />
            <h2 className="font-bold group-hover:text-pitch-400">{title}</h2>
            <p className="mt-1 text-sm text-zinc-400">{text}</p>
          </Link>
        ))}
      </section>

      {recent.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="label">Recent matches</h2>
            <Link href="/matches" className="text-sm text-pitch-400 hover:underline">
              See all
            </Link>
          </div>
          {recent.filter((m) => !needsAttention.includes(m)).map((m) => (
            <MatchCard key={m.id} match={m} admin={admin} />
          ))}
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon?: React.ReactNode }) {
  return (
    <div className="card">
      <p className="label flex items-center gap-1">
        {icon}
        {label}
      </p>
      <p className="text-3xl font-extrabold tabular-nums">{value}</p>
    </div>
  );
}
