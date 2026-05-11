"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WorldgenSettings, GeneratedWorldSnapshot, WorldgenDebugTile, Tile } from "@civ/logic";
import { generateWorldSnapshot } from "@civ/logic";
import type { EngineToPortalMessage, InitMapEvent } from "@civ/protocol";
import { MapgenSidebar, type PlaygroundLayer } from "@/components/MapgenSidebar";
import { WebGPUGate } from "@/components/WebGPUGate";
import { useGameStore } from "@/store/useGameStore";

const DEFAULT_ENGINE_URL = process.env.NEXT_PUBLIC_ENGINE_URL ?? "http://localhost:5173";
const DevGameStateInspector = process.env.NODE_ENV === "development"
  ? dynamic(
      () => import("@/components/dev/GameStateInspector").then((mod) => mod.GameStateInspector),
      { ssr: false },
    )
  : null;

function buildProductionEngineUrl(engineUrl: string): string {
  return `${engineUrl}${engineUrl.includes("?") ? "&" : "?"}env=production`;
}

function getTargetOrigin(engineUrl: string): string {
  try {
    return new URL(engineUrl, window.location.origin).origin;
  } catch {
    return "*";
  }
}

function isHexClickedMessage(message: unknown): message is Extract<EngineToPortalMessage, { type: "HEX_CLICKED" }> {
  if (!message || typeof message !== "object") return false;
  const candidate = message as { type?: unknown; coord?: { q?: unknown; r?: unknown } };
  return (
    candidate.type === "HEX_CLICKED"
    && typeof candidate.coord?.q === "number"
    && typeof candidate.coord?.r === "number"
  );
}

function parseWorldgenSettingsFromSearch(search: string): WorldgenSettings | null {
  const params = new URLSearchParams(search);
  const seedParam = params.get("seed");
  const mapTypeParam = params.get("mapType");
  const wrappedParam = params.get("wrapped");
  const riverDensityParam = params.get("riverDensity");
  const mapSizeParam = params.get("mapSize");
  const seed = seedParam === null ? undefined : Number(seedParam);
  const riverDensity = riverDensityParam === null ? undefined : Number(riverDensityParam);
  const mapSizeParsed = mapSizeParam === null ? undefined : Number(mapSizeParam);
  const mapSize = mapSizeParsed !== undefined && Number.isInteger(mapSizeParsed) && mapSizeParsed >= 16 && mapSizeParsed <= 80
    ? mapSizeParsed
    : undefined;
  const mapType = mapTypeParam === "pangaea" || mapTypeParam === "continents"
    ? mapTypeParam
    : undefined;
  const isWrapped = wrappedParam === "1"
    ? true
    : wrappedParam === null
      ? undefined
      : false;

  if (seedParam !== null && (!Number.isInteger(seed) || !Number.isFinite(seed))) {
    return mapType ? { mapType } : null;
  }

  if (
    riverDensityParam !== null
    && (typeof riverDensity !== "number" || !Number.isFinite(riverDensity) || riverDensity <= 0)
  ) {
    return {
      ...(mapType ? { mapType } : {}),
      ...(seed !== undefined ? { seed } : {}),
    };
  }

  if (seed === undefined && mapType === undefined && isWrapped === undefined && riverDensity === undefined && mapSize === undefined) {
    return null;
  }

  return {
    ...(mapType ? { mapType } : {}),
    ...(seed !== undefined ? { seed } : {}),
    ...(isWrapped !== undefined ? { isWrapped } : {}),
    ...(riverDensity !== undefined ? { riverDensity } : {}),
    ...(mapSize !== undefined ? { mapSize } : {}),
  };
}

// --- Per-tile overlay color for debug layers ---

type RGBA = [number, number, number, number];
const OVERLAY_ALPHA = 0.74;

