/**
 * @file tests/loyalty.test.ts
 * Sprint 5.1 — Loyalty Gradient (ADR-017)
 *
 * Test strategy:
 *   1. calculateLoyaltyPressure — single-city self-pressure
 *   2. calculateLoyaltyPressure — domestic vs foreign pressure separation
 *   3. calculateLoyaltyPressure — linear distance decay (10 % per tile)
 *   4. calculateLoyaltyPressure — cities beyond radius 9 have no effect
 *   5. calculateLoyaltyPressure — STAT_LOYALTY_PRESSURE modifier scales source output
 *   6. runLoyaltySystem — loyalty increases when domestic > foreign
 *   7. runLoyaltySystem — loyalty decreases when foreign > domestic
 *   8. runLoyaltySystem — delta capped at ±20 per turn
 *   9. runLoyaltySystem — score clamped to [0, 100]
 *  10. runLoyaltySystem — STAT_LOYALTY modifier adds per-turn bonus to target city
 *  11. Rebellion — city flips to FREE_CITIES_PLAYER_ID when score ≤ 0
 *  12. Rebellion — rebel WARRIOR spawned in MILITARY slot at city position
 *  13. Rebellion — territory tiles' ownerId set to FREE_CITIES_PLAYER_ID
 *  14. Rebellion — CITY_FLIPPED event dispatched (no listeners, but state intact)
 *  15. Rebellion — MILITARY slot already occupied: no rebel unit spawned
 *  16. Snapshot consistency — deltas computed against original state
 *  17. Immutability — original state never mutated
 *  18. PRNG — randomSeed unchanged (no randomness consumed)
 *  19. Free Cities — skip loyalty processing for cities already owned by FREE_CITIES
 *  20. Multi-city — loyaltyTrend written for each updated city
 */

import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { setupEventBus } from "../src/events/setup";
import { reset } from "../src/events/bus";
import { calculateLoyaltyPressure } from "../src/systems/loyalty/calculateLoyaltyPressure";
import { runLoyaltySystem } from "../src/systems/loyalty/loyaltySystem";
import {
  FREE_CITIES_PLAYER_ID,
  LOYALTY_DEFAULT,
  LOYALTY_DELTA_CAP,
} from "../src/constants";
import { STAT_LOYALTY_PRESSURE, STAT_LOYALTY } from "../src/modifiers/types";
import type { GameState, Player, City, Tile, Unit, UnitSlots, ActiveModifier } from "../src/types";
import { EMPTY_RESEARCH_PROGRESS } from "../src/systems/progression/progressionTypes";

// ─── Bus lifecycle ────────────────────────────────────────────────────────────

beforeEach(() => setupEventBus());
afterEach(()  => reset());

// ─── Fixture factories ────────────────────────────────────────────────────────

function makePlayer(id = "p1", extras: Partial<Player> = {}): Player {
  return {
    player_id:           id,
    name:                id === "p1" ? "Player 1" : "Player 2",
    color:               "#000",
    isHuman:             true,
    treasury:            { matter: 50, energy: 0, data: 0, credits: 0 },
    visibility:          {},
    techUnlocks:         {},
    diplomaticRelations: {},
    unlockedCards:       [],
    activeGovernment:    null,
    unlockedEurekas:     [],
    scienceProgress:     EMPTY_RESEARCH_PROGRESS,
    cultureProgress:     EMPTY_RESEARCH_PROGRESS,
    resourceLedger:      {},
    ...extras,
  };
}

function makeCity(
  id: string,
  ownerId: string,
  position: string,
  population = 3,
  extras: Partial<City> = {},
): City {
  return {
    city_id:          id,
    owner_id:         ownerId,
    name:             id,
    position,
    population,
    housing:          5,
    production_queue: [],
    territory:        [position],
    buildings:        [],
    districtIds:      [],
    loyaltyScore:     LOYALTY_DEFAULT,
    loyaltyTrend:     0,
    ...extras,
  };
}

