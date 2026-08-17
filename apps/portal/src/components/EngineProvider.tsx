"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  parseEngineToPortalMessage,
  type EngineToPortalMessage,
  type PortalToEngineMessage,
} from "@civ/protocol";
import { resolvePlayRenderProfile } from "@/lib/playRenderProfiles";
import { enqueuePendingEngineMessage } from "@/lib/engineMessageQueue";
import {
  isEngineOperationalTelemetryEvent,
  recordEngineTelemetry,
} from "@/lib/engineTelemetry";
import { useIsClient } from "@/lib/useIsClient";
import { WORLDGEN_SEARCH_UPDATED_EVENT } from "@/lib/worldgenShare";

const DEFAULT_ENGINE_URL = "http://localhost:5173";
const ENGINE_CONNECT_TIMEOUT_MS = 1600;

type EngineConnectionState = "checking" | "connected" | "unreachable";

function buildUrl(
  url: string,
  attempt: number,
  renderProfile: string,
  renderDebugEnabled: boolean,
  portalOrigin?: string,
): string {
  const params = new URLSearchParams();
  params.set("env", "production");
  params.set("renderProfile", renderProfile);
  params.set("attempt", String(attempt));
  if (renderDebugEnabled) {
    params.set("renderdebug", "1");
  }
  if (portalOrigin) {
    params.set("portalOrigin", portalOrigin);
  }

  return `${url}${url.includes("?") ? "&" : "?"}${params.toString()}`;
}

export function normalizeEngineUrl(url: string | undefined): string {
  const trimmed = url?.trim();
  if (!trimmed) return DEFAULT_ENGINE_URL;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("localhost:") || trimmed.startsWith("127.0.0.1:") || trimmed.startsWith("[::1]:")) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

export function resolveEngineEndpointInfo(url: string) {
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
    const resolved = new URL(url, base);
    const hostname = resolved.hostname;
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
    return {
      href: resolved.toString(),
      origin: resolved.origin === "null" ? null : resolved.origin,
      isLocal,
    };
  } catch {
    return {
      href: url,
      origin: null,
      isLocal: false,
    };
  }
}

