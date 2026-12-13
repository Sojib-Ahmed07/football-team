import type { Metadata } from "next";
import Link from "next/link";
import { PlayersManager } from "@/components/players/players-manager";
import { cloudinaryEnabled } from "@/lib/cloudinary";
import { listPlayers } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Players" };

export default async function PlayersPage() {
  const players = await listPlayers({ includeArchived: true });
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold">Players</h1>
        <p className="text-sm text-zinc-400">Add your group and rate each player from 1 to 10. Use +/− (or the ⋮ menu on phones) to fine-tune after each game.{" "}
          <Link href="/rules" className="text-pitch-400 hover:underline">
            Pairing rules →
          </Link>
        </p>
      </header>
      <PlayersManager players={players} photosEnabled={cloudinaryEnabled()} />
    </div>
  );
}
