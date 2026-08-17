"use client";

import Link from "next/link";
import {
  CIVIC_NODES,
  EMPTY_RESEARCH_PROGRESS,
  TECH_NODES,
  type ProgressionNode,
  type ResearchProgress,
  type SetResearchCommand,
} from "@civ/logic";
import {
  computeCultureYield,
  computeScienceYield,
} from "@/components/playHelpers";
import { useGameStore } from "@/store/useGameStore";

export type ResearchTreeKind = "tech" | "civics";
export type ResearchNodeStatus = "researched" | "active" | "available" | "locked";

const ERA_NAMES = [
  "Ancient",
  "Classical",
  "Medieval",
  "Renaissance",
  "Industrial",
  "Modern",
  "Atomic",
  "Information",
  "Future",
] as const;

const TREE_CONFIG = {
  tech: {
    title: "Technology",
    eyebrow: "Science Research",
    pointLabel: "Science",
    tree: "science",
    nodes: TECH_NODES,
    yieldClass: "text-sky-200",
    activeCardClass: "border-sky-300/45 bg-sky-300/10 shadow-sky-950/30",
    activeStatusClass: "border-sky-300/30 text-sky-200",
    progressClass: "bg-sky-300",
    chooseClass: "bg-sky-200 text-slate-950 hover:bg-sky-100",
  },
  civics: {
    title: "Civics",
    eyebrow: "Culture Research",
    pointLabel: "Culture",
    tree: "culture",
    nodes: CIVIC_NODES,
    yieldClass: "text-fuchsia-200",
    activeCardClass: "border-fuchsia-300/45 bg-fuchsia-300/10 shadow-fuchsia-950/30",
    activeStatusClass: "border-fuchsia-300/30 text-fuchsia-200",
    progressClass: "bg-fuchsia-300",
    chooseClass: "bg-fuchsia-200 text-slate-950 hover:bg-fuchsia-100",
  },
} as const;

