"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WorldgenSettings, GeneratedWorldSnapshot, WorldgenDebugTile, BaseTerrainType, TerrainFeature, Tile } from "@civ/logic";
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

// --- Layer transformation (ported from WorldgenSeedPlaygroundScenario) ---

function resolveBandTerrain(value: number): BaseTerrainType {
  if (value < 0.2) return "snow";
  if (value < 0.38) return "tundra";
  if (value < 0.56) return "plains";
  if (value < 0.74) return "grassland";
  return "desert";
}

function transformTileForLayer(tile: Tile, layer: PlaygroundLayer, debug: WorldgenDebugTile): Tile {
  if (layer === "terrain") {
    return tile;
  }

  if (layer === "ownership") {
    return {
      ...tile,
      baseTerrain: tile.baseTerrain === "ocean"
        ? "ocean"
        : tile.baseTerrain === "coast"
          ? "coast"
          : tile.baseTerrain === "lake"
            ? "lake"
            : "plains",
      feature: tile.feature === "mountains" || tile.feature === "volcano" ? tile.feature : "none",
    };
  }

  if (layer === "hydrology") {
    if (tile.baseTerrain === "ocean" || tile.baseTerrain === "coast" || tile.baseTerrain === "lake") {
      return { ...tile, feature: "none" };
    }

    if (debug.riverSourceScore !== null) {
      return { ...tile, baseTerrain: "snow", feature: "mountains" };
    }

    if (debug.riverTermination === "confluence") {
      return { ...tile, baseTerrain: "grassland", feature: "woods" };
    }

    if (debug.riverTermination === "outlet") {
      return { ...tile, baseTerrain: "desert", feature: "none" };
    }

    if (debug.riverTermination === "lake") {
      return { ...tile, baseTerrain: "lake", feature: "none" };
    }

    if (debug.riverTermination === "water") {
      return { ...tile, baseTerrain: "coast", feature: "none" };
    }

    if (debug.hasRiver) {
      return {
        ...tile,
        baseTerrain: debug.riverDistanceToWater <= 2 ? "grassland" : "plains",
        feature: tile.feature === "hills" ? "hills" : "none",
      };
    }

    return {
      ...tile,
      baseTerrain: debug.riverDistanceToWater <= 2 ? "tundra" : "snow",
      feature: "none",
    };
  }

  if (layer === "elevation") {
    if (debug.heightValue < 0.36) {
      return { ...tile, baseTerrain: "ocean", feature: "none" };
    }
    if (debug.heightValue < 0.43) {
      return { ...tile, baseTerrain: "coast", feature: "none" };
    }
    if (debug.elevation > 0.84) {
      return { ...tile, baseTerrain: "snow", feature: tile.feature === "volcano" ? "volcano" : "mountains" };
    }
    if (debug.elevation > 0.56) {
      return { ...tile, baseTerrain: "tundra", feature: "hills" };
    }
    return { ...tile, baseTerrain: resolveBandTerrain(debug.heightValue), feature: "none" };
  }

  if (layer === "moisture") {
    const feature: TerrainFeature =
      debug.moisture > 0.82
        ? "rainforest"
        : debug.moisture > 0.68
          ? "woods"
          : debug.moisture > 0.54
            ? "marsh"
            : "none";

    return {
      ...tile,
      baseTerrain:
        debug.moisture < 0.24
          ? "desert"
          : debug.moisture < 0.44
            ? "plains"
            : debug.moisture < 0.64
              ? "grassland"
              : debug.moisture < 0.82
                ? "tundra"
                : "grassland",
      feature,
    };
  }

  if (layer === "temperature") {
    return {
      ...tile,
      baseTerrain: resolveBandTerrain(debug.temperature),
      feature:
        debug.temperature > 0.76
          ? "none"
          : debug.temperature > 0.56
            ? "woods"
            : debug.temperature < 0.2
              ? "ice"
              : "none",
    };
  }

  // tectonic
  return {
    ...tile,
    baseTerrain:
      debug.tectonicPressure < 0.18
        ? "snow"
        : debug.tectonicPressure < 0.34
          ? "tundra"
          : debug.tectonicPressure < 0.52
            ? "plains"
            : debug.tectonicPressure < 0.7
              ? "grassland"
              : "desert",
    feature:
      debug.tectonicPressure > 0.82
        ? tile.feature === "volcano" ? "volcano" : "mountains"
        : debug.tectonicPressure > 0.6
          ? "hills"
          : "none",
  };
}

// --- IPC message builder ---

function buildInitMapEvent(
  snapshot: GeneratedWorldSnapshot,
  layer: PlaygroundLayer,
  selectedHexId: string | null,
  showCornerMarkers: boolean,
  curvedHorizon: boolean,
  curvatureFactor: number,
): InitMapEvent {
  const mapData = Object.fromEntries(
    Object.values(snapshot.map).map((tile) => {
      const debug = snapshot.debug[tile.hex_id]!;
      return [tile.hex_id, transformTileForLayer(tile, layer, debug)];
    }),
  );

  return {
    type: "INIT_MAP",
    width: snapshot.width,
    height: snapshot.height,
    mapData,
    units: [],
    worldgen: snapshot.worldgen,
    wrappedWorld: { curvatureEnabled: curvedHorizon, curvatureFactor },
    edgeOverlay: selectedHexId
      ? { focusHexId: selectedHexId, showAllEdges: true, showCornerMarkers }
      : undefined,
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

const LAYER_LEGENDS: Record<PlaygroundLayer, string> = {
  terrain: "Natural terrain, features, rivers, cliffs, and placed resources.",
  elevation: "Water bands show basin depth; tundra and snow indicate rising relief and peaks.",
  moisture: "Desert is dry, plains are semi-dry, grassland is wet, and forested tiles are saturated.",
  temperature: "Snow is coldest, tundra is cool, plains/grassland are temperate, and desert is hottest.",
  tectonic: "Cool tones are stable crust; warm tones and hills/mountains mark plate pressure and uplift.",
  hydrology: "Snow peaks mark river sources, green woods mark confluences, beige land marks dry uplands, and coast/lake markers show terminations.",
  ownership: "Neutral terrain view for reading shared-edge rivers and cliffs with minimal color noise.",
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
  const [showCornerMarkers, setShowCornerMarkers] = useState(true);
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
      buildInitMapEvent(snapshot, layer, selectedHexId, showCornerMarkers, curvedHorizon, curvatureFactor),
      getTargetOrigin(DEFAULT_ENGINE_URL),
    );
  }, [snapshot, layer, selectedHexId, showCornerMarkers, curvedHorizon, curvatureFactor]);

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
          <div className="mb-1 font-bold tracking-wider">Layer Legend</div>
          <div className="opacity-90">{LAYER_LEGENDS[layer]}</div>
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
        showCornerMarkers={showCornerMarkers}
        onShowCornerMarkersChange={setShowCornerMarkers}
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