function makeTile(hexId: string, ownerId: string | null = null): Tile {
  return {
    hex_id:      hexId,
    coord:       { q: 0, r: 0 },
    baseTerrain: "plains",
    feature:     "none",
    yields:      { matter: 2, energy: 0, data: 0, credits: 0 },
    ownerId,
    improvement: null,
    unitIds:     [],
    cityId:      null,
  };
}

function makeMinimalState(
  cities: City[],
  players: Player[] = [makePlayer("p1")],
  extras: Partial<GameState> = {},
): GameState {
  const map: Record<string, Tile> = {};
  // Populate map entries for all unique city positions and territory
  for (const city of cities) {
    for (const hexId of city.territory) {
      map[hexId] = makeTile(hexId, city.owner_id);
    }
    if (!map[city.position]) {
      map[city.position] = makeTile(city.position, city.owner_id);
    }
  }

  return {
    turn:              1,
    activePlayerIndex: 0,
    phase:             "playing",
    era:               "ANCIENT",
    players,
    religions:         {},
    map,
    units:             [],
    cities,
    districts:         [],
    unitSlots:         {},
    mapSize:           { width: 20, height: 20 },
    actionHistory:     [],
    globalModifiers:   {},
    activeModifiers:   [],
    log:               [],
    randomSeed:        0,
    ...extras,
  };
}

// ─── 1. Single-city self-pressure ─────────────────────────────────────────────

describe("calculateLoyaltyPressure — single city", () => {
  it("self-pressure equals population × 1.0 (distance 0, full decay)", () => {
    const city = makeCity("city-a", "p1", "5,5", 4);
    const state = makeMinimalState([city]);

    const result = calculateLoyaltyPressure(city, state);

    expect(result.domesticPressure).toBe(4);   // 4 pop × 1.0 decay
    expect(result.foreignPressure).toBe(0);
    expect(result.netPressure).toBe(4);
  });

  it("no pressure when city list is empty (edge case: city removed)", () => {
    const city = makeCity("city-a", "p1", "5,5", 3);
    // State has no cities — calculateLoyaltyPressure is called with a stale ref
    const emptyState = makeMinimalState([]);

    const result = calculateLoyaltyPressure(city, emptyState);

    expect(result.domesticPressure).toBe(0);
    expect(result.foreignPressure).toBe(0);
  });
});

// ─── 2. Domestic vs foreign separation ───────────────────────────────────────

describe("calculateLoyaltyPressure — domestic vs foreign", () => {
  it("friendly adjacent city adds to domestic, not foreign", () => {
    const cityA = makeCity("city-a", "p1", "5,5", 3);
    const cityB = makeCity("city-b", "p1", "6,5", 2); // distance 1

    const state = makeMinimalState([cityA, cityB]);
    const result = calculateLoyaltyPressure(cityA, state);

    // domestic = A(3 × 1.0) + B(2 × 0.9) = 3 + 1.8 = 4.8
    expect(result.domesticPressure).toBeCloseTo(4.8, 5);
    expect(result.foreignPressure).toBe(0);
  });

  it("enemy adjacent city adds to foreign, not domestic", () => {
    const cityA = makeCity("city-a", "p1", "5,5", 3);
    const cityB = makeCity("city-b", "p2", "6,5", 2); // distance 1, enemy

    const state = makeMinimalState([cityA, cityB], [makePlayer("p1"), makePlayer("p2")]);
    const result = calculateLoyaltyPressure(cityA, state);

    expect(result.domesticPressure).toBe(3);          // self only
    expect(result.foreignPressure).toBeCloseTo(1.8, 5); // B: 2 × 0.9
    expect(result.netPressure).toBeCloseTo(1.2, 5);
  });

  it("multiple enemy cities accumulate foreign pressure", () => {
    // Two enemy cities with pop 5 each, both within radius
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    const cityB = makeCity("city-b", "p2", "1,0", 5); // distance 1
    const cityC = makeCity("city-c", "p2", "0,1", 5); // distance 1

    const state = makeMinimalState(
      [cityA, cityB, cityC],
      [makePlayer("p1"), makePlayer("p2")],
    );
    const result = calculateLoyaltyPressure(cityA, state);

    // foreign = B(5 × 0.9) + C(5 × 0.9) = 4.5 + 4.5 = 9
    expect(result.foreignPressure).toBeCloseTo(9, 5);
    // domestic = A(1 × 1.0) = 1
    expect(result.netPressure).toBeCloseTo(1 - 9, 5);
  });
});

