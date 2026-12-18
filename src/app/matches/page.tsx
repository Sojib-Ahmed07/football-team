import type { Metadata } from "next";
import Link from "next/link";
import { Shuffle } from "lucide-react";
import { MatchCard } from "@/components/matches/match-card";
import { isAdmin } from "@/lib/auth";
import { listMatches } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Matches" };

export default async function MatchesPage() {
  const [admin, all] = await Promise.all([isAdmin(), listMatches()]);
  const waiting = all.filter((m) => m.status === "planned");
  const played = all.filter((m) => m.status !== "planned");
  const completed = all.filter((m) => m.status === "completed");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Matches</h1>
          <p className="text-sm text-zinc-400">
            {completed.length} played{waiting.length ? ` · ${waiting.length} ${admin ? "waiting for a result" : "upcoming"}` : ""}
          </p>
        </div>
        {admin && (
          <Link href="/teams" className="btn-primary">
            <Shuffle className="h-4 w-4" /> New match
          </Link>
        )}
      </header>

      {all.length === 0 && (
        <div className="card text-center text-zinc-400">
          {admin ? (
            <>
              No matches yet. Make teams, then tap <b className="text-zinc-200">Save match</b>.
            </>
          ) : (
            "No matches yet."
          )}
        </div>
      )}

      {waiting.length > 0 && (
        <section className="space-y-2">
          <h2 className="label">{admin ? "Waiting for a result" : "Upcoming"}</h2>
          {waiting.map((m) => (
            <MatchCard key={m.id} match={m} admin={admin} />
          ))}
        </section>
      )}

      {played.length > 0 && (
        <section className="space-y-2">
          <h2 className="label">Results</h2>
          {played.map((m) => (
            <MatchCard key={m.id} match={m} admin={admin} />
          ))}
        </section>
      )}
    </div>
  );
}