export function getEngineOrigin(url: string): string | null {
  try {
    const origin = new URL(url, window.location.origin).origin;
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

interface EngineContextValue {
  connected: boolean;
  lastSentSeed: number | null;
  sendToEngine: (msg: PortalToEngineMessage) => void;
  onEngineMessage: (handler: (data: EngineToPortalMessage) => void) => () => void;
  setIframeClass: (className: string) => void;
}

const EngineContext = createContext<EngineContextValue | null>(null);

function getEngineTargetOrigin(): string | null {
  const engineUrl = normalizeEngineUrl(process.env.NEXT_PUBLIC_ENGINE_URL);
  return getEngineOrigin(engineUrl);
}

export function useEngine(): EngineContextValue {
  const ctx = useContext(EngineContext);
  if (!ctx) throw new Error("useEngine must be used inside <EngineProvider>");
  return ctx;
}

export function EngineProvider({ children }: { children: React.ReactNode }) {
  const engineUrl = normalizeEngineUrl(process.env.NEXT_PUBLIC_ENGINE_URL);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isClient = useIsClient();
  const hasMounted = isClient;
  const webGpuSupported: boolean | null = isClient ? "gpu" in navigator : null;
  const [connectionState, setConnectionState] = useState<EngineConnectionState>("checking");
  const [iframeClass, setIframeClass] = useState("pointer-events-none");
  const [lastSentSeed, setLastSentSeed] = useState<number | null>(null);
  const [frameAttempt, setFrameAttempt] = useState(0);
  const [locationSearch, setLocationSearch] = useState(
    typeof window === "undefined" ? "" : window.location.search,
  );
  const pendingRef = useRef<PortalToEngineMessage[]>([]);
  const handlersRef = useRef<Set<(data: EngineToPortalMessage) => void>>(new Set());
  const rejectedEngineMessagesRef = useRef(new Set<string>());
  const engineEndpoint = resolveEngineEndpointInfo(engineUrl);
  const portalOrigin = typeof window === "undefined" ? undefined : window.location.origin;
  const renderProfile = resolvePlayRenderProfile(new URLSearchParams(locationSearch).get("renderProfile"));
  const renderDebugEnabled = useMemo(
    () => new URLSearchParams(locationSearch).get("renderdebug") === "1",
    [locationSearch],
  );
  const frameSrc = buildUrl(engineUrl, frameAttempt, renderProfile, renderDebugEnabled, portalOrigin);
  const frameIdentity = `${engineUrl}|${renderProfile}|${renderDebugEnabled ? "renderdebug" : "normal"}`;
  const [prevFrameIdentity, setPrevFrameIdentity] = useState(frameIdentity);
  const connected = connectionState === "connected";
  const engineUnavailable = connectionState === "unreachable";

  // Reset the connection state whenever the iframe is about to reload under
  // a new src (engine URL, render profile, or renderdebug flag changed).
  // This is a render-time "adjust state when a prop changes" bailout
  // (https://react.dev/reference/react/useState#storing-information-from-previous-renders)
  // rather than an effect, since the update must land before the iframe
  // with the new frameSrc paints so the stale "connected" state never
  // flashes.
  if (frameIdentity !== prevFrameIdentity) {
    setPrevFrameIdentity(frameIdentity);
    setConnectionState("checking");
  }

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

  // Plain function, not useCallback: the manual dependency array here
  // couldn't be kept in sync with what React Compiler infers (it flagged
  // `react-hooks/preserve-manual-memoization`), and per the compiler docs
  // (https://react.dev/learn/react-compiler/introduction#what-should-i-do-about-usememo-usecallback-and-reactmemo)
  // the compiler will memoize this automatically and more precisely than
  // the hand-written dependency array did.
  const sendToEngine = (msg: PortalToEngineMessage) => {
    const m = msg as Record<string, unknown>;
    if (m["type"] === "INIT_MAP" || m["type"] === "WORLDGEN_PREVIEW") {
      const seed = (m["worldgen"] as Record<string, unknown> | undefined)?.["seed"];
      if (typeof seed === "number") setLastSentSeed(seed);
    }
    if (process.env.NODE_ENV !== "production") {
      console.log("[EngineProvider] sendToEngine", m["type"], connected);
    }
    const targetOrigin = getEngineTargetOrigin();
    if (connected && iframeRef.current?.contentWindow && targetOrigin) {
      iframeRef.current.contentWindow.postMessage(msg, targetOrigin);
    } else {
      pendingRef.current = enqueuePendingEngineMessage(pendingRef.current, msg);
    }
  };

  useEffect(() => {
    if (!connected || !iframeRef.current?.contentWindow) return;
    const origin = getEngineTargetOrigin();
    if (!origin) return;
    for (const msg of pendingRef.current) {
      iframeRef.current.contentWindow.postMessage(msg, origin);
    }
    pendingRef.current = [];
  }, [connected]);

  const onEngineMessage = useCallback((handler: (data: EngineToPortalMessage) => void) => {
    handlersRef.current.add(handler);
    return () => { handlersRef.current.delete(handler); };
  }, []);

  useEffect(() => {
    if (connected || webGpuSupported === false) return;

    const retryTimer = window.setTimeout(() => {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[EngineProvider] engine did not signal ready; retrying iframe load");
      }
      setConnectionState("unreachable");
      setFrameAttempt((value) => value + 1);
    }, ENGINE_CONNECT_TIMEOUT_MS);

    return () => window.clearTimeout(retryTimer);
  }, [connected, frameAttempt, webGpuSupported]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (!engineEndpoint.origin || event.origin !== engineEndpoint.origin) return;
      const result = parseEngineToPortalMessage(event.data);
      if (!result.ok) {
        const key = `${result.code}:${result.receivedType ?? "unknown"}:${result.reason}`;
        if (
          rejectedEngineMessagesRef.current.size < 64
          && !rejectedEngineMessagesRef.current.has(key)
        ) {
          rejectedEngineMessagesRef.current.add(key);
          console.warn(`[EngineProvider] Rejected engine message: ${result.reason}`);
        }
        return;
      }

      const message = result.message;
      if (isEngineOperationalTelemetryEvent(message)) {
        if (message.context.environment !== "production") {
          console.warn(`[EngineProvider] Ignored telemetry from ${message.context.environment} runtime.`);
          return;
        }
        recordEngineTelemetry(window, message);
      }

      if (message.type === "ENGINE_READY") {
        if (process.env.NODE_ENV !== "production") {
          console.log("[EngineProvider] ENGINE_READY", message.context);
        }
        setConnectionState("connected");
        setLastSentSeed(null);
      }
      for (const handler of handlersRef.current) handler(message);
    }
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [engineEndpoint.origin]);

  // Plain function, not useCallback — see the note above `sendToEngine`.
  const retryNow = () => {
    setFrameAttempt((value) => value + 1);
  };

  const effectiveIframeClass = connected ? iframeClass : "pointer-events-none";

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
        <>
          {/* Parchment backdrop — always visible; gives the engine a warm
              base color during SSR, the connect handshake, and the
              pre-data loading state instead of a black flash. */}
          <div className="fixed inset-0 z-0 bg-[#2d1a0a]" />
          {hasMounted && (
            <iframe
              ref={iframeRef}
              src={frameSrc}
              referrerPolicy="origin"
              className={`fixed inset-0 z-[1] h-screen w-screen border-0 transition-opacity duration-200 ${effectiveIframeClass} ${connected ? "opacity-100" : "opacity-0"}`}
              title="Game Engine"
            />
          )}
        </>
      )}
      {engineUnavailable ? (
        <div
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center px-6"
          data-testid="engine-unavailable-overlay"
        >
          <div className="pointer-events-auto w-full max-w-lg rounded-3xl border border-amber-400/20 bg-slate-950/92 p-6 text-slate-50 shadow-2xl shadow-slate-950/60 backdrop-blur-md">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10 text-2xl text-amber-200">
                ⚠
              </div>
              <div>
                <h2 className="text-xl font-semibold">Engine unavailable</h2>
                <p className="text-sm text-slate-300">
                  The play shell loaded, but the embedded engine did not come online.
                </p>
              </div>
            </div>

            <div className="mb-4 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-sm text-slate-300">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Engine URL
              </div>
              <code className="break-all text-slate-100">{engineEndpoint.href}</code>
            </div>

            {engineEndpoint.isLocal ? (
              <div className="space-y-2 text-sm text-slate-300">
                <p>Run <code className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-100">pnpm dev:play</code> from the repo root.</p>
                <p>Or run <code className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-100">pnpm dev</code> inside <code className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-100">apps/engine</code>.</p>
              </div>
            ) : (
              <div className="space-y-2 text-sm text-slate-300">
                <p>The engine endpoint is currently unreachable.</p>
                <p>Retry after the engine deployment becomes available.</p>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                Retrying automatically
              </p>
              <button
                type="button"
                onClick={retryNow}
                className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/20"
              >
                Retry now
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {children}
    </EngineContext.Provider>
  );
}
