"use client";

import { useGameStore } from "@/store/useGameStore";

interface JsonNodeProps {
  readonly label: string;
  readonly value: unknown;
  readonly depth?: number;
}

function renderPrimitive(value: unknown): string {
  if (typeof value === "string") return `"${value}"`;
  if (value === undefined) return "undefined";
  return JSON.stringify(value);
}

function JsonNode({ label, value, depth = 0 }: JsonNodeProps) {
  if (
    value === null
    || typeof value === "string"
    || typeof value === "number"
    || typeof value === "boolean"
    || value === undefined
  ) {
    return (
      <div className="flex gap-2 text-sm leading-relaxed">
        <span className="text-slate-500">{label}:</span>
        <span className="break-all text-emerald-200">{renderPrimitive(value)}</span>
      </div>
    );
  }

  if (Array.isArray(value)) {
    return (
      <details open={depth < 1} className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
        <summary className="cursor-pointer list-none text-sm font-medium text-slate-200">
          {label} [{value.length}]
        </summary>
        <div className="mt-2 grid gap-2 pl-3">
          {value.map((entry, index) => (
            <JsonNode
              key={`${label}-${index}`}
              label={String(index)}
              value={entry}
              depth={depth + 1}
            />
          ))}
        </div>
      </details>
    );
  }

  const entries = Object.entries(value as Record<string, unknown>);

  return (
    <details open={depth < 1} className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
      <summary className="cursor-pointer list-none text-sm font-medium text-slate-200">
        {label} {"{"}{entries.length}{"}"}
      </summary>
      <div className="mt-2 grid gap-2 pl-3">
        {entries.map(([entryLabel, entryValue]) => (
          <JsonNode
            key={`${label}-${entryLabel}`}
            label={entryLabel}
            value={entryValue}
            depth={depth + 1}
          />
        ))}
      </div>
    </details>
  );
}

export function GameStateInspector() {
  const state = useGameStore((store) => store.state);

  return (
    <aside className="pointer-events-auto absolute bottom-6 left-4 top-24 z-30 hidden w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-[28px] border border-emerald-400/20 bg-slate-950/92 shadow-2xl shadow-slate-950/80 backdrop-blur-xl xl:block">
      <div className="border-b border-white/8 px-5 py-4">
        <p className="text-xs uppercase tracking-[0.32em] text-emerald-200/80">
          Dev Inspector
        </p>
        <h2 className="mt-2 text-xl font-semibold text-white">Live GameState</h2>
      </div>

      <div className="h-full max-h-[calc(100vh-9rem)] overflow-y-auto px-4 py-4 font-mono">
        <JsonNode label="state" value={state} />
      </div>
    </aside>
  );
}
