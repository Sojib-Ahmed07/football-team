"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { applyMatchRatings, skipMatchRatings } from "@/app/actions/matches";
import { clampRating, suggestRatingChanges, type Intensity, type RatingMatchPlayer } from "@/lib/ratings";
import { RatingBadge } from "../badges";
import { Modal } from "../ui";

type Row = { playerId: string; delta: number; include: boolean };

export function RatingModal({
  open,
  onClose,
  matchId,
  players,
  scoreA,
  scoreB,
  names,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  matchId: string;
  players: RatingMatchPlayer[];
  scoreA: number;
  scoreB: number;
  names: { A: string; B: string };
  onDone: (message: string) => void;
}) {
  const [intensity, setIntensity] = useState<Intensity>("normal");
  const suggestions = useMemo(
    () => suggestRatingChanges(players, scoreA, scoreB, intensity),
    [players, scoreA, scoreB, intensity],
  );
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Reset the editable rows whenever the suggestions change (new intensity / reopened).
  useEffect(() => {
    if (!open) return;
    setRows(Object.fromEntries(suggestions.map((s) => [s.playerId, { playerId: s.playerId, delta: s.delta, include: true }])));
    setError(null);
  }, [suggestions, open]);

  const result =
    scoreA === scoreB ? "Draw" : `${scoreA > scoreB ? names.A : names.B} won ${Math.max(scoreA, scoreB)}–${Math.min(scoreA, scoreB)}`;

  function nudge(id: string, by: number) {
    setRows((r) => {
      const row = r[id];
      if (!row) return r;
      return { ...r, [id]: { ...row, delta: Math.round((row.delta + by) * 10) / 10, include: true } };
    });
  }

  function apply() {
    const changes = Object.values(rows)
      .filter((r) => r.include && r.delta !== 0)
      .map(({ playerId, delta }) => ({ playerId, delta }));
    start(async () => {
      const r = await applyMatchRatings({ matchId, changes });
      if (r.ok) onDone(r.message ?? "Ratings updated.");
      else setError(r.message ?? "Could not update ratings.");
    });
  }

  function skip() {
    start(async () => {
      const r = await skipMatchRatings(matchId);
      if (r.ok) onDone(r.message ?? "Skipped.");
      else setError(r.message ?? "Could not skip.");
    });
  }

  const included = Object.values(rows).filter((r) => r.include && r.delta !== 0).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Update ratings?"
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="btn-ghost" onClick={skip} disabled={pending}>
            Don&apos;t change ratings
          </button>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={onClose} disabled={pending}>
              Later
            </button>
            <button className="btn-primary" onClick={apply} disabled={pending}>
              {pending ? "Applying…" : `Apply ${included} change${included === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-300">
            <b>{result}.</b> Winners go up, losers go down. Edit any number or untick a player to leave them as they are.
          </p>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-950 p-1">
            {(["low", "normal", "high"] as Intensity[]).map((i) => (
              <button
                key={i}
                onClick={() => setIntensity(i)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize ${intensity === i ? "bg-zinc-700 text-white" : "text-zinc-400"}`}
              >
                {i}
              </button>
            ))}
          </div>
        </div>

        {(["A", "B"] as const).map((side) => (
          <div key={side} className="space-y-1.5">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <span className={`h-2.5 w-2.5 rounded-full ${side === "A" ? "bg-team-a" : "bg-team-b"}`} />
              {names[side]}
            </h3>
            {suggestions
              .filter((s) => s.team === side)
              .map((s) => {
                const row = rows[s.playerId];
                if (!row) return null;
                const next = clampRating(s.currentRating + row.delta);
                const shown = row.include ? next : s.currentRating;
                return (
                  <div
                    key={s.playerId}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${
                      row.include ? "border-zinc-800 bg-zinc-950/60" : "border-zinc-900 opacity-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={row.include}
                      onChange={(e) => setRows((r) => ({ ...r, [s.playerId]: { ...row, include: e.target.checked } }))}
                      className="h-4 w-4 accent-pitch-500"
                      aria-label={`Change ${s.name}'s rating`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{s.name}</p>
                      <p className="truncate text-[11px] text-zinc-500">{s.reasons.join(" · ")}</p>
                    </div>
                    <RatingBadge rating={s.currentRating} size="sm" />
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                    <RatingBadge rating={shown} size="sm" />
                    <div className="flex items-center gap-0.5">
                      <button
                        className="grid h-7 w-7 place-items-center rounded-lg border border-zinc-700 hover:bg-zinc-800"
                        onClick={() => nudge(s.playerId, -0.1)}
                        aria-label={`Lower ${s.name}`}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span
                        className={`w-11 text-center text-sm font-bold tabular-nums ${
                          !row.include || row.delta === 0 ? "text-zinc-500" : row.delta > 0 ? "text-pitch-400" : "text-red-400"
                        }`}
                      >
                        {row.delta > 0 ? "+" : ""}
                        {row.delta.toFixed(1)}
                      </span>
                      <button
                        className="grid h-7 w-7 place-items-center rounded-lg border border-zinc-700 hover:bg-zinc-800"
                        onClick={() => nudge(s.playerId, 0.1)}
                        aria-label={`Raise ${s.name}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        ))}
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
