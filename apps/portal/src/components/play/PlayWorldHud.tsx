"use client";

import type { GeneratedWorldSnapshot, WorldgenSettings } from "@civ/logic";
import type { PlaygroundLayer } from "@/components/MapgenSidebar";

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
          <div>tropics {summary.tropicalLandTiles} · rainforest {summary.tropicalRainforestTiles}</div>
          <div>hill woods {summary.hillWoodsTiles} · hill rainforest {summary.hillRainforestTiles}</div>
          <div>sources {summary.riverSources} · avg len {formatFloat(summary.averageRiverLength)}</div>
          <div>curvature {curvedHorizon ? `on · ${curvatureFactor.toFixed(4)}` : "off"}</div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-slate-400">
          <span className="rounded-full border border-white/8 bg-slate-950/60 px-3 py-1">
            spawn {snapshot.spawnRecommendations.slice(0, 3).map((candidate) => candidate.hexId).join(" · ")}
          </span>
        </div>
      </div>
    </div>
  );
}
