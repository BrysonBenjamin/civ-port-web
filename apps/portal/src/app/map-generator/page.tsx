"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  buildWorldgenOverlayColorsFromTiles,
  generateWorldSnapshot,
} from "@civ/logic";
import {
  buildUpdateOverlayEvent,
  buildWorldgenPreviewEvent,
} from "@civ/protocol";
import { WORLDGEN_STAGE_NAMES, type WorldgenSettings, type WorldgenStageName } from "@civ/types";
import { MapgenSidebar, type PlaygroundLayer } from "@/components/MapgenSidebar";
import { useEngine } from "@/components/EngineProvider";
import { PlayStudioDock } from "@/components/play/PlayStudioDock";
import { PlayTileInspector } from "@/components/play/PlayTileInspector";
import { PlayWorldHud } from "@/components/play/PlayWorldHud";
import {
  getPlayRenderProfileLabel,
  resolvePlayRenderProfile,
  type PlayRenderProfile,
} from "@/lib/playRenderProfiles";
import { buildWorldgenStagePreviewScene } from "@/lib/worldgenStagePreview";
import {
  parseWorldgenSearch,
  WORLDGEN_SEARCH_UPDATED_EVENT,
} from "@/lib/worldgenShare";
import { getWorldgenRecipeCaptureStages } from "@/lib/worldgenStudio";
import { deriveWorldgenViewportDimensions, normalizeWorldgenViewportSettings } from "@/lib/worldgenViewport";
import { useGameStore } from "@/store/useGameStore";

type HexClickedMessage = { type: "HEX_CLICKED"; coord: { q: number; r: number } };

function isHexClickedMessage(message: unknown): message is HexClickedMessage {
  if (!message || typeof message !== "object") return false;
  const candidate = message as { type?: unknown; coord?: { q?: unknown; r?: unknown } };
  return (
    candidate.type === "HEX_CLICKED"
    && typeof candidate.coord?.q === "number"
    && typeof candidate.coord?.r === "number"
  );
}

function measureSync<T>(fn: () => T): { value: T; durationMs: number } {
  const start = performance.now();
  const value = fn();
  return { value, durationMs: performance.now() - start };
}

