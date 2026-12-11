"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, ChevronLeft, RotateCcw, Star, Trash2, TrendingUp } from "lucide-react";
import {
  deleteMatch,
  revertMatchRatings,
  saveMatchResult,
  setMatchCancelled,
} from "@/app/actions/matches";
import type { Position } from "@/lib/balancer";
import type { RatingMatchPlayer } from "@/lib/ratings";
import { Avatar } from "../avatar";
import { PositionBadge, RatingBadge } from "../badges";
import { LocalDate } from "../local-date";
import { Stepper, toLocalInput } from "../ui";
import { RatingModal } from "./rating-modal";

export interface MatchDetailData {
  id: string;
  title: string | null;
  playedAt: string;
  status: "planned" | "completed" | "cancelled";
  scoreA: number | null;
  scoreB: number | null;
  teamAName: string;
  teamBName: string;
  notes: string | null;
  ratingsStatus: "pending" | "applied" | "skipped";
  ratingDiff: number | null;
  players: {
    playerId: string;
    name: string;
    photoUrl: string | null;
    team: "A" | "B";
    position: Position;
    ratingAtTime: number;
    currentRating: number;
    goals: number;
    assists: number;
    ownGoals: number;
    isMotm: boolean;
  }[];
  ratingChanges: { playerId: string; oldRating: number; newRating: number; reason: "match" | "manual" | "revert" }[];
}

type Stat = { goals: number; assists: number; ownGoals: number };

