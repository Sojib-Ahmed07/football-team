"use client";

import { useActionState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { addPlayerLink, removePlayerLink, type ActionState } from "@/app/actions/players";
import type { Player, PlayerLink } from "@/db/schema";

const initial: ActionState = { ok: false };

export function RulesManager({ players, links }: { players: Player[]; links: PlayerLink[] }) {
  const [state, action, pending] = useActionState(addPlayerLink, initial);
  const [removing, startRemove] = useTransition();
  const name = new Map(players.map((p) => [p.id, p.name]));
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <form action={action} className="card grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end">
        <div>
          <label className="label">Player</label>
          <select name="a" className="input" required defaultValue="">
            <option value="" disabled>
              Choose…
            </option>
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Rule</label>
          <select name="type" className="input" defaultValue="apart">
            <option value="apart">must be on different teams</option>
            <option value="together">must be on the same team</option>
          </select>
        </div>
        <div>
          <label className="label">Player</label>
          <select name="b" className="input" required defaultValue="">
            <option value="" disabled>
              Choose…
            </option>
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <button className="btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Add rule"}
        </button>
        {state.message && (
          <p className={`text-sm sm:col-span-4 ${state.ok ? "text-pitch-400" : "text-red-400"}`}>{state.message}</p>
        )}
      </form>

      {links.length === 0 ? (
        <p className="card text-center text-sm text-zinc-400">
          No rules yet. Use them for brothers who always argue, two keepers, or friends who came together.
        </p>
      ) : (
        <ul className="space-y-2">
          {links.map((l) => (
            <li key={l.id} className="card flex items-center gap-3 p-3">
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                  l.type === "apart" ? "bg-red-500/15 text-red-300" : "bg-pitch-500/15 text-pitch-400"
                }`}
              >
                {l.type === "apart" ? "APART" : "TOGETHER"}
              </span>
              <span className="flex-1 text-sm">
                <b>{name.get(l.playerAId) ?? "?"}</b> &amp; <b>{name.get(l.playerBId) ?? "?"}</b>
              </span>
              <button
                className="btn-ghost h-8 w-8 p-0"
                disabled={removing}
                onClick={() => startRemove(async () => void (await removePlayerLink(l.id)))}
                aria-label="Remove rule"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
