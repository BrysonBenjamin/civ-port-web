"use client";

import { resolveTileRelief, type GeneratedWorldSnapshot, type Tile } from "@civ/logic";

function formatRatio(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatFloat(value: number): string {
  return value.toFixed(2);
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatScale(value: number): string {
  return `${value.toFixed(2)}x`;
}

function summarizeOwnedEdges(tile: Tile | null): string {
  if (!tile) return "none";
  return (
    Object.entries(tile.edges ?? {})
      .filter(([, edgeType]) => edgeType !== "flat")
      .map(([edge, edgeType]) => `${edge}:${edgeType}`)
      .join(", ")
  ) || "none";
}

function summarizeClimateGates(
  focusedDebug: GeneratedWorldSnapshot["debug"][string],
): string {
  return `tropics ${formatPercent(focusedDebug.tropicalBiomeBias)} · tropical bias ${formatScale(focusedDebug.tropicalRainforestBias)} · rain ${focusedDebug.rainforestClimateMatch ? "open" : "closed"} · woods ${focusedDebug.woodsClimateMatch ? "open" : "closed"}`;
}

interface PlayTileInspectorProps {
  focusedDebug: GeneratedWorldSnapshot["debug"][string] | null;
  focusedSpawnScore: number | null;
  focusedTile: Tile | null;
}

export function PlayTileInspector({ focusedDebug, focusedSpawnScore, focusedTile }: PlayTileInspectorProps) {
  const isExpanded = Boolean(focusedTile && focusedDebug);

  return (
    <div data-play-ui="true" className="pointer-events-none absolute bottom-4 left-4 z-20 md:bottom-6 md:left-6">
      <div
        className={`rounded-[24px] border border-white/10 bg-slate-950/82 text-slate-50 shadow-xl shadow-slate-950/50 backdrop-blur-xl transition-all duration-200 ${
          isExpanded ? "w-[min(24rem,calc(100vw-2rem))] p-4" : "px-4 py-3"
        }`}
      >
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-slate-400">
          <span>Tile Inspector</span>
          {!isExpanded && <span className="text-slate-500">Select a tile</span>}
        </div>

        {focusedTile && focusedDebug ? (
          <div className="mt-3 grid gap-1 font-mono text-xs leading-relaxed text-slate-200">
            <div>{focusedTile.hex_id} · {focusedTile.baseTerrain} · relief {resolveTileRelief(focusedTile)} · feature {focusedTile.feature}</div>
            <div>resource: {focusedTile.resource ?? "none"} · elevation {formatFloat(focusedDebug.elevation)}</div>
            <div>temperature {formatFloat(focusedDebug.temperature)} · moisture {formatFloat(focusedDebug.moisture)}</div>
            <div>climate gates: {summarizeClimateGates(focusedDebug)}</div>
            <div>height {formatFloat(focusedDebug.heightValue)} · mountain {formatFloat(focusedDebug.mountainSignal)}</div>
            <div>tectonic {formatFloat(focusedDebug.tectonicPressure)} · volcanic {formatFloat(focusedDebug.volcanicSignal)}</div>
            <div>river dist: {formatFloat(focusedDebug.riverDistanceToWater)} · source score {focusedDebug.riverSourceScore === null ? "none" : formatFloat(focusedDebug.riverSourceScore)}</div>
            <div>river path: {focusedDebug.riverPathLength === null ? "none" : focusedDebug.riverPathLength} · flow {focusedDebug.riverFlowProgress === null ? "none" : formatRatio(focusedDebug.riverFlowProgress)} · termination {focusedDebug.riverTermination ?? "none"}</div>
            <div>flow source: {focusedDebug.riverPathSourceHexId ?? "none"}</div>
            <div>spawn score: {focusedSpawnScore === null ? "blocked" : formatFloat(focusedSpawnScore)}</div>
            <div>owned edges: {summarizeOwnedEdges(focusedTile)}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
