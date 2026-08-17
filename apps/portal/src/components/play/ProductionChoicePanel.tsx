"use client";

import { useMemo, useState } from "react";
import {
  BUILDING_BLUEPRINTS,
  UNIT_BLUEPRINTS,
  type PackRuntimeContent,
  type QueueProductionCommand,
} from "@civ/logic";
import type { CitySnapshot } from "@/components/playHelpers";
import { useGameStore } from "@/store/useGameStore";

type ProductionKindFilter = "all" | "unit" | "building";

export interface ProductionChoice {
  readonly typeId: string;
  readonly kind: "unit" | "building";
  readonly name: string;
  readonly era: string;
  readonly cost: number;
  readonly detail: string;
}

const ERA_ORDER = [
  "ANCIENT",
  "CLASSICAL",
  "MEDIEVAL",
  "RENAISSANCE",
  "INDUSTRIAL",
  "MODERN",
  "ATOMIC",
  "INFORMATION",
  "FUTURE",
] as const;

function eraIndex(era: string): number {
  const index = ERA_ORDER.indexOf(era as (typeof ERA_ORDER)[number]);
  return index < 0 ? ERA_ORDER.length : index;
}

function formatCatalogName(typeId: string): string {
  return typeId
    .replace(/^(UNIT|BUILDING)_/, "")
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const UNIT_PRODUCTION_CHOICES: readonly ProductionChoice[] = Object.entries(UNIT_BLUEPRINTS).map(([typeId, blueprint]) => ({
  typeId,
  kind: "unit" as const,
  name: formatCatalogName(typeId),
  era: blueprint.era,
  cost: blueprint.cost_base,
  detail: `${blueprint.class.replaceAll("_", " ")} · ${blueprint.movement} movement`,
}));

const LEGACY_BUILDING_CHOICES: readonly ProductionChoice[] = Object.entries(BUILDING_BLUEPRINTS).map(([typeId, blueprint]) => ({
  typeId,
  kind: "building" as const,
  name: formatCatalogName(typeId),
  era: blueprint.era,
  cost: blueprint.cost_base,
  detail: `${formatCatalogName(blueprint.district)} · ${blueprint.maintenance_gold} maintenance`,
}));

export function buildProductionChoices(
  runtimeContent?: PackRuntimeContent,
): readonly ProductionChoice[] {
  const buildingChoices = runtimeContent
    ? Object.values(runtimeContent.buildings).map((building) => ({
        typeId: building.definitionId,
        kind: "building" as const,
        name: formatCatalogName(building.definitionId),
        era: "ANCIENT",
        cost: building.cost,
        detail: `${building.housing > 0 ? `+${building.housing} Housing · ` : ""}${building.yieldChanges.food > 0 ? `+${building.yieldChanges.food} Food` : "Pack-backed building"}`,
      }))
    : LEGACY_BUILDING_CHOICES;

  return [
    ...UNIT_PRODUCTION_CHOICES,
    ...buildingChoices,
  ].sort((left, right) =>
    eraIndex(left.era) - eraIndex(right.era)
    || left.kind.localeCompare(right.kind)
    || left.name.localeCompare(right.name),
  );
}

export const PRODUCTION_CHOICES = buildProductionChoices();

export interface ProductionChoicePanelProps {
  readonly city: CitySnapshot;
  readonly onClose: () => void;
}

export function ProductionChoicePanel({ city, onClose }: ProductionChoicePanelProps) {
  const runtimeContent = useGameStore((store) => store.state.runtimeContent);
  const dispatch = useGameStore((store) => store.dispatch);
  const canDispatch = useGameStore((store) => store.canDispatch);
  const [kindFilter, setKindFilter] = useState<ProductionKindFilter>("all");
  const [query, setQuery] = useState("");
  const productionChoices = useMemo(
    () => buildProductionChoices(runtimeContent),
    [runtimeContent],
  );

  const filteredChoices = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return productionChoices.filter((choice) => {
      if (kindFilter !== "all" && choice.kind !== kindFilter) return false;
      if (!normalizedQuery) return true;
      return `${choice.name} ${choice.typeId} ${choice.era} ${choice.detail}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [kindFilter, productionChoices, query]);

  return (
    <section
      data-testid="production-choice-panel"
      className="mt-4 rounded-[24px] border border-amber-200/15 bg-amber-100/[0.04] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-amber-200/70">
            Production Catalog
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Queue a unit or building in {city.name}.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/10 px-2 py-1 text-[9px] uppercase tracking-[0.15em] text-slate-400 transition hover:text-white"
        >
          Done
        </button>
      </div>

      <label className="mt-4 block">
        <span className="sr-only">Search production</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search units and buildings"
          className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-200/30"
        />
      </label>

      <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Production type">
        {(["all", "unit", "building"] as const).map((filter) => (
          <button
            type="button"
            key={filter}
            aria-pressed={kindFilter === filter}
            onClick={() => setKindFilter(filter)}
            className={`rounded-lg border px-2 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] transition ${
              kindFilter === filter
                ? "border-amber-200/30 bg-amber-200/10 text-amber-100"
                : "border-white/8 text-slate-500 hover:text-slate-300"
            }`}
          >
            {filter === "all" ? "All" : `${filter}s`}
          </button>
        ))}
      </div>

      <div className="mt-3 max-h-72 space-y-2 overscroll-contain overflow-y-auto pr-1">
        {filteredChoices.map((choice) => {
          const command: QueueProductionCommand = {
            type: "QUEUE_PRODUCTION",
            cityId: city.city_id,
            item: { type_id: choice.typeId, kind: choice.kind },
          };
          const validation = canDispatch(command);

          return (
            <article
              key={`${choice.kind}:${choice.typeId}`}
              className="flex items-center gap-3 rounded-xl border border-white/8 bg-slate-950/45 p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="truncate text-sm font-semibold text-white">{choice.name}</h4>
                  <span className="rounded-full border border-white/8 px-1.5 py-0.5 text-[8px] uppercase tracking-[0.12em] text-slate-500">
                    {choice.era}
                  </span>
                </div>
                <p className="mt-1 truncate text-[10px] text-slate-500">
                  {choice.cost} production · {choice.detail}
                </p>
              </div>
              <button
                type="button"
                disabled={!validation.valid}
                title={validation.valid ? undefined : validation.reason}
                onClick={() => dispatch(command)}
                className={`shrink-0 rounded-lg px-2.5 py-2 text-[9px] font-bold uppercase tracking-[0.13em] transition ${
                  validation.valid
                    ? "bg-amber-100 text-slate-950 hover:bg-white"
                    : "cursor-not-allowed border border-white/8 text-slate-600"
                }`}
              >
                {validation.valid ? `Queue ${choice.name}` : "Unavailable"}
              </button>
            </article>
          );
        })}

        {filteredChoices.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">
            No production choices match this filter.
          </p>
        ) : null}
      </div>
    </section>
  );
}