export function MatchDetail({ match }: { match: MatchDetailData }) {
  const router = useRouter();
  const [scoreA, setScoreA] = useState(match.scoreA ?? 0);
  const [scoreB, setScoreB] = useState(match.scoreB ?? 0);
  const [teamAName, setTeamAName] = useState(match.teamAName);
  const [teamBName, setTeamBName] = useState(match.teamBName);
  const [title, setTitle] = useState(match.title ?? "");
  // Filled in the browser so it uses the viewer's timezone, not the server's.
  const [when, setWhen] = useState("");
  useEffect(() => setWhen(toLocalInput(new Date(match.playedAt))), [match.playedAt]);
  const [notes, setNotes] = useState(match.notes ?? "");
  const [motm, setMotm] = useState<string | null>(match.players.find((p) => p.isMotm)?.playerId ?? null);
  const [stats, setStats] = useState<Record<string, Stat>>(() =>
    Object.fromEntries(match.players.map((p) => [p.playerId, { goals: p.goals, assists: p.assists, ownGoals: p.ownGoals }])),
  );
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [pending, start] = useTransition();

  const names = { A: teamAName, B: teamBName };
  const isDone = match.status === "completed";
  const cancelled = match.status === "cancelled";

  const setStat = (id: string, key: keyof Stat, v: number) => setStats((s) => ({ ...s, [id]: { ...s[id], [key]: v } }));

  // Goals implied by the player stats, to warn when they don't add up to the score.
  const implied = useMemo(() => {
    const sideOf = new Map(match.players.map((p) => [p.playerId, p.team]));
    let a = 0;
    let b = 0;
    for (const [id, s] of Object.entries(stats)) {
      if (sideOf.get(id) === "A") {
        a += s.goals;
        b += s.ownGoals;
      } else {
        b += s.goals;
        a += s.ownGoals;
      }
    }
    return { a, b, any: a + b > 0 };
  }, [stats, match.players]);

  const ratingPlayers: RatingMatchPlayer[] = useMemo(
    () =>
      match.players.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        team: p.team,
        currentRating: p.currentRating,
        ratingAtTime: p.ratingAtTime,
        goals: stats[p.playerId]?.goals ?? 0,
        assists: stats[p.playerId]?.assists ?? 0,
        ownGoals: stats[p.playerId]?.ownGoals ?? 0,
        isMotm: motm === p.playerId,
      })),
    // Recompute only from saved data + current form values.
    [match.players, stats, motm],
  );

  function saveResult() {
    setMessage(null);
    start(async () => {
      const r = await saveMatchResult({
        matchId: match.id,
        scoreA,
        scoreB,
        title,
        playedAt: when ? new Date(when) : undefined,
        teamAName,
        teamBName,
        notes,
        motmPlayerId: motm,
        players: Object.entries(stats).map(([playerId, s]) => ({ playerId, ...s })),
      });
      setMessage({ text: r.message ?? (r.ok ? "Saved." : "Could not save."), ok: r.ok });
      if (r.ok) {
        router.refresh();
        if (match.ratingsStatus !== "applied") setRatingOpen(true);
      }
    });
  }

  function revert() {
    if (!confirm("Undo the rating changes from this match?")) return;
    start(async () => {
      const r = await revertMatchRatings(match.id);
      setMessage({ text: r.message ?? "", ok: r.ok });
      router.refresh();
    });
  }

  function toggleCancel() {
    start(async () => {
      const r = await setMatchCancelled(match.id, !cancelled);
      setMessage({ text: r.message ?? "", ok: r.ok });
      router.refresh();
    });
  }

  function remove() {
    const applied = match.ratingsStatus === "applied";
    if (!confirm(applied ? "Delete this match and undo its rating changes?" : "Delete this match? This can't be undone.")) return;
    start(async () => {
      const r = await deleteMatch(match.id, applied);
      if (r.ok) router.push("/matches");
      else setMessage({ text: r.message ?? "", ok: false });
    });
  }

  const nameOf = new Map(match.players.map((p) => [p.playerId, p.name]));
  const order = new Map(
    match.players.map((p, i) => [p.playerId, (p.team === "A" ? 0 : 1000) + i]),
  );
  const appliedChanges = match.ratingChanges
    .filter((c) => c.reason === "match")
    .sort((a, b) => (order.get(a.playerId) ?? 0) - (order.get(b.playerId) ?? 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/matches" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white">
          <ChevronLeft className="h-4 w-4" /> All matches
        </Link>
        <span className="text-sm text-zinc-400"><LocalDate date={match.playedAt} /></span>
      </div>

      {cancelled && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-300">This match was cancelled.</div>
      )}

      {/* Scoreboard */}
      <section className="card space-y-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6">
          <div className="space-y-2 text-center">
            <input
              value={teamAName}
              onChange={(e) => setTeamAName(e.target.value)}
              className="input border-team-a/40 text-center font-bold"
              aria-label="Team A name"
            />
            <Stepper value={scoreA} onChange={setScoreA} label={`${teamAName} score`} size="lg" />
          </div>
          <span className="pt-10 text-2xl font-bold text-zinc-600">–</span>
          <div className="space-y-2 text-center">
            <input
              value={teamBName}
              onChange={(e) => setTeamBName(e.target.value)}
              className="input border-team-b/40 text-center font-bold"
              aria-label="Team B name"
            />
            <Stepper value={scoreB} onChange={setScoreB} label={`${teamBName} score`} size="lg" />
          </div>
        </div>
        {implied.any && (implied.a !== scoreA || implied.b !== scoreB) && (
          <p className="text-center text-xs text-amber-300">
            Player goals add up to {implied.a}–{implied.b}, but the score is {scoreA}–{scoreB}. That&apos;s fine if some scorers aren&apos;t recorded.
          </p>
        )}
      </section>

      {/* Players + stats */}
      <section className="grid gap-4 md:grid-cols-2">
        {(["A", "B"] as const).map((side) => (
          <div key={side} className={`card space-y-2 border-t-4 ${side === "A" ? "border-team-a/60" : "border-team-b/60"}`}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold">{names[side]}</h2>
              <span className="text-xs text-zinc-500">G · A · OG · ⭐</span>
            </div>
            {match.players
              .filter((p) => p.team === side)
              .map((p) => {
                const s = stats[p.playerId];
                return (
                  <div key={p.playerId} className="rounded-xl bg-zinc-950/60 p-2">
                    <div className="flex items-center gap-2">
                      <Avatar name={p.name} photoUrl={p.photoUrl} size={28} />
                      <PositionBadge position={p.position} />
                      <Link href={`/players/${p.playerId}`} className="flex-1 truncate text-sm font-medium hover:text-pitch-400">
                        {p.name}
                      </Link>
                      <RatingBadge rating={p.currentRating} size="sm" />
                      <button
                        onClick={() => setMotm(motm === p.playerId ? null : p.playerId)}
                        className={`grid h-7 w-7 place-items-center rounded-lg ${
                          motm === p.playerId ? "bg-yellow-400 text-zinc-950" : "text-zinc-600 hover:bg-zinc-800"
                        }`}
                        aria-label={`Man of the match: ${p.name}`}
                        aria-pressed={motm === p.playerId}
                      >
                        <Star className="h-4 w-4" fill={motm === p.playerId ? "currentColor" : "none"} />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1">
                        Goals <Stepper value={s.goals} onChange={(v) => setStat(p.playerId, "goals", v)} label={`${p.name} goals`} size="sm" />
                      </span>
                      <span className="flex items-center gap-1">
                        Assists <Stepper value={s.assists} onChange={(v) => setStat(p.playerId, "assists", v)} label={`${p.name} assists`} size="sm" />
                      </span>
                      <span className="flex items-center gap-1">
                        OG <Stepper value={s.ownGoals} onChange={(v) => setStat(p.playerId, "ownGoals", v)} label={`${p.name} own goals`} size="sm" />
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        ))}
      </section>

      {/* Details */}
      <section className="card grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="m-title">Title</label>
          <input id="m-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Friday night 5-a-side" />
        </div>
        <div>
          <label className="label" htmlFor="m-when">Date &amp; time</label>
          <input id="m-when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="m-notes">Notes</label>
          <textarea id="m-notes" rows={2} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Pitch 3, rained a lot…" />
        </div>
      </section>

      <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3 backdrop-blur sm:bottom-4">
        <button className="btn-primary px-6 py-3 text-base" onClick={saveResult} disabled={pending || cancelled}>
          {pending ? "Saving…" : isDone ? "Update result" : "Save result"}
        </button>
        {message && <p className={`text-sm ${message.ok ? "text-pitch-400" : "text-red-400"}`}>{message.text}</p>}
      </div>

      {/* Ratings */}
      {isDone && (
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold">
              <TrendingUp className="h-5 w-5 text-pitch-400" /> Ratings after this match
            </h2>
            {match.ratingsStatus === "applied" ? (
              <button className="btn-ghost" onClick={revert} disabled={pending}>
                <RotateCcw className="h-4 w-4" /> Undo rating changes
              </button>
            ) : (
              <button className="btn-primary" onClick={saveResult} disabled={pending}>
                Update ratings
              </button>
            )}
          </div>
          {match.ratingsStatus === "pending" && (
            <p className="text-sm text-amber-300">Ratings haven&apos;t been updated for this result yet.</p>
          )}
          {match.ratingsStatus === "skipped" && (
            <p className="text-sm text-zinc-400">You chose not to change ratings for this match.</p>
          )}
          {match.ratingsStatus === "applied" &&
            (appliedChanges.length ? (
              <ul className="grid gap-1">
                {appliedChanges.map((c) => {
                  const d = Math.round((c.newRating - c.oldRating) * 10) / 10;
                  return (
                    <li key={c.playerId} className="flex items-center gap-2 rounded-lg bg-zinc-950/60 px-3 py-1.5 text-sm">
                      <span className="flex-1 truncate">{nameOf.get(c.playerId) ?? "Player"}</span>
                      <span className="tabular-nums text-zinc-400">
                        {c.oldRating.toFixed(1)} → {c.newRating.toFixed(1)}
                      </span>
                      <span className={`w-10 text-right font-bold tabular-nums ${d >= 0 ? "text-pitch-400" : "text-red-400"}`}>
                        {d > 0 ? "+" : ""}
                        {d.toFixed(1)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-zinc-400">Applied with no changes.</p>
            ))}
        </section>
      )}

      {/* Danger zone */}
      <section className="flex flex-wrap justify-center gap-2 pt-2">
        <button className="btn-ghost" onClick={toggleCancel} disabled={pending}>
          <Ban className="h-4 w-4" /> {cancelled ? "Restore match" : "Cancel match"}
        </button>
        <button className="btn-danger" onClick={remove} disabled={pending}>
          <Trash2 className="h-4 w-4" /> Delete match
        </button>
      </section>

      <RatingModal
        open={ratingOpen}
        onClose={() => setRatingOpen(false)}
        matchId={match.id}
        players={ratingPlayers}
        scoreA={scoreA}
        scoreB={scoreB}
        names={names}
        onDone={(text) => {
          setRatingOpen(false);
          setMessage({ text, ok: true });
          router.refresh();
        }}
      />
    </div>
  );
}
