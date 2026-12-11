"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import type { Position } from "@/lib/balancer";
import type { Result } from "@/lib/stats";
import { Avatar } from "../avatar";
import { PositionBadge, RatingBadge } from "../badges";
import { FormChips } from "./form-chips";

export interface LeaderRow {
  id: string;
  name: string;
  photoUrl: string | null;
  position: Position;
  rating: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  pointsPerGame: number;
  goals: number;
  assists: number;
  motm: number;
  form: Result[];
}

type Key = "rating" | "played" | "winRate" | "pointsPerGame" | "goals" | "assists" | "motm";

const COLUMNS: { key: Key; label: string; title: string }[] = [
  { key: "rating", label: "Rtg", title: "Rating" },
  { key: "played", label: "P", title: "Played" },
  { key: "winRate", label: "Win %", title: "Win rate" },
  { key: "pointsPerGame", label: "PPG", title: "Points per game (win 3, draw 1)" },
  { key: "goals", label: "G", title: "Goals" },
  { key: "assists", label: "A", title: "Assists" },
  { key: "motm", label: "⭐", title: "Man of the match" },
];

export function Leaderboard({ rows }: { rows: LeaderRow[] }) {
  const [sort, setSort] = useState<Key>("pointsPerGame");
  const [minGames, setMinGames] = useState(rows.some((r) => r.played >= 3) ? 3 : 1);

  const shown = useMemo(
    () =>
      rows
        .filter((r) => (sort === "rating" ? true : r.played >= minGames))
        .sort((a, b) => b[sort] - a[sort] || b.played - a.played || a.name.localeCompare(b.name)),
    [rows, sort, minGames],
  );

  return (
    <div className="card space-y-3 p-0 sm:p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <h2 className="font-bold">Leaderboard</h2>
        <label className="flex items-center gap-2 text-xs text-zinc-400">
          Min. games
          <select value={minGames} onChange={(e) => setMinGames(Number(e.target.value))} className="input w-auto py-1 text-xs">
            {[0, 1, 3, 5, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-xs text-zinc-500">
              <th className="w-10 py-2 pl-4 font-medium">#</th>
              <th className="py-2 font-medium">Player</th>
              {COLUMNS.map((c) => (
                <th key={c.key} className="py-2 text-right font-medium" title={c.title}>
                  <button
                    onClick={() => setSort(c.key)}
                    className={`inline-flex items-center gap-0.5 rounded px-1 hover:text-zinc-200 ${sort === c.key ? "text-pitch-400" : ""}`}
                    aria-label={`Sort by ${c.title}`}
                  >
                    {c.label}
                    {sort === c.key && <ArrowDown className="h-3 w-3" />}
                  </button>
                </th>
              ))}
              <th className="py-2 pl-3 pr-4 font-medium">Form</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/40">
                <td className="py-2 pl-4 text-zinc-500 tabular-nums">{i + 1}</td>
                <td className="py-2">
                  <Link href={`/players/${r.id}`} className="flex items-center gap-2 hover:text-pitch-400">
                    <Avatar name={r.name} photoUrl={r.photoUrl} size={28} />
                    <span className="truncate font-medium">{r.name}</span>
                    <PositionBadge position={r.position} />
                  </Link>
                </td>
                <td className="py-2 text-right">
                  <RatingBadge rating={r.rating} size="sm" />
                </td>
                <td className="py-2 text-right tabular-nums">{r.played}</td>
                <td className="py-2 text-right tabular-nums">{r.played ? `${Math.round(r.winRate * 100)}%` : "–"}</td>
                <td className="py-2 text-right tabular-nums">{r.played ? r.pointsPerGame.toFixed(2) : "–"}</td>
                <td className="py-2 text-right tabular-nums">{r.goals}</td>
                <td className="py-2 text-right tabular-nums">{r.assists}</td>
                <td className="py-2 text-right tabular-nums">{r.motm}</td>
                <td className="py-2 pl-3 pr-4">
                  <FormChips form={r.form} />
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length + 3} className="py-6 text-center text-zinc-500">
                  Nobody has played {minGames}+ games yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
