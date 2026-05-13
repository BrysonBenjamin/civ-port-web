"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const ENGINE_URL = process.env.NEXT_PUBLIC_ENGINE_URL ?? "http://localhost:5173";

function buildUrl(url: string, attempt: number): string {
  return `${url}${url.includes("?") ? "&" : "?"}env=production&attempt=${attempt}`;
}

export function getEngineOrigin(url: string): string {
  try {
    return new URL(url, window.location.origin).origin;
  } catch {
    return "*";
  }
}

interface EngineContextValue {
  connected: boolean;
  lastSentSeed: number | null;
  sendToEngine: (msg: object) => void;
  onEngineMessage: (handler: (data: unknown) => void) => () => void;
  setIframeClass: (className: string) => void;
}

const EngineContext = createContext<EngineContextValue | null>(null);

function getEngineTargetOrigin(): string {
  return process.env.NODE_ENV === "production" ? getEngineOrigin(ENGINE_URL) : "*";
}

export function useEngine(): EngineContextValue {
  const ctx = useContext(EngineContext);
  if (!ctx) throw new Error("useEngine must be used inside <EngineProvider>");
  return ctx;
}

export function EngineProvider({ children }: { children: React.ReactNode }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [connected, setConnected] = useState(false);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [webGpuSupported, setWebGpuSupported] = useState<boolean | null>(null);
  const [iframeClass, setIframeClass] = useState("pointer-events-none");
  const [lastSentSeed, setLastSentSeed] = useState<number | null>(null);
  const [frameAttempt, setFrameAttempt] = useState(0);
  const [engineOffline, setEngineOffline] = useState(false);
  const pendingRef = useRef<object[]>([]);
  const handlersRef = useRef<Set<(data: unknown) => void>>(new Set());

  useEffect(() => {
    setWebGpuSupported("gpu" in navigator);
  }, []);

  const sendToEngine = useCallback((msg: object) => {
    const m = msg as Record<string, unknown>;
    if (m["type"] === "INIT_MAP" || m["type"] === "WORLDGEN_PREVIEW") {
      const seed = (m["worldgen"] as Record<string, unknown> | undefined)?.["seed"];
      if (typeof seed === "number") setLastSentSeed(seed);
    }
    if (process.env.NODE_ENV !== "production") {
      console.log("[EngineProvider] sendToEngine", m["type"], connected);
    }
    if (connected && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(msg, getEngineTargetOrigin());
    } else {
      pendingRef.current.push(msg);
    }
  }, [connected]);

  useEffect(() => {
    if (!connected || !iframeRef.current?.contentWindow) return;
    const origin = getEngineTargetOrigin();
    for (const msg of pendingRef.current) {
      iframeRef.current.contentWindow.postMessage(msg, origin);
    }
    pendingRef.current = [];
  }, [connected]);

  const onEngineMessage = useCallback((handler: (data: unknown) => void) => {
    handlersRef.current.add(handler);
    return () => { handlersRef.current.delete(handler); };
  }, []);

  useEffect(() => {
    if (connected || !frameLoaded) return;

    const retryTimer = window.setTimeout(() => {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[EngineProvider] engine did not signal ready; retrying iframe load");
      }
      setEngineOffline(true);
      setConnected(false);
      setFrameLoaded(false);
      setFrameAttempt((value) => value + 1);
    }, 1600);

    return () => window.clearTimeout(retryTimer);
  }, [connected, frameLoaded]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data && typeof event.data === "object" && (event.data as { type?: unknown }).type === "ENGINE_READY") {
        if (process.env.NODE_ENV !== "production") {
          console.log("[EngineProvider] ENGINE_READY");
        }
        setEngineOffline(false);
        setConnected(true);
        setLastSentSeed(null);
        return;
      }
      for (const handler of handlersRef.current) handler(event.data);
    }
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  return (
    <EngineContext.Provider value={{ connected, lastSentSeed, sendToEngine, onEngineMessage, setIframeClass }}>
      {webGpuSupported === false ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-slate-950 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-3xl">
            ⚠
          </div>
          <div className="max-w-sm space-y-3">
            <h2 className="text-2xl font-bold text-slate-100">WebGPU Required</h2>
            <p className="text-slate-400 leading-relaxed">
              Game of Civ uses WebGPU for its renderer. Your current browser doesn&apos;t support it.
            </p>
          </div>
          <a
            href="https://www.google.com/chrome/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-6 py-3 font-semibold text-slate-950 transition hover:bg-white hover:scale-[1.02] active:scale-95"
          >
            Download Chrome
          </a>
          <p className="text-xs text-slate-600">Chrome 113+ · Edge 113+ · Chrome on Android 113+</p>
        </div>
      ) : (
        <iframe
          ref={iframeRef}
          src={buildUrl(ENGINE_URL, frameAttempt)}
          className={`fixed inset-0 w-screen h-screen border-0 z-0 ${iframeClass}`}
          onLoad={() => {
            setFrameLoaded(true);
            setConnected(false);
          }}
          title="Game Engine"
        />
      )}
      {engineOffline ? (
        <div className="pointer-events-none fixed bottom-4 right-4 z-40 rounded-2xl border border-amber-400/20 bg-slate-950/88 px-4 py-3 text-[11px] uppercase tracking-[0.2em] text-amber-200 shadow-xl shadow-slate-950/50 backdrop-blur-md">
          Waiting for engine on 127.0.0.1:5173
        </div>
      ) : null}
      {children}
    </EngineContext.Provider>
  );
}