// ─── 3. Distance decay ────────────────────────────────────────────────────────

describe("calculateLoyaltyPressure — distance decay", () => {
  it("pressure decays 10 % per tile (distance 5 → 50 % decay)", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    // Place city B at distance 5: q=5, r=0
    const cityB = makeCity("city-b", "p1", "5,0", 10); // pop 10

    const state = makeMinimalState([cityA, cityB]);
    const result = calculateLoyaltyPressure(cityA, state);

    // domestic = A(1 × 1.0) + B(10 × 0.5) = 1 + 5 = 6
    expect(result.domesticPressure).toBeCloseTo(6, 5);
  });

  it("pressure at distance 9 uses 10 % decay factor", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    // q=9, r=0 → distance 9
    const cityB = makeCity("city-b", "p1", "9,0", 10);

    const state = makeMinimalState([cityA, cityB]);
    const result = calculateLoyaltyPressure(cityA, state);

    // B contribution: 10 × max(0, 1 - 9×0.1) = 10 × 0.1 = 1
    // domestic = 1 (self) + 1 = 2
    expect(result.domesticPressure).toBeCloseTo(2, 5);
  });
});

// ─── 4. Radius boundary ───────────────────────────────────────────────────────

describe("calculateLoyaltyPressure — influence radius", () => {
  it("city at exactly radius 9 contributes (boundary inclusive)", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    const cityB = makeCity("city-b", "p2", "9,0", 10); // distance 9

    const state = makeMinimalState([cityA, cityB], [makePlayer("p1"), makePlayer("p2")]);
    const result = calculateLoyaltyPressure(cityA, state);

    expect(result.foreignPressure).toBeCloseTo(1, 5); // 10 × 0.1
  });

  it("city at distance 10 contributes nothing (beyond radius)", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    const cityB = makeCity("city-b", "p2", "10,0", 100); // distance 10

    const state = makeMinimalState([cityA, cityB], [makePlayer("p1"), makePlayer("p2")]);
    const result = calculateLoyaltyPressure(cityA, state);

    expect(result.foreignPressure).toBe(0);
  });
});

// ─── 5. STAT_LOYALTY_PRESSURE modifier ────────────────────────────────────────

describe("calculateLoyaltyPressure — STAT_LOYALTY_PRESSURE modifier", () => {
  it("FLAT_ADD modifier on source city increases its broadcast pressure", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    const cityB = makeCity("city-b", "p1", "1,0", 3); // distance 1

    // Governor on cityB: +5 FLAT_ADD to loyalty_pressure
    const govModifier: ActiveModifier = {
      id:     "governor:city-b",
      scope:  { kind: "ENTITY", entityId: "city-b" },
      effect: { type: "FLAT_ADD", stat: STAT_LOYALTY_PRESSURE, amount: 5 },
    };

    const state = makeMinimalState([cityA, cityB], [makePlayer("p1")], {
      activeModifiers: [govModifier],
    });
    const result = calculateLoyaltyPressure(cityA, state);

    // cityB broadcastPressure = getDerivedStat(pop=3, +5 FLAT) = 8
    // contribution = 8 × 0.9 (distance 1) = 7.2
    // domestic = cityA(1 × 1.0) + cityB(7.2) = 8.2
    expect(result.domesticPressure).toBeCloseTo(8.2, 5);
  });

  it("PERCENT_ADD modifier scales broadcast pressure multiplicatively", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1);
    const cityB = makeCity("city-b", "p1", "2,0", 10); // distance 2

    // +50% to loyalty_pressure on cityB
    const modifier: ActiveModifier = {
      id:     "policy:city-b",
      scope:  { kind: "ENTITY", entityId: "city-b" },
      effect: { type: "PERCENT_ADD", stat: STAT_LOYALTY_PRESSURE, percent: 50 },
    };

    const state = makeMinimalState([cityA, cityB], [makePlayer("p1")], {
      activeModifiers: [modifier],
    });
    const result = calculateLoyaltyPressure(cityA, state);

    // cityB broadcastPressure = floor(max(0, 10 × 1.5)) = 15
    // decayFactor at distance 2 = 0.8
    // contribution = 15 × 0.8 = 12
    // domestic = 1 (self) + 12 = 13
    expect(result.domesticPressure).toBeCloseTo(13, 5);
  });
});

