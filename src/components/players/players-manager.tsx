"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, Minus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { deletePlayer, setPlayerArchived, setPlayerRating } from "@/app/actions/players";
import type { Player } from "@/db/schema";
import type { Position } from "@/lib/balancer";
import { Avatar } from "../avatar";
import { PositionBadge, RatingBadge } from "../badges";
import { BulkAdd } from "./bulk-add";
import { PlayerForm } from "./player-form";

type Sort = "rating" | "name" | "position";

export function PlayersManager({ players, photosEnabled }: { players: Player[]; photosEnabled: boolean }) {
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<Position | "ALL">("ALL");
  const [showArchived, setShowArchived] = useState(false);
  const [sort, setSort] = useState<Sort>("rating");
  const [editing, setEditing] = useState<string | null>(null);
  const [tab, setTab] = useState<"single" | "bulk">("single");
  const [message, setMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const [optimistic, applyOptimistic] = useOptimistic(
    players,
    (state, change: { id: string; rating?: number; archived?: boolean; removed?: boolean }) =>
      change.removed
        ? state.filter((p) => p.id !== change.id)
        : state.map((p) => (p.id === change.id ? { ...p, ...change } : p)),
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const order: Record<Position, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
    return optimistic
      .filter((p) => p.archived === showArchived)
      .filter((p) => position === "ALL" || p.position === position)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.nickname?.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name)
          : sort === "position"
            ? order[a.position] - order[b.position] || b.rating - a.rating
            : b.rating - a.rating || a.name.localeCompare(b.name),
      );
  }, [optimistic, query, position, showArchived, sort]);

  const activeCount = optimistic.filter((p) => !p.archived).length;
  const archivedCount = optimistic.length - activeCount;
  const avg = activeCount
    ? optimistic.filter((p) => !p.archived).reduce((s, p) => s + p.rating, 0) / activeCount
    : 0;

  function bump(p: Player, delta: number) {
    const rating = Math.min(10, Math.max(1, Math.round((p.rating + delta) * 10) / 10));
    if (rating === p.rating) return;
    startTransition(async () => {
      applyOptimistic({ id: p.id, rating });
      await setPlayerRating(p.id, rating);
    });
  }

  function toggleArchive(p: Player) {
    startTransition(async () => {
      applyOptimistic({ id: p.id, archived: !p.archived });
      const r = await setPlayerArchived(p.id, !p.archived);
      setMessage(r.message ?? null);
    });
  }

  function remove(p: Player) {
    if (!confirm(`Delete ${p.name} permanently? This can't be undone.`)) return;
    startTransition(async () => {
      const r = await deletePlayer(p.id);
      if (r.ok) applyOptimistic({ id: p.id, removed: true });
      setMessage(r.message ?? null);
    });
  }

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="mb-4 flex gap-2">
          <button className={tab === "single" ? "btn-primary" : "btn-ghost"} onClick={() => setTab("single")}>
            One player
          </button>
          <button className={tab === "bulk" ? "btn-primary" : "btn-ghost"} onClick={() => setTab("bulk")}>
            Paste a list
          </button>
        </div>
        {tab === "single" ? <PlayerForm photosEnabled={photosEnabled} /> : <BulkAdd />}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">
              {showArchived ? "Archived players" : "Squad"}{" "}
              <span className="text-zinc-500">({showArchived ? archivedCount : activeCount})</span>
            </h2>
            {!showArchived && activeCount > 0 && (
              <p className="text-sm text-zinc-400">Average rating {avg.toFixed(1)}</p>
            )}
          </div>
          <button className="btn-ghost" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? "Show active" : `Archived (${archivedCount})`}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search players"
              className="input pl-9"
            />
          </div>
          <select value={position} onChange={(e) => setPosition(e.target.value as Position | "ALL")} className="input w-auto">
            <option value="ALL">All positions</option>
            <option value="GK">Goalkeepers</option>
            <option value="DEF">Defenders</option>
            <option value="MID">Midfielders</option>
            <option value="FWD">Forwards</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input w-auto">
            <option value="rating">Sort: rating</option>
            <option value="name">Sort: name</option>
            <option value="position">Sort: position</option>
          </select>
        </div>

        {message && <p className="text-sm text-zinc-300">{message}</p>}

        {visible.length === 0 ? (
          <div className="card text-center text-sm text-zinc-400">
            {optimistic.length === 0 ? "No players yet. Add your first player above." : "No players match."}
          </div>
        ) : (
          <ul className="space-y-2">
            {visible.map((p) => (
              <li key={p.id} className="card p-3">
                {editing === p.id ? (
                  <PlayerForm player={p} onDone={() => setEditing(null)} photosEnabled={photosEnabled} />
                ) : (
                  <div className="flex items-center gap-3">
                    <Avatar name={p.name} photoUrl={p.photoUrl} size={40} />
                    <PositionBadge position={p.position} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        <Link href={`/players/${p.id}`} className="hover:text-pitch-400 hover:underline">
                          {p.name}
                        </Link>
                        {p.nickname && <span className="ml-2 text-sm font-normal text-zinc-500">“{p.nickname}”</span>}
                      </p>
                      {p.notes && <p className="truncate text-xs text-zinc-500">{p.notes}</p>}
                    </div>
                    {!p.archived && (
                      <div className="flex items-center gap-1">
                        <button className="btn-ghost h-8 w-8 p-0" onClick={() => bump(p, -0.5)} aria-label="Lower rating">
                          <Minus className="h-4 w-4" />
                        </button>
                        <RatingBadge rating={p.rating} />
                        <button className="btn-ghost h-8 w-8 p-0" onClick={() => bump(p, 0.5)} aria-label="Raise rating">
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      {!p.archived && (
                        <button className="btn-ghost h-8 w-8 p-0" onClick={() => setEditing(p.id)} aria-label="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        className="btn-ghost h-8 w-8 p-0"
                        onClick={() => toggleArchive(p)}
                        aria-label={p.archived ? "Restore" : "Archive"}
                        title={p.archived ? "Restore" : "Archive (hide but keep history)"}
                      >
                        {p.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                      </button>
                      {p.archived && (
                        <button className="btn-danger h-8 w-8 p-0" onClick={() => remove(p)} aria-label="Delete">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
