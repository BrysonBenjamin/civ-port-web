/**
 * @module systems/progression/progressionSystem
 * @description END_TURN system: advances Science and Culture research (ADR-014).
 *
 * Public surface:
 *   runProgressionSystem   — plug into SYSTEM_PIPELINE
 *   applyEurekaBoostToProgress — called by eurekaListener when a Eureka fires
 *   validateDAG            — Kahn's topological sort; throws on cycle / bad prereqs
 *
 * Design rules (ADR-013 / ADR-014):
 *   - No Math.random(). No mutations. Spread-only state updates.
 *   - Science yield = Σ tile.data in city territory + population (per city).
 *   - Culture yield = Σ tile.credits in city territory.
 *   - Blueprints (TECH_NODES / CIVIC_NODES) never enter GameState.
 *   - Only ResearchProgress (plain IDs + numbers) lives in Player.
 */

import type { GameState, Player } from "../../types";
import type { ActiveModifier } from "../../modifiers/types";
import type { ProgressionNode, ResearchProgress } from "./progressionTypes";
import { getActivePlayer } from "../../types";
import {
  GAME_ERA_SEQUENCE,
  GAME_ERA_TECH_UNLOCK_REQUIREMENTS,
} from "../../constants";
import { TECH_NODES } from "./techTree";
import { CIVIC_NODES } from "./civicTree";
import { EMPTY_RESEARCH_PROGRESS } from "./progressionTypes";

// ─── Yield computation ────────────────────────────────────────────────────────

function computeScienceYield(player: Player, state: GameState): number {
  return state.cities
    .filter((c) => c.owner_id === player.player_id)
    .reduce((total, city) => {
      const tileData = city.territory.reduce((sum, hexId) => {
        const tile = state.map[hexId];
        return sum + (tile?.yields.data ?? 0);
      }, 0);
      return total + tileData + city.population;
    }, 0);
}

function computeCultureYield(player: Player, state: GameState): number {
  return state.cities
    .filter((c) => c.owner_id === player.player_id)
    .reduce((total, city) => {
      return total + city.territory.reduce((sum, hexId) => {
        const tile = state.map[hexId];
        return sum + (tile?.yields.credits ?? 0);
      }, 0);
    }, 0);
}

// ─── Unlock application ───────────────────────────────────────────────────────

function applyUnlocks(
  state: GameState,
  playerIdx: number,
  node: ProgressionNode,
): GameState {
  let player = state.players[playerIdx];
  const newModifiers: ActiveModifier[] = [];
  const logLines: string[] = [`${player.name} has unlocked ${node.name}!`];

  for (let i = 0; i < node.unlocks.length; i++) {
    const unlock = node.unlocks[i];

    if (unlock.type === "MODIFIER") {
      const modifier: ActiveModifier = {
        ...unlock.modifier,
        id: `tech:${node.id}:${i}`,
      } as ActiveModifier;
      newModifiers.push(modifier);
      const eff = unlock.modifier.effect;
      logLines.push(
        `  → Modifier granted: ${eff.type} ${(eff as { stat: string }).stat ?? ""}.`,
      );
    } else if (unlock.type === "POLICY_CARD") {
      if (!player.unlockedCards.includes(unlock.cardId)) {
        player = { ...player, unlockedCards: [...player.unlockedCards, unlock.cardId] };
        logLines.push(`  → Policy card unlocked: ${unlock.cardId}.`);
      }
    } else if (unlock.type === "UNIT_BLUEPRINT") {
      logLines.push(`  → Unit blueprint available: ${unlock.unitTypeId}.`);
    } else if (unlock.type === "GOVERNMENT") {
      logLines.push(`  → Government frame available: ${unlock.frameId}.`);
    }
  }

  return {
    ...state,
    players: state.players.map((p, i) => (i === playerIdx ? player : p)),
    activeModifiers: [...state.activeModifiers, ...newModifiers],
    log: [...state.log, ...logLines],
  };
}