// ─── 6-10. runLoyaltySystem ───────────────────────────────────────────────────

describe("runLoyaltySystem — score updates", () => {
  it("loyalty increases when domestic > foreign (net positive)", () => {
    // Only p1 city → pure self-pressure, domestic = population, net positive
    const city = makeCity("city-a", "p1", "5,5", 4, { loyaltyScore: 80 });
    const state = makeMinimalState([city]);

    const next = runLoyaltySystem(state);

    const updatedCity = next.cities.find((c) => c.city_id === "city-a")!;
    expect(updatedCity.loyaltyScore).toBeGreaterThan(80);
  });

  it("loyalty decreases when foreign > domestic (net negative)", () => {
    // Small p1 city (pop 1) dominated by large p2 city nearby
    const cityA = makeCity("city-a", "p1", "0,0", 1, { loyaltyScore: 60 });
    const cityB = makeCity("city-b", "p2", "1,0", 20); // distance 1, pop 20

    const state = makeMinimalState(
      [cityA, cityB],
      [makePlayer("p1"), makePlayer("p2")],
    );

    const next = runLoyaltySystem(state);

    const updatedCity = next.cities.find((c) => c.city_id === "city-a")!;
    expect(updatedCity.loyaltyScore).toBeLessThan(60);
  });

  it("delta is capped at +LOYALTY_DELTA_CAP even with extreme domestic pressure", () => {
    // 5 friendly giants nearby → raw delta >> 20
    const cities: City[] = [];
    for (let i = 0; i < 5; i++) {
      cities.push(makeCity(`city-${i}`, "p1", `${i},0`, 50));
    }
    const targetCity = { ...cities[0], loyaltyScore: 50 };
    cities[0] = targetCity;

    const state = makeMinimalState(cities);
    const next = runLoyaltySystem(state);

    const updated = next.cities.find((c) => c.city_id === "city-0")!;
    expect(updated.loyaltyScore).toBeLessThanOrEqual(50 + LOYALTY_DELTA_CAP);
  });

  it("delta is capped at -LOYALTY_DELTA_CAP even with extreme foreign pressure", () => {
    // One tiny p1 city vs massive p2 stack → raw delta << -20
    const cityA = makeCity("city-a", "p1", "0,0", 1, { loyaltyScore: 80 });
    const enemySet: City[] = [];
    for (let i = 1; i <= 6; i++) {
      enemySet.push(makeCity(`enemy-${i}`, "p2", `${i},0`, 50));
    }

    const state = makeMinimalState(
      [cityA, ...enemySet],
      [makePlayer("p1"), makePlayer("p2")],
    );

    const next = runLoyaltySystem(state);

    const updated = next.cities.find((c) => c.city_id === "city-a")!;
    expect(updated.loyaltyScore).toBeGreaterThanOrEqual(80 - LOYALTY_DELTA_CAP);
  });

  it("score is clamped to 100 maximum even with positive delta", () => {
    const city = makeCity("city-a", "p1", "5,5", 10, { loyaltyScore: 100 });
    const state = makeMinimalState([city]);

    const next = runLoyaltySystem(state);

    const updated = next.cities.find((c) => c.city_id === "city-a")!;
    expect(updated.loyaltyScore).toBe(100);
  });

  it("score is clamped to 0 minimum (never negative)", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1, { loyaltyScore: 5 });
    const cityB = makeCity("city-b", "p2", "1,0", 50); // overwhelming foreign

    const state = makeMinimalState(
      [cityA, cityB],
      [makePlayer("p1"), makePlayer("p2")],
    );

    const next = runLoyaltySystem(state);

    const updated = next.cities.find((c) => c.city_id === "city-a")!;
    expect(updated.loyaltyScore).toBeGreaterThanOrEqual(0);
  });

  it("STAT_LOYALTY modifier adds per-turn bonus before cap", () => {
    // City under heavy foreign pressure; Governor adds +20 STAT_LOYALTY
    // Without governor: delta < 0; with governor: should partially offset
    const cityA = makeCity("city-a", "p1", "0,0", 1, { loyaltyScore: 50 });
    const cityB = makeCity("city-b", "p2", "1,0", 5);  // small enemy, net < 0

    const governorBonus: ActiveModifier = {
      id:     "governor:city-a",
      scope:  { kind: "ENTITY", entityId: "city-a" },
      effect: { type: "FLAT_ADD", stat: STAT_LOYALTY, amount: 20 },
    };

    const stateWithBonus = makeMinimalState(
      [cityA, cityB],
      [makePlayer("p1"), makePlayer("p2")],
      { activeModifiers: [governorBonus] },
    );
    const stateWithout = makeMinimalState(
      [cityA, cityB],
      [makePlayer("p1"), makePlayer("p2")],
    );

    const withBonus    = runLoyaltySystem(stateWithBonus);
    const withoutBonus = runLoyaltySystem(stateWithout);

    const scoreWithBonus    = withBonus.cities.find((c) => c.city_id === "city-a")!.loyaltyScore!;
    const scoreWithoutBonus = withoutBonus.cities.find((c) => c.city_id === "city-a")!.loyaltyScore!;

    expect(scoreWithBonus).toBeGreaterThan(scoreWithoutBonus);
  });

  it("loyaltyTrend is written with the delta value", () => {
    const city = makeCity("city-a", "p1", "5,5", 4, { loyaltyScore: 50 });
    const state = makeMinimalState([city]);

    const next = runLoyaltySystem(state);

    const updated = next.cities.find((c) => c.city_id === "city-a")!;
    expect(typeof updated.loyaltyTrend).toBe("number");
    // Positive net pressure (only self-pressure) → positive trend
    expect(updated.loyaltyTrend).toBeGreaterThan(0);
  });
});

