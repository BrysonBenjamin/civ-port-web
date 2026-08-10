"use client";

import { useState } from "react";
import { useGameStore } from "@/store/useGameStore";
import {
  computeCityYieldBreakdown,
  computeProductionTurnsRemaining,
  getSelectedCity,
  getSelectedUnit,
} from "@/components/playHelpers";
import { ProductionChoicePanel } from "@/components/play/ProductionChoicePanel";

export function CityDetailPanel() {
  const state = useGameStore((store) => store.state);
  const selectedHexId = useGameStore((store) => store.selectedHexId);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const selectHex = useGameStore((store) => store.selectHex);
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
      <div className="pointer-events-auto max-h-[calc(100vh-7rem)] overflow-y-auto rounded-[28px] border border-white/10 bg-slate-950/85 p-5 text-slate-50 shadow-2xl shadow-slate-950/70 backdrop-blur-xl">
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
            <div className="mt-5 grid grid-cols-2 gap-3">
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
                  Energy
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-200">
                  {yieldBreakdown.energy}/turn
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.22em] text-slate-400">
                  Credits
                </p>
                <p className="mt-2 text-2xl font-semibold text-rose-200">
                  {yieldBreakdown.credits}/turn
                </p>
              </div>
            </div>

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
                  ? `${currentProject.progress_points}/${currentProject.cost} production invested in the current ${currentProject.kind}.`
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
