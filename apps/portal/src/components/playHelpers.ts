import { useGameStore } from "@/store/useGameStore";

export type GameSnapshot = ReturnType<typeof useGameStore.getState>["state"];
export type UnitSnapshot = GameSnapshot["units"][number];
export type CitySnapshot = GameSnapshot["cities"][number];

export interface CityYieldBreakdown {
  readonly production: number;
  readonly energy: number;
  readonly data: number;
  readonly credits: number;
  readonly science: number;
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
    .reduce((sum, city) => {
      const territoryScience = city.territory.reduce(
        (citySum, hexId) => citySum + (state.map[hexId]?.yields.data ?? 0),
        0,
      );

      return sum + territoryScience + city.population;
    }, 0);
}

export function computeCultureYield(state: GameSnapshot, playerId: string): number {
  return state.cities
    .filter((city) => city.owner_id === playerId)
    .reduce((sum, city) => {
      const territoryCulture = city.territory.reduce(
        (citySum, hexId) => citySum + (state.map[hexId]?.yields.credits ?? 0),
        0,
      );

      return sum + territoryCulture;
    }, 0);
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
  const territory = city.territory.reduce(
    (total, hexId) => {
      const tile = state.map[hexId];
      if (!tile) return total;

      return {
        production: total.production + tile.yields.matter,
        energy: total.energy + tile.yields.energy,
        data: total.data + tile.yields.data,
        credits: total.credits + tile.yields.credits,
      };
    },
    {
      production: 0,
      energy: 0,
      data: 0,
      credits: 0,
    },
  );

  return {
    ...territory,
    science: territory.data + city.population,
  };
}

export function computeProductionTurnsRemaining(
  state: GameSnapshot,
  city: CitySnapshot,
): number | null {
  const currentProject = city.production_queue[0];
  if (!currentProject) return null;

  const productionPerTurn = computeCityYieldBreakdown(state, city).production;
  if (productionPerTurn <= 0) return null;

  const remaining = Math.max(0, currentProject.cost - currentProject.progress_points);
  return Math.ceil(remaining / productionPerTurn);
}

export function buildFoundCityName(state: GameSnapshot, playerId: string): string {
  const player = state.players.find((candidate) => candidate.player_id === playerId);
  const cityCount = state.cities.filter((city) => city.owner_id === playerId).length + 1;

  return `${player?.name ?? "Player"} City ${cityCount}`;
}
