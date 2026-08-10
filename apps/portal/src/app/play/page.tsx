"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  buildWorldgenOverlayColorsFromTiles,
  generateWorldSnapshot,
} from "@civ/logic";
import {
  isHexClickedEvent,
  type EngineSelectionPayload,
  type EnginePerfMetricEvent,
  type EngineRenderDebugEvent,
  type InputKeyEvent,
  type WorldgenPerfCaptureMetadata,
} from "@civ/protocol";
import { WORLDGEN_STAGE_NAMES, type WorldgenSettings, type WorldgenStageName } from "@civ/types";
import { MapgenSidebar, type PlaygroundLayer } from "@/components/MapgenSidebar";
import { useEngine } from "@/components/EngineProvider";
import { CivHUD } from "@/components/hud/CivHUD";
import { PlayStudioDock } from "@/components/play/PlayStudioDock";
import { PlayTileInspector } from "@/components/play/PlayTileInspector";
import { PlayWorldHud } from "@/components/play/PlayWorldHud";
import {
  getPlayRenderProfileLabel,
  resolvePlayRenderProfile,
  type PlayRenderProfile,
} from "@/lib/playRenderProfiles";
import {
  buildEngineOverlayMessage,
  buildEnginePreviewMessage,
  buildEngineSceneFingerprint,
  buildEngineSelectionMessage,
  buildEngineUnitDeltaPlan,
  buildEngineVisibilityDeltaPlan,
  buildEngineVisibilitySnapshot,
  type EngineVisibilitySnapshot,
  type EngineSceneGameState,
} from "@/lib/engineSceneAdapter";
import { buildWorldgenStagePreviewScene } from "@/lib/worldgenStagePreview";
import {
  parseWorldgenSearch,
  WORLDGEN_SEARCH_UPDATED_EVENT,
} from "@/lib/worldgenShare";
import { getWorldgenRecipeCaptureStages } from "@/lib/worldgenStudio";
import { deriveWorldgenViewportDimensions, normalizeWorldgenViewportSettings } from "@/lib/worldgenViewport";
import { useGameStore } from "@/store/useGameStore";

const DevGameStateInspector = process.env.NODE_ENV === "development"
  ? dynamic(
      () => import("@/components/dev/GameStateInspector").then((mod) => mod.GameStateInspector),
      { ssr: false },
    )
  : null;

type PlayPerfWindow = Window & typeof globalThis & {
  __CIV_PLAY_PERF?: {
    portal?: Record<string, number | string>;
    engine?: Partial<Record<EnginePerfMetricEvent["phase"], EnginePerfMetricEvent>>;
  };
};

const WORLDGEN_SEARCH_SYNC_KEYS: readonly (keyof WorldgenSettings)[] = [
  "mapType",
  "secondaryMapType",
  "seed",
  "isWrapped",
  "riverDensity",
  "mapSize",
  "landmassBlendMode",
  "landmassBlendStrength",
  "equatorThickness",
  "rainforestDensity",
  "tropicalRainforestBias",
  "tectonicPlateDensity",
  "mountainUpliftFalloff",
  "inlandLakeDensity",
  "inlandLakeVariation",
  "zones",
];

function isEnginePerfMetricMessage(message: unknown): message is EnginePerfMetricEvent {
  if (!message || typeof message !== "object") return false;
  const candidate = message as {
    type?: unknown;
    phase?: unknown;
    sceneId?: unknown;
    tileCount?: unknown;
    metrics?: unknown;
  };

  return (
    candidate.type === "ENGINE_PERF_METRIC"
    && (candidate.phase === "scene" || candidate.phase === "first-frame" || candidate.phase === "steady")
    && typeof candidate.sceneId === "string"
    && typeof candidate.tileCount === "number"
    && candidate.metrics !== null
    && typeof candidate.metrics === "object"
  );
}

function isEngineRenderDebugMessage(message: unknown): message is EngineRenderDebugEvent {
  if (!message || typeof message !== "object") return false;
  const candidate = message as {
    type?: unknown;
    scope?: unknown;
    payload?: unknown;
  };

  return (
    candidate.type === "ENGINE_RENDER_DEBUG"
    && (candidate.scope === "sceneFeatures" || candidate.scope === "lowPolySceneProps" || candidate.scope === "assetFetch")
    && candidate.payload !== null
    && typeof candidate.payload === "object"
  );
}

