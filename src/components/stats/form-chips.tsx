import type { Result } from "@/lib/stats";

const STYLE: Record<Result, { cls: string; label: string }> = {
  W: { cls: "bg-[#0aac23] text-white", label: "Win" },
  D: { cls: "bg-zinc-600 text-white", label: "Draw" },
  L: { cls: "bg-[#dc3c3d] text-white", label: "Loss" },
};

/** Last results, newest first. Letter + colour, never colour alone. */
export function FormChips({ form, size = "sm" }: { form: Result[]; size?: "sm" | "md" }) {
  if (!form.length) return <span className="text-xs text-zinc-500">–</span>;
  const box = size === "md" ? "h-7 w-7 text-xs" : "h-5 w-5 text-[10px]";
  return (
    <span className="inline-flex gap-1" aria-label={`Last ${form.length}: ${form.map((r) => STYLE[r].label).join(", ")} (newest first)`}>
      {form.map((r, i) => (
        <span key={i} title={STYLE[r].label} className={`grid ${box} place-items-center rounded font-bold ${STYLE[r].cls}`}>
          {r}
        </span>
      ))}
    </span>
  );
}

export function ResultChip({ result }: { result: Result }) {
  return <FormChips form={[result]} size="md" />;
}

export function streakText(streak: { result: Result; count: number } | null) {
  if (!streak) return null;
  const word = { W: "win", D: "draw", L: "loss" }[streak.result];
  return `${streak.count} ${word}${streak.count > 1 ? (word === "loss" ? "es" : "s") : ""} in a row`;
}
