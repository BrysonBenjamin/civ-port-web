import { describe, expect, it } from "vitest";
import type { Player, YieldModifier } from "../src/types";
import {
  addYield,
  canAfford,
  deductCost,
  scaleYields,
  sumYields,
} from "../src/utils/economyMath";

const ZERO_YIELDS: YieldModifier = {
  food: 0,
  production: 0,
  gold: 0,
  science: 0,
  culture: 0,
  faith: 0,
};

function makePlayer(): Player {
  return {
    player_id: "p1",
    name: "Player 1",
    color: "#000",
    isHuman: true,
    treasury: { gold: 20, faith: 5 },
    visibility: {},
    techUnlocks: {},
    diplomaticRelations: {},
    unlockedCards: [],
    activeGovernment: null,
    unlockedEurekas: [],
  };
}

describe("six-yield economy math", () => {
  it("keeps affordability and costs limited to Gold and Faith", () => {
    const player = makePlayer();

    expect(canAfford(player, { gold: 20, faith: 5 })).toBe(true);
    expect(canAfford(player, { gold: 21 })).toBe(false);
    expect(deductCost(player, { gold: 7, faith: 2 }).treasury).toEqual({
      gold: 13,
      faith: 3,
    });
    expect(player.treasury).toEqual({ gold: 20, faith: 5 });
  });

  it("credits only Gold and Faith instead of inventing stockpiles", () => {
    const player = makePlayer();
    const yields: YieldModifier = {
      food: 4,
      production: 3,
      gold: 2,
      science: 6,
      culture: 7,
      faith: 1,
    };

    expect(addYield(player, yields).treasury).toEqual({ gold: 22, faith: 6 });
    expect(player.treasury).toEqual({ gold: 20, faith: 5 });
  });

  it("sums and scales every yield independently without mutating inputs", () => {
    const left: YieldModifier = { ...ZERO_YIELDS, food: 2, gold: 3, faith: 4 };
    const right: YieldModifier = { ...ZERO_YIELDS, production: 5, science: 6, culture: 7 };

    expect(sumYields(left, right)).toEqual({
      food: 2,
      production: 5,
      gold: 3,
      science: 6,
      culture: 7,
      faith: 4,
    });
    expect(scaleYields(sumYields(left, right), 1.5)).toEqual({
      food: 3,
      production: 7,
      gold: 4,
      science: 9,
      culture: 10,
      faith: 6,
    });
    expect(left).toEqual({ ...ZERO_YIELDS, food: 2, gold: 3, faith: 4 });
    expect(right).toEqual({ ...ZERO_YIELDS, production: 5, science: 6, culture: 7 });
  });
});
