"use client";

import { useEffect, useMemo, useState } from "react";
import type { MapGenerationType, WorldgenSettings, GeneratedWorldSnapshot } from "@civ/logic";
import { useGameStore } from "@/store/useGameStore";

export type PlaygroundLayer =
  | "terrain"
  | "elevation"
  | "moisture"
  | "temperature"
  | "tectonic"
  | "hydrology"
  | "ownership";

const MAP_SIZE_MIN = 16;
const MAP_SIZE_MAX = 80;
const MAP_SIZE_STEP = 4;

const LAYER_OPTIONS: { value: PlaygroundLayer; label: string }[] = [
  { value: "terrain", label: "Terrain" },
  { value: "elevation", label: "Elevation" },
  { value: "moisture", label: "Moisture" },
  { value: "temperature", label: "Temperature" },
  { value: "tectonic", label: "Tectonic" },
  { value: "hydrology", label: "Hydrology" },
  { value: "ownership", label: "Ownership" },
];

const TERRAIN_LABELS: Record<string, string> = {
  plains: "Plains",
  grassland: "Grassland",
  tundra: "Tundra",
  desert: "Desert",
  coast: "Coast",
  ocean: "Ocean",
  lake: "Lake",
  snow: "Snow",
};

const TERRAIN_ACCENTS: Record<string, string> = {
  plains: "text-amber-300",
  grassland: "text-emerald-300",
  tundra: "text-slate-300",
  desert: "text-yellow-200",
  coast: "text-sky-300",
  ocean: "text-blue-400",
  lake: "text-cyan-300",
  snow: "text-white",
};