function getTileOverlayColor(tile: Tile, debug: WorldgenDebugTile, layer: PlaygroundLayer): RGBA {
  const isWater = tile.baseTerrain === "ocean" || tile.baseTerrain === "coast" || tile.baseTerrain === "lake";

  if (layer === "elevation") {
    if (debug.heightValue < 0.36) return [0.08, 0.15, 0.52, OVERLAY_ALPHA];
    if (debug.heightValue < 0.43) return [0.20, 0.50, 0.82, OVERLAY_ALPHA];
    if (debug.elevation < 0.30)   return [0.35, 0.65, 0.32, OVERLAY_ALPHA];
    if (debug.elevation < 0.56)   return [0.72, 0.72, 0.22, OVERLAY_ALPHA];
    if (debug.elevation < 0.75)   return [0.82, 0.48, 0.12, OVERLAY_ALPHA];
    return [0.92, 0.92, 0.92, OVERLAY_ALPHA];
  }

  if (layer === "moisture") {
    if (isWater) return [0.20, 0.45, 0.78, 0.45];
    if (debug.moisture < 0.24) return [0.82, 0.35, 0.10, OVERLAY_ALPHA];
    if (debug.moisture < 0.44) return [0.82, 0.72, 0.18, OVERLAY_ALPHA];
    if (debug.moisture < 0.64) return [0.42, 0.72, 0.28, OVERLAY_ALPHA];
    if (debug.moisture < 0.82) return [0.18, 0.55, 0.20, OVERLAY_ALPHA];
    return [0.08, 0.38, 0.12, OVERLAY_ALPHA];
  }

  if (layer === "temperature") {
    if (isWater) return [0.15, 0.38, 0.72, 0.45];
    if (debug.temperature < 0.20) return [0.88, 0.93, 0.98, OVERLAY_ALPHA];
    if (debug.temperature < 0.38) return [0.45, 0.68, 0.88, OVERLAY_ALPHA];
    if (debug.temperature < 0.56) return [0.28, 0.65, 0.28, OVERLAY_ALPHA];
    if (debug.temperature < 0.74) return [0.82, 0.75, 0.18, OVERLAY_ALPHA];
    return [0.85, 0.18, 0.10, OVERLAY_ALPHA];
  }

  if (layer === "tectonic") {
    if (isWater) return [0.12, 0.22, 0.55, 0.45];
    if (debug.tectonicPressure < 0.18) return [0.10, 0.20, 0.55, OVERLAY_ALPHA];
    if (debug.tectonicPressure < 0.34) return [0.12, 0.50, 0.62, OVERLAY_ALPHA];
    if (debug.tectonicPressure < 0.52) return [0.28, 0.62, 0.28, OVERLAY_ALPHA];
    if (debug.tectonicPressure < 0.70) return [0.82, 0.52, 0.10, OVERLAY_ALPHA];
    return [0.82, 0.12, 0.08, OVERLAY_ALPHA];
  }

  if (layer === "hydrology") {
    if (tile.baseTerrain === "ocean" || tile.baseTerrain === "coast") return [0.18, 0.42, 0.75, 0.45];
    if (tile.baseTerrain === "lake") return [0.10, 0.68, 0.82, OVERLAY_ALPHA];
    if (debug.riverSourceScore !== null) return [0.00, 0.88, 0.88, 0.90];
    if (debug.riverTermination === "confluence") return [0.18, 0.82, 0.35, OVERLAY_ALPHA];
    if (debug.riverTermination === "outlet")     return [0.62, 0.22, 0.82, OVERLAY_ALPHA];
    if (debug.riverTermination === "water" || debug.riverTermination === "lake") return [0.12, 0.72, 0.82, OVERLAY_ALPHA];
    if (debug.hasRiver) return [0.18, 0.48, 0.88, OVERLAY_ALPHA];
    if (debug.riverDistanceToWater <= 2) return [0.35, 0.62, 0.42, 0.50];
    return [0.42, 0.38, 0.32, 0.30];
  }

  if (layer === "ownership") {
    if (isWater) return [0.22, 0.45, 0.75, 0.42];
    if (tile.feature === "mountains" || tile.feature === "volcano") return [0.62, 0.62, 0.62, 0.52];
    return [0.78, 0.72, 0.55, 0.42];
  }

  return [0, 0, 0, 0];
}