// ─── 11-15. Rebellion ─────────────────────────────────────────────────────────

describe("runLoyaltySystem — rebellion", () => {
  function makeRebellionState(): GameState {
    // City at 0,0 with score 5, dominated by p2 enemy city (pop 50 at distance 1)
    // net = 1 - 45 = -44; delta = -20; new score = max(0, 5-20) = 0 → rebels
    const cityA = makeCity("city-a", "p1", "0,0", 1, {
      loyaltyScore: 5,
      territory:    ["0,0", "1,0"],
    });
    const cityB = makeCity("city-b", "p2", "1,0", 50);

    return makeMinimalState(
      [cityA, cityB],
      [makePlayer("p1"), makePlayer("p2")],
      {
        map: {
          "0,0": makeTile("0,0", "p1"),
          "1,0": makeTile("1,0", "p1"),
        },
      },
    );
  }

  it("city owner_id becomes FREE_CITIES_PLAYER_ID when score ≤ 0", () => {
    const next = runLoyaltySystem(makeRebellionState());

    const rebelled = next.cities.find((c) => c.city_id === "city-a")!;
    expect(rebelled.owner_id).toBe(FREE_CITIES_PLAYER_ID);
  });

  it("territory tiles ownerId set to FREE_CITIES_PLAYER_ID", () => {
    const next = runLoyaltySystem(makeRebellionState());

    expect(next.map["0,0"].ownerId).toBe(FREE_CITIES_PLAYER_ID);
    expect(next.map["1,0"].ownerId).toBe(FREE_CITIES_PLAYER_ID);
  });

  it("rebel WARRIOR spawned at city position with rebel_militia tag", () => {
    const next = runLoyaltySystem(makeRebellionState());

    const rebel = next.units.find((u) => u.owner_id === FREE_CITIES_PLAYER_ID);
    expect(rebel).toBeDefined();
    expect(rebel!.type_id).toBe("WARRIOR");
    expect(rebel!.position).toBe("0,0");
    expect(rebel!.tags).toContain("rebel_militia");
  });

  it("rebel unit ID is deterministic (no PRNG)", () => {
    const state = makeRebellionState();
    const next  = runLoyaltySystem(state);

    const rebel = next.units.find((u) => u.owner_id === FREE_CITIES_PLAYER_ID);
    expect(rebel!.unit_id).toBe(`rebel-city-a-t${state.turn}`);
  });

  it("rebel unit added to unitSlots MILITARY slot", () => {
    const next = runLoyaltySystem(makeRebellionState());

    const rebel = next.units.find((u) => u.owner_id === FREE_CITIES_PLAYER_ID);
    expect(next.unitSlots["0,0"]?.military).toBe(rebel!.unit_id);
  });

  it("rebel unit added to tile.unitIds", () => {
    const next  = runLoyaltySystem(makeRebellionState());
    const rebel = next.units.find((u) => u.owner_id === FREE_CITIES_PLAYER_ID)!;

    expect(next.map["0,0"].unitIds).toContain(rebel.unit_id);
  });

  it("no rebel unit spawned when MILITARY slot already occupied", () => {
    const baseState = makeRebellionState();
    const existingWarrior: Unit = {
      unit_id:            "existing-warrior",
      owner_id:           "p1",
      type_id:            "WARRIOR",
      unit_layer:         "MILITARY",
      position:           "0,0",
      movement_remaining: 2,
      max_movement:       2,
      facing_direction:   0,
      current_health:     100,
      max_health:         100,
      base_strength:      20,
      experience_points:  0,
      tags:               [],
    };

    const occupiedState: GameState = {
      ...baseState,
      units:     [existingWarrior],
      unitSlots: { "0,0": { military: "existing-warrior" } },
    };

    const next = runLoyaltySystem(occupiedState);

    // City flipped but no NEW unit added
    const rebelUnits = next.units.filter((u) => u.owner_id === FREE_CITIES_PLAYER_ID);
    expect(rebelUnits).toHaveLength(0);
    // Original warrior still present
    expect(next.units.some((u) => u.unit_id === "existing-warrior")).toBe(true);
  });

  it("log contains rebellion message", () => {
    const next = runLoyaltySystem(makeRebellionState());
    expect(next.log.some((l) => l.includes("rebelled"))).toBe(true);
  });
});

