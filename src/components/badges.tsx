import type { Position } from "@/lib/balancer";

const POSITION_STYLE: Record<Position, string> = {
  GK: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  DEF: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  MID: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  FWD: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export const POSITION_LABEL: Record<Position, string> = {
  GK: "Goalkeeper",
  DEF: "Defender",
  MID: "Midfielder",
  FWD: "Forward",
};

export function PositionBadge({ position }: { position: Position }) {
  return (
    <span className={`inline-flex w-10 justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${POSITION_STYLE[position]}`}>
      {position}
    </span>
  );
}

export function ratingColor(rating: number) {
  if (rating >= 8.5) return "bg-violet-500 text-white";
  if (rating >= 7) return "bg-pitch-500 text-zinc-950";
  if (rating >= 5.5) return "bg-lime-400 text-zinc-950";
  if (rating >= 4) return "bg-amber-400 text-zinc-950";
  return "bg-red-500 text-white";
}

export function RatingBadge({ rating, size = "md" }: { rating: number; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-6 w-9 text-xs", md: "h-8 w-11 text-sm", lg: "h-12 w-16 text-xl" };
  return (
    <span className={`inline-grid place-items-center rounded-lg font-extrabold tabular-nums ${sizes[size]} ${ratingColor(rating)}`}>
      {rating.toFixed(1)}
    </span>
  );
}
