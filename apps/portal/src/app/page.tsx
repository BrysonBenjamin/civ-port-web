"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import LandingEngine, {
  type LandingEngineHandle,
  type LandingEngineStats,
} from "@/components/LandingEngine";

export default function Home() {
  const engineRef = useRef<LandingEngineHandle>(null);
  const [stats, setStats] = useState<LandingEngineStats | null>(null);
  const [fps, setFps] = useState(0);

  const handleStats = useCallback((s: LandingEngineStats) => {
    setStats(s);
  }, []);

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf: number;
    function tick() {
      frames++;
      const now = performance.now();
      if (now - last >= 1000) {
        setFps(frames);
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-black">
      {/* Engine background */}
      <LandingEngine ref={engineRef} onStats={handleStats} />

      {/* Dim overlay */}
      <div className="fixed inset-0 bg-black/35 pointer-events-none z-10" />

      {/* Debug overlay — top right */}
      <div className="fixed top-6 right-6 z-20 font-[family-name:var(--font-geist-mono)] text-xs text-white/50 leading-relaxed text-right tabular-nums">
        <div className="text-white/25 mb-1 tracking-[0.2em]">[ENGINE STATUS]</div>
        <div>WORKERS   : {stats?.workers ?? "—"}</div>
        <div>TILES     : {stats ? stats.tiles.toLocaleString() : "—"}</div>
        <div>SEED      : {stats?.seed ?? "—"}</div>
        <div>LATENCY   : {stats ? `${stats.latencyMs}ms` : "—"}</div>
        <div>FPS       : {fps}</div>
      </div>

      {/* Hero — dead center */}
      <div className="fixed inset-0 flex flex-col items-center justify-center text-center px-6 z-20">
        <h1 className="font-[family-name:var(--font-geist-sans)] font-bold text-6xl md:text-7xl lg:text-8xl tracking-tighter text-white leading-[0.95] uppercase">
          Civilization, rebuilt
          <br />
          for the browser.
        </h1>
        <p className="font-[family-name:var(--font-geist-mono)] text-sm text-white/50 mt-6 tracking-wide">
          A high-performance 4X engine in TypeScript.
        </p>
        <button
          onClick={() => engineRef.current?.regenerate()}
          className="mt-10 border border-white/60 px-8 py-3 font-[family-name:var(--font-geist-mono)] text-sm tracking-[0.2em] uppercase text-white hover:bg-white hover:text-black transition-colors duration-100 cursor-pointer"
        >
          [ Generate World Seed ]
        </button>
      </div>

      {/* Bottom-left nav */}
      <Link
        href="/play"
        className="fixed bottom-6 left-6 z-20 font-[family-name:var(--font-geist-mono)] text-xs text-white/35 hover:text-white/70 transition-colors tracking-wide"
      >
        [Architecture Console]
      </Link>

      {/* Bottom-right social */}
      <div className="fixed bottom-6 right-6 z-20 flex gap-5 font-[family-name:var(--font-geist-mono)] text-xs text-white/35">
        <a
          href="#"
          className="hover:text-white/70 transition-colors tracking-wide"
        >
          [X / Twitter]
        </a>
        <a
          href="#"
          className="hover:text-white/70 transition-colors tracking-wide"
        >
          [GitHub]
        </a>
      </div>
    </div>
  );
}
