import { computeCityYields, computeWorkedTileYields } from "@civ/logic";
import { useGameStore } from "@/store/useGameStore";

export type GameSnapshot = ReturnType<typeof useGameStore.getState>["state"];
export type UnitSnapshot = GameSnapshot["units"][number];
export type CitySnapshot = GameSnapshot["cities"][number];

export interface CityYieldBreakdown {
  readonly food: number;
  readonly production: number;
  readonly gold: number;
  readonly science: number;
  readonly culture: number;
  readonly faith: number;
}

export function formatUnitName(typeId: string): string {
  return typeId
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getSelectedUnit(
  units: readonly UnitSnapshot[],
  selectedUnitId: string | null,
): UnitSnapshot | null {
  if (!selectedUnitId) return null;
  return units.find((unit) => unit.unit_id === selectedUnitId) ?? null;
}

export function computeScienceYield(state: GameSnapshot, playerId: string): number {
  return state.cities
    .filter((city) => city.owner_id === playerId)
    .reduce((sum, city) => sum + computeCityYields(state, city).science, 0);
}

export function computeCultureYield(state: GameSnapshot, playerId: string): number {
  return state.cities
    .filter((city) => city.owner_id === playerId)
    .reduce((sum, city) => sum + computeCityYields(state, city).culture, 0);
}

export function getSelectedCity(
  state: GameSnapshot,
  selectedHexId: string | null,
): CitySnapshot | null {
  if (!selectedHexId) return null;

  const cityId = state.map[selectedHexId]?.cityId;
  if (!cityId) return null;

  return state.cities.find((city) => city.city_id === cityId) ?? null;
}

export function computeCityYieldBreakdown(
  state: GameSnapshot,
  city: CitySnapshot,
): CityYieldBreakdown {
  const yields = computeCityYields(state, city);
  return {
    food:       yields.food,
    production: yields.production,
    gold:       yields.gold,
    science:    yields.science,
    culture:    yields.culture,
    faith:      yields.faith,
  };
}

export function computeWorkedTileYieldBreakdown(
  state: GameSnapshot,
  city: CitySnapshot,
  hexId: string,
): CityYieldBreakdown {
  return computeWorkedTileYields(state, city, hexId);
}

export function computeProductionTurnsRemaining(
  state: GameSnapshot,
  city: CitySnapshot,
): number | null {
  const currentProject = city.production_queue[0];
  if (!currentProject) return null;

  const productionPerTurn = computeCityYieldBreakdown(state, city).production;
  if (productionPerTurn <= 0) return null;

  const remaining = Math.max(
    0,
    currentProject.cost
      - currentProject.progress_points
      - (city.productionOverflow ?? 0),
  );
  return Math.ceil(remaining / productionPerTurn);
}

export function buildFoundCityName(state: GameSnapshot, playerId: string): string {
  const player = state.players.find((candidate) => candidate.player_id === playerId);
  const cityCount = state.cities.filter((city) => city.owner_id === playerId).length + 1;

  return `${player?.name ?? "Player"} City ${cityCount}`;
}