function computeLayerOverlayColors(snapshot: GeneratedWorldSnapshot, layer: PlaygroundLayer): Float32Array | null {
  if (layer === "terrain") return null;

  const tiles = Object.values(snapshot.map).sort((a, b) => {
    const [aq, ar] = a.hex_id.split(",").map(Number) as [number, number];
    const [bq, br] = b.hex_id.split(",").map(Number) as [number, number];
    return (ar - br) || (aq - bq);
  });

  const buf = new Float32Array(tiles.length * 4);
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i]!;
    const debug = snapshot.debug[tile.hex_id]!;
    const [r, g, b, a] = getTileOverlayColor(tile, debug, layer);
    buf[i * 4 + 0] = r;
    buf[i * 4 + 1] = g;
    buf[i * 4 + 2] = b;
    buf[i * 4 + 3] = a;
  }
  return buf;
}

// --- IPC message builder ---

function buildInitMapEvent(
  snapshot: GeneratedWorldSnapshot,
  layer: PlaygroundLayer,
  selectedHexId: string | null,
  curvedHorizon: boolean,
  curvatureFactor: number,
): InitMapEvent {
  return {
    type: "INIT_MAP",
    width: snapshot.width,
    height: snapshot.height,
    mapData: snapshot.map,
    units: [],
    worldgen: snapshot.worldgen,
    wrappedWorld: { curvatureEnabled: curvedHorizon, curvatureFactor },
    edgeOverlay: selectedHexId
      ? { focusHexId: selectedHexId, showAllEdges: true }
      : undefined,
    overlayColors: computeLayerOverlayColors(snapshot, layer) ?? undefined,
  };
}

// --- Debug panel helpers ---

