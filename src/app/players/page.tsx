import type { Metadata } from "next";
import Link from "next/link";
import { PlayersManager } from "@/components/players/players-manager";
import { isAdmin } from "@/lib/auth";
import { cloudinaryEnabled } from "@/lib/cloudinary";
import { listPlayers } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Players" };

export default async function PlayersPage() {
  const admin = await isAdmin();
  const all = await listPlayers({ includeArchived: admin });
  // Visitors never receive archived players or the admin's private notes.
  const players = admin ? all : all.map((p) => ({ ...p, notes: null }));
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold">Players</h1>
        {admin ? (
          <p className="text-sm text-zinc-400">Add your group and rate each player from 1 to 10. Use +/− (or the ⋮ menu on phones) to fine-tune after each game.{" "}
            <Link href="/rules" className="text-pitch-400 hover:underline">
              Pairing rules →
            </Link>
          </p>
        ) : (
          <p className="text-sm text-zinc-400">The squad. Tap a player to see their profile and stats.</p>
        )}
      </header>
      <PlayersManager players={players} photosEnabled={cloudinaryEnabled()} admin={admin} />
    </div>
  );
}
