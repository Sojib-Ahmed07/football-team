"use client";

import { useState } from "react";
import { RatingBadge } from "./badges";

export function RatingInput({ name = "rating", defaultValue = 5 }: { name?: string; defaultValue?: number }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={1}
        max={10}
        step={0.5}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-pitch-500"
        aria-label="Rating"
      />
      <input
        type="number"
        name={name}
        min={1}
        max={10}
        step={0.1}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        className="input w-20 text-center"
      />
      <RatingBadge rating={Number.isFinite(value) ? Math.min(10, Math.max(1, value)) : 5} />
    </div>
  );
}
