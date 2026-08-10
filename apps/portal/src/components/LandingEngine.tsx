"use client";

import { useEffect } from "react";
import type { GeneratedWorldSnapshot } from "@civ/logic";
import type { InputKeyEvent } from "@civ/protocol";
import { buildEngineBootstrapMessage } from "@/lib/engineSceneAdapter";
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

  // On unmount: keep the current transform class so the play page can inherit it and
  // animate it back to scale-100 rather than snapping. Just drop pointer-events.
  useEffect(() => {
    return () => {
      const scaleClass = isExiting ? "scale-110" : "scale-100";
      setIframeClass(`pointer-events-none transition-transform duration-300 ease-out ${scaleClass}`);
    };
  }, [isExiting, setIframeClass]);

  // Send INIT_MAP when engine is ready and snapshot is provided
  useEffect(() => {
    if (!connected || !snapshot) return;
    sendToEngine(
      buildEngineBootstrapMessage({
        width: snapshot.width,
        height: snapshot.height,
        mapData: snapshot.map,
        worldgen: snapshot.worldgen,
        wrappedWorld: { curvatureEnabled: false },
      }),
    );
  }, [connected, snapshot, sendToEngine]);

  // Forward arrow keys to the engine
  useEffect(() => {
    const ARROW_KEYS = new Set<InputKeyEvent["key"]>(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
    const INTERACTIVE_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA", "BUTTON"]);

    function forward(phase: "keydown" | "keyup") {
      return (e: KeyboardEvent) => {
        const key = e.key as InputKeyEvent["key"];
        if (!ARROW_KEYS.has(key)) return;
        const tag = (document.activeElement as HTMLElement | null)?.tagName ?? "";
        if (INTERACTIVE_TAGS.has(tag)) return;
        e.preventDefault();
        sendToEngine({ type: "INPUT_KEY", key, phase });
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
