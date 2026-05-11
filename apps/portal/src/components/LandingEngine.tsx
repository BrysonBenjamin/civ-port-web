"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { InitMapEvent } from "@civ/protocol";
import { DEFAULT_WORLDGEN_SETTINGS, generateWorldSnapshot } from "@civ/logic";

const DEFAULT_ENGINE_URL =
  process.env.NEXT_PUBLIC_ENGINE_URL ?? "http://localhost:5173";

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

export interface LandingEngineStats {
  seed: number;
  tiles: number;
  latencyMs: number;
  workers: number;
}

export interface LandingEngineHandle {
  regenerate: () => void;
}

interface LandingEngineProps {
  onStats: (stats: LandingEngineStats) => void;
  isExiting?: boolean;
}

const LandingEngine = forwardRef<LandingEngineHandle, LandingEngineProps>(
  function LandingEngine({ onStats, isExiting = false }, ref) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const [engineConnected, setEngineConnected] = useState(false);
    const [seed, setSeed] = useState(() =>
      Math.floor(Math.random() * 10_000_000),
    );

    // Keep the callback ref current without adding it to effect deps
    const onStatsRef = useRef(onStats);
    onStatsRef.current = onStats;

    const snapshot = useMemo(() => {
      const worldgen = { ...DEFAULT_WORLDGEN_SETTINGS, seed };
      const t0 = performance.now();
      const snap = generateWorldSnapshot(
        worldgen.mapSize,
        worldgen.mapSize,
        worldgen,
      );
      const latencyMs = Math.round(performance.now() - t0);
      return { snap, latencyMs };
    }, [seed]);

    // Report stats after each generation
    useEffect(() => {
      onStatsRef.current({
        seed: snapshot.snap.worldgen.seed,
        tiles: snapshot.snap.width * snapshot.snap.height,
        latencyMs: snapshot.latencyMs,
        workers: navigator.hardwareConcurrency ?? 4,
      });
    }, [snapshot]);

    // Send INIT_MAP when engine is ready
    useEffect(() => {
      if (!engineConnected || !iframeRef.current?.contentWindow) return;
      const msg: InitMapEvent = {
        type: "INIT_MAP",
        width: snapshot.snap.width,
        height: snapshot.snap.height,
        mapData: snapshot.snap.map,
        units: [],
        worldgen: snapshot.snap.worldgen,
        wrappedWorld: { curvatureEnabled: false },
      };
      iframeRef.current.contentWindow.postMessage(
        msg,
        getTargetOrigin(DEFAULT_ENGINE_URL),
      );
    }, [engineConnected, snapshot]);

    // Forward arrow keys to the engine iframe
    useEffect(() => {
      const ARROW_KEYS = new Set([
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
      ]);
      const INTERACTIVE_TAGS = new Set([
        "INPUT",
        "SELECT",
        "TEXTAREA",
        "BUTTON",
      ]);

      function forward(phase: "keydown" | "keyup") {
        return (e: KeyboardEvent) => {
          if (!ARROW_KEYS.has(e.key)) return;
          const tag =
            (document.activeElement as HTMLElement | null)?.tagName ?? "";
          if (INTERACTIVE_TAGS.has(tag)) return;
          e.preventDefault();
          iframeRef.current?.contentWindow?.postMessage(
            { type: "INPUT_KEY", key: e.key, phase },
            getTargetOrigin(DEFAULT_ENGINE_URL),
          );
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
    }, []);

    useImperativeHandle(ref, () => ({
      regenerate: () => setSeed(Math.floor(Math.random() * 10_000_000)),
    }));

    return (
      <iframe
        ref={iframeRef}
        src={buildProductionEngineUrl(DEFAULT_ENGINE_URL)}
        className={`fixed inset-0 w-screen h-screen border-0 pointer-events-none z-0 transition-transform duration-500 ease-in ${isExiting ? "scale-110" : "scale-100"}`}
        onLoad={() => setEngineConnected(true)}
        title="Game Engine"
      />
    );
  },
);

export default LandingEngine;
