"use client";

import { useEffect } from "react";
import type { InitMapEvent } from "@civ/protocol";
import type { GeneratedWorldSnapshot } from "@civ/logic";
import { useEngine } from "./EngineProvider";

interface LandingEngineProps {
  snapshot?: GeneratedWorldSnapshot | null;
  isExiting?: boolean;
}

export default function LandingEngine({
  snapshot,
  isExiting = false,
}: LandingEngineProps) {
  const { connected, sendToEngine, setIframeClass } = useEngine();

  // Keep iframe as non-interactive background; apply scale-out on exit
  useEffect(() => {
    setIframeClass(
      `pointer-events-none transition-transform duration-500 ease-in ${isExiting ? "scale-110" : "scale-100"}`,
    );
  }, [isExiting, setIframeClass]);

  // Reset to default when landing page unmounts
  useEffect(() => {
    return () => setIframeClass("pointer-events-none");
  }, [setIframeClass]);

  // Send INIT_MAP when engine is ready and snapshot is provided
  useEffect(() => {
    if (!connected || !snapshot) return;
    const msg: InitMapEvent = {
      type: "INIT_MAP",
      width: snapshot.width,
      height: snapshot.height,
      mapData: snapshot.map,
      units: [],
      worldgen: snapshot.worldgen,
      wrappedWorld: { curvatureEnabled: false },
    };
    sendToEngine(msg);
  }, [connected, snapshot, sendToEngine]);

  // Forward arrow keys to the engine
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

  return null;
}