function measureSync<T>(fn: () => T): { value: T; durationMs: number } {
  const start = performance.now();
  const value = fn();
  return {
    value,
    durationMs: performance.now() - start,
  };
}

function roundPerformanceMetric(value: number): number {
  return Number(value.toFixed(2));
}

export default function PlayPage() {
  const worldgen = useGameStore((store) => store.worldgen);
  const resetGame = useGameStore((store) => store.resetGame);
  const gameStateUnits = useGameStore((store) => store.state.units);
  const gameStateCities = useGameStore((store) => store.state.cities);
  const gameStatePlayers = useGameStore((store) => store.state.players);
  const gameStateActivePlayerIndex = useGameStore((store) => store.state.activePlayerIndex);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const selectedHexId = useGameStore((store) => store.selectedHexId);
  const selectHex = useGameStore((store) => store.selectHex);
  const { connected, sendToEngine, onEngineMessage, setIframeClass } = useEngine();
  const perfLogRef = useRef<string | null>(null);
  const perfCaptureRef = useRef<WorldgenPerfCaptureMetadata | null>(null);
  const lastFullSceneKeyRef = useRef<string | null>(null);
  const lastOverlayKeyRef = useRef<string | null>(null);
  const lastUnitKeyRef = useRef<string | null>(null);
  const lastSelectionKeyRef = useRef<string | null>(null);
  const lastVisibilityRef = useRef<EngineVisibilitySnapshot | null>(null);

  const [showDebugInspector, setShowDebugInspector] = useState(false);
  const [layer, setLayer] = useState<PlaygroundLayer>("terrain");
  const [curvedHorizon, setCurvedHorizon] = useState(false);
  const [curvatureFactor, setCurvatureFactor] = useState(0.0015);
  const [stageInspectionEnabled, setStageInspectionEnabled] = useState(false);
  const [inspectionStage, setInspectionStage] = useState<WorldgenStageName>("assembly");
  const [locationSearch, setLocationSearch] = useState(
    typeof window === "undefined" ? "" : window.location.search,
  );
  const [renderDebugPayloads, setRenderDebugPayloads] = useState<Partial<Record<EngineRenderDebugEvent["scope"], Record<string, unknown>>>>({});

  useEffect(() => {
    const syncLocationSearch = () => setLocationSearch(window.location.search);
    syncLocationSearch();
    window.addEventListener("popstate", syncLocationSearch);
    window.addEventListener(WORLDGEN_SEARCH_UPDATED_EVENT, syncLocationSearch);
    return () => {
      window.removeEventListener("popstate", syncLocationSearch);
      window.removeEventListener(WORLDGEN_SEARCH_UPDATED_EVENT, syncLocationSearch);
    };
  }, []);

  const urlSearch = useMemo(() => parseWorldgenSearch(locationSearch), [locationSearch]);
  const developerHudEnabled = useMemo(() => {
    if (!locationSearch) return false;
    const params = new URLSearchParams(locationSearch);
    return params.has("debug") || params.get("devhud") === "1";
  }, [locationSearch]);
  const renderProfile = useMemo(
    () => resolvePlayRenderProfile(urlSearch.renderProfile),
    [urlSearch.renderProfile],
  );
  const perfCaptureEnabled = useMemo(() => {
    if (!locationSearch) return false;
    const params = new URLSearchParams(locationSearch);
    return params.has("perf") || params.get("perf") === "1";
  }, [locationSearch]);
  const renderDebugEnabled = useMemo(() => {
    if (!locationSearch) return false;
    return new URLSearchParams(locationSearch).get("renderdebug") === "1";
  }, [locationSearch]);

  const setDeveloperHudEnabled = useCallback((enabled: boolean) => {
    const params = new URLSearchParams(window.location.search);
    if (enabled) {
      params.set("devhud", "1");
    } else {
      params.delete("devhud");
    }

    const query = params.toString();
    window.history.replaceState(
      {},
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
    window.dispatchEvent(new Event(WORLDGEN_SEARCH_UPDATED_EVENT));
  }, []);

  const setRenderProfile = useCallback((nextRenderProfile: PlayRenderProfile) => {
    const params = new URLSearchParams(window.location.search);
    params.set("renderProfile", nextRenderProfile);
    const query = params.toString();
    window.history.replaceState(
      {},
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
    window.dispatchEvent(new Event(WORLDGEN_SEARCH_UPDATED_EVENT));
  }, []);

  // Apply a shared/captured recipe's stage-inspection settings whenever the
  // parsed URL search changes. Render-time "adjust state when a prop
  // changes" bailout rather than an effect, so the stage-inspection UI never
  // flashes its default state before flipping on:
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    const captureStages = urlSearch?.recipe ? getWorldgenRecipeCaptureStages(urlSearch.recipe) : [];
    if (captureStages.length) {
      setStageInspectionEnabled(true);
      setInspectionStage(captureStages[captureStages.length - 1] ?? "assembly");
    }
  }

  const snapshotMeasurement = useMemo(
    () => measureSync(() => {
      const viewport = deriveWorldgenViewportDimensions(worldgen.mapSize);
      return generateWorldSnapshot(
        viewport.width,
        viewport.height,
        normalizeWorldgenViewportSettings(worldgen),
        stageInspectionEnabled ? { captureStages: WORLDGEN_STAGE_NAMES } : {},
      );
    }),
    [stageInspectionEnabled, worldgen],
  );
  const snapshot = snapshotMeasurement.value;
  const stageSnapshot = useMemo(
    () => snapshot.stages?.find((entry) => entry.stage === inspectionStage) ?? null,
    [inspectionStage, snapshot.stages],
  );
  const scenePreviewMeasurement = useMemo(
    () => measureSync(() => buildWorldgenStagePreviewScene(snapshot, stageInspectionEnabled ? stageSnapshot : null)),
    [snapshot, stageInspectionEnabled, stageSnapshot],
  );
  const scenePreview = scenePreviewMeasurement.value;
  const overlayMeasurement = useMemo(
    () => measureSync(() => buildWorldgenOverlayColorsFromTiles(scenePreview.tiles, snapshot.debug, layer)),
    [layer, scenePreview.tiles, snapshot.debug],
  );
  const overlayColors = overlayMeasurement.value;
  const activePlayerVisibility = gameStatePlayers[gameStateActivePlayerIndex]?.visibility;
  const engineVisibility = useMemo(
    () => buildEngineVisibilitySnapshot(
      scenePreview.mapData,
      stageInspectionEnabled ? undefined : activePlayerVisibility,
    ),
    [activePlayerVisibility, scenePreview.mapData, stageInspectionEnabled],
  );
  const engineSelection = useMemo<EngineSelectionPayload>(() => ({
    selectedUnitId,
    selectedHexId,
  }), [selectedHexId, selectedUnitId]);
  const unitDispatchKey = useMemo(
    () => JSON.stringify(gameStateUnits),
    [gameStateUnits],
  );
  const selectionDispatchKey = useMemo(
    () => JSON.stringify(engineSelection),
    [engineSelection],
  );
  const engineSceneGameState = useMemo<EngineSceneGameState>(() => ({
    units: gameStateUnits,
    cities: gameStateCities,
    players: gameStatePlayers,
    activePlayerIndex: gameStateActivePlayerIndex,
  }), [
    gameStateActivePlayerIndex,
    gameStateCities,
    gameStatePlayers,
    gameStateUnits,
  ]);
  const engineSceneFingerprint = useMemo(
    () => buildEngineSceneFingerprint(engineSceneGameState),
    [engineSceneGameState],
  );
  const fullSceneDispatchKey = useMemo(
    () => JSON.stringify({
      worldgen,
      stageInspectionEnabled,
      inspectionStage: stageInspectionEnabled ? inspectionStage : null,
      curvedHorizon,
      curvatureFactor,
      engineSceneFingerprint,
    }),
    [
      curvedHorizon,
      curvatureFactor,
      engineSceneFingerprint,
      inspectionStage,
      stageInspectionEnabled,
      worldgen,
    ],
  );
  const perfCaptureBase = useMemo(() => {
    if (!perfCaptureEnabled) return undefined;

    const stageLabel = stageInspectionEnabled ? inspectionStage : "live";
    return {
      sceneId: [
        snapshot.worldgen.mapType,
        `${snapshot.width}x${snapshot.height}`,
        `seed:${snapshot.worldgen.seed}`,
        `layer:${layer}`,
        `stage:${stageLabel}`,
      ].join("|"),
      portalPrepMs: roundPerformanceMetric(
        snapshotMeasurement.durationMs
        + scenePreviewMeasurement.durationMs
        + overlayMeasurement.durationMs,
      ),
      snapshotMs: roundPerformanceMetric(snapshotMeasurement.durationMs),
      scenePreviewMs: roundPerformanceMetric(scenePreviewMeasurement.durationMs),
      overlayMs: roundPerformanceMetric(overlayMeasurement.durationMs),
    };
  }, [
    inspectionStage,
    layer,
    overlayMeasurement.durationMs,
    perfCaptureEnabled,
    scenePreviewMeasurement.durationMs,
    snapshot.height,
    snapshot.width,
    snapshot.worldgen.mapType,
    snapshot.worldgen.seed,
    snapshotMeasurement.durationMs,
    stageInspectionEnabled,
  ]);

  useEffect(() => {
    if (!perfCaptureBase) {
      perfCaptureRef.current = null;
      return;
    }

    const nextPerfCapture = {
      ...perfCaptureBase,
      portalPreparedAtEpochMs: Date.now(),
    };
    perfCaptureRef.current = nextPerfCapture;

    const logKey = `${nextPerfCapture.sceneId}:${nextPerfCapture.portalPreparedAtEpochMs}`;
    if (perfLogRef.current === logKey) return;
    perfLogRef.current = logKey;

    const perfWindow = window as PlayPerfWindow;
    perfWindow.__CIV_PLAY_PERF = {
      ...(perfWindow.__CIV_PLAY_PERF ?? {}),
      portal: {
        ...nextPerfCapture,
        tiles: snapshot.width * snapshot.height,
      },
    };

    console.log("[Perf][portal]", JSON.stringify({
      ...nextPerfCapture,
      tiles: snapshot.width * snapshot.height,
    }));
  }, [perfCaptureBase, snapshot.height, snapshot.width]);

  // URL-driven worldgen sync on mount
  useLayoutEffect(() => {
    const nextWorldgen = urlSearch?.settings ?? null;
    if (!nextWorldgen) return;

    const shouldReset = WORLDGEN_SEARCH_SYNC_KEYS.some((key) => (
      nextWorldgen[key] !== undefined && nextWorldgen[key] !== worldgen[key]
    ));

    if (shouldReset) {
      resetGame(nextWorldgen);
    }
  }, [resetGame, urlSearch, worldgen]);

  // Take over the iframe: transition it back to scale-100 and make it interactive
  useEffect(() => {
    setIframeClass("pointer-events-auto transition-transform duration-300 ease-out scale-100");
    return () => setIframeClass("pointer-events-none scale-100");
  }, [setIframeClass]);

  const sendWorldgenPreview = useCallback(() => {
    sendToEngine(
      buildEnginePreviewMessage(
        {
          width: snapshot.width,
          height: snapshot.height,
          mapData: scenePreview.mapData,
          gameState: engineSceneGameState,
          visibility: engineVisibility,
          selection: engineSelection,
          worldgen: snapshot.worldgen,
          wrappedWorld: { curvatureEnabled: curvedHorizon, curvatureFactor },
          overlayColors: overlayColors ?? undefined,
          perfCapture: perfCaptureRef.current ?? undefined,
        },
        {
          previewKind: stageInspectionEnabled ? "stage" : "worldgen",
          overlayLayerId: layer,
          ...(stageInspectionEnabled ? { stage: inspectionStage } : {}),
        },
      ),
    );
  }, [
    curvedHorizon,
    curvatureFactor,
    engineSelection,
    engineSceneGameState,
    engineVisibility,
    inspectionStage,
    layer,
    overlayColors,
    scenePreview.mapData,
    stageInspectionEnabled,
    sendToEngine,
    snapshot.height,
    snapshot.width,
    snapshot.worldgen,
  ]);

  const sendOverlayUpdate = useCallback(() => {
    sendToEngine(
      buildEngineOverlayMessage(
        overlayColors ?? undefined,
        layer,
      ),
    );
  }, [layer, overlayColors, sendToEngine]);

  useEffect(() => {
    if (connected) return;
    lastFullSceneKeyRef.current = null;
    lastOverlayKeyRef.current = null;
    lastUnitKeyRef.current = null;
    lastSelectionKeyRef.current = null;
    lastVisibilityRef.current = null;
  }, [connected]);

  // Send WORLDGEN_PREVIEW — skip if the engine already has this map at default view settings
  // (e.g. navigated here from the landing page which already sent INIT_MAP with this seed)
  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current === fullSceneDispatchKey) return;

    lastFullSceneKeyRef.current = fullSceneDispatchKey;
    lastOverlayKeyRef.current = `${fullSceneDispatchKey}|layer:${layer}`;
    lastUnitKeyRef.current = unitDispatchKey;
    lastSelectionKeyRef.current = selectionDispatchKey;
    lastVisibilityRef.current = engineVisibility;
    sendWorldgenPreview();
    const retryDelays = [250, 750, 1500];
    const timers = retryDelays.map((delay) => window.setTimeout(() => {
      sendWorldgenPreview();
    }, delay));
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [
    connected,
    engineVisibility,
    fullSceneDispatchKey,
    layer,
    selectionDispatchKey,
    sendWorldgenPreview,
    unitDispatchKey,
  ]);

  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current !== fullSceneDispatchKey) return;
    if (lastUnitKeyRef.current === unitDispatchKey) return;

    const plan = buildEngineUnitDeltaPlan(gameStateUnits);
    if (plan.kind === "bootstrap") {
      console.warn(`[Play] Unit delta fallback: ${plan.reason}`);
      sendWorldgenPreview();
    } else if (plan.kind === "delta") {
      sendToEngine(plan.message);
    }
    lastUnitKeyRef.current = unitDispatchKey;
  }, [
    connected,
    fullSceneDispatchKey,
    gameStateUnits,
    sendToEngine,
    sendWorldgenPreview,
    unitDispatchKey,
  ]);

  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current !== fullSceneDispatchKey) return;
    if (lastSelectionKeyRef.current === selectionDispatchKey) return;

    sendToEngine(buildEngineSelectionMessage(engineSelection));
    lastSelectionKeyRef.current = selectionDispatchKey;
  }, [
    connected,
    engineSelection,
    fullSceneDispatchKey,
    selectionDispatchKey,
    sendToEngine,
  ]);

  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current !== fullSceneDispatchKey) return;
    const previous = lastVisibilityRef.current;
    if (!previous) return;

    const plan = buildEngineVisibilityDeltaPlan(previous, engineVisibility);
    if (plan.kind === "bootstrap") {
      console.warn(`[Play] Visibility delta fallback: ${plan.reason}`);
      sendWorldgenPreview();
    } else if (plan.kind === "delta") {
      sendToEngine(plan.message);
    }
    lastVisibilityRef.current = engineVisibility;
  }, [
    connected,
    engineVisibility,
    fullSceneDispatchKey,
    sendToEngine,
    sendWorldgenPreview,
  ]);

  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current !== fullSceneDispatchKey) return;

    const overlayDispatchKey = `${fullSceneDispatchKey}|layer:${layer}`;
    if (lastOverlayKeyRef.current === overlayDispatchKey) return;

    lastOverlayKeyRef.current = overlayDispatchKey;
    sendOverlayUpdate();
  }, [connected, fullSceneDispatchKey, layer, sendOverlayUpdate]);

  // Listen for HEX_CLICKED from engine
  useEffect(() => {
    return onEngineMessage((data) => {
      if (isHexClickedEvent(data)) {
        selectHex(`${data.coord.q},${data.coord.r}`);
        return;
      }

      if (isEngineRenderDebugMessage(data)) {
        setRenderDebugPayloads((current) => ({
          ...current,
          [data.scope]: data.payload,
        }));
        return;
      }

      if (!isEnginePerfMetricMessage(data)) return;

      const perfWindow = window as PlayPerfWindow;
      perfWindow.__CIV_PLAY_PERF = {
        ...(perfWindow.__CIV_PLAY_PERF ?? {}),
        engine: {
          ...(perfWindow.__CIV_PLAY_PERF?.engine ?? {}),
          [data.phase]: data,
        },
      };
      console.log("[Perf][play]", JSON.stringify(data));
    });
  }, [onEngineMessage, selectHex]);

  // Forward arrow key events to the engine
  useEffect(() => {
    const ARROW_KEYS = new Set<InputKeyEvent["key"]>(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
    const INTERACTIVE_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']);

    function forward(phase: 'keydown' | 'keyup') {
      return (e: KeyboardEvent) => {
        const key = e.key as InputKeyEvent["key"];
        if (!ARROW_KEYS.has(key)) return;
        const tag = (document.activeElement as HTMLElement | null)?.tagName ?? '';
        if (INTERACTIVE_TAGS.has(tag)) return;
        e.preventDefault();
        sendToEngine({ type: 'INPUT_KEY', key, phase });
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
  }, [sendToEngine]);

  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-play-ui="true"]')) return;
      event.preventDefault();
      sendToEngine({ type: 'INPUT_WHEEL', deltaY: event.deltaY });
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [sendToEngine]);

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
  const focusedSpawnScore = selectedHexId ? snapshot.spawnScores[selectedHexId] ?? null : null;
  const { summary } = snapshot;
  const dockSummaryChips = [
    worldgen.mapType,
    `${snapshot.width}x${snapshot.height}`,
    `seed ${worldgen.seed}`,
    worldgen.isWrapped ? "wrap on" : "wrap off",
    getPlayRenderProfileLabel(renderProfile),
    `layer ${layer}`,
    stageInspectionEnabled ? `stage ${inspectionStage}` : "preview live",
  ];

  return (
    <main className="relative min-h-screen overflow-hidden text-slate-50">
      <CivHUD />

      {developerHudEnabled ? (
        <PlayWorldHud
          curvedHorizon={curvedHorizon}
          curvatureFactor={curvatureFactor}
          layer={layer}
          snapshot={snapshot}
          summary={summary}
          worldgen={worldgen}
        />
      ) : null}

      {developerHudEnabled ? (
        <PlayTileInspector
          focusedDebug={focusedDebug}
          focusedSpawnScore={focusedSpawnScore}
          focusedTile={focusedTile}
        />
      ) : null}

      {renderDebugEnabled ? (
        <div
          className="fixed bottom-4 left-4 z-50 w-[28rem] rounded-xl border border-white/10 bg-slate-950/90 p-3 font-mono text-[11px] leading-5 text-slate-100 shadow-2xl backdrop-blur"
          data-play-ui="true"
          data-testid="play-render-debug"
        >
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">
            Render Debug
          </div>
          <div className="space-y-2">
            <div>
              <div className="mb-1 text-slate-400">Scene Features</div>
              <pre className="overflow-auto whitespace-pre-wrap text-slate-100">
                {JSON.stringify(renderDebugPayloads.sceneFeatures ?? null, null, 2)}
              </pre>
            </div>
            <div>
              <div className="mb-1 text-slate-400">Low Poly Scene Props</div>
              <pre className="overflow-auto whitespace-pre-wrap text-slate-100">
                {JSON.stringify(renderDebugPayloads.lowPolySceneProps ?? null, null, 2)}
              </pre>
            </div>
            <div>
              <div className="mb-1 text-slate-400">Asset Fetch</div>
              <pre className="overflow-auto whitespace-pre-wrap text-slate-100">
                {JSON.stringify(renderDebugPayloads.assetFetch ?? null, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      ) : null}

      <PlayStudioDock summaryChips={dockSummaryChips}>
        <MapgenSidebar
          snapshot={snapshot}
          renderProfile={renderProfile}
          onRenderProfileChange={setRenderProfile}
          layer={layer}
          onLayerChange={setLayer}
          developerHudEnabled={developerHudEnabled}
          onDeveloperHudEnabledChange={setDeveloperHudEnabled}
          curvedHorizon={curvedHorizon}
          onCurvedHorizonChange={setCurvedHorizon}
          curvatureFactor={curvatureFactor}
          onCurvatureFactorChange={setCurvatureFactor}
          stageInspectionEnabled={stageInspectionEnabled}
          onStageInspectionEnabledChange={setStageInspectionEnabled}
          inspectionStage={inspectionStage}
          onInspectionStageChange={setInspectionStage}
          onResetCamera={sendWorldgenPreview}
        />
      </PlayStudioDock>

      {showDebugInspector && DevGameStateInspector ? <DevGameStateInspector /> : null}
    </main>
  );
}
