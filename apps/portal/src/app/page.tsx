"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import LandingEngine, {
  type LandingEngineHandle,
  type LandingEngineStats,
} from "@/components/LandingEngine";

export default function Home() {
  const router = useRouter();
  const engineRef = useRef<LandingEngineHandle>(null);
  const [stats, setStats] = useState<LandingEngineStats | null>(null);
  const [fps, setFps] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const handleStats = useCallback((s: LandingEngineStats) => {
    setStats(s);
  }, []);

  const handleEnter = useCallback(() => {
    if (isExiting) return;
    setIsExiting(true);
    const seed = stats?.seed;
    setTimeout(() => {
      const params = seed != null ? `?seed=${seed}` : "";
      router.push(`/play${params}`);
    }, 460);
  }, [isExiting, stats, router]);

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
      {/* Engine background — zooms in on exit */}
      <LandingEngine ref={engineRef} onStats={handleStats} isExiting={isExiting} />

      {/* Dim overlay — dissolves on exit to reveal raw map */}
      <div
        className={`fixed inset-0 bg-black/35 pointer-events-none z-10 transition-opacity duration-[450ms] ease-in ${isExiting ? "opacity-0" : "opacity-100"}`}
      />

      {/* Debug overlay — slides right and fades */}
      <div
        className={`fixed top-6 right-6 z-20 font-[family-name:var(--font-geist-mono)] text-xs text-white/50 leading-relaxed text-right tabular-nums transition-[opacity,transform] duration-200 ease-out ${isExiting ? "opacity-0 translate-x-3 pointer-events-none" : "opacity-100"}`}
      >
        <div className="text-white/25 mb-1 tracking-[0.2em]">[ENGINE STATUS]</div>
        <div>WORKERS   : {stats?.workers ?? "—"}</div>
        <div>TILES     : {stats ? stats.tiles.toLocaleString() : "—"}</div>
        <div>SEED      : {stats?.seed ?? "—"}</div>
        <div>LATENCY   : {stats ? `${stats.latencyMs}ms` : "—"}</div>
        <div>FPS       : {fps}</div>
      </div>

      {/* Hero — slides up and fades */}
      <div
        className={`fixed inset-0 flex flex-col items-center justify-center text-center px-6 z-20 transition-[opacity,transform] duration-300 ease-out ${isExiting ? "opacity-0 -translate-y-5 pointer-events-none" : "opacity-100"}`}
      >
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
          disabled={isExiting}
          className="mt-10 border border-white/60 px-8 py-3 font-[family-name:var(--font-geist-mono)] text-sm tracking-[0.2em] uppercase text-white hover:bg-white hover:text-black transition-colors duration-100 cursor-pointer disabled:cursor-default"
        >
          [ Generate World Seed ]
        </button>
        <button
          onClick={handleEnter}
          disabled={isExiting}
          className="mt-4 font-[family-name:var(--font-geist-mono)] text-xs text-white/40 hover:text-white/80 transition-colors tracking-widest uppercase cursor-pointer disabled:cursor-default"
        >
          → enter session
        </button>
      </div>

      {/* Bottom-left nav — fades */}
      <Link
        href="/play"
        onClick={(e) => { e.preventDefault(); handleEnter(); }}
        className={`fixed bottom-6 left-6 z-20 font-[family-name:var(--font-geist-mono)] text-xs text-white/35 hover:text-white/70 transition-[opacity,colors] duration-200 tracking-wide ${isExiting ? "opacity-0 pointer-events-none" : ""}`}
      >
        [Architecture Console]
      </Link>

      {/* Bottom-right social — fades */}
      <div
        className={`fixed bottom-6 right-6 z-20 flex gap-5 font-[family-name:var(--font-geist-mono)] text-xs text-white/35 transition-opacity duration-200 ${isExiting ? "opacity-0 pointer-events-none" : ""}`}
      >
        <a href="#" className="hover:text-white/70 transition-colors tracking-wide">
          [X / Twitter]
        </a>
        <a href="#" className="hover:text-white/70 transition-colors tracking-wide">
          [GitHub]
        </a>
      </div>
    </div>
  );
}
