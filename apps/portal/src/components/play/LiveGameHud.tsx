"use client";

import Link from "next/link";
import { CityDetailPanel } from "@/components/CityDetailPanel";
import { UnitActionToolbar } from "@/components/UnitActionToolbar";
import { Minimap } from "@/components/play/Minimap";
import { GameSessionPanel } from "@/components/play/GameSessionPanel";
import {
  computeCultureYield,
  computeScienceYield,
  formatUnitName,
  getSelectedUnit,
} from "@/components/playHelpers";
import { useGameStore } from "@/store/useGameStore";

export interface LiveGameHudProps {
  readonly engineConnected: boolean;
}

function formatTileLabel(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function LiveGameHud({ engineConnected }: LiveGameHudProps) {
  const state = useGameStore((store) => store.state);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const selectedHexId = useGameStore((store) => store.selectedHexId);
  const dispatch = useGameStore((store) => store.dispatch);
  const selectHex = useGameStore((store) => store.selectHex);
  const selectUnit = useGameStore((store) => store.selectUnit);

  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer) return null;

  const selectedUnit = getSelectedUnit(state.units, selectedUnitId);
  const selectedTile = selectedHexId ? state.map[selectedHexId] ?? null : null;
  const yieldSummary = [
    { label: "Gold", value: activePlayer.treasury.gold, color: "text-amber-200" },
    { label: "Science", value: computeScienceYield(state, activePlayer.player_id), color: "text-sky-200" },
    { label: "Culture", value: computeCultureYield(state, activePlayer.player_id), color: "text-fuchsia-200" },
    { label: "Faith", value: activePlayer.treasury.faith, color: "text-emerald-200" },
  ];

  return (
    <>
      <header
        data-play-ui="true"
        data-testid="live-game-hud"
        className="pointer-events-none fixed inset-x-0 top-0 z-40 p-3 md:p-4"
      >
        <div className="pointer-events-auto mx-auto flex max-w-[96rem] flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-slate-950/82 px-3 py-2 text-slate-50 shadow-2xl shadow-slate-950/55 backdrop-blur-xl md:gap-3 md:px-4">
          <Link
            href="/"
            className="rounded-xl border border-white/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-sky-300/40 hover:text-white"
          >
            Portal
          </Link>

          <div className="min-w-0 border-l border-white/10 pl-3">
            <p className="truncate text-xs font-semibold text-white" data-testid="active-player-name">
              {activePlayer.name}
            </p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">
              Turn <span data-testid="current-turn">{state.turn}</span> · {formatTileLabel(state.era)} Era
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-1.5 md:gap-2">
            {yieldSummary.map((entry) => (
              <div
                key={entry.label}
                className="rounded-xl border border-white/8 bg-white/[0.04] px-2.5 py-1.5"
              >
                <span className="text-[9px] uppercase tracking-[0.16em] text-slate-400">
                  {entry.label}
                </span>{" "}
                <span className={`text-xs font-semibold ${entry.color}`}>{entry.value}</span>
              </div>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span
              className={`hidden rounded-full border px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] sm:inline-flex ${
                engineConnected
                  ? "border-emerald-300/25 bg-emerald-300/10 text-emerald-200"
                  : "border-amber-300/25 bg-amber-300/10 text-amber-200"
              }`}
            >
              {engineConnected ? "Renderer Ready" : "Connecting"}
            </span>
            <Link
              href="/play/tech"
              className="rounded-xl border border-sky-300/20 bg-sky-300/8 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-sky-100 transition hover:bg-sky-300/15"
            >
              Technology
            </Link>
            <Link
              href="/play/civics"
              className="hidden rounded-xl border border-fuchsia-300/20 bg-fuchsia-300/8 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-fuchsia-100 transition hover:bg-fuchsia-300/15 sm:inline-flex"
            >
              Civics
            </Link>
            <GameSessionPanel />
            <button
              type="button"
              onClick={() => dispatch({ type: "END_TURN" })}
              className="rounded-xl bg-slate-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-950 transition hover:bg-white"
            >
              End Turn
            </button>
          </div>
        </div>
      </header>

      <aside
        data-play-ui="true"
        className="pointer-events-none fixed left-3 top-24 z-30 w-[min(20rem,calc(100vw-1.5rem))] md:left-4"
      >
        <div className="pointer-events-auto rounded-2xl border border-white/10 bg-slate-950/78 p-3 text-slate-50 shadow-xl shadow-slate-950/50 backdrop-blur-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] uppercase tracking-[0.2em] text-slate-400">
                {selectedUnit ? "Selected Unit" : selectedTile ? "Selected Tile" : "Command Selection"}
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-white" data-testid="selection-title">
                {selectedUnit
                  ? formatUnitName(selectedUnit.type_id)
                  : selectedTile
                    ? `${formatTileLabel(selectedTile.baseTerrain)} · ${formatTileLabel(selectedTile.relief ?? "flat")}`
                    : "Select a unit, city, or tile"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {selectedUnit
                  ? `${selectedUnit.current_health}/${selectedUnit.max_health} health · ${selectedUnit.movement_remaining}/${selectedUnit.max_movement} movement`
                  : selectedHexId ?? "Canvas picks drive live commands"}
              </p>
            </div>
            {selectedHexId || selectedUnitId ? (
              <button
                type="button"
                onClick={() => {
                  selectUnit(null);
                  selectHex(null);
                }}
                className="rounded-lg border border-white/10 px-2 py-1 text-[9px] uppercase tracking-[0.15em] text-slate-400 transition hover:text-white"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </aside>

      <div
        data-play-ui="true"
        className="pointer-events-auto fixed bottom-4 left-4 z-20 hidden rounded-xl border border-white/10 bg-slate-950/72 p-2 shadow-xl backdrop-blur-lg lg:block"
      >
        <Minimap />
      </div>

      <CityDetailPanel />
      <UnitActionToolbar />
    </>
  );
}