function replaceWorldgenSearch(nextWorldgen: Required<WorldgenSettings>): void {
  const params = new URLSearchParams(window.location.search);
  params.set("mapType", nextWorldgen.mapType);
  params.set("seed", String(nextWorldgen.seed));
  params.set("riverDensity", String(nextWorldgen.riverDensity));
  params.set("mapSize", String(nextWorldgen.mapSize));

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

interface MapgenSidebarProps {
  snapshot: GeneratedWorldSnapshot;
  layer: PlaygroundLayer;
  onLayerChange: (v: PlaygroundLayer) => void;
  showCornerMarkers: boolean;
  onShowCornerMarkersChange: (v: boolean) => void;
  curvedHorizon: boolean;
  onCurvedHorizonChange: (v: boolean) => void;
  curvatureFactor: number;
  onCurvatureFactorChange: (v: number) => void;
  onResetCamera: () => void;
}

export function MapgenSidebar({
  snapshot,
  layer,
  onLayerChange,
  showCornerMarkers,
  onShowCornerMarkersChange,
  curvedHorizon,
  onCurvedHorizonChange,
  curvatureFactor,
  onCurvatureFactorChange,
  onResetCamera,
}: MapgenSidebarProps) {
  const worldgen = useGameStore((store) => store.worldgen);
  const resetGame = useGameStore((store) => store.resetGame);

  const [draftMapType, setDraftMapType] = useState<MapGenerationType>(worldgen.mapType);
  const [draftSeed, setDraftSeed] = useState(String(worldgen.seed));
  const [draftRiverDensity, setDraftRiverDensity] = useState(String(worldgen.riverDensity));
  const [draftWrapped, setDraftWrapped] = useState(worldgen.isWrapped);
  const [draftMapSize, setDraftMapSize] = useState(worldgen.mapSize);

  useEffect(() => {
    setDraftMapType(worldgen.mapType);
    setDraftSeed(String(worldgen.seed));
    setDraftRiverDensity(String(worldgen.riverDensity));
    setDraftWrapped(worldgen.isWrapped);
    setDraftMapSize(worldgen.mapSize);
  }, [worldgen.isWrapped, worldgen.mapType, worldgen.riverDensity, worldgen.seed, worldgen.mapSize]);

  const parsedSeed = Number(draftSeed);
  const parsedRiverDensity = Number(draftRiverDensity);
  const isSeedValid = Number.isInteger(parsedSeed) && Number.isFinite(parsedSeed) && parsedSeed > 0;
  const isRiverDensityValid = Number.isFinite(parsedRiverDensity) && parsedRiverDensity > 0;

  const nextWorldgen = useMemo<Required<WorldgenSettings> | null>(() => {
    if (!isSeedValid || !isRiverDensityValid) return null;

    return {
      mapType: draftMapType,
      seed: parsedSeed,
      riverDensity: parsedRiverDensity,
      isWrapped: draftWrapped,
      mapSize: draftMapSize,
    };
  }, [draftMapSize, draftMapType, draftWrapped, isRiverDensityValid, isSeedValid, parsedRiverDensity, parsedSeed]);

  const isDirty = nextWorldgen !== null && (
    nextWorldgen.mapType !== worldgen.mapType
    || nextWorldgen.seed !== worldgen.seed
    || nextWorldgen.riverDensity !== worldgen.riverDensity
    || nextWorldgen.isWrapped !== worldgen.isWrapped
    || nextWorldgen.mapSize !== worldgen.mapSize
  );

  const { summary } = snapshot;

  const mapStats = useMemo(() => {
    const total = summary.tileCount;
    const sorted = (Object.entries(summary.terrainCounts) as [string, number][])
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    return { total, sorted };
  }, [summary]);

  function randomizeSeed() {
    setDraftSeed(String(Math.floor(Math.random() * 999999) + 1));
  }

  return (
    <aside className="pointer-events-auto absolute right-4 top-4 bottom-4 z-20 flex w-80 flex-col gap-4 overflow-y-auto md:right-6 md:top-6 md:bottom-6">
      <section className="rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.35em] text-sky-200/80">
          Playground
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-cinzel)] text-2xl tracking-tight text-slate-50">
          World Studio
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Tweak settings and regenerate to explore the map generator.
        </p>
        <p className="mt-3 rounded-2xl border border-white/8 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.16em] text-slate-400">
          {worldgen.mapType} · {worldgen.mapSize}×{worldgen.mapSize} · seed {worldgen.seed} · {worldgen.isWrapped ? "wrap on" : "wrap off"}
        </p>
      </section>

      <section className="rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
          World Settings
        </p>

        <div className="mt-4 grid gap-3">
          <label className="grid gap-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Map Type</span>
            <select
              value={draftMapType}
              onChange={(e) => setDraftMapType(e.target.value as MapGenerationType)}
              className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
            >
              <option value="pangaea">Pangaea</option>
              <option value="continents">Continents</option>
            </select>
          </label>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Map Size</span>
              <span className="text-xs text-slate-300">{draftMapSize}×{draftMapSize}</span>
            </div>
            <input
              type="range"
              min={MAP_SIZE_MIN}
              max={MAP_SIZE_MAX}
              step={MAP_SIZE_STEP}
              value={draftMapSize}
              onChange={(e) => setDraftMapSize(Number(e.target.value))}
              className="w-full accent-sky-300"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>{MAP_SIZE_MIN}×{MAP_SIZE_MIN}</span>
              <span>{MAP_SIZE_MAX}×{MAP_SIZE_MAX}</span>
            </div>
          </div>

          <div className="grid gap-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Seed</span>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={draftSeed}
                onChange={(e) => setDraftSeed(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
              />
              <button
                type="button"
                onClick={randomizeSeed}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs uppercase tracking-[0.2em] text-slate-300 transition hover:border-sky-300/35 hover:text-white"
              >
                Rand
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">River Density</span>
              <span className="text-xs text-slate-300">{parsedRiverDensity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.1}
              value={draftRiverDensity}
              onChange={(e) => setDraftRiverDensity(e.target.value)}
              className="w-full accent-sky-300"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>Sparse</span>
              <span>Dense</span>
            </div>
          </div>

          <label className="grid gap-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Layer</span>
            <select
              value={layer}
              onChange={(e) => onLayerChange(e.target.value as PlaygroundLayer)}
              className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
            >
              {LAYER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
            <span>Wrap East-West</span>
            <input
              type="checkbox"
              checked={draftWrapped}
              onChange={(e) => setDraftWrapped(e.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
            />
          </label>

          <div className="grid gap-2 border-t border-white/8 pt-3">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Wrapped World</p>

            <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
              <span>Corner Markers</span>
              <input
                type="checkbox"
                checked={showCornerMarkers}
                onChange={(e) => onShowCornerMarkersChange(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
              />
            </label>

            <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
              <span>Curved Horizon</span>
              <input
                type="checkbox"
                checked={curvedHorizon}
                onChange={(e) => onCurvedHorizonChange(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
              />
            </label>

            {curvedHorizon && (
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Curvature</span>
                  <span className="text-xs text-slate-300">{curvatureFactor.toFixed(4)}</span>
                </div>
                <input
                  type="range"
                  min={0.0001}
                  max={0.01}
                  step={0.0001}
                  value={curvatureFactor}
                  onChange={(e) => onCurvatureFactorChange(Number(e.target.value))}
                  className="w-full accent-sky-300"
                />
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Subtle</span>
                  <span>Strong</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {(!isSeedValid || !isRiverDensityValid) && (
          <p className="mt-3 text-xs text-rose-300">
            Seed must be a positive integer. River density must be positive.
          </p>
        )}

        <button
          type="button"
          disabled={!nextWorldgen || !isDirty}
          onClick={() => {
            if (!nextWorldgen) return;
            resetGame(nextWorldgen);
            replaceWorldgenSearch(nextWorldgen);
          }}
          className="mt-4 w-full rounded-2xl bg-sky-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          Regenerate World
        </button>
      </section>

      <section className="rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Camera</p>
        <p className="mt-2 text-xs text-slate-500">
          Arrow keys pan · scroll wheel zooms · drag disabled
        </p>
        <button
          type="button"
          onClick={onResetCamera}
          className="mt-3 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200 transition hover:border-sky-300/35 hover:text-white"
        >
          Force Resync Camera
        </button>
      </section>

      {mapStats.total > 0 && (
        <section className="rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
              Map Stats
            </p>
            <p className="text-xs text-slate-400">
              {summary.tileCount.toLocaleString()} tiles
            </p>
          </div>

          <div className="mt-3 grid gap-1 font-mono text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Land</span>
              <span className="text-slate-200">{Math.round(summary.landRatio * 100)}% · {summary.landClusters} clusters</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Rivers</span>
              <span className="text-slate-200">{summary.riverEdges} edges · {summary.riverSources} src · avg {summary.averageRiverLength.toFixed(1)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Lakes / Cliffs</span>
              <span className="text-slate-200">{summary.lakeTiles} / {summary.cliffEdges}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Avg temp / moisture</span>
              <span className="text-slate-200">{summary.averageTemperature.toFixed(2)} / {summary.averageMoisture.toFixed(2)}</span>
            </div>
          </div>

          <div className="mt-4 grid gap-2">
            {mapStats.sorted.map(([terrain, count]) => {
              const pct = Math.round((count / mapStats.total) * 100);

              return (
                <div key={terrain}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-medium ${TERRAIN_ACCENTS[terrain] ?? "text-slate-300"}`}>
                      {TERRAIN_LABELS[terrain] ?? terrain}
                    </span>
                    <span className="text-xs text-slate-500">{pct}%</span>
                  </div>
                  <div className="mt-1 h-1 w-full rounded-full bg-white/8">
                    <div
                      className="h-1 rounded-full bg-white/25"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </aside>
  );
}
