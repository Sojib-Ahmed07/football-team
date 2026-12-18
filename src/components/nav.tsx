"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Home, Link2, LogIn, LogOut, Shuffle, Trophy, Users } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { InstallButton } from "./pwa";

type NavLink = { href: string; label: string; icon: typeof Home; desktopOnly?: boolean; adminOnly?: boolean };

const allLinks: NavLink[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/players", label: "Players", icon: Users },
  { href: "/teams", label: "Make teams", icon: Shuffle, adminOnly: true },
  { href: "/matches", label: "Matches", icon: Trophy },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/rules", label: "Rules", icon: Link2, desktopOnly: true, adminOnly: true },
];

export function Nav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const links = allLinks.filter((l) => admin || !l.adminOnly);
  const mobileLinks = links.filter((l) => !l.desktopOnly);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const onLogin = pathname === "/login";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/80 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
            <span>Football Teams</span>
          </Link>
          {!onLogin && (
          <div className="flex items-center gap-1">
          <nav className="hidden gap-1 sm:flex">
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive(href) ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
          <InstallButton />
          {admin ? (
            <form action={logout}>
              <button
                className="grid h-9 w-9 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
                aria-label="Log out"
                title="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <Link
              href={pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname)}`}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-zinc-400 hover:bg-zinc-800 hover:text-white"
              title="Admin login"
            >
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}
          </div>
          )}
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      {!onLogin && (
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <div className={`grid ${mobileLinks.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
          {mobileLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${
                isActive(href) ? "text-pitch-400" : "text-zinc-500"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          ))}
        </div>
      </nav>
      )}
    </>
  );
}
