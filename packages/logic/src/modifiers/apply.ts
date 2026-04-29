/**
 * @module modifiers/apply
 * @description Regenerates blueprint-backed ActiveModifiers from the current
 * GameState using the static modifier registry.
 */

import { BUILDING_BLUEPRINTS } from "../blueprints/data/buildings";
import { DISTRICT_BLUEPRINTS } from "../blueprints/data/districts";
import { UNIT_BLUEPRINTS } from "../blueprints/data/units";
import type {
  City,
  District,
  GameState,
  Unit,
} from "../types";
import type {
  ActiveModifier,
  ModifierScope,
  ModifierSource,
} from "./types";
import { MODIFIER_REGISTRY, type ModifierTemplateTarget } from "./registry";

function resolveUnitBlueprintId(typeId: string): string | null {
  if (UNIT_BLUEPRINTS[typeId]) return typeId;

  const prefixed = `UNIT_${typeId}`;
  return UNIT_BLUEPRINTS[prefixed] ? prefixed : null;
}

function districtBlueprintKey(district: District): string {
  return `DISTRICT_${district.type}`;
}

function isRegistryModifier(modifier: ActiveModifier): boolean {
  return modifier.source?.engine === "MODIFIER_REGISTRY";
}

function sourceMatchesScope(
  source: ModifierSource,
  scope: ModifierScope,
  state: GameState,
): boolean {
  switch (scope.kind) {
    case "ENTITY":
      return source.originId === scope.entityId;

    case "ALL_CITIES_OF_PLAYER":
      return source.originKind === "CITY" && source.ownerId === scope.playerId;

    case "ALL_UNITS_OF_PLAYER":
      return source.originKind === "UNIT" && source.ownerId === scope.playerId;

    case "ALL_UNITS_OF_TYPE": {
      if (source.originKind !== "UNIT" || source.ownerId !== scope.playerId) return false;
      const unit = state.units.find((candidate) => candidate.unit_id === source.originId);
      if (!unit) return false;

      return (resolveUnitBlueprintId(unit.type_id) ?? unit.type_id)
        === (resolveUnitBlueprintId(scope.typeId) ?? scope.typeId);
    }

    case "ALL_UNITS_OF_CLASS": {
      if (source.originKind !== "UNIT" || source.ownerId !== scope.playerId) return false;
      const unit = state.units.find((candidate) => candidate.unit_id === source.originId);
      if (!unit) return false;

      const blueprintId = resolveUnitBlueprintId(unit.type_id);
      return blueprintId !== null && UNIT_BLUEPRINTS[blueprintId].class === scope.unitClass;
    }

    case "GLOBAL":
      return true;
  }
}

function resolveTargetScope(
  target: ModifierTemplateTarget,
  source: ModifierSource,
): ActiveModifier["scope"] {
  switch (target.kind) {
    case "SOURCE_ENTITY":
      return { kind: "ENTITY", entityId: source.originId };
    case "OWNER_CITIES":
      return { kind: "ALL_CITIES_OF_PLAYER", playerId: source.ownerId };
    case "OWNER_UNITS":
      return { kind: "ALL_UNITS_OF_PLAYER", playerId: source.ownerId };
    case "OWNER_UNITS_OF_CLASS":
      return {
        kind: "ALL_UNITS_OF_CLASS",
        playerId: source.ownerId,
        unitClass: target.unitClass,
      };
  }
}

function buildModifierId(
  source: ModifierSource,
  attachmentKind: "building" | "district" | "unit",
  attachmentId: string,
  modifierId: string,
  effectIndex: number,
): string {
  return `registry:${source.originKind}:${source.originId}:${attachmentKind}:${attachmentId}:${modifierId}:${effectIndex}`;
}

function expandModifierTemplate(
  source: ModifierSource,
  attachmentKind: "building" | "district" | "unit",
  attachmentId: string,
  modifierId: string,
): ActiveModifier[] {
  const template = MODIFIER_REGISTRY[modifierId];
  if (!template) return [];

  return template.effects.map((entry, effectIndex) => ({
    id: buildModifierId(source, attachmentKind, attachmentId, modifierId, effectIndex),
    scope: resolveTargetScope(entry.target, source),
    requirement: entry.requirement,
    effect: entry.effect,
    source,
  }));
}

function collectCityModifiers(
  state: GameState,
  city: City,
): ActiveModifier[] {
  const source: ModifierSource = {
    engine: "MODIFIER_REGISTRY",
    originKind: "CITY",
    originId: city.city_id,
    ownerId: city.owner_id,
  };

  const modifiers: ActiveModifier[] = [];

  for (const districtId of city.districtIds) {
    const district = state.districts.find((candidate) => candidate.district_id === districtId);
    if (!district) continue;

    const blueprint = DISTRICT_BLUEPRINTS[districtBlueprintKey(district)];
    if (!blueprint?.modifiers) continue;

    for (const modifierId of blueprint.modifiers) {
      modifiers.push(
        ...expandModifierTemplate(source, "district", district.district_id, modifierId),
      );
    }
  }

  for (const buildingId of city.buildings) {
    const blueprint = BUILDING_BLUEPRINTS[buildingId];
    if (!blueprint?.modifiers) continue;

    for (const modifierId of blueprint.modifiers) {
      modifiers.push(
        ...expandModifierTemplate(source, "building", buildingId, modifierId),
      );
    }
  }

  return modifiers;
}

function collectUnitModifiers(unit: Unit): ActiveModifier[] {
  const blueprintId = resolveUnitBlueprintId(unit.type_id);
  if (!blueprintId) return [];

  const blueprint = UNIT_BLUEPRINTS[blueprintId];
  if (!blueprint.modifiers?.length) return [];

  const source: ModifierSource = {
    engine: "MODIFIER_REGISTRY",
    originKind: "UNIT",
    originId: unit.unit_id,
    ownerId: unit.owner_id,
  };

  const modifiers: ActiveModifier[] = [];
  for (const modifierId of blueprint.modifiers) {
    modifiers.push(
      ...expandModifierTemplate(source, "unit", blueprintId, modifierId),
    );
  }

  return modifiers;
}

/**
 * Rebuild blueprint-backed modifiers for sources covered by `scope`.
 *
 * Dynamic modifiers created by policies, tech unlocks, and systems are preserved.
 * Registry-generated modifiers for matching sources are replaced atomically.
 */
export function applyModifiers(
  state: GameState,
  scope: ModifierScope,
): GameState {
  const retained = state.activeModifiers.filter((modifier) => {
    if (!isRegistryModifier(modifier) || !modifier.source) return true;
    return !sourceMatchesScope(modifier.source, scope, state);
  });

  const generated: ActiveModifier[] = [];

  for (const city of state.cities) {
    const source: ModifierSource = {
      engine: "MODIFIER_REGISTRY",
      originKind: "CITY",
      originId: city.city_id,
      ownerId: city.owner_id,
    };

    if (!sourceMatchesScope(source, scope, state)) continue;
    generated.push(...collectCityModifiers(state, city));
  }

  for (const unit of state.units) {
    const source: ModifierSource = {
      engine: "MODIFIER_REGISTRY",
      originKind: "UNIT",
      originId: unit.unit_id,
      ownerId: unit.owner_id,
    };

    if (!sourceMatchesScope(source, scope, state)) continue;
    generated.push(...collectUnitModifiers(unit));
  }

  return {
    ...state,
    activeModifiers: [...retained, ...generated],
  };
}
