/**
 * @module modifiers/registry
 * @description Static data registry for blueprint-driven modifier IDs.
 */

import type { UnitClass } from "../blueprints/types";
import type { Effect, Requirement } from "./types";
import {
  STAT_COMBAT_EXPERIENCE,
  STAT_GREAT_ENGINEER_POINTS,
  STAT_PRODUCTION,
} from "./types";

export type ModifierTemplateTarget =
  | { readonly kind: "SOURCE_ENTITY" }
  | { readonly kind: "OWNER_CITIES" }
  | { readonly kind: "OWNER_UNITS" }
  | { readonly kind: "OWNER_UNITS_OF_CLASS"; readonly unitClass: UnitClass };

export interface ModifierTemplateEffect {
  readonly target: ModifierTemplateTarget;
  readonly effect: Effect;
  readonly requirement?: Requirement;
}

export interface ModifierTemplate {
  readonly effects: readonly ModifierTemplateEffect[];
}

const GREAT_ENGINEER_POINTS_TEMPLATE: ModifierTemplate = {
  effects: [
    {
      target: { kind: "SOURCE_ENTITY" },
      effect: { type: "FLAT_ADD", stat: STAT_GREAT_ENGINEER_POINTS, amount: 1 },
    },
  ],
};

const POWERED_PRODUCTION_TEMPLATE: ModifierTemplate = {
  effects: [
    {
      target: { kind: "SOURCE_ENTITY" },
      effect: { type: "FLAT_ADD", stat: STAT_PRODUCTION, amount: 4 },
    },
  ],
};

function combatExperienceEffect(unitClass: UnitClass): ModifierTemplateEffect {
  return {
    target: { kind: "OWNER_UNITS_OF_CLASS", unitClass },
    effect: { type: "PERCENT_ADD", stat: STAT_COMBAT_EXPERIENCE, percent: 25 },
  };
}

export const MODIFIER_REGISTRY: Readonly<Record<string, ModifierTemplate>> = {
  MOD_GREAT_ENGINEER_POINTS: GREAT_ENGINEER_POINTS_TEMPLATE,
  MOD_GREAT_ENGINEER_POINT_GRANT: GREAT_ENGINEER_POINTS_TEMPLATE,
  MOD_POWERED_PRODUCTION_BONUS: POWERED_PRODUCTION_TEMPLATE,
  MOD_UNIT_COMBAT_EXPERIENCE_MELEE_RANGED: {
    effects: [
      combatExperienceEffect("MELEE"),
      combatExperienceEffect("RANGED"),
    ],
  },
};
