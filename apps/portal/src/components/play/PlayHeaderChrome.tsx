"use client";

import Link from "next/link";

export function PlayHeaderChrome() {
  return (
    <div data-play-ui="true" className="pointer-events-none absolute left-4 top-4 z-30 md:left-6 md:top-6">
      <Link
        href="/"
        className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-[11px] uppercase tracking-[0.28em] text-slate-300 shadow-lg shadow-slate-950/30 backdrop-blur-md transition hover:border-sky-300/35 hover:text-white"
      >
        Return to Portal
      </Link>
    </div>
  );
}