function formatRatio(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatFloat(value: number): string {
  return value.toFixed(2);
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
    { color: "#2e7be0", label: "River path" },
    { color: "#2ead6b", label: "Confluence" },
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

const PANEL_CLASS =
  "rounded-2xl border border-white/10 bg-slate-950/84 p-3 text-slate-50 shadow-xl shadow-slate-950/60 backdrop-blur-xl font-mono text-xs leading-relaxed";

export default function PlayPage() {
  const worldgen = useGameStore((store) => store.worldgen);
  const resetGame = useGameStore((store) => store.resetGame);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [engineConnected, setEngineConnected] = useState(false);
  const [showDebugInspector, setShowDebugInspector] = useState(false);
  const [layer, setLayer] = useState<PlaygroundLayer>("terrain");
  const [curvedHorizon, setCurvedHorizon] = useState(false);
  const [curvatureFactor, setCurvatureFactor] = useState(0.0015);
  const [selectedHexId, setSelectedHexId] = useState<string | null>(null);

  const snapshot = useMemo(
    () => generateWorldSnapshot(worldgen.mapSize, worldgen.mapSize, worldgen),
    [worldgen],
  );

  // Reset selection to first spawn recommendation when map changes
  useEffect(() => {
    setSelectedHexId(snapshot.spawnRecommendations[0]?.hexId ?? null);
  }, [snapshot]);

  // URL-driven worldgen sync on mount
  useEffect(() => {
    const nextWorldgen = parseWorldgenSettingsFromSearch(window.location.search);
    if (!nextWorldgen) return;

    const shouldReset = (
      (nextWorldgen.mapType !== undefined && nextWorldgen.mapType !== worldgen.mapType)
      || (nextWorldgen.seed !== undefined && nextWorldgen.seed !== worldgen.seed)
      || (nextWorldgen.isWrapped !== undefined && nextWorldgen.isWrapped !== worldgen.isWrapped)
      || (nextWorldgen.riverDensity !== undefined && nextWorldgen.riverDensity !== worldgen.riverDensity)
      || (nextWorldgen.mapSize !== undefined && nextWorldgen.mapSize !== worldgen.mapSize)
    );

    if (shouldReset) {
      resetGame(nextWorldgen);
    }
  }, [resetGame, worldgen.isWrapped, worldgen.mapType, worldgen.riverDensity, worldgen.seed, worldgen.mapSize]);

  const sendInitMap = useCallback(() => {
    if (!iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      buildInitMapEvent(snapshot, layer, selectedHexId, curvedHorizon, curvatureFactor),
      getTargetOrigin(DEFAULT_ENGINE_URL),
    );
  }, [snapshot, layer, selectedHexId, curvedHorizon, curvatureFactor]);

  // Send INIT_MAP to engine when state changes
  useEffect(() => {
    if (!engineConnected) return;
    sendInitMap();
  }, [engineConnected, sendInitMap]);

  // Listen for HEX_CLICKED from engine
  useEffect(() => {
    const engineOrigin = getTargetOrigin(DEFAULT_ENGINE_URL);

    function handleEngineMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (engineOrigin !== "*" && event.origin !== engineOrigin) return;
      if (!isHexClickedMessage(event.data)) return;

      setSelectedHexId(`${event.data.coord.q},${event.data.coord.r}`);
    }

    window.addEventListener("message", handleEngineMessage);
    return () => window.removeEventListener("message", handleEngineMessage);
  }, []);

  // Forward arrow key events to the engine iframe
  useEffect(() => {
    const ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
    const INTERACTIVE_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']);

    function forward(phase: 'keydown' | 'keyup') {
      return (e: KeyboardEvent) => {
        if (!ARROW_KEYS.has(e.key)) return;
        const tag = (document.activeElement as HTMLElement | null)?.tagName ?? '';
        if (INTERACTIVE_TAGS.has(tag)) return;
        e.preventDefault();
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'INPUT_KEY', key: e.key, phase },
          getTargetOrigin(DEFAULT_ENGINE_URL),
        );
      };
    }

    const onDown = forward('keydown');
    const onUp = forward('keyup');
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Dev: debug inspector URL param
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    const syncDebugState = () => {
      setShowDebugInspector(
        new URLSearchParams(window.location.search).has("debug"),
      );
    };

    syncDebugState();
    window.addEventListener("popstate", syncDebugState);
    return () => window.removeEventListener("popstate", syncDebugState);
  }, []);

  const focusedTile = selectedHexId ? snapshot.map[selectedHexId] ?? null : null;
  const focusedDebug = selectedHexId ? snapshot.debug[selectedHexId] ?? null : null;
  const { summary } = snapshot;

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-50">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.16),_transparent_42%),radial-gradient(circle_at_bottom_right,_rgba(251,191,36,0.14),_transparent_34%),linear-gradient(180deg,_rgba(15,23,42,0.22),_rgba(2,6,23,0.92))]" />

      <WebGPUGate>
        <iframe
          ref={iframeRef}
          title="Game of Civ Engine"
          src={buildProductionEngineUrl(DEFAULT_ENGINE_URL)}
          onLoad={() => setEngineConnected(true)}
          className="absolute inset-0 h-full w-full border-0"
        />
      </WebGPUGate>

      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-slate-950/35 pointer-events-none" />

      {/* Return to Portal */}
      <div className="absolute left-4 top-4 z-30 pointer-events-none md:left-6 md:top-6">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/72 px-4 py-2 text-xs uppercase tracking-[0.28em] text-slate-200 backdrop-blur-xl transition hover:border-sky-300/35 hover:text-white"
        >
          Return to Portal
        </Link>
      </div>

      {/* Left-side info panels */}
      <div className="pointer-events-none absolute left-4 top-16 z-20 flex w-80 flex-col gap-3 md:left-6 md:top-20">
        {/* Seed Playground panel */}
        <div className={PANEL_CLASS}>
          <div className="mb-1 font-bold tracking-wider">Seed Playground</div>
          <div>{snapshot.worldgen.mapType} · seed {snapshot.worldgen.seed} · rivers {formatFloat(snapshot.worldgen.riverDensity)} · {snapshot.width}×{snapshot.height}</div>
          <div>layer: {layer}</div>
          <div className="mt-1 font-bold tracking-wider">Wrapped World</div>
          <div>wrap: {snapshot.worldgen.isWrapped ? "on" : "off"} · seam: east-west</div>
          <div>curvature: {curvedHorizon ? "on" : "off"}{curvedHorizon ? ` · factor ${curvatureFactor.toFixed(4)}` : ""}</div>
          <div>camera: standardized · arrows move · wheel zoom</div>
          <div>land {formatRatio(summary.landRatio)} · clusters {summary.landClusters}</div>
          <div>center land {formatRatio(summary.centerLandRatio)} · edge water {formatRatio(summary.edgeWaterRatio)}</div>
          <div>rivers {summary.riverEdges} · lakes {summary.lakeTiles} · cliffs {summary.cliffEdges}</div>
          <div>sources {summary.riverSources} · avg len {formatFloat(summary.averageRiverLength)}</div>
          <div>mouths {summary.riverWaterTerminations} · confluences {summary.riverConfluenceTerminations} · outlets {summary.riverOutletTerminations} · lake sinks {summary.riverLakeTerminations}</div>
          <div>avg temp {formatFloat(summary.averageTemperature)} · avg moisture {formatFloat(summary.averageMoisture)}</div>
          <div className="mt-1 opacity-70">Click a tile to inspect its worldgen values.</div>
          <div>spawn picks: {snapshot.spawnRecommendations.slice(0, 4).map((c) => c.hexId).join(" · ")}</div>
        </div>

        {/* Layer Legend panel */}
        <div className={PANEL_CLASS}>
          <div className="mb-2 font-bold tracking-wider">Layer Legend</div>
          {layer === "terrain" ? (
            <div className="opacity-70">Natural terrain, features, rivers, cliffs, and placed resources.</div>
          ) : (
            <div className="grid gap-1">
              {LAYER_SWATCHES[layer].map((swatch) => (
                <div key={swatch.label} className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 shrink-0 rounded-sm border border-white/15"
                    style={{ background: swatch.color }}
                  />
                  <span className="opacity-80">{swatch.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tile Inspector panel — bottom left */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-20 w-80 md:bottom-6 md:left-6">
        <div className={PANEL_CLASS}>
          <div className="mb-1 font-bold tracking-wider">Tile Inspector</div>
          {(!focusedTile || !focusedDebug) && (
            <div className="opacity-70">Select a tile to inspect.</div>
          )}
          {focusedTile && focusedDebug && (
            <>
              <div>{focusedTile.hex_id} · {focusedTile.baseTerrain} · {focusedTile.feature}</div>
              <div>resource: {focusedTile.resource ?? "none"} · elevation {formatFloat(focusedDebug.elevation)}</div>
              <div>temperature {formatFloat(focusedDebug.temperature)} · moisture {formatFloat(focusedDebug.moisture)}</div>
              <div>height {formatFloat(focusedDebug.heightValue)} · mountain {formatFloat(focusedDebug.mountainSignal)}</div>
              <div>tectonic {formatFloat(focusedDebug.tectonicPressure)} · volcanic {formatFloat(focusedDebug.volcanicSignal)}</div>
              <div>river dist: {formatFloat(focusedDebug.riverDistanceToWater)} · source score {focusedDebug.riverSourceScore === null ? "none" : formatFloat(focusedDebug.riverSourceScore)}</div>
              <div>river path: {focusedDebug.riverPathLength === null ? "none" : focusedDebug.riverPathLength} · termination {focusedDebug.riverTermination ?? "none"}</div>
              <div>spawn score: {focusedDebug.spawnScore === null ? "blocked" : formatFloat(focusedDebug.spawnScore)}</div>
              <div>owned edges: {summarizeOwnedEdges(focusedTile)}</div>
            </>
          )}
        </div>
      </div>

      {/* Controls sidebar */}
      <MapgenSidebar
        snapshot={snapshot}
        layer={layer}
        onLayerChange={setLayer}
        curvedHorizon={curvedHorizon}
        onCurvedHorizonChange={setCurvedHorizon}
        curvatureFactor={curvatureFactor}
        onCurvatureFactorChange={setCurvatureFactor}
        onResetCamera={sendInitMap}
      />

      {showDebugInspector && DevGameStateInspector ? <DevGameStateInspector /> : null}
    </main>
  );
}
