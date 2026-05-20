"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { GeneratedWorldSnapshot } from "@civ/logic";
import { DEFAULT_WORLDGEN_SETTINGS, generateWorldSnapshot } from "@civ/logic";

// ssr: false is load-bearing — the Cloudflare Edge Worker enforces a 10ms CPU
// budget per request (Error 1102). Static-importing LandingEngine pulls in the
// EngineProvider iframe logic during the SSR pass and reliably blows that budget.
const LandingEngine = dynamic(() => import("@/components/LandingEngine"), { ssr: false });

interface GenerateStats {
  seed: number;
  tiles: number;
  latencyMs: number;
  workers: number;
}

export default function Home() {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<GeneratedWorldSnapshot | null>(null);
  const [stats, setStats] = useState<GenerateStats | null>(null);
  const [fps, setFps] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const handleGenerate = useCallback(() => {
    if (isExiting) return;

    const seed = Math.floor(Math.random() * 10_000_000);
    const worldgen = { ...DEFAULT_WORLDGEN_SETTINGS, isWrapped: true, seed };
    const t0 = performance.now();
    const snap = generateWorldSnapshot(worldgen.mapSize, worldgen.mapSize, worldgen);
    const latencyMs = Math.round(performance.now() - t0);

    setSnapshot(snap);
    setStats({
      seed,
      tiles: snap.width * snap.height,
      latencyMs,
      workers: navigator.hardwareConcurrency ?? 4,
    });
    setIsExiting(true);

    setTimeout(() => {
      router.push(`/play?seed=${seed}&wrapped=1`);
    }, 460);
  }, [isExiting, router]);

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
    <div className="fixed inset-0 w-screen h-screen overflow-hidden">
      {/* Engine background */}
      <LandingEngine snapshot={snapshot} isExiting={isExiting} />

      {/* Dim overlay — dissolves on exit */}
      <div
        className={`fixed inset-0 bg-black/35 pointer-events-none z-10 transition-opacity duration-[450ms] ease-in ${isExiting ? "opacity-0" : "opacity-100"}`}
      />

      {/* Debug overlay — appears after generation, slides out on exit */}
      {stats && (
        <div
          className={`fixed top-6 right-6 z-20 font-[family-name:var(--font-geist-mono)] text-xs text-white/50 leading-relaxed text-right tabular-nums transition-[opacity,transform] duration-200 ease-out ${isExiting ? "opacity-0 translate-x-3 pointer-events-none" : "opacity-100"}`}
        >
          <div className="text-white/25 mb-1 tracking-[0.2em]">[ENGINE STATUS]</div>
          <div>WORKERS   : {stats.workers}</div>
          <div>TILES     : {stats.tiles.toLocaleString()}</div>
          <div>SEED      : {stats.seed}</div>
          <div>LATENCY   : {stats.latencyMs}ms</div>
          <div>FPS       : {fps}</div>
        </div>
      )}

      {/* Hero — slides up and fades on exit */}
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
          onClick={handleGenerate}
          disabled={isExiting}
          className="mt-10 border border-white/60 px-8 py-3 font-[family-name:var(--font-geist-mono)] text-sm tracking-[0.2em] uppercase text-white hover:bg-white hover:text-black transition-colors duration-100 cursor-pointer disabled:cursor-default"
        >
          [ Generate World Seed ]
        </button>
      </div>

      {/* Bottom-left nav */}
      <Link
        href="/play"
        className={`fixed bottom-6 left-6 z-20 font-[family-name:var(--font-geist-mono)] text-xs text-white/35 hover:text-white/70 transition-[opacity,colors] duration-200 tracking-wide ${isExiting ? "opacity-0 pointer-events-none" : ""}`}
      >
        [Architecture Console]
      </Link>

      {/* Bottom-right social */}
      <div
        className={`fixed bottom-6 right-6 z-20 flex gap-5 font-[family-name:var(--font-geist-mono)] text-xs text-white/35 transition-opacity duration-200 ${isExiting ? "opacity-0 pointer-events-none" : ""}`}
      >
        <a href="https://x.com/Ric3_F4rmer" target="_blank" rel="noopener noreferrer" className="hover:text-white/70 transition-colors tracking-wide">
          [X / Twitter]
        </a>
        <a href="https://github.com/BrysonBenjamin" target="_blank" rel="noopener noreferrer" className="hover:text-white/70 transition-colors tracking-wide">
          [GitHub]
        </a>
      </div>
    </div>
  );
}
