"use client";

import { useState } from "react";
import type { GeneratedWorldSnapshot, WorldgenSettings } from "@civ/logic";
import type { PlaygroundLayer } from "@/components/MapgenSidebar";

type LayerSwatch = { color: string; label: string };

const LAYER_SWATCHES: Record<PlaygroundLayer, LayerSwatch[]> = {
  terrain: [],
  elevation: [
    { color: "#142285", label: "Deep ocean" },
    { color: "#3380d0", label: "Shallow water" },
    { color: "#598f52", label: "Lowland" },
    { color: "#b8b838", label: "Mid elevation" },
    { color: "#d07a1e", label: "Highlands" },
    { color: "#eaeaea", label: "Peaks" },
  ],
  moisture: [
    { color: "#d25919", label: "Arid" },
    { color: "#d0b82e", label: "Dry" },
    { color: "#6bb847", label: "Semi-wet" },
    { color: "#2e8c33", label: "Wet" },
    { color: "#14601e", label: "Saturated" },
  ],
  temperature: [
    { color: "#e0eefa", label: "Frigid" },
    { color: "#72ace0", label: "Cold" },
    { color: "#47a647", label: "Temperate" },
    { color: "#d0c02e", label: "Warm" },
    { color: "#d92e19", label: "Hot" },
  ],
  tectonic: [
    { color: "#1a338c", label: "Stable crust" },
    { color: "#1e7f9e", label: "Low pressure" },
    { color: "#479e47", label: "Medium" },
    { color: "#d0851a", label: "High pressure" },
    { color: "#d01e14", label: "Extreme uplift" },
  ],
  hydrology: [
    { color: "#00e0e0", label: "River source" },
    { color: "#2e7be0", label: "Upper flow" },
    { color: "#338ed6", label: "Midstream" },
    { color: "#4ad67a", label: "Downstream" },
    { color: "#1f9f4a", label: "Confluence" },
    { color: "#9e38d0", label: "Outlet" },
    { color: "#1abdd0", label: "Lake/water sink" },
    { color: "#5a9e6b", label: "Near water" },
    { color: "#6b614f", label: "Dry upland" },
  ],
  ownership: [
    { color: "#c7b88c", label: "Land" },
    { color: "#3872bf", label: "Water" },
    { color: "#9e9e9e", label: "Mountains" },
  ],
};

function formatRatio(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatFloat(value: number): string {
  return value.toFixed(2);
}

interface PlayWorldHudProps {
  curvedHorizon: boolean;
  curvatureFactor: number;
  layer: PlaygroundLayer;
  snapshot: GeneratedWorldSnapshot;
  summary: GeneratedWorldSnapshot["summary"];
  worldgen: Required<WorldgenSettings>;
}

export function PlayWorldHud({
  curvedHorizon,
  curvatureFactor,
  layer,
  snapshot,
  summary,
  worldgen,
}: PlayWorldHudProps) {
  const [legendOpen, setLegendOpen] = useState(false);

  return (
    <div data-play-ui="true" className="pointer-events-none absolute left-4 top-16 z-20 flex w-[min(30rem,calc(100vw-6rem))] flex-col gap-3 md:left-6 md:top-20">
      <div className="pointer-events-auto rounded-[24px] border border-white/10 bg-slate-950/72 p-4 text-slate-50 shadow-xl shadow-slate-950/45 backdrop-blur-xl">
        <div className="flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.18em] text-slate-300">
          <span className="rounded-full border border-white/8 bg-white/[0.05] px-3 py-1">{worldgen.mapType}</span>
          <span className="rounded-full border border-white/8 bg-white/[0.05] px-3 py-1">{snapshot.width}×{snapshot.height}</span>
          <span className="rounded-full border border-white/8 bg-white/[0.05] px-3 py-1">Seed {worldgen.seed}</span>
          <span className="rounded-full border border-white/8 bg-white/[0.05] px-3 py-1">Layer {layer}</span>
          <span className="rounded-full border border-white/8 bg-white/[0.05] px-3 py-1">{worldgen.isWrapped ? "Wrap On" : "Wrap Off"}</span>
        </div>

        <div className="mt-3 grid gap-1 font-mono text-xs leading-relaxed text-slate-300 md:grid-cols-2">
          <div>land {formatRatio(summary.landRatio)} · clusters {summary.landClusters}</div>
          <div>rivers {summary.riverEdges} · lakes {summary.lakeTiles} · cliffs {summary.cliffEdges}</div>
          <div>center land {formatRatio(summary.centerLandRatio)} · edge water {formatRatio(summary.edgeWaterRatio)}</div>
          <div>avg temp {formatFloat(summary.averageTemperature)} · moisture {formatFloat(summary.averageMoisture)}</div>
          <div>sources {summary.riverSources} · avg len {formatFloat(summary.averageRiverLength)}</div>
          <div>curvature {curvedHorizon ? `on · ${curvatureFactor.toFixed(4)}` : "off"}</div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-slate-400">
          <span className="rounded-full border border-white/8 bg-slate-950/60 px-3 py-1">
            spawn {snapshot.spawnRecommendations.slice(0, 3).map((candidate) => candidate.hexId).join(" · ")}
          </span>
          {layer !== "terrain" && (
            <button
              type="button"
              onClick={() => setLegendOpen((value) => !value)}
              className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 transition hover:border-sky-300/35 hover:text-white"
            >
              {legendOpen ? "Hide Legend" : "Show Legend"}
            </button>
          )}
        </div>
      </div>

      {layer !== "terrain" && legendOpen && (
        <div className="pointer-events-auto rounded-[22px] border border-white/10 bg-slate-950/76 p-3 shadow-xl shadow-slate-950/40 backdrop-blur-xl">
          <div className="grid gap-2 sm:grid-cols-2">
            {LAYER_SWATCHES[layer].map((swatch) => (
              <div key={swatch.label} className="flex items-center gap-2 text-xs text-slate-300">
                <span
                  className="inline-block h-3 w-3 shrink-0 rounded-sm border border-white/15"
                  style={{ background: swatch.color }}
                />
                <span>{swatch.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
