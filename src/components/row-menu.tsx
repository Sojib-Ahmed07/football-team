"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MoreVertical } from "lucide-react";

export interface RowMenuItem {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
  danger?: boolean;
  /** Keep the menu open after selecting (e.g. repeated +0.5 taps). */
  keepOpen?: boolean;
  disabled?: boolean;
}

/** "⋮" button with a small dropdown. Opens upwards when there's no room below. */
export function RowMenu({ items, label = "More actions" }: { items: RowMenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Flip upwards if the menu would go under the mobile tab bar / off screen.
  useLayoutEffect(() => {
    if (!open || !wrapRef.current || !menuRef.current) return;
    const btn = wrapRef.current.getBoundingClientRect();
    const h = menuRef.current.offsetHeight;
    setUp(btn.bottom + h + 80 > window.innerHeight && btn.top - h > 70);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="grid h-9 w-9 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreVertical className="h-5 w-5" />
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className={`absolute right-0 z-40 min-w-52 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 py-1 shadow-2xl ${
            up ? "bottom-full mb-1" : "top-full mt-1"
          }`}
        >
          {items.map(({ label: text, icon: Icon, onSelect, danger, keepOpen, disabled }) => (
            <button
              key={text}
              type="button"
              role="menuitem"
              disabled={disabled}
              onClick={() => {
                onSelect();
                if (!keepOpen) setOpen(false);
              }}
              className={`flex w-full items-center gap-3 whitespace-nowrap px-4 py-2.5 text-left text-sm hover:bg-zinc-800 disabled:opacity-40 ${
                danger ? "text-red-400" : "text-zinc-100"
              }`}
            >
              {Icon && <Icon className="h-4 w-4 shrink-0" />}
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
