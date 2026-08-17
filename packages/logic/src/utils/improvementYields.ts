import type { GameState, HexId, ImprovementType, Player, Tile, YieldModifier } from "../types";
import { ZERO_YIELD } from "../types";
import {
  FARM_ADJACENCY_CIVIC_UNLOCK_IDS,
  FARM_ADJACENCY_LEGACY_UNLOCK_IDS,
  FARM_ADJACENCY_MATTER_BONUS,
  FARM_ADJACENCY_REQUIRED_NEIGHBOURS,
  IMPROVEMENT_BASE_YIELDS,
} from "../constants";
import * as HexMath from "./hexMath";

export function getImprovementType(
  improvement: Tile["improvement"],
): ImprovementType | null {
  if (improvement === null) return null;
  return typeof improvement === "string" ? improvement : improvement.type;
}

export function getImprovementBaseYield(
  improvementType: ImprovementType,
): YieldModifier {
  return IMPROVEMENT_BASE_YIELDS[improvementType] ?? ZERO_YIELD;
}

export function countAdjacentImprovements(
  state: GameState,
  hexId: HexId,
  improvementType: ImprovementType,
): number {
  const tile = state.map[hexId];
  if (!tile) return 0;

  const wrapOptions = state.worldgen?.isWrapped
    ? { wrap: true as const, mapWidth: state.mapSize.width }
    : undefined;
  const neighbourIds = HexMath.hexNeighbours(HexMath.parseHexKey(hexId), wrapOptions);

  return neighbourIds.reduce((count, neighbourId) => {
    const neighbour = state.map[neighbourId];
    return getImprovementType(neighbour?.improvement ?? null) === improvementType
      ? count + 1
      : count;
  }, 0);
}

function playerHasFarmAdjacencyUnlock(
  player: Player,
  state: GameState,
): boolean {
  const unlockedCivics = player.cultureProgress?.unlockedNodes ?? [];

  if (FARM_ADJACENCY_CIVIC_UNLOCK_IDS.some((id) => unlockedCivics.includes(id))) {
    return true;
  }

  if (FARM_ADJACENCY_LEGACY_UNLOCK_IDS.some((id) => player.techUnlocks[id] === true)) {
    return true;
  }

  if (FARM_ADJACENCY_LEGACY_UNLOCK_IDS.some((id) => state.globalModifiers[id] === true)) {
    return true;
  }

  return state.activeModifiers.some((modifier) =>
    FARM_ADJACENCY_LEGACY_UNLOCK_IDS.some((id) => modifier.id.includes(id)),
  );
}

export function resolveImprovementAdjacencyYield(
  state: GameState,
  hexId: HexId,
  ownerId: string,
): YieldModifier {
  const tile = state.map[hexId];
  if (!tile || getImprovementType(tile.improvement) !== "farm") return ZERO_YIELD;

  const player = state.players.find((candidate) => candidate.player_id === ownerId);
  if (!player || !playerHasFarmAdjacencyUnlock(player, state)) return ZERO_YIELD;

  const adjacentFarms = countAdjacentImprovements(state, hexId, "farm");
  if (adjacentFarms < FARM_ADJACENCY_REQUIRED_NEIGHBOURS) return ZERO_YIELD;

  return {
    matter: FARM_ADJACENCY_MATTER_BONUS,
    energy: 0,
    data: 0,
    credits: 0,
  };
}
