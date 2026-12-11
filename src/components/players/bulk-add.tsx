"use client";

import { useActionState, useEffect, useRef } from "react";
import { bulkAddPlayers, type ActionState } from "@/app/actions/players";

const initial: ActionState = { ok: false };

export function BulkAdd() {
  const [state, action, pending] = useActionState(bulkAddPlayers, initial);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="space-y-3">
      <p className="text-sm text-zinc-400">
        One player per line. Rating and position are optional, e.g. <code className="text-zinc-200">Rakib 8 FWD</code>,{" "}
        <code className="text-zinc-200">Sami, 6.5, GK</code> or just <code className="text-zinc-200">Tanvir</code>.
      </p>
      <textarea name="bulk" rows={6} className="input font-mono" placeholder={"Rakib 8 FWD\nSami 6.5 GK\nTanvir"} />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-zinc-400">
          Default rating
          <input name="defaultRating" type="number" min={1} max={10} step={0.5} defaultValue={5} className="input w-20" />
        </label>
        <button className="btn-primary" disabled={pending}>
          {pending ? "Adding…" : "Add all"}
        </button>
        {state.message && <p className={`text-sm ${state.ok ? "text-pitch-400" : "text-red-400"}`}>{state.message}</p>}
      </div>
    </form>
  );
}
