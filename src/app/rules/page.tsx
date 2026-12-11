import type { Metadata } from "next";
import { RulesManager } from "@/components/rules-manager";
import { listLinks, listPlayers } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rules" };

export default async function RulesPage() {
  const [players, links] = await Promise.all([listPlayers(), listLinks()]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold">Pairing rules</h1>
        <p className="text-sm text-zinc-400">Keep two players apart or together. The team maker follows these whenever it can.</p>
      </header>
      <RulesManager players={players} links={links} />
    </div>
  );
}
