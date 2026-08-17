/**
 * @module ProductionSystem
 * @description Engine System: Accumulates city yields to player treasury,
 * advances per-city production queues, and spawns units on completion.
 *
 * This is a "Rule" — it runs automatically at end-of-turn.
 * Actions MUST NOT import or call this directly.
 *
 * Per-city yields are computed via computeCityYields() — the single source
 * of truth for what a city produces per turn.
 *
 * Unit spawning: when a unit queue item completes, the unit is placed at the
 * city's position if the layer slot is vacant, otherwise at the first adjacent
 * tile with a vacant slot. If no slot is available, completed production stays
 * at the queue head until the matching layer opens.
 */

import type { GameState, City, ProductionQueueItem, Unit, UnitTemplate } from "../../types";
import { getActivePlayer, slotKey, ZERO_YIELD } from "../../types";
import { computeCityYields } from "../../utils/cityYields";
import { HexMath } from "../../utils";
import * as Economy from "../../utils/economyMath";
import type { HexId } from "@civ/types";
import { LEGACY_GM_GOLDEN_AGE } from "../../constants";
import { resolveRuntimeUnitTemplate } from "../../utils/runtimeUnitTemplate";
import { BUILDING_BLUEPRINTS } from "../../blueprints/data/buildings";

// ── Spawn-request collected from unit completions during the city map pass ──
interface SpawnRequest {
  readonly typeId: string;
  readonly template: UnitTemplate;
  readonly ownerId: string;
  readonly cityId: string;
  readonly cityName: string;
  readonly spawnOrigin: HexId;
  readonly unitId: string;
  readonly queueItem: ProductionQueueItem;
}

interface BlockedUnitCompletion {
  readonly cityId: string;
  readonly queueItem: ProductionQueueItem;
}

/**
 * Find the first hex near `origin` where `layer` slot is vacant.
 * Checks origin first, then each immediate neighbour in ring order.
 * Returns undefined when no candidate tile has a free slot.
 */
function findSpawnHex(
  origin: HexId,
  template: UnitTemplate,
  unitSlots: GameState["unitSlots"],
  map: GameState["map"],
  worldgen: GameState["worldgen"],
  mapWidth: number,
): HexId | undefined {
  const layer = slotKey(template.unit_layer);
  const candidates: HexId[] = [origin];

  const wrapOptions = worldgen?.isWrapped
    ? { wrap: true as const, mapWidth }
    : undefined;

  const coord = HexMath.parseHexKey(origin);
  const neighbours = HexMath.hexNeighbours(coord, wrapOptions);
  candidates.push(...neighbours);

  for (const hex of candidates) {
    if (!map[hex]) continue;
    const slots = unitSlots[hex];
    if (!slots || slots[layer] === undefined) return hex;
  }
  return undefined;
}

