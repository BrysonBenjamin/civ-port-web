"use client";

import { useEffect, useRef, useState } from "react";
import type { InitMapEvent } from "@civ/protocol";
import type { GeneratedWorldSnapshot } from "@civ/logic";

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

interface LandingEngineProps {
  snapshot?: GeneratedWorldSnapshot | null;
  isExiting?: boolean;
}

export default function LandingEngine({
  snapshot,
  isExiting = false,
}: LandingEngineProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [engineConnected, setEngineConnected] = useState(false);

  // Send INIT_MAP when engine is ready and snapshot is provided
  useEffect(() => {
    if (!engineConnected || !snapshot || !iframeRef.current?.contentWindow) return;
    const msg: InitMapEvent = {
      type: "INIT_MAP",
      width: snapshot.width,
      height: snapshot.height,
      mapData: snapshot.map,
      units: [],
      worldgen: snapshot.worldgen,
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

  return (
    <iframe
      ref={iframeRef}
      src={buildProductionEngineUrl(DEFAULT_ENGINE_URL)}
      className={`fixed inset-0 w-screen h-screen border-0 pointer-events-none z-0 transition-transform duration-500 ease-in ${isExiting ? "scale-110" : "scale-100"}`}
      onLoad={() => setEngineConnected(true)}
      title="Game Engine"
    />
  );
}
