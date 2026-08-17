"use client";

import { useMemo, useState } from "react";
import { useGameStore } from "@/store/useGameStore";
import type { MapGenerationType, WorldgenSettings } from "@civ/logic";
import {
  computeCultureYield,
  computeScienceYield,
  formatUnitName,
  getSelectedUnit,
} from "@/components/playHelpers";

export interface HUDProps {
  readonly engineConnected: boolean;
}

function replaceWorldgenSearch(nextWorldgen: Required<WorldgenSettings>): void {
  const params = new URLSearchParams(window.location.search);
  params.set("mapType", nextWorldgen.mapType);
  params.set("seed", String(nextWorldgen.seed));
  params.set("riverDensity", String(nextWorldgen.riverDensity));

  if (nextWorldgen.isWrapped) {
    params.set("wrapped", "1");
  } else {
    params.delete("wrapped");
  }

  const query = params.toString();
  window.history.replaceState(
    {},
    "",
    query ? `${window.location.pathname}?${query}` : window.location.pathname,
  );
}

function WorldSeedCard({
  worldgen,
  resetGame,
}: {
  worldgen: Required<WorldgenSettings>;
  resetGame: (settings?: WorldgenSettings) => void;
}) {
  const [draftMapType, setDraftMapType] = useState<MapGenerationType>(worldgen.mapType);
  const [draftSeed, setDraftSeed] = useState(String(worldgen.seed));
  const [draftRiverDensity, setDraftRiverDensity] = useState(String(worldgen.riverDensity));
  const [draftWrapped, setDraftWrapped] = useState(worldgen.isWrapped);

  // Reset the draft form whenever the source-of-truth worldgen changes
  // (e.g. a reset/apply elsewhere in the app). This is a render-time
  // "adjust state when a prop changes" bailout rather than an effect —
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const worldgenSignature = `${worldgen.mapType}|${worldgen.seed}|${worldgen.riverDensity}|${worldgen.isWrapped}`;
  const [prevWorldgenSignature, setPrevWorldgenSignature] = useState(worldgenSignature);
  if (worldgenSignature !== prevWorldgenSignature) {
    setPrevWorldgenSignature(worldgenSignature);
    setDraftMapType(worldgen.mapType);
    setDraftSeed(String(worldgen.seed));
    setDraftRiverDensity(String(worldgen.riverDensity));
    setDraftWrapped(worldgen.isWrapped);
  }

  const parsedSeed = Number(draftSeed);
  const parsedRiverDensity = Number(draftRiverDensity);
  const isSeedValid = Number.isInteger(parsedSeed) && Number.isFinite(parsedSeed) && parsedSeed > 0;
  const isRiverDensityValid = Number.isFinite(parsedRiverDensity) && parsedRiverDensity > 0;
  const nextWorldgen = useMemo<Required<WorldgenSettings> | null>(() => {
    if (!isSeedValid || !isRiverDensityValid) return null;

    return {
      ...worldgen,
      mapType: draftMapType,
      seed: parsedSeed,
      riverDensity: parsedRiverDensity,
      isWrapped: draftWrapped,
      mapSize: worldgen.mapSize,
    };
  }, [draftMapType, draftWrapped, isRiverDensityValid, isSeedValid, parsedRiverDensity, parsedSeed, worldgen]);
  const isDirty = nextWorldgen !== null && (
    nextWorldgen.mapType !== worldgen.mapType
    || nextWorldgen.seed !== worldgen.seed
    || nextWorldgen.riverDensity !== worldgen.riverDensity
    || nextWorldgen.isWrapped !== worldgen.isWrapped
  );

  return (
    <section className="pointer-events-auto rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
            World Seed
          </p>
          <h2 className="mt-2 text-xl font-semibold text-white">
            Wrapped World
          </h2>
        </div>
        <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
          {worldgen.isWrapped ? "Wrap On" : "Wrap Off"}
        </p>
      </div>

      <div className="mt-4 grid gap-3">
        <label className="grid gap-2 text-sm text-slate-300">
          <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Map Type</span>
          <select
            value={draftMapType}
            onChange={(event) => setDraftMapType(event.target.value as MapGenerationType)}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-slate-100 outline-none transition focus:border-sky-300/45"
          >
            <option value="pangaea">Pangaea</option>
            <option value="continents">Continents</option>
            <option value="small-continents">Small Continents</option>
            <option value="archipelago">Archipelago</option>
          </select>
        </label>

        <label className="grid gap-2 text-sm text-slate-300">
          <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Seed</span>
          <input
            type="number"
            min={1}
            step={1}
            value={draftSeed}
            onChange={(event) => setDraftSeed(event.target.value)}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-slate-100 outline-none transition focus:border-sky-300/45"
          />
        </label>

        <label className="grid gap-2 text-sm text-slate-300">
          <span className="text-xs uppercase tracking-[0.24em] text-slate-400">River Density</span>
          <input
            type="number"
            min={0.1}
            step={0.1}
            value={draftRiverDensity}
            onChange={(event) => setDraftRiverDensity(event.target.value)}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-slate-100 outline-none transition focus:border-sky-300/45"
          />
        </label>

        <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
          <span>Wrap East-West</span>
          <input
            type="checkbox"
            checked={draftWrapped}
            onChange={(event) => setDraftWrapped(event.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
          />
        </label>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          {isSeedValid && isRiverDensityValid ? "Apply to regenerate the current world." : "Seed must be a positive integer and river density must be positive."}
        </p>
        <button
          type="button"
          disabled={!nextWorldgen || !isDirty}
          onClick={() => {
            if (!nextWorldgen) return;
            resetGame(nextWorldgen);
            replaceWorldgenSearch(nextWorldgen);
          }}
          className="rounded-2xl bg-sky-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300"
        >
          Apply World
        </button>
      </div>
    </section>
  );
}

export function HUD({ engineConnected }: HUDProps) {
  const state = useGameStore((store) => store.state);
  const worldgen = useGameStore((store) => store.worldgen);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const selectedHexId = useGameStore((store) => store.selectedHexId);
  const dispatch = useGameStore((store) => store.dispatch);
  const selectUnit = useGameStore((store) => store.selectUnit);
  const selectHex = useGameStore((store) => store.selectHex);
  const resetGame = useGameStore((store) => store.resetGame);

  const activePlayer = state.players[state.activePlayerIndex];
  const selectedUnit = getSelectedUnit(state.units, selectedUnitId);
  const activePlayerUnits = state.units.filter(
    (unit) => unit.owner_id === activePlayer.player_id,
  );

  const gold = activePlayer.treasury.gold;
  const science = computeScienceYield(state, activePlayer.player_id);
  const culture = computeCultureYield(state, activePlayer.player_id);
  const faith = activePlayer.treasury.faith;

  const yieldCards = [
    { label: "Gold", value: gold, accent: "text-amber-200" },
    { label: "Science", value: science, accent: "text-sky-200" },
    { label: "Culture", value: culture, accent: "text-rose-200" },
    { label: "Faith", value: faith, accent: "text-emerald-200" },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.9fr)]">
        <section className="pointer-events-auto rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-sky-200/80">
                Command Table
              </p>
              <h1 className="mt-2 font-[family-name:var(--font-cinzel)] text-3xl tracking-tight text-slate-50">
                Turn {state.turn}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                {activePlayer.name} is leading the current round.
              </p>
              <p className="mt-2 text-xs uppercase tracking-[0.24em] text-slate-400">
                {worldgen.mapType} · seed {worldgen.seed} · rivers {worldgen.riverDensity.toFixed(2)} · {worldgen.isWrapped ? "wrap on" : "wrap off"}
              </p>
            </div>

            <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.3em] text-slate-300">
              {engineConnected ? "Engine Linked" : "Linking Engine"}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {yieldCards.map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3"
              >
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  {card.label}
                </p>
                <p className={`mt-2 text-2xl font-semibold ${card.accent}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="pointer-events-auto rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                Selected Unit
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-white">
                {selectedUnit ? formatUnitName(selectedUnit.type_id) : "No Unit Selected"}
              </h2>
            </div>
            <div className="text-right text-xs uppercase tracking-[0.22em] text-slate-400">
              <p>Hex</p>
              <p className="mt-2 text-sm tracking-[0.15em] text-slate-200">
                {selectedHexId ?? "None"}
              </p>
            </div>
          </div>

          {selectedUnit ? (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  Health
                </p>
                <p className="mt-2 text-2xl font-semibold text-rose-200">
                  {selectedUnit.current_health}/{selectedUnit.max_health}
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  Moves
                </p>
                <p className="mt-2 text-2xl font-semibold text-sky-200">
                  {selectedUnit.movement_remaining}/{selectedUnit.max_movement}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-white/12 bg-white/[0.03] px-4 py-5 text-sm text-slate-300">
              Click a unit tile in the engine or choose one from the roster below to inspect
              its current HP and movement.
            </p>
          )}
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.7fr)]">
        <section className="pointer-events-auto rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                Active Roster
              </p>
              <h2 className="mt-2 text-xl font-semibold text-white">
                Field Units
              </h2>
            </div>
            <p className="text-sm text-slate-300">
              {activePlayerUnits.length} deployable
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {activePlayerUnits.map((unit) => {
              const isSelected = unit.unit_id === selectedUnitId;

              return (
                <button
                  key={unit.unit_id}
                  type="button"
                  onClick={() => selectUnit(unit.unit_id)}
                  className={`rounded-2xl border px-4 py-3 text-left transition ${
                    isSelected
                      ? "border-sky-300/70 bg-sky-400/18 text-white"
                      : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-sky-300/35 hover:bg-sky-400/10"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                    {unit.unit_id}
                  </p>
                  <p className="mt-2 text-base font-semibold">
                    {formatUnitName(unit.type_id)}
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    {unit.position} · {unit.movement_remaining}/{unit.max_movement} moves
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid gap-4">
          <WorldSeedCard worldgen={worldgen} resetGame={resetGame} />

          <section className="pointer-events-auto rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
              Command Actions
            </p>
            <div className="mt-4 grid gap-3">
              <button
                type="button"
                onClick={() => dispatch({ type: "END_TURN" })}
                className="rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-white"
              >
                End Turn
              </button>
              <button
                type="button"
                onClick={() => resetGame(worldgen)}
                className="rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08]"
              >
                Reset Scenario
              </button>
              <button
                type="button"
                onClick={() => {
                  selectUnit(null);
                  selectHex(null);
                }}
                className="rounded-2xl border border-white/12 bg-transparent px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                Clear Selection
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