export default function MapGeneratorPage() {
  const worldgen = useGameStore((store) => store.worldgen);
  const resetGame = useGameStore((store) => store.resetGame);
  const { connected, sendToEngine, onEngineMessage, setIframeClass } = useEngine();
  const lastFullSceneKeyRef = useRef<string | null>(null);
  const lastOverlayKeyRef = useRef<string | null>(null);

  const [layer, setLayer] = useState<PlaygroundLayer>("terrain");
  const [curvedHorizon, setCurvedHorizon] = useState(false);
  const [curvatureFactor, setCurvatureFactor] = useState(0.0015);
  const [selectedHexId, setSelectedHexId] = useState<string | null>(null);
  const [stageInspectionEnabled, setStageInspectionEnabled] = useState(false);
  const [inspectionStage, setInspectionStage] = useState<WorldgenStageName>("assembly");
  const [developerHudEnabled, setDeveloperHudEnabled] = useState(false);
  const [locationSearch, setLocationSearch] = useState(
    typeof window === "undefined" ? "" : window.location.search,
  );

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
  const renderProfile = useMemo(
    () => resolvePlayRenderProfile(urlSearch.renderProfile),
    [urlSearch.renderProfile],
  );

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

  const fullSceneDispatchKey = useMemo(
    () => JSON.stringify({
      worldgen,
      stageInspectionEnabled,
      inspectionStage: stageInspectionEnabled ? inspectionStage : null,
      curvedHorizon,
      curvatureFactor,
      selectedHexId,
    }),
    [curvedHorizon, curvatureFactor, inspectionStage, selectedHexId, stageInspectionEnabled, worldgen],
  );

  // URL-driven worldgen sync on mount
  useLayoutEffect(() => {
    const WORLDGEN_SEARCH_SYNC_KEYS: readonly (keyof WorldgenSettings)[] = [
      "mapType", "secondaryMapType", "seed", "isWrapped", "riverDensity",
      "mapSize", "landmassBlendMode", "landmassBlendStrength", "equatorThickness",
      "rainforestDensity", "tropicalRainforestBias", "tectonicPlateDensity",
      "mountainUpliftFalloff", "inlandLakeDensity", "inlandLakeVariation", "zones",
    ];
    const nextWorldgen = urlSearch?.settings ?? null;
    if (!nextWorldgen) return;

    const shouldReset = WORLDGEN_SEARCH_SYNC_KEYS.some((key) => (
      nextWorldgen[key] !== undefined && nextWorldgen[key] !== worldgen[key]
    ));

    if (shouldReset) {
      resetGame(nextWorldgen);
    }
  }, [resetGame, urlSearch, worldgen]);

  // Take over the iframe
  useEffect(() => {
    setIframeClass("pointer-events-auto transition-transform duration-300 ease-out scale-100");
    return () => setIframeClass("pointer-events-none scale-100");
  }, [setIframeClass]);

  const sendWorldgenPreview = useCallback(() => {
    sendToEngine(
      buildWorldgenPreviewEvent(
        {
          width: snapshot.width,
          height: snapshot.height,
          mapData: scenePreview.mapData,
          units: [],
          worldgen: snapshot.worldgen,
          wrappedWorld: { curvatureEnabled: curvedHorizon, curvatureFactor },
          edgeOverlay: selectedHexId
            ? { focusHexId: selectedHexId, showAllEdges: true }
            : undefined,
          overlayColors: overlayColors ?? undefined,
        },
        {
          previewKind: stageInspectionEnabled ? "stage" : "worldgen",
          overlayLayerId: layer,
          ...(stageInspectionEnabled ? { stage: inspectionStage } : {}),
        },
      ),
    );
  }, [
    curvedHorizon, curvatureFactor, inspectionStage, layer, overlayColors,
    selectedHexId, scenePreview.mapData, stageInspectionEnabled,
    sendToEngine, snapshot.height, snapshot.width, snapshot.worldgen,
  ]);

  const sendOverlayUpdate = useCallback(() => {
    sendToEngine(
      buildUpdateOverlayEvent(
        { overlayColors: overlayColors ?? undefined },
        layer,
      ),
    );
  }, [layer, overlayColors, sendToEngine]);

  useEffect(() => {
    if (connected) return;
    lastFullSceneKeyRef.current = null;
    lastOverlayKeyRef.current = null;
  }, [connected]);

  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current === fullSceneDispatchKey) return;

    lastFullSceneKeyRef.current = fullSceneDispatchKey;
    lastOverlayKeyRef.current = `${fullSceneDispatchKey}|layer:${layer}`;
    const retryDelays = [0, 250, 750, 1500];
    const timers = retryDelays.map((delay) => window.setTimeout(() => {
      sendWorldgenPreview();
    }, delay));
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [connected, fullSceneDispatchKey, layer, sendWorldgenPreview]);

  useEffect(() => {
    if (!connected) return;
    if (lastFullSceneKeyRef.current !== fullSceneDispatchKey) return;

    const overlayDispatchKey = `${fullSceneDispatchKey}|layer:${layer}`;
    if (lastOverlayKeyRef.current === overlayDispatchKey) return;

    lastOverlayKeyRef.current = overlayDispatchKey;
    sendOverlayUpdate();
  }, [connected, fullSceneDispatchKey, layer, sendOverlayUpdate]);

  useEffect(() => {
    return onEngineMessage((data) => {
      if (isHexClickedMessage(data)) {
        setSelectedHexId(`${data.coord.q},${data.coord.r}`);
      }
    });
  }, [onEngineMessage]);

  useEffect(() => {
    const ARROW_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
    const INTERACTIVE_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA", "BUTTON"]);

    function forward(phase: "keydown" | "keyup") {
      return (e: KeyboardEvent) => {
        if (!ARROW_KEYS.has(e.key)) return;
        const tag = (document.activeElement as HTMLElement | null)?.tagName ?? "";
        if (INTERACTIVE_TAGS.has(tag)) return;
        e.preventDefault();
        sendToEngine({ type: "INPUT_KEY", key: e.key, phase });
      };
    }

    const onDown = forward("keydown");
    const onUp = forward("keyup");
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [sendToEngine]);

  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-play-ui="true"]')) return;
      event.preventDefault();
      sendToEngine({ type: "INPUT_WHEEL", deltaY: event.deltaY });
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    return () => window.removeEventListener("wheel", handleWheel);
  }, [sendToEngine]);

  const focusedTile = selectedHexId ? snapshot.map[selectedHexId] ?? null : null;
  const focusedDebug = selectedHexId ? snapshot.debug[selectedHexId] ?? null : null;
  const focusedSpawnScore = selectedHexId ? snapshot.spawnScores[selectedHexId] ?? null : null;
  const { summary } = snapshot;

  const playUrl = useMemo(() => {
    const params = new URLSearchParams(locationSearch);
    return `/play?${params.toString()}`;
  }, [locationSearch]);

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
      {/* Header chrome */}
      <div data-play-ui="true" className="pointer-events-none absolute left-4 top-4 z-30 flex items-center gap-3 md:left-6 md:top-6">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-[11px] uppercase tracking-[0.28em] text-slate-300 shadow-lg shadow-slate-950/30 backdrop-blur-md transition hover:border-sky-300/35 hover:text-white"
        >
          Home
        </Link>
        <span className="pointer-events-none rounded-full border border-white/8 bg-slate-950/50 px-3 py-2 text-[11px] uppercase tracking-[0.28em] text-slate-500 backdrop-blur-md">
          Map Generator
        </span>
      </div>

      {/* Play this world CTA */}
      <div data-play-ui="true" className="pointer-events-none absolute bottom-4 left-1/2 z-30 -translate-x-1/2 md:bottom-6">
        <Link
          href={playUrl}
          className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-sky-300/40 bg-sky-300/10 px-6 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-sky-200 shadow-xl shadow-slate-950/50 backdrop-blur-xl transition hover:border-sky-300/70 hover:bg-sky-300/20 hover:text-white"
        >
          Play This World
          <span className="rounded-full border border-sky-300/30 bg-sky-300/10 px-2 py-1 text-[10px] tracking-[0.18em] text-sky-300">
            {worldgen.seed}
          </span>
        </Link>
      </div>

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
    </main>
  );
}
