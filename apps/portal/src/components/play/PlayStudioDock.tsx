"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useIsClient } from "@/lib/useIsClient";

const PLAY_DOCK_STATE_STORAGE_KEY = "civ.play.dock-state.v1";

interface PlayStudioDockProps {
  children: ReactNode;
  summaryChips: string[];
}

export function PlayStudioDock({ children, summaryChips }: PlayStudioDockProps) {
  const isClient = useIsClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Read the persisted dock state once we know we're on the client. This
  // runs as a render-time bailout (guarded so it only fires once) rather
  // than an effect, since `isClient` flips synchronously right after
  // hydration and this is a one-time sync from localStorage into state.
  if (isClient && !isHydrated) {
    setIsHydrated(true);
    setIsOpen(window.localStorage.getItem(PLAY_DOCK_STATE_STORAGE_KEY) === "open");
  }

  useEffect(() => {
    if (!isHydrated) return;
    window.localStorage.setItem(PLAY_DOCK_STATE_STORAGE_KEY, isOpen ? "open" : "closed");
  }, [isHydrated, isOpen]);

  return (
    <div data-play-ui="true" className="pointer-events-none absolute right-4 top-4 z-30 md:right-6 md:top-6">
      {isOpen ? (
        <aside className="pointer-events-auto flex h-[calc(100vh-2rem)] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[30px] border border-white/10 bg-slate-950/82 shadow-2xl shadow-slate-950/55 backdrop-blur-xl md:h-[calc(100vh-3rem)]">
          <div className="flex items-start justify-between gap-3 border-b border-white/8 px-4 py-4">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.3em] text-sky-200/70">Studio</p>
              <p className="mt-2 text-xs text-slate-400">
                Generate and explore procedural worlds.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {summaryChips.slice(0, 4).map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-white/8 bg-white/[0.04] px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-slate-400"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-expanded={isOpen}
              className="shrink-0 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[10px] uppercase tracking-[0.24em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
            >
              Hide
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            {children}
          </div>
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-expanded={false}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/78 px-4 py-3 text-[11px] uppercase tracking-[0.24em] text-slate-200 shadow-xl shadow-slate-950/45 backdrop-blur-xl transition hover:border-sky-300/35 hover:text-white"
        >
          Studio
          <span className="rounded-full border border-white/8 bg-white/[0.04] px-2 py-1 text-[10px] text-slate-400">
            Open
          </span>
        </button>
      )}
    </div>
  );
}
