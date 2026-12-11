"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registers the service worker (production only). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}

/** "Install" button for Android / desktop Chrome & Edge (they fire beforeinstallprompt). */
export function InstallButton() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    const onInstalled = () => setEvt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  if (!evt) return null;
  return (
    <button
      className="flex h-9 items-center gap-1.5 rounded-lg bg-pitch-500/15 px-2.5 text-xs font-semibold text-pitch-400 hover:bg-pitch-500/25"
      onClick={async () => {
        await evt.prompt();
        await evt.userChoice;
        setEvt(null);
      }}
    >
      <Download className="h-4 w-4" /> Install app
    </button>
  );
}

/** iPhone/iPad Safari has no install prompt, so show how to add it to the home screen. */
export function IosInstallTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      setShow(ios && !standalone && localStorage.getItem("football-team:ios-tip") !== "hidden");
    } catch {
      /* ignore */
    }
  }, []);
  if (!show) return null;
  return (
    <div className="card flex items-start gap-3 border-pitch-700/60">
      <Share className="mt-0.5 h-5 w-5 shrink-0 text-pitch-400" />
      <p className="flex-1 text-sm text-zinc-300">
        Install this app: tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.
      </p>
      <button
        aria-label="Hide tip"
        className="text-zinc-500 hover:text-white"
        onClick={() => {
          setShow(false);
          try {
            localStorage.setItem("football-team:ios-tip", "hidden");
          } catch {
            /* ignore */
          }
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
