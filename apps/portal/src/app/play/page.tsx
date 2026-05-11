"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { WorldgenSettings } from "@civ/logic";
import type { EngineToPortalMessage, EngineTileSnapshot, InitMapEvent } from "@civ/protocol";
import { CityDetailPanel } from "@/components/CityDetailPanel";
import { HUD } from "@/components/HUD";
import { UnitActionToolbar } from "@/components/UnitActionToolbar";
import { WebGPUGate } from "@/components/WebGPUGate";
import { useGameStore } from "@/store/useGameStore";

type GameSnapshot = ReturnType<typeof useGameStore.getState>["state"];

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

function serializeImprovement(
  improvement: GameSnapshot["map"][string]["improvement"],
): EngineTileSnapshot["improvement"] {
  if (typeof improvement === "string") return improvement;
  return improvement?.type ?? null;
}

function buildEngineMapData(state: GameSnapshot): InitMapEvent["mapData"] {
  const tiles = Object.entries(state.map) as Array<[string, GameSnapshot["map"][string]]>;

  return Object.fromEntries(
    tiles.map(([hexId, tile]) => {
      const snapshot: EngineTileSnapshot = {
        hex_id: tile.hex_id,
        coord: tile.coord,
        baseTerrain: tile.baseTerrain,
        feature: tile.feature,
        yields: tile.yields,
        ownerId: tile.ownerId,
        improvement: serializeImprovement(tile.improvement),
        unitIds: tile.unitIds,
        cityId: tile.cityId,
      };

      return [hexId, snapshot];
    }),
  );
}

function buildInitMapEvent(state: GameSnapshot): InitMapEvent {
  const worldgen = useGameStore.getState().worldgen;

  return {
    type: "INIT_MAP",
    width: state.mapSize.width,
    height: state.mapSize.height,
    mapData: buildEngineMapData(state),
    units: state.units,
    worldgen,
  };
}

function parseWorldgenSettingsFromSearch(search: string): WorldgenSettings | null {
  const params = new URLSearchParams(search);
  const seedParam = params.get("seed");
  const mapTypeParam = params.get("mapType");
  const wrappedParam = params.get("wrapped");
  const riverDensityParam = params.get("riverDensity");
  const seed = seedParam === null ? undefined : Number(seedParam);
  const riverDensity = riverDensityParam === null ? undefined : Number(riverDensityParam);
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

  if (seed === undefined && mapType === undefined && isWrapped === undefined && riverDensity === undefined) {
    return null;
  }

  return {
    ...(mapType ? { mapType } : {}),
    ...(seed !== undefined ? { seed } : {}),
    ...(isWrapped !== undefined ? { isWrapped } : {}),
    ...(riverDensity !== undefined ? { riverDensity } : {}),
  };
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

export default function PlayPage() {
  const state = useGameStore((store) => store.state);
  const selectedUnitId = useGameStore((store) => store.selectedUnitId);
  const worldgen = useGameStore((store) => store.worldgen);
  const selectHex = useGameStore((store) => store.selectHex);
  const selectUnit = useGameStore((store) => store.selectUnit);
  const resetGame = useGameStore((store) => store.resetGame);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [engineConnected, setEngineConnected] = useState(false);
  const [showDebugInspector, setShowDebugInspector] = useState(false);

  useEffect(() => {
    const nextWorldgen = parseWorldgenSettingsFromSearch(window.location.search);
    if (!nextWorldgen) return;

    const shouldReset = (
      (nextWorldgen.mapType !== undefined && nextWorldgen.mapType !== worldgen.mapType)
      || (nextWorldgen.seed !== undefined && nextWorldgen.seed !== worldgen.seed)
      || (nextWorldgen.isWrapped !== undefined && nextWorldgen.isWrapped !== worldgen.isWrapped)
      || (nextWorldgen.riverDensity !== undefined && nextWorldgen.riverDensity !== worldgen.riverDensity)
    );

    if (shouldReset) {
      resetGame(nextWorldgen);
    }
  }, [resetGame, worldgen.isWrapped, worldgen.mapType, worldgen.riverDensity, worldgen.seed]);

  useEffect(() => {
    if (!engineConnected || !iframeRef.current?.contentWindow) return;

    iframeRef.current.contentWindow.postMessage(
      buildInitMapEvent(state),
      getTargetOrigin(DEFAULT_ENGINE_URL),
    );
  }, [engineConnected, state]);

  useEffect(() => {
    const activePlayerId = state.players[state.activePlayerIndex]?.player_id ?? null;
    const engineOrigin = getTargetOrigin(DEFAULT_ENGINE_URL);

    function handleEngineMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (engineOrigin !== "*" && event.origin !== engineOrigin) return;
      if (!isHexClickedMessage(event.data)) return;

      const nextHexId = `${event.data.coord.q},${event.data.coord.r}`;
      const unitsAtHex = state.units.filter((unit) => unit.position === nextHexId);
      const preferredUnit = unitsAtHex.find(
        (unit) => unit.owner_id === activePlayerId,
      );

      selectHex(nextHexId);
      if (preferredUnit) {
        selectUnit(preferredUnit.unit_id);
      } else if (
        selectedUnitId
        && !state.units.some((unit) => unit.unit_id === selectedUnitId)
      ) {
        selectUnit(null);
      }
    }

    window.addEventListener("message", handleEngineMessage);
    return () => window.removeEventListener("message", handleEngineMessage);
  }, [
    selectHex,
    selectUnit,
    selectedUnitId,
    state.activePlayerIndex,
    state.players,
    state.units,
  ]);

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

      <div className="absolute left-4 top-4 z-30 pointer-events-none md:left-6 md:top-6">
        <Link
          href="/"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/72 px-4 py-2 text-xs uppercase tracking-[0.28em] text-slate-200 backdrop-blur-xl transition hover:border-sky-300/35 hover:text-white"
        >
          Return to Portal
        </Link>
      </div>

      <HUD engineConnected={engineConnected} />
      <CityDetailPanel />
      <UnitActionToolbar />
      {showDebugInspector && DevGameStateInspector ? <DevGameStateInspector /> : null}
    </main>
  );
}
