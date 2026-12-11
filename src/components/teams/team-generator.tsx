"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  RotateCcw,
  Search,
  Share2,
  Shuffle,
  Sparkles,
  Undo2,
} from "lucide-react";
import {
  balanceTeams,
  evaluateTeams,
  sortTeam,
  type BalancePlayer,
  type Evaluation,
  type PlayerLinkRule,
  type Strictness,
} from "@/lib/balancer";
import { Avatar } from "../avatar";
import { PositionBadge, RatingBadge } from "../badges";
import { SaveMatchButton } from "./save-match-dialog";

type Teams = { A: BalancePlayer[]; B: BalancePlayer[] };

const STORAGE_KEY = "football-team:selected";
const SETTINGS_KEY = "football-team:settings";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: ignore */
  }
}

export function TeamGenerator({ players, links }: { players: BalancePlayer[]; links: PlayerLinkRule[] }) {
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const [query, setQuery] = useState("");
  const [strictness, setStrictness] = useState<Strictness>("normal");
  const [balancePositions, setBalancePositions] = useState(true);
  const [names, setNames] = useState({ A: "Team A", B: "Team B" });

  const [teams, setTeams] = useState<Teams | null>(null);
  const [history, setHistory] = useState<Teams[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [meta, setMeta] = useState<{ poolSize: number; searched: number; exhaustive: boolean; warnings: string[] } | null>(null);
  const [edited, setEdited] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Restore last selection + settings (only players that still exist).
  useEffect(() => {
    const ids = load<string[]>(STORAGE_KEY, []);
    setSelected(new Set(ids.filter((id) => byId.has(id))));
    const s = load(SETTINGS_KEY, { strictness: "normal" as Strictness, balancePositions: true, names: { A: "Team A", B: "Team B" } });
    setStrictness(s.strictness);
    setBalancePositions(s.balancePositions);
    setNames(s.names);
    setHydrated(true);
  }, [byId]);

  useEffect(() => {
    if (hydrated) save(STORAGE_KEY, [...selected]);
  }, [selected, hydrated]);
  useEffect(() => {
    if (hydrated) save(SETTINGS_KEY, { strictness, balancePositions, names });
  }, [strictness, balancePositions, names, hydrated]);

  const selectedPlayers = useMemo(() => players.filter((p) => selected.has(p.id)), [players, selected]);
  const selectionKey = useMemo(() => [...selected].sort().join(","), [selected]);

  // A new selection means old "seen" splits no longer apply.
  useEffect(() => {
    setSeen([]);
  }, [selectionKey, strictness, balancePositions]);

  const visiblePlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? players.filter((p) => p.name.toLowerCase().includes(q)) : players;
  }, [players, query]);

  const evaluation: Evaluation | null = useMemo(
    () => (teams ? evaluateTeams(teams.A, teams.B, { links, balancePositions }) : null),
    [teams, links, balancePositions],
  );

  const teamsOutOfDate =
    teams !== null && [...teams.A, ...teams.B].map((p) => p.id).sort().join(",") !== selectionKey;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function generate() {
    setError(null);
    if (selectedPlayers.length < 2) {
      setError("Select at least 2 players.");
      return;
    }
    setBusy(true);
    // Let the button show "Balancing…" before the (sync) search runs.
    setTimeout(() => {
      try {
        const r = balanceTeams(selectedPlayers, {
          links,
          strictness,
          balancePositions,
          avoidKeys: seen,
        });
        if (teams) setHistory((h) => [...h.slice(-19), teams]);
        setTeams({ A: r.teamA, B: r.teamB });
        setSeen((s) => [...s, r.key]);
        setMeta({ poolSize: r.poolSize, searched: r.searched, exhaustive: r.exhaustive, warnings: r.warnings });
        setEdited(false);
        setPicked(null);
        requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not make teams.");
      } finally {
        setBusy(false);
      }
    }, 10);
  }

  function undo() {
    const prev = history.at(-1);
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setTeams(prev);
    setPicked(null);
    setEdited(false);
  }

  function changeTeams(next: Teams) {
    if (teams) setHistory((h) => [...h.slice(-19), teams]);
    setTeams({ A: sortTeam(next.A), B: sortTeam(next.B) });
    setEdited(true);
  }

  /** Tap one player, then a player on the other team, to swap them. */
  function tapPlayer(id: string) {
    if (!teams) return;
    if (!picked || picked === id) {
      setPicked(picked === id ? null : id);
      return;
    }
    const pickedInA = teams.A.some((p) => p.id === picked);
    const tappedInA = teams.A.some((p) => p.id === id);
    if (pickedInA === tappedInA) {
      setPicked(id);
      return;
    }
    const aId = pickedInA ? picked : id;
    const bId = pickedInA ? id : picked;
    const a = byId.get(aId)!;
    const b = byId.get(bId)!;
    changeTeams({
      A: teams.A.map((p) => (p.id === aId ? b : p)),
      B: teams.B.map((p) => (p.id === bId ? a : p)),
    });
    setPicked(null);
  }

  function movePlayer(id: string) {
    if (!teams) return;
    const inA = teams.A.some((p) => p.id === id);
    const p = byId.get(id)!;
    changeTeams(
      inA
        ? { A: teams.A.filter((x) => x.id !== id), B: [...teams.B, p] }
        : { A: [...teams.A, p], B: teams.B.filter((x) => x.id !== id) },
    );
    setPicked(null);
  }

  function swapSides() {
    if (!teams) return;
    setTeams({ A: teams.B, B: teams.A });
  }

  function shareText() {
    if (!teams || !evaluation) return "";
    const line = (p: BalancePlayer) => `• ${p.name} (${p.position})`;
    return [
      `⚽ ${names.A} vs ${names.B}`,
      "",
      `🔵 ${names.A}`,
      ...teams.A.map(line),
      "",
      `🟠 ${names.B}`,
      ...teams.B.map(line),
      "",
      `Balance: ${evaluation.fairness}% fair`,
    ].join("\n");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Couldn't copy. Select the text manually.");
    }
  }

  async function share() {
    const text = shareText();
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* user cancelled */
      }
    }
    await copy();
  }

  const gkSelected = selectedPlayers.filter((p) => p.position === "GK").length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* -------- Who's playing -------- */}
      <section className="card h-fit space-y-3 lg:sticky lg:top-20">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">
            Who&apos;s playing? <span className="text-pitch-400">{selected.size}</span>
            <span className="text-zinc-500">/{players.length}</span>
          </h2>
          <div className="flex gap-1">
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setSelected(new Set(players.map((p) => p.id)))}>
              All
            </button>
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setSelected(new Set())}>
              None
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find player" className="input pl-9" />
        </div>

        <ul className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">
          {visiblePlayers.map((p) => {
            const on = selected.has(p.id);
            return (
              <li key={p.id}>
                <button
                  onClick={() => toggle(p.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
                    on ? "border-pitch-600 bg-pitch-900/60" : "border-zinc-800 hover:bg-zinc-800/60"
                  }`}
                >
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-md border ${
                      on ? "border-pitch-500 bg-pitch-500 text-zinc-950" : "border-zinc-600"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                  <Avatar name={p.name} photoUrl={p.photoUrl} size={28} />
                  <PositionBadge position={p.position} />
                  <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
                  <RatingBadge rating={p.rating} size="sm" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="grid gap-3 border-t border-zinc-800 pt-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              className="input"
              value={names.A}
              onChange={(e) => setNames((n) => ({ ...n, A: e.target.value || "Team A" }))}
              aria-label="Team A name"
            />
            <input
              className="input"
              value={names.B}
              onChange={(e) => setNames((n) => ({ ...n, B: e.target.value || "Team B" }))}
              aria-label="Team B name"
            />
          </div>
          <div>
            <p className="label">Balance</p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-950 p-1">
              {(["strict", "normal", "relaxed"] as Strictness[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setStrictness(s)}
                  className={`rounded-lg py-1.5 text-xs font-semibold capitalize ${
                    strictness === s ? "bg-zinc-700 text-white" : "text-zinc-400"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Strict = closest possible teams. Relaxed = more variety when shuffling.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={balancePositions}
              onChange={(e) => setBalancePositions(e.target.checked)}
              className="h-4 w-4 accent-pitch-500"
            />
            Spread keepers &amp; positions evenly
          </label>
          {balancePositions && gkSelected > 2 && (
            <p className="text-xs text-amber-300">{gkSelected} keepers selected: extras will play outfield.</p>
          )}
          <button className="btn-primary py-3 text-base" onClick={generate} disabled={busy || selected.size < 2}>
            {teams ? <Shuffle className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            {busy ? "Balancing…" : teams && !teamsOutOfDate ? "Shuffle teams" : "Make teams"}
          </button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      </section>

      {/* -------- Result -------- */}
      <section ref={resultsRef} className="scroll-mt-20 space-y-4">
        {!teams || !evaluation ? (
          <div className="card grid min-h-64 place-items-center text-center text-zinc-400">
            <div>
              <Shuffle className="mx-auto mb-3 h-10 w-10 text-zinc-600" />
              <p>Select who&apos;s playing, then tap “Make teams”.</p>
              <p className="mt-1 text-sm text-zinc-500">Shuffle as many times as you like: every result is balanced.</p>
            </div>
          </div>
        ) : (
          <>
            {teamsOutOfDate && (
              <div className="rounded-xl border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-200">
                You changed who&apos;s playing. Tap “Make teams” to rebuild.
              </div>
            )}

            <BalanceMeter evaluation={evaluation} names={names} />

            <div className="grid gap-4 sm:grid-cols-2">
              <TeamCard
                side="A"
                name={names.A}
                team={teams.A}
                stats={evaluation.statsA}
                picked={picked}
                onTap={tapPlayer}
                onMove={movePlayer}
              />
              <TeamCard
                side="B"
                name={names.B}
                team={teams.B}
                stats={evaluation.statsB}
                picked={picked}
                onTap={tapPlayer}
                onMove={movePlayer}
              />
            </div>

            <p className="text-center text-xs text-zinc-500">
              Tap a player, then a player on the other team, to swap them. Use the arrow to move one player across.
            </p>

            <div className="flex flex-wrap justify-center gap-2">
              <SaveMatchButton
                teamA={teams.A.map((p) => p.id)}
                teamB={teams.B.map((p) => p.id)}
                names={names}
                disabled={teamsOutOfDate || teams.A.length === 0 || teams.B.length === 0}
              />
              <button className="btn-primary" onClick={generate} disabled={busy}>
                <Shuffle className="h-4 w-4" /> Shuffle
              </button>
              <button className="btn-ghost" onClick={undo} disabled={!history.length}>
                <Undo2 className="h-4 w-4" /> Undo
              </button>
              <button className="btn-ghost" onClick={swapSides}>
                <ArrowLeftRight className="h-4 w-4" /> Swap sides
              </button>
              <button className="btn-ghost" onClick={copy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
              </button>
              <button className="btn-ghost" onClick={share}>
                <Share2 className="h-4 w-4" /> Share
              </button>
              {edited && (
                <button className="btn-ghost" onClick={generate}>
                  <RotateCcw className="h-4 w-4" /> Re-balance
                </button>
              )}
            </div>

            {meta && (
              <div className="space-y-1 text-center text-xs text-zinc-500">
                {meta.warnings.map((w) => (
                  <p key={w} className="text-amber-300/90">
                    {w}
                  </p>
                ))}
                {evaluation.violations.length > 0 && edited && (
                  <p className="text-amber-300/90">This line-up breaks a keep-apart / keep-together rule.</p>
                )}
                <p>
                  Picked from {meta.poolSize.toLocaleString()} equally fair line-ups ({meta.searched.toLocaleString()}{" "}
                  checked{meta.exhaustive ? ", every possible split" : ""}). Shuffle #{seen.length}.
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function BalanceMeter({ evaluation, names }: { evaluation: Evaluation; names: { A: string; B: string } }) {
  const pa = Math.round(evaluation.winProbA * 100);
  const label =
    evaluation.fairness >= 90 ? "Very even" : evaluation.fairness >= 75 ? "Fair" : evaluation.fairness >= 55 ? "Slightly uneven" : "Uneven";
  const color =
    evaluation.fairness >= 90 ? "text-pitch-400" : evaluation.fairness >= 75 ? "text-lime-300" : evaluation.fairness >= 55 ? "text-amber-300" : "text-red-400";
  return (
    <div className="card space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="label">Balance</p>
          <p className={`text-2xl font-extrabold ${color}`}>
            {evaluation.fairness}% <span className="text-base font-semibold">{label}</span>
          </p>
        </div>
        <p className="text-right text-xs text-zinc-400">
          Rating gap
          <br />
          <span className="text-lg font-bold text-zinc-100">{Math.abs(evaluation.ratingDiff).toFixed(1)}</span>
        </p>
      </div>
      <div>
        <div className="flex h-3 overflow-hidden rounded-full bg-zinc-800">
          <div className="bg-team-a transition-all" style={{ width: `${pa}%` }} />
          <div className="bg-team-b transition-all" style={{ width: `${100 - pa}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-zinc-400">
          <span>
            {names.A} {pa}%
          </span>
          <span>win chance</span>
          <span>
            {100 - pa}% {names.B}
          </span>
        </div>
      </div>
    </div>
  );
}

function TeamCard({
  side,
  name,
  team,
  stats,
  picked,
  onTap,
  onMove,
}: {
  side: "A" | "B";
  name: string;
  team: BalancePlayer[];
  stats: Evaluation["statsA"];
  picked: string | null;
  onTap: (id: string) => void;
  onMove: (id: string) => void;
}) {
  const accent = side === "A" ? "border-team-a/60" : "border-team-b/60";
  const dot = side === "A" ? "bg-team-a" : "bg-team-b";
  return (
    <div className={`card border-t-4 ${accent} space-y-3`}>
      <div className="flex items-start justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold">
            <span className={`h-3 w-3 rounded-full ${dot}`} />
            {name}
          </h3>
          <p className="text-xs text-zinc-400">
            {stats.count} players · avg {stats.average.toFixed(1)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-extrabold tabular-nums">{stats.total.toFixed(1)}</p>
          <p className="text-[10px] uppercase tracking-wide text-zinc-500">total</p>
        </div>
      </div>
      <div className="flex gap-1.5 text-[10px] text-zinc-400">
        {(["GK", "DEF", "MID", "FWD"] as const).map((pos) => (
          <span key={pos} className="rounded-md bg-zinc-800 px-1.5 py-0.5">
            {pos} {stats.byPosition[pos]}
          </span>
        ))}
      </div>
      <ul className="space-y-1">
        {team.map((p) => (
          <li key={p.id} className="flex min-w-0 items-center gap-1">
            <button
              onClick={() => onTap(p.id)}
              className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                picked === p.id ? "border-white bg-zinc-700" : "border-transparent bg-zinc-950/60 hover:bg-zinc-800"
              }`}
            >
              <Avatar name={p.name} photoUrl={p.photoUrl} size={28} />
              <PositionBadge position={p.position} />
              <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
              <RatingBadge rating={p.rating} size="sm" />
            </button>
            <button
              onClick={() => onMove(p.id)}
              className="grid h-9 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-white"
              aria-label={`Move ${p.name} to the other team`}
              title="Move to other team"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

