"use client";

import { useMemo, useRef, useState } from "react";

export interface RatingPoint {
  date: string; // ISO
  rating: number;
  /** e.g. "+0.3 after match" */
  note?: string;
}

const W = 960;
const H = 280;
const PAD = { top: 16, right: 48, bottom: 30, left: 34 };
const LINE = "#16a34a"; // validated against the dark card surface

/**
 * Rating over time. One series: no legend; the last value is labelled at the
 * line's end. Hover (or tap) shows a crosshair + tooltip; a table view is below.
 */
export function RatingChart({ points }: { points: RatingPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const geo = useMemo(() => {
    const ratings = points.map((p) => p.rating);
    const lo = Math.max(1, Math.floor(Math.min(...ratings) - 0.5));
    const hi = Math.min(10, Math.ceil(Math.max(...ratings) + 0.5));
    const iw = W - PAD.left - PAD.right;
    const ih = H - PAD.top - PAD.bottom;
    // Evenly spaced by change (not by time) so bursts of changes stay readable.
    const x = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
    const y = (r: number) => PAD.top + ((hi - r) / (hi - lo || 1)) * ih;
    const ticks: number[] = [];
    const step = hi - lo > 5 ? 2 : 1;
    for (let t = lo; t <= hi; t += step) ticks.push(t);
    const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.rating).toFixed(1)}`).join(" ");
    return { x, y, ticks, path };
  }, [points]);

  function onMove(clientX: number) {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(geo.x(i) - sx) < Math.abs(geo.x(best) - sx)) best = i;
    setHover(best);
  }

  const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const last = points.length - 1;
  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label={`Rating history: from ${points[0].rating.toFixed(1)} to ${points[last].rating.toFixed(1)} over ${points.length - 1} changes`}
          onMouseMove={(e) => onMove(e.clientX)}
          onMouseLeave={() => setHover(null)}
          onTouchStart={(e) => onMove(e.touches[0].clientX)}
          onTouchMove={(e) => onMove(e.touches[0].clientX)}
        >
          {geo.ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke="#27272a" strokeWidth={1} />
              <text x={PAD.left - 8} y={geo.y(t)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="#71717a">
                {t}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={H - 8} fontSize={11} fill="#71717a">
            {fmt(points[0].date)}
          </text>
          {last > 0 && (
            <text x={W - PAD.right} y={H - 8} textAnchor="end" fontSize={11} fill="#71717a">
              {fmt(points[last].date)}
            </text>
          )}

          <path d={geo.path} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {/* end label: value at the end of the line, in text colour */}
          <circle cx={geo.x(last)} cy={geo.y(points[last].rating)} r={4} fill={LINE} stroke="#18181b" strokeWidth={2} />
          <text x={geo.x(last) + 8} y={geo.y(points[last].rating)} dominantBaseline="middle" fontSize={13} fontWeight={700} fill="#f4f4f5">
            {points[last].rating.toFixed(1)}
          </text>

          {hover !== null && hp && (
            <g pointerEvents="none">
              <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="#52525b" strokeWidth={1} />
              <circle cx={geo.x(hover)} cy={geo.y(hp.rating)} r={5} fill={LINE} stroke="#18181b" strokeWidth={2} />
            </g>
          )}
        </svg>

        {hover !== null && hp && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs shadow-lg"
            style={{ left: `${(geo.x(hover) / W) * 100}%` }}
          >
            <p className="font-bold text-zinc-100">{hp.rating.toFixed(1)}</p>
            <p className="text-zinc-400">{fmt(hp.date)}</p>
            {hp.note && <p className="text-zinc-300">{hp.note}</p>}
          </div>
        )}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-200">Show as table</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-zinc-500">
            <tr>
              <th className="py-1 font-medium">Date</th>
              <th className="py-1 font-medium">Rating</th>
              <th className="py-1 font-medium">Change</th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((p, i) => (
              <tr key={i} className="border-t border-zinc-800">
                <td className="py-1 text-zinc-400">{fmt(p.date)}</td>
                <td className="py-1 font-semibold tabular-nums">{p.rating.toFixed(1)}</td>
                <td className="py-1 text-zinc-400">{p.note ?? "Starting rating"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
