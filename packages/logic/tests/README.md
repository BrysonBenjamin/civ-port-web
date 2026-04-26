# @civ/logic — Test Suite

Tests for the deterministic state machine. Because every state transition is a
pure function `(state, command) => newState`, tests require no mocks or stubs —
only input states and expected output states.

## Planned Test Coverage

| Module | Test file | Status |
|--------|-----------|--------|
| `produceNextState` | `state/store.test.ts` | Planned |
| `MoveAction` | `actions/handlers/move.test.ts` | Planned |
| `AttackAction` | `actions/handlers/attack.test.ts` | Planned |
| `FoundCityAction` | `actions/handlers/foundCity.test.ts` | Planned |
| `BuildImprovementAction` | `actions/handlers/buildImprovement.test.ts` | Planned |
| `runProductionSystem` | `systems/economy/productionSystem.test.ts` | Planned |
| `runGrowthSystem` | `systems/economy/growthSystem.test.ts` | Planned |
| `runHealingSystem` | `systems/healingSystem.test.ts` | Planned |
| `PRNG` | `utils/prng.test.ts` | Planned |
| `HexMath` | `utils/hexMath.test.ts` | Planned |

## Test Pattern

```typescript
import { produceNextState } from "../src/state/store";
import { createTestState } from "./helpers/fixtures";

it("MOVE_UNIT updates unit position", () => {
  const state = createTestState();
  const next = produceNextState(state, {
    type: "MOVE_UNIT",
    unit_id: "u1",
    target_hex: "4,3",
  });
  expect(next.units.find(u => u.unit_id === "u1")?.position).toBe("4,3");
});
```

## Determinism Invariant

Every test must be reproducible with the same seed. Never use `Math.random()`
in test fixtures — use `GameState.randomSeed` and `PRNG.nextRandom()`.