export function runProductionSystem(state: GameState): GameState {
  const activePlayer = getActivePlayer(state);
  const playerCities = state.cities.filter(
    (c) => c.owner_id === activePlayer.player_id
  );

  if (playerCities.length === 0) return state;

  let totalGold = 0;
  let totalFaith = 0;
  const productionLogs: string[] = [];
  const spawnRequests: SpawnRequest[] = [];
  const unresolvedCompletions: BlockedUnitCompletion[] = [];

  const updatedCities = state.cities.map((city: City) => {
    if (city.owner_id !== activePlayer.player_id) return city;

    const yields = computeCityYields(state, city);

    // Gold and Faith are the only stockpiled primary yields. Food, Production,
    // Science, and Culture stay city/progression scoped.
    totalGold += yields.gold;
    totalFaith += yields.faith;

    // ── Advance production queue head ────────────────────────────────────────
    let updatedCity: City = {
      ...city,
      cultureAccumulated: (city.cultureAccumulated ?? 0) + yields.culture,
    };

    if (updatedCity.production_queue.length === 0) return updatedCity;

    const [head, ...rest] = updatedCity.production_queue;
    const availableProduction = head.progress_points >= head.cost
      ? head.cost + (city.productionOverflow ?? 0)
      : head.progress_points + yields.production + (city.productionOverflow ?? 0);
    const nextProgress = Math.min(availableProduction, head.cost);

    if (nextProgress < head.cost) {
      return {
        ...updatedCity,
        productionOverflow: 0,
        production_queue: [
          { ...head, progress_points: nextProgress },
          ...rest,
        ],
      };
    }

    if (head.kind === "building") {
      productionLogs.push(`${city.name} completed ${head.type_id}.`);
      const updatedBuildings = city.buildings.includes(head.type_id)
        ? city.buildings
        : [...city.buildings, head.type_id];
      const housingBonus = state.runtimeContent
        ? (state.runtimeContent.buildings[head.type_id]?.housing ?? 0)
        : (BUILDING_BLUEPRINTS[head.type_id]?.housing ?? 0);

      return {
        ...updatedCity,
        buildings: updatedBuildings,
        housing: city.housing + (city.buildings.includes(head.type_id) ? 0 : housingBonus),
        productionOverflow: availableProduction - head.cost,
        production_queue: rest,
      };
    }

    // ── Unit completion: collect spawn request, dequeue ─────────────────────
    const resolvedUnit = resolveRuntimeUnitTemplate(head.type_id);
    if (resolvedUnit) {
      const template = resolvedUnit.template;
      // Deterministic unit ID: one unit completion per city per turn guaranteed.
      const unitId = `unit-${template.type_id.toLowerCase()}-${city.city_id}-t${state.turn}`;
      spawnRequests.push({
        typeId: template.type_id,
        template,
        ownerId: city.owner_id,
        cityId: city.city_id,
        cityName: city.name,
        spawnOrigin: city.position,
        unitId,
        queueItem: { ...head, progress_points: head.cost },
      });
    } else {
      productionLogs.push(
        `${city.name}: Unknown unit type "${head.type_id}" — production remains blocked.`
      );
      unresolvedCompletions.push({
        cityId: city.city_id,
        queueItem: { ...head, progress_points: head.cost },
      });
    }

    return {
      ...updatedCity,
      productionOverflow: availableProduction - head.cost,
      production_queue: rest,
    };
  });

  // ── Apply global modifiers ────────────────────────────────────────────────
  // Yields are already accumulated inside the city.map() loop above via
  // computeCityYields — no separate territory loop needed here.
  const logMessages: string[] = [];
  if (state.globalModifiers[LEGACY_GM_GOLDEN_AGE] === true) {
    totalGold = Math.floor(totalGold * 1.25);
    logMessages.push(`✨ Golden Age: +25% Gold yield.`);
  }

  const treasuryYields = { ...ZERO_YIELD, gold: totalGold, faith: totalFaith };

  const updatedPlayers = state.players.map((p) =>
    p.player_id === activePlayer.player_id
      ? Economy.addYield(p, treasuryYields)
      : p
  );

  // ── Apply unit spawns ─────────────────────────────────────────────────────
  // Accumulated outside the city map so multi-city spawns don't trample each other.
  let spawnedUnits: Unit[] = [...state.units];
  let spawnedSlots: GameState["unitSlots"] = { ...state.unitSlots };
  let spawnedMap: GameState["map"] = state.map;
  const spawnLogs: string[] = [];
  const blockedCompletions: BlockedUnitCompletion[] = [...unresolvedCompletions];

  for (const req of spawnRequests) {
    const spawnHex = findSpawnHex(
      req.spawnOrigin,
      req.template,
      spawnedSlots,
      state.map,
      state.worldgen,
      state.mapSize.width,
    );

    if (!spawnHex) {
      spawnLogs.push(
        `${req.cityName}: No space to spawn ${req.typeId} — completed production remains blocked.`
      );
      blockedCompletions.push({ cityId: req.cityId, queueItem: req.queueItem });
      continue;
    }

    const layer = slotKey(req.template.unit_layer);

    const newUnit: Unit = {
      unit_id:            req.unitId,
      owner_id:           req.ownerId,
      type_id:            req.typeId,
      unit_layer:         req.template.unit_layer,
      position:           spawnHex,
      movement_remaining: req.template.max_movement,
      max_movement:       req.template.max_movement,
      facing_direction:   0,
      current_health:     req.template.max_health,
      max_health:         req.template.max_health,
      base_strength:      req.template.base_strength,
      experience_points:  0,
      tags:               [...req.template.tags],
      ...(req.template.max_charges !== undefined
        ? { charges: req.template.max_charges }
        : {}),
    };

    spawnedUnits = [...spawnedUnits, newUnit];
    spawnedSlots = {
      ...spawnedSlots,
      [spawnHex]: { ...(spawnedSlots[spawnHex] ?? {}), [layer]: req.unitId },
    };

    if (spawnedMap[spawnHex]) {
      // Lazily copy the map only when we first need to mutate it.
      if (spawnedMap === state.map) spawnedMap = { ...state.map };
      spawnedMap = {
        ...spawnedMap,
        [spawnHex]: {
          ...spawnedMap[spawnHex],
          unitIds: [...spawnedMap[spawnHex].unitIds, req.unitId],
        },
      };
    }

    spawnLogs.push(`${req.cityName} spawned ${req.typeId}.`);
  }

  const completedCities = blockedCompletions.length === 0
    ? updatedCities
    : updatedCities.map((city) => {
        const blocked = blockedCompletions.find((entry) => entry.cityId === city.city_id);
        return blocked
          ? { ...city, production_queue: [blocked.queueItem, ...city.production_queue] }
          : city;
      });

  // Culture accumulation per city happens inside the city.map() loop above
  // via `cultureAccumulated: (city.cultureAccumulated ?? 0) + yields.culture` —
  // no separate post-loop pass needed. (computeCityYields.culture sums tile
  // worked-tile Culture plus building effects.)

  return {
    ...state,
    cities: completedCities,
    players: updatedPlayers,
    units: spawnedUnits,
    unitSlots: spawnedSlots,
    map: spawnedMap,
    log: [...state.log, ...logMessages, ...productionLogs, ...spawnLogs],
  };
}
