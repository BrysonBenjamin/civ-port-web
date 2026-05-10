"use client";

import { useEffect, useState } from "react";

type Support = "checking" | "supported" | "unsupported";

export function WebGPUGate({ children }: { children: React.ReactNode }) {
  const [support, setSupport] = useState<Support>("checking");

  useEffect(() => {
    setSupport("gpu" in navigator ? "supported" : "unsupported");
  }, []);

  if (support === "checking") return null;

  if (support === "unsupported") {
    return (
      <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-slate-950 px-6 text-center">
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
    );
  }

  return <>{children}</>;
}