function formatIdentifier(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function describeUnlock(node: ProgressionNode): string[] {
  return node.unlocks.map((unlock) => {
    switch (unlock.type) {
      case "POLICY_CARD":
        return `Policy: ${formatIdentifier(unlock.cardId)}`;
      case "UNIT_BLUEPRINT":
        return `Unit: ${formatIdentifier(unlock.unitTypeId)}`;
      case "GOVERNMENT":
        return `Government: ${formatIdentifier(unlock.frameId)}`;
      case "MODIFIER":
        return `Modifier: ${formatIdentifier(unlock.modifier.effect.type)}`;
    }
  });
}

export function resolveResearchNodeStatus(
  node: ProgressionNode,
  progress: ResearchProgress,
): ResearchNodeStatus {
  if (progress.unlockedNodes.includes(node.id)) return "researched";
  if (progress.activeResearch === node.id) return "active";
  if (node.prerequisites.every((id) => progress.unlockedNodes.includes(id))) {
    return "available";
  }
  return "locked";
}

function statusLabel(status: ResearchNodeStatus): string {
  switch (status) {
    case "researched":
      return "Researched";
    case "active":
      return "Researching";
    case "available":
      return "Available";
    case "locked":
      return "Locked";
  }
}

function progressPercent(progress: number, cost: number): number {
  if (cost <= 0) return 100;
  return Math.max(0, Math.min(100, (progress / cost) * 100));
}

export interface ResearchDecisionViewProps {
  readonly kind: ResearchTreeKind;
}

export function ResearchDecisionView({ kind }: ResearchDecisionViewProps) {
  const state = useGameStore((store) => store.state);
  const dispatch = useGameStore((store) => store.dispatch);
  const canDispatch = useGameStore((store) => store.canDispatch);
  const activePlayer = state.players[state.activePlayerIndex];

  if (!activePlayer) return null;

  const config = TREE_CONFIG[kind];
  const progress = kind === "tech"
    ? activePlayer.scienceProgress ?? EMPTY_RESEARCH_PROGRESS
    : activePlayer.cultureProgress ?? EMPTY_RESEARCH_PROGRESS;
  const yieldPerTurn = kind === "tech"
    ? computeScienceYield(state, activePlayer.player_id)
    : computeCultureYield(state, activePlayer.player_id);
  const nodes = Object.values(config.nodes).sort((left, right) =>
    left.era - right.era || left.name.localeCompare(right.name),
  );
  const activeNode = progress.activeResearch
    ? config.nodes[progress.activeResearch]
    : undefined;

  return (
    <main className="fixed inset-0 z-[100] overflow-y-auto bg-[radial-gradient(circle_at_top,#172033_0%,#090b12_42%,#050609_100%)] text-slate-50">
      <div className="mx-auto min-h-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center gap-3 rounded-[28px] border border-white/10 bg-slate-950/70 p-4 shadow-2xl shadow-black/35 backdrop-blur-xl sm:p-5">
          <Link
            href="/play"
            className="rounded-xl border border-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-300 transition hover:border-white/25 hover:text-white"
          >
            Back to Map
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
              {config.eyebrow}
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-cinzel)] text-2xl text-white sm:text-3xl">
              {config.title}
            </h1>
          </div>
          <div className="grid grid-cols-2 gap-2 text-right sm:flex sm:items-center">
            <div className="rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2">
              <p className="text-[9px] uppercase tracking-[0.16em] text-slate-500">Active Player</p>
              <p className="mt-1 text-xs font-semibold text-white" data-testid="research-active-player">
                {activePlayer.name}
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.04] px-3 py-2">
              <p className="text-[9px] uppercase tracking-[0.16em] text-slate-500">Turn</p>
              <p className="mt-1 text-xs font-semibold text-white" data-testid="research-turn">
                {state.turn}
              </p>
            </div>
          </div>
        </header>

        <section className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-white/8 bg-white/[0.035] p-4">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
              {config.pointLabel} per turn
            </p>
            <p className={`mt-2 text-2xl font-semibold ${config.yieldClass}`}>
              {yieldPerTurn}
            </p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-white/[0.035] p-4">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Current Research</p>
            <p className="mt-2 text-lg font-semibold text-white" data-testid="active-research-name">
              {activeNode?.name ?? "No target selected"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-white/[0.035] p-4">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Completed</p>
            <p className="mt-2 text-2xl font-semibold text-emerald-200">
              {progress.unlockedNodes.length}/{nodes.length}
            </p>
          </div>
        </section>

        <section className="mt-5 grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {nodes.map((node) => {
            const command: SetResearchCommand = {
              type: "SET_RESEARCH",
              tree: config.tree,
              nodeId: node.id,
            };
            const validation = canDispatch(command);
            const status = resolveResearchNodeStatus(node, progress);
            const invested = progress.accumulatedProgress[node.id] ?? 0;
            const unmetPrerequisites = node.prerequisites.filter(
              (id) => !progress.unlockedNodes.includes(id),
            );
            const unlocks = describeUnlock(node);
            const canChoose = status === "available" && validation.valid;

            return (
              <article
                key={node.id}
                data-testid={`research-node-${node.id}`}
                className={`rounded-[26px] border p-5 shadow-xl transition ${
                  status === "active"
                    ? config.activeCardClass
                    : status === "researched"
                      ? "border-emerald-300/25 bg-emerald-300/[0.06]"
                      : "border-white/10 bg-slate-950/60 shadow-black/20"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[9px] uppercase tracking-[0.2em] text-slate-500">
                      {ERA_NAMES[node.era] ?? `Era ${node.era}`} · {node.cost} {config.pointLabel}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold text-white">{node.name}</h2>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.15em] ${
                      status === "researched"
                        ? "border-emerald-300/25 text-emerald-200"
                        : status === "active"
                          ? config.activeStatusClass
                          : status === "available"
                            ? "border-amber-300/25 text-amber-200"
                            : "border-white/10 text-slate-500"
                    }`}
                  >
                    {statusLabel(status)}
                  </span>
                </div>

                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/8">
                  <div
                    className={`h-full rounded-full transition-[width] ${config.progressClass}`}
                    style={{ width: `${progressPercent(invested, node.cost)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  {invested}/{node.cost} invested
                </p>

                <div className="mt-4 min-h-14 text-xs text-slate-400">
                  {node.prerequisites.length > 0 ? (
                    <p>
                      Requires {node.prerequisites.map((id) => formatIdentifier(id)).join(", ")}
                    </p>
                  ) : (
                    <p>No prerequisites</p>
                  )}
                  {unmetPrerequisites.length > 0 ? (
                    <p className="mt-1 text-amber-200/80">
                      Missing {unmetPrerequisites.map((id) => formatIdentifier(id)).join(", ")}
                    </p>
                  ) : null}
                  {unlocks.map((unlock) => (
                    <p key={unlock} className="mt-1 text-slate-300">Unlocks {unlock}</p>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!canChoose}
                  title={validation.valid ? undefined : validation.reason}
                  onClick={() => dispatch(command)}
                  className={`mt-4 w-full rounded-xl px-3 py-2.5 text-[10px] font-bold uppercase tracking-[0.18em] transition ${
                    canChoose
                      ? config.chooseClass
                      : "cursor-not-allowed border border-white/8 bg-white/[0.03] text-slate-600"
                  }`}
                >
                  {status === "available" ? `Research ${node.name}` : statusLabel(status)}
                </button>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
