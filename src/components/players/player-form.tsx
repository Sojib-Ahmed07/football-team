"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPlayer, updatePlayer, type ActionState } from "@/app/actions/players";
import type { Player } from "@/db/schema";
import { POSITION_LABEL } from "../badges";
import { RatingInput } from "../rating-input";
import { PhotoInput } from "./photo-input";

const initial: ActionState = { ok: false };

export function PlayerForm({
  player,
  onDone,
  photosEnabled = false,
}: {
  player?: Player;
  onDone?: () => void;
  photosEnabled?: boolean;
}) {
  const [state, action, pending] = useActionState(player ? updatePlayer : createPlayer, initial);
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(player?.name ?? "");
  // Bumped after adding a player so the photo picker starts empty again.
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (!state.ok) return;
    if (!player) {
      formRef.current?.reset();
      setName("");
      setFormKey((k) => k + 1);
      formRef.current?.querySelector<HTMLInputElement>("input[name=name]")?.focus();
    }
    onDone?.();
  }, [state, player, onDone]);

  const err = (f: string) => state.fieldErrors?.[f]?.[0];

  return (
    <form ref={formRef} action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {player && <input type="hidden" name="id" value={player.id} />}
      <div className="sm:col-span-2">
        <PhotoInput
          key={formKey}
          name={name}
          initialUrl={player?.photoUrl}
          initialPublicId={player?.photoPublicId}
          enabled={photosEnabled}
        />
      </div>
      <div>
        <label className="label" htmlFor={`name-${player?.id ?? "new"}`}>Name</label>
        <input
          id={`name-${player?.id ?? "new"}`}
          name="name"
          defaultValue={player?.name}
          onChange={(e) => setName(e.target.value)}
          className="input"
          placeholder="e.g. Rakib"
          required
          autoComplete="off"
        />
        {err("name") && <p className="mt-1 text-xs text-red-400">{err("name")}</p>}
      </div>
      <div>
        <label className="label" htmlFor={`nick-${player?.id ?? "new"}`}>Nickname (optional)</label>
        <input
          id={`nick-${player?.id ?? "new"}`}
          name="nickname"
          defaultValue={player?.nickname ?? ""}
          className="input"
          placeholder="e.g. The Wall"
          autoComplete="off"
        />
      </div>
      <div>
        <label className="label">Position</label>
        <select name="position" defaultValue={player?.position ?? "MID"} className="input">
          {(Object.keys(POSITION_LABEL) as (keyof typeof POSITION_LABEL)[]).map((p) => (
            <option key={p} value={p}>
              {POSITION_LABEL[p]} ({p})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Rating (1 – 10)</label>
        <RatingInput key={player?.id ?? "new"} defaultValue={player?.rating ?? 5} />
        {err("rating") && <p className="mt-1 text-xs text-red-400">{err("rating")}</p>}
      </div>
      <div className="sm:col-span-2">
        <label className="label">Notes (optional)</label>
        <input name="notes" defaultValue={player?.notes ?? ""} className="input" placeholder="Left foot, prefers defence…" />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Saving…" : player ? "Save changes" : "Add player"}
        </button>
        {player && onDone && (
          <button type="button" className="btn-ghost" onClick={onDone}>
            Cancel
          </button>
        )}
        {state.message && (
          <p className={`text-sm ${state.ok ? "text-pitch-400" : "text-red-400"}`}>{state.message}</p>
        )}
      </div>
    </form>
  );
}