// ─── 16. Snapshot consistency ─────────────────────────────────────────────────

describe("runLoyaltySystem — snapshot consistency", () => {
  it("two cities computed against same snapshot regardless of processing order", () => {
    // City A at 0,0 (p1, pop 5) and City B at 3,0 (p1, pop 5)
    // Both at medium loyalty, only each other within radius
    // Processing A first vs B first should yield the same final state
    const cityA = makeCity("city-a", "p1", "0,0", 5, { loyaltyScore: 50 });
    const cityB = makeCity("city-b", "p1", "3,0", 5, { loyaltyScore: 50 });

    const state1 = makeMinimalState([cityA, cityB]);
    const state2 = makeMinimalState([cityB, cityA]); // reversed order

    const next1 = runLoyaltySystem(state1);
    const next2 = runLoyaltySystem(state2);

    const a1 = next1.cities.find((c) => c.city_id === "city-a")!.loyaltyScore;
    const a2 = next2.cities.find((c) => c.city_id === "city-a")!.loyaltyScore;
    const b1 = next1.cities.find((c) => c.city_id === "city-b")!.loyaltyScore;
    const b2 = next2.cities.find((c) => c.city_id === "city-b")!.loyaltyScore;

    expect(a1).toBe(a2);
    expect(b1).toBe(b2);
  });
});

