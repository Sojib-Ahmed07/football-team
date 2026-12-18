import type { Metadata } from "next";
import Link from "next/link";
import { TeamGenerator } from "@/components/teams/team-generator";
import { requireAdmin } from "@/lib/auth";
import { listLinks, listPlayers } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Make teams" };

export default async function TeamsPage() {
  await requireAdmin();
  const [players, links] = await Promise.all([listPlayers(), listLinks()]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold">Make teams</h1>
        <p className="text-sm text-zinc-400">Pick who&apos;s playing and get two balanced teams. Shuffle for a new, equally fair line-up.</p>
      </header>
      {players.length < 2 ? (
        <div className="card text-center text-zinc-400">
          You need at least 2 players.{" "}
          <Link href="/players" className="font-semibold text-pitch-400 underline">
            Add players
          </Link>
        </div>
      ) : (
        <TeamGenerator
          players={players.map((p) => ({ id: p.id, name: p.name, rating: p.rating, position: p.position, photoUrl: p.photoUrl }))}
          links={links.map((l) => ({ a: l.playerAId, b: l.playerBId, type: l.type }))}
        />
      )}
    </div>
  );
}
