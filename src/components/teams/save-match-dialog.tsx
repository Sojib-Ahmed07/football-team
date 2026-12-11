"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { createMatch } from "@/app/actions/matches";
import { Modal, toLocalInput } from "../ui";

export function SaveMatchButton({
  teamA,
  teamB,
  names,
  disabled,
}: {
  teamA: string[];
  teamB: string[];
  names: { A: string; B: string };
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function openDialog() {
    setWhen(toLocalInput(new Date()));
    setError(null);
    setOpen(true);
  }

  function save() {
    start(async () => {
      const r = await createMatch({
        title,
        playedAt: when ? new Date(when) : undefined,
        teamAName: names.A,
        teamBName: names.B,
        teamA,
        teamB,
      });
      if (r.ok && r.id) {
        setOpen(false);
        router.push(`/matches/${r.id}`);
      } else setError(r.message ?? "Could not save.");
    });
  }

  return (
    <>
      <button className="btn-primary bg-white text-zinc-950 hover:bg-zinc-200" onClick={openDialog} disabled={disabled}>
        <Save className="h-4 w-4" /> Save match
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Save these teams"
        footer={
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={save} disabled={pending}>
              {pending ? "Saving…" : "Save match"}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            {names.A} ({teamA.length}) vs {names.B} ({teamB.length}). After the game, open the match to enter the score and update ratings.
          </p>
          <div>
            <label className="label" htmlFor="match-title">Title (optional)</label>
            <input id="match-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Friday night 5-a-side" />
          </div>
          <div>
            <label className="label" htmlFor="match-when">Date &amp; time</label>
            <input id="match-when" type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
