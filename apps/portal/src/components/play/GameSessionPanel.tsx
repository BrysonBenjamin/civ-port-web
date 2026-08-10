"use client";

import { useState } from "react";
import { useGameStore } from "@/store/useGameStore";

const BROWSER_SAVE_SLOT_KEY = "civ.play.save-slot.v1";

interface BrowserSaveSlot {
  readonly version: 1;
  readonly savedAt: string;
  readonly serialized: string;
}

function readBrowserSaveSlot(): BrowserSaveSlot | null {
  try {
    const raw = window.localStorage.getItem(BROWSER_SAVE_SLOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BrowserSaveSlot>;
    return parsed.version === 1
      && typeof parsed.savedAt === "string"
      && typeof parsed.serialized === "string"
      ? parsed as BrowserSaveSlot
      : null;
  } catch {
    return null;
  }
}

function formatSavedAt(savedAt: string): string {
  const parsed = new Date(savedAt);
  return Number.isNaN(parsed.getTime())
    ? "Unknown time"
    : parsed.toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

export function GameSessionPanel() {
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<BrowserSaveSlot | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const session = useGameStore((store) => store.session);
  const saveGame = useGameStore((store) => store.saveGame);
  const restoreGame = useGameStore((store) => store.restoreGame);

  const saveToBrowser = () => {
    try {
      const nextSlot: BrowserSaveSlot = {
        version: 1,
        savedAt: new Date().toISOString(),
        serialized: saveGame(),
      };
      window.localStorage.setItem(
        BROWSER_SAVE_SLOT_KEY,
        JSON.stringify(nextSlot),
      );
      setSlot(nextSlot);
      setStatus(`Saved turn ${session.state.turn}.`);
    } catch {
      setStatus("This game could not be saved in this browser.");
    }
  };

  const restoreFromBrowser = () => {
    const availableSlot = readBrowserSaveSlot() ?? slot;
    if (!availableSlot) {
      setStatus("No valid browser save is available.");
      return;
    }
    const result = restoreGame(availableSlot.serialized);
    setStatus(
      result.ok
        ? "Game loaded and verified."
        : "This save could not be loaded. It may be damaged or use a different rules version.",
    );
    if (result.ok) setSlot(availableSlot);
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="game-session-panel"
        onClick={() => {
          setOpen((current) => !current);
          setStatus(null);
          setSlot(readBrowserSaveSlot());
        }}
        className="rounded-xl border border-emerald-300/20 bg-emerald-300/8 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-emerald-100 transition hover:bg-emerald-300/15"
      >
        Session
      </button>

      {open ? (
        <section
          id="game-session-panel"
          aria-label="Game session"
          className="absolute right-0 top-full mt-3 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-white/10 bg-slate-950/95 p-4 text-slate-50 shadow-2xl shadow-slate-950/70 backdrop-blur-xl"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-emerald-200">
                Game save
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                Local browser slot
              </p>
            </div>
            <span className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-slate-400">
              {session.commands.length} actions
            </span>
          </div>

          <div className="mt-3 rounded-xl border border-white/8 bg-white/[0.035] p-3">
            <p className="text-xs text-slate-300">
              {slot ? `Saved ${formatSavedAt(slot.savedAt)}` : "No save in this browser"}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              Stored only in this browser
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={saveToBrowser}
              className="rounded-xl bg-emerald-300 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-950 transition hover:bg-emerald-200"
            >
              Save Game
            </button>
            <button
              type="button"
              onClick={restoreFromBrowser}
              disabled={!slot}
              className="rounded-xl border border-white/12 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-100 transition hover:border-white/25 hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Load Game
            </button>
          </div>

          <p aria-live="polite" className="mt-3 min-h-4 text-[10px] leading-relaxed text-slate-400">
            {status ?? "Loading rebuilds the exact same game from its complete turn history."}
          </p>
        </section>
      ) : null}
    </div>
  );
}