function formatEraLabel(era: string): string {
  return era
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function syncGameEraWithResearch(state: GameState, playerIdx: number): GameState {
  const currentEraIndex = Math.max(0, GAME_ERA_SEQUENCE.indexOf(state.era));
  const progress = state.players[playerIdx]?.scienceProgress ?? EMPTY_RESEARCH_PROGRESS;
  const unlockedCountsByEra = progress.unlockedNodes.reduce<Record<number, number>>(
    (counts, nodeId) => {
      const node = TECH_NODES[nodeId];
      if (!node) return counts;

      return {
        ...counts,
        [node.era]: (counts[node.era] ?? 0) + 1,
      };
    },
    {},
  );

  let nextEraIndex = currentEraIndex;
  while (nextEraIndex < GAME_ERA_SEQUENCE.length - 1) {
    const requiredUnlocks = GAME_ERA_TECH_UNLOCK_REQUIREMENTS[nextEraIndex];
    const unlockedInEra = unlockedCountsByEra[nextEraIndex] ?? 0;
    if (requiredUnlocks === undefined || unlockedInEra < requiredUnlocks) break;
    nextEraIndex += 1;
  }

  if (nextEraIndex === currentEraIndex) return state;

  const nextEra = GAME_ERA_SEQUENCE[nextEraIndex]!;
  return {
    ...state,
    era: nextEra,
    log: [
      ...state.log,
      `The world has advanced to the ${formatEraLabel(nextEra)} Era.`,
    ],
  };
}

// ─── Node unlock ──────────────────────────────────────────────────────────────

function unlockNode(
  state: GameState,
  playerIdx: number,
  node: ProgressionNode,
  progressKey: "scienceProgress" | "cultureProgress",
  currentProgress: ResearchProgress,
): GameState {
  const player = state.players[playerIdx];

  // Remove the completed node's entry from accumulated (keeps map clean)
  const { [node.id]: _done, ...remainingAccumulated } = currentProgress.accumulatedProgress;

  const updatedProgress: ResearchProgress = {
    unlockedNodes:  [...currentProgress.unlockedNodes, node.id],
    activeResearch: currentProgress.activeResearch === node.id
      ? null
      : currentProgress.activeResearch,
    accumulatedProgress: remainingAccumulated,
  };

  const updatedPlayer =
    progressKey === "scienceProgress"
      ? { ...player, scienceProgress: updatedProgress }
      : { ...player, cultureProgress: updatedProgress };

  const stateWithPlayer: GameState = {
    ...state,
    players: state.players.map((p, i) => (i === playerIdx ? updatedPlayer : p)),
  };

  return syncGameEraWithResearch(
    applyUnlocks(stateWithPlayer, playerIdx, node),
    playerIdx,
  );
}

// ─── Per-tree progress advance ────────────────────────────────────────────────

function advanceProgress(
  state: GameState,
  playerIdx: number,
  yieldAmount: number,
  progressKey: "scienceProgress" | "cultureProgress",
  nodes: Record<string, ProgressionNode>,
): GameState {
  if (yieldAmount <= 0) return state;

  const player = state.players[playerIdx];
  const progress =
    progressKey === "scienceProgress"
      ? player.scienceProgress ?? EMPTY_RESEARCH_PROGRESS
      : player.cultureProgress ?? EMPTY_RESEARCH_PROGRESS;

  const nodeId = progress.activeResearch;
  if (!nodeId) return state;

  const node = nodes[nodeId];
  if (!node) return state;

  // Guard: already unlocked (belt-and-suspenders)
  if (progress.unlockedNodes.includes(nodeId)) return state;

  const current      = progress.accumulatedProgress[nodeId] ?? 0;
  const newAccumulated = current + yieldAmount;

  const updatedProgress: ResearchProgress = {
    ...progress,
    accumulatedProgress: { ...progress.accumulatedProgress, [nodeId]: newAccumulated },
  };

  const updatedPlayer =
    progressKey === "scienceProgress"
      ? { ...player, scienceProgress: updatedProgress }
      : { ...player, cultureProgress: updatedProgress };

  const stateWithProgress: GameState = {
    ...state,
    players: state.players.map((p, i) => (i === playerIdx ? updatedPlayer : p)),
  };

  if (newAccumulated >= node.cost) {
    return unlockNode(stateWithProgress, playerIdx, node, progressKey, updatedProgress);
  }

  return stateWithProgress;
}

// ─── Eureka boost (called by eurekaListener.ts) ───────────────────────────────

/**
 * Apply a research boost to a specific node's accumulated progress.
 * Called synchronously inside the event dispatch chain when a Eureka fires.
 * If the boost crosses the completion threshold the node is immediately unlocked.
 */
export function applyEurekaBoostToProgress(
  state: GameState,
  playerId: string,
  techId: string,
  boostPercent: number,
): GameState {
  const playerIdx = state.players.findIndex((p) => p.player_id === playerId);
  if (playerIdx === -1) return state;

  const player = state.players[playerIdx];

  const isScience     = techId in TECH_NODES;
  const nodes         = isScience ? TECH_NODES : CIVIC_NODES;
  const progressKey: "scienceProgress" | "cultureProgress" =
    isScience ? "scienceProgress" : "cultureProgress";

  const node = nodes[techId];
  if (!node) return state;

  const currentProgress =
    progressKey === "scienceProgress"
      ? player.scienceProgress ?? EMPTY_RESEARCH_PROGRESS
      : player.cultureProgress ?? EMPTY_RESEARCH_PROGRESS;

  // Already unlocked — boost is a no-op
  if (currentProgress.unlockedNodes.includes(techId)) return state;

  const boostAmount    = Math.floor(node.cost * boostPercent / 100);
  const currentAcc     = currentProgress.accumulatedProgress[techId] ?? 0;
  const newAccumulated = currentAcc + boostAmount;

  const updatedProgress: ResearchProgress = {
    ...currentProgress,
    accumulatedProgress: { ...currentProgress.accumulatedProgress, [techId]: newAccumulated },
  };

  const updatedPlayer =
    progressKey === "scienceProgress"
      ? { ...player, scienceProgress: updatedProgress }
      : { ...player, cultureProgress: updatedProgress };

  const stateWithProgress: GameState = {
    ...state,
    players: state.players.map((p, i) => (i === playerIdx ? updatedPlayer : p)),
  };

  if (newAccumulated >= node.cost) {
    return unlockNode(stateWithProgress, playerIdx, node, progressKey, updatedProgress);
  }

  return stateWithProgress;
}

// ─── END_TURN system entry point ──────────────────────────────────────────────

/**
 * End-of-turn system: adds per-turn science/culture to active research nodes.
 * Automatically unlocks nodes when accumulated progress meets cost.
 */
export function runProgressionSystem(state: GameState): GameState {
  const player    = getActivePlayer(state);
  const playerIdx = state.activePlayerIndex;

  const scienceYield = computeScienceYield(player, state);
  const cultureYield = computeCultureYield(player, state);

  let newState = state;

  if (scienceYield > 0) {
    newState = advanceProgress(newState, playerIdx, scienceYield, "scienceProgress", TECH_NODES);
  }
  if (cultureYield > 0) {
    newState = advanceProgress(newState, playerIdx, cultureYield, "cultureProgress", CIVIC_NODES);
  }

  return syncGameEraWithResearch(newState, playerIdx);
}

// ─── DAG invariant validator ──────────────────────────────────────────────────

/**
 * Kahn's algorithm topological sort. Throws if:
 *   - Any prerequisite ID is not present in `nodes`
 *   - A cycle exists in the prerequisite graph
 *
 * Called in tests and development builds only; O(V+E) performance.
 * Uses a plain string[] queue (not Set/Map) for deterministic ordering.
 */
export function validateDAG(nodes: Record<string, ProgressionNode>): void {
  const ids      = Object.keys(nodes);
  const inDegree: Record<string, number> = {};
  const adj:      Record<string, string[]> = {};

  for (const id of ids) {
    inDegree[id] = 0;
    adj[id]      = [];
  }

  for (const node of Object.values(nodes)) {
    for (const prereq of node.prerequisites) {
      if (!(prereq in nodes)) {
        throw new Error(
          `DAG error: node "${node.id}" references unknown prerequisite "${prereq}".`
        );
      }
      adj[prereq].push(node.id);
      inDegree[node.id] = (inDegree[node.id] ?? 0) + 1;
    }
  }

  // Start with all nodes that have no prerequisites
  const queue: string[] = ids.filter((id) => inDegree[id] === 0);
  let visited = 0;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    visited++;
    for (const neighbor of adj[curr]) {
      inDegree[neighbor]--;
      if (inDegree[neighbor] === 0) queue.push(neighbor);
    }
  }

  if (visited !== ids.length) {
    throw new Error(
      `DAG error: cycle detected in progression graph (visited ${visited}/${ids.length} nodes).`
    );
  }
}