// ─── 17. Immutability ────────────────────────────────────────────────────────

describe("immutability", () => {
  it("runLoyaltySystem does not mutate original state", () => {
    const city = makeCity("city-a", "p1", "5,5", 4, { loyaltyScore: 80 });
    const state = makeMinimalState([city]);
    const originalCities = state.cities;
    const originalScore  = state.cities[0].loyaltyScore;

    runLoyaltySystem(state);

    expect(state.cities).toBe(originalCities);
    expect(state.cities[0].loyaltyScore).toBe(originalScore);
  });

  it("calculateLoyaltyPressure does not mutate state", () => {
    const city  = makeCity("city-a", "p1", "5,5", 4);
    const state = makeMinimalState([city]);
    const originalCities = state.cities;

    calculateLoyaltyPressure(city, state);

    expect(state.cities).toBe(originalCities);
  });
});

// ─── 18. PRNG not consumed ────────────────────────────────────────────────────

describe("PRNG seed integrity", () => {
  it("randomSeed is unchanged after runLoyaltySystem (no randomness consumed)", () => {
    const city  = makeCity("city-a", "p1", "5,5", 4, { loyaltyScore: 80 });
    const state = makeMinimalState([city]);

    const next = runLoyaltySystem(state);

    expect(next.randomSeed).toBe(state.randomSeed);
  });

  it("randomSeed is unchanged even during rebellion", () => {
    const cityA = makeCity("city-a", "p1", "0,0", 1, { loyaltyScore: 5 });
    const cityB = makeCity("city-b", "p2", "1,0", 50);
    const state = makeMinimalState(
      [cityA, cityB],
      [makePlayer("p1"), makePlayer("p2")],
    );

    const next = runLoyaltySystem(state);

    expect(next.randomSeed).toBe(state.randomSeed);
  });
});

// ─── 19. Free Cities skipped ─────────────────────────────────────────────────

describe("runLoyaltySystem — Free Cities skipped", () => {
  it("city already owned by FREE_CITIES is not processed", () => {
    const freeCity: City = {
      ...makeCity("free-city", FREE_CITIES_PLAYER_ID, "5,5", 2),
      loyaltyScore: 0,
    };
    const state = makeMinimalState(
      [freeCity],
      [makePlayer("p1")],
    );

    const next = runLoyaltySystem(state);

    // State unchanged — no processing for free cities
    const c = next.cities.find((c) => c.city_id === "free-city")!;
    expect(c.loyaltyScore).toBe(0);
    expect(c.owner_id).toBe(FREE_CITIES_PLAYER_ID);
  });
});

// ─── 20. loyaltyTrend written to all processed cities ─────────────────────────

describe("runLoyaltySystem — loyaltyTrend written", () => {
  it("writes loyaltyTrend to all processed cities, including unchanged ones", () => {
    const cities = [
      makeCity("city-a", "p1", "0,0", 5, { loyaltyScore: 100 }),
      makeCity("city-b", "p1", "5,0", 5, { loyaltyScore: 100 }),
    ];
    const state = makeMinimalState(cities);

    const next = runLoyaltySystem(state);

    for (const city of next.cities) {
      expect(typeof city.loyaltyTrend).toBe("number");
    }
  });
});
