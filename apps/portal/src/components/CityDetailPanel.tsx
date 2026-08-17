"use client";

import { useState } from "react";
import { useGameStore } from "@/store/useGameStore";
import {
  computeCityYieldBreakdown,
  computeProductionTurnsRemaining,
  computeWorkedTileYieldBreakdown,
  getSelectedCity,
  getSelectedUnit,
} from "@/components/playHelpers";
import { ProductionChoicePanel } from "@/components/play/ProductionChoicePanel";

export function CityDetailPanel() {
  const state = useGameStore((store) => store.state);
  const selectedHexId = useGameStore((store) => store.selectedHexId);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const selectHex = useGameStore((store) => store.selectHex);
  const dispatch = useGameStore((store) => store.dispatch);
  const canDispatch = useGameStore((store) => store.canDispatch);
  const [isChoosingProduction, setIsChoosingProduction] = useState(false);

  const selectedCity = getSelectedCity(state, selectedHexId);
  const selectedUnit = getSelectedUnit(state.units, selectedUnitId);
  const yieldBreakdown = selectedCity
    ? computeCityYieldBreakdown(state, selectedCity)
    : null;
  const turnsRemaining = selectedCity
    ? computeProductionTurnsRemaining(state, selectedCity)
    : null;
  const currentProject = selectedCity?.production_queue[0] ?? null;
  const workedTileIds = selectedCity?.workedTileIds ?? [];
  const activePlayer = state.players[state.activePlayerIndex];
  const canManageProduction = Boolean(
    selectedCity && activePlayer && selectedCity.owner_id === activePlayer.player_id,
  );

  return (
    <aside
      className={`pointer-events-none absolute right-4 top-24 z-30 w-[min(26rem,calc(100vw-2rem))] transition-all duration-300 md:right-6 ${
        selectedCity
          ? "translate-x-0 opacity-100"
          : "translate-x-[calc(100%+2rem)] opacity-0"
      }`}
    >
      <div className="pointer-events-auto max-h-[calc(100vh-7rem)] overscroll-contain overflow-y-auto rounded-[28px] border border-white/10 bg-slate-950/85 p-5 text-slate-50 shadow-2xl shadow-slate-950/70 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-amber-200/80">
              City Overview
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-cinzel)] text-3xl tracking-tight text-white">
              {selectedCity?.name ?? "No City Selected"}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {selectedCity
                ? `Population ${selectedCity.population} · Housing ${selectedCity.housing}`
                : "Click a city tile to inspect production and yields."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsChoosingProduction(false);
              selectHex(selectedUnit?.position ?? null);
            }}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.24em] text-slate-300 transition hover:border-white/20 hover:text-white"
          >
            Close
          </button>
        </div>

        {selectedCity && yieldBreakdown ? (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Food
                </p>
                <p className="mt-2 text-2xl font-semibold text-lime-200">
                  {yieldBreakdown.food}/turn
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Production
                </p>
                <p className="mt-2 text-2xl font-semibold text-amber-200">
                  {yieldBreakdown.production}/turn
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Science
                </p>
                <p className="mt-2 text-2xl font-semibold text-sky-200">
                  {yieldBreakdown.science}/turn
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Gold
                </p>
                <p className="mt-2 text-2xl font-semibold text-amber-200">
                  {yieldBreakdown.gold}/turn
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Culture
                </p>
                <p className="mt-2 text-2xl font-semibold text-fuchsia-200">
                  {yieldBreakdown.culture}/turn
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Faith
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-200">
                  {yieldBreakdown.faith}/turn
                </p>
              </div>
            </div>

            <section className="mt-5 rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                    Worked Tiles
                  </p>
                  <p className="mt-2 text-sm text-slate-300">
                    The city center is worked for free. Assign up to {selectedCity.population} additional {selectedCity.population === 1 ? "citizen" : "citizens"}.
                  </p>
                </div>
                <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs font-semibold text-white">
                  {workedTileIds.length}/{selectedCity.population}
                </span>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {selectedCity.territory
                  .filter((hexId) => hexId !== selectedCity.position)
                  .map((hexId) => {
                    const tile = state.map[hexId];
                    if (!tile) return null;
                    const effectiveYields = computeWorkedTileYieldBreakdown(
                      state,
                      selectedCity,
                      hexId,
                    );
                    const isWorked = workedTileIds.includes(hexId);
                    const nextWorkedTileIds = isWorked
                      ? workedTileIds.filter((workedHexId) => workedHexId !== hexId)
                      : [...workedTileIds, hexId];
                    const command = {
                      type: "SET_WORKED_TILES" as const,
                      cityId: selectedCity.city_id,
                      workedTileIds: nextWorkedTileIds,
                    };
                    const validation = canDispatch(command);

                    return (
                      <button
                        key={hexId}
                        type="button"
                        disabled={!canManageProduction || !validation.valid}
                        title={validation.valid ? undefined : validation.reason}
                        onClick={() => dispatch(command)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          isWorked
                            ? "border-lime-300/35 bg-lime-300/10 text-lime-100"
                            : "border-white/8 bg-slate-950/35 text-slate-300 hover:border-white/20"
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        <span className="block text-xs font-semibold">{hexId} · {tile.baseTerrain}</span>
                        <span className="mt-1 block text-[10px] text-slate-400">
                          {effectiveYields.food}F · {effectiveYields.production}P · {effectiveYields.gold}G · {effectiveYields.science}S · {effectiveYields.culture}C · {effectiveYields.faith}Faith
                        </span>
                      </button>
                    );
                  })}
              </div>
            </section>

            <section className="mt-5 rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                    Current Production
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-white">
                    {currentProject?.type_id ?? "Idle"}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                    Turns Left
                  </p>
                  <p className="mt-2 text-xl font-semibold text-amber-100">
                    {turnsRemaining ?? "—"}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-sm text-slate-300">
                {currentProject
                  ? `${currentProject.progress_points}/${currentProject.cost} production invested in the current ${currentProject.kind}${(selectedCity.productionOverflow ?? 0) > 0 ? `, with ${selectedCity.productionOverflow} overflow ready` : ""}.`
                  : "No item is currently in the city's production queue."}
              </p>

              {selectedCity.production_queue.length > 1 ? (
                <ol className="mt-3 space-y-1.5 border-t border-white/8 pt-3">
                  {selectedCity.production_queue.slice(1).map((item, index) => (
                    <li
                      key={`${item.kind}:${item.type_id}`}
                      className="flex items-center justify-between gap-3 text-xs text-slate-400"
                    >
                      <span className="truncate">{index + 2}. {item.type_id}</span>
                      <span>{item.cost} production</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {canManageProduction ? (
                <button
                  type="button"
                  onClick={() => setIsChoosingProduction((isOpen) => !isOpen)}
                  className="mt-4 w-full rounded-xl border border-amber-200/20 bg-amber-200/8 px-3 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-100 transition hover:bg-amber-200/15"
                >
                  {isChoosingProduction ? "Hide Production Choices" : "Choose Production"}
                </button>
              ) : (
                <p className="mt-4 text-xs text-slate-500">
                  Production can only be managed for the active player&apos;s cities.
                </p>
              )}
            </section>

            {isChoosingProduction && canManageProduction ? (
              <ProductionChoicePanel
                city={selectedCity}
                onClose={() => setIsChoosingProduction(false)}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </aside>
  );
}
