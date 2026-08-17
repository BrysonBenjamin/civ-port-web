import { UNIT_BLUEPRINTS } from "../blueprints";
import type { IUnitBlueprint } from "../blueprints/types";
import type { UnitLayer } from "../types";
import { UNIT_TEMPLATES, type UnitTemplate } from "../types";

export interface ResolvedRuntimeUnitTemplate {
  readonly blueprintId: string;
  readonly blueprint: IUnitBlueprint;
  readonly template: UnitTemplate;
}

export function normalizeRuntimeUnitTypeId(typeId: string): string {
  return typeId.startsWith("UNIT_") ? typeId.slice("UNIT_".length) : typeId;
}

function resolveUnitLayer(runtimeTypeId: string, blueprint: IUnitBlueprint): UnitLayer {
  if (runtimeTypeId === "TRADER") return "TRADE";
  if (blueprint.class === "SUPPORT") return "SUPPORT";
  if (blueprint.class === "CIVILIAN" || blueprint.class === "RELIGIOUS") {
    return "CIVILIAN";
  }
  return "MILITARY";
}

function resolveBlueprintTags(blueprint: IUnitBlueprint): readonly string[] {
  const tags = [
    ...(blueprint.combat_ranged !== undefined ? ["ranged_attack"] : []),
    ...(blueprint.required_resource
      ? [`requires_${blueprint.required_resource.replace(/^RESOURCE_/, "").toLowerCase()}`]
      : []),
    ...(blueprint.modifiers ?? []).map((modifier) => modifier.toLowerCase()),
  ];

  return tags.filter((tag, index) => tags.indexOf(tag) === index);
}

function resolveMaxCharges(blueprint: IUnitBlueprint): number | undefined {
  const chargeModifier = blueprint.modifiers?.find((modifier) =>
    /^CHARGE_SYSTEM_\d+$/.test(modifier),
  );
  if (!chargeModifier) return undefined;

  const charges = Number(chargeModifier.slice("CHARGE_SYSTEM_".length));
  return Number.isFinite(charges) && charges > 0 ? charges : undefined;
}

function deriveRuntimeTemplate(
  runtimeTypeId: string,
  blueprint: IUnitBlueprint,
): UnitTemplate {
  const unitLayer = resolveUnitLayer(runtimeTypeId, blueprint);
  const maxCharges = resolveMaxCharges(blueprint);

  return {
    type_id: runtimeTypeId,
    unit_layer: unitLayer,
    max_health: unitLayer === "MILITARY" ? 100 : 50,
    base_strength: blueprint.combat_melee ?? blueprint.combat_ranged ?? 0,
    max_movement: blueprint.movement,
    tags: resolveBlueprintTags(blueprint),
    ...(maxCharges === undefined ? {} : { max_charges: maxCharges }),
  };
}

/**
 * Resolve either a content-catalog `UNIT_*` ID or a canonical runtime ID to the
 * same spawn template. Hand-authored core templates win because they carry the
 * mechanics-specific tags and health values used by the current runtime.
 */
export function resolveRuntimeUnitTemplate(
  typeId: string,
): ResolvedRuntimeUnitTemplate | null {
  const runtimeTypeId = normalizeRuntimeUnitTypeId(typeId);
  const blueprintId = `UNIT_${runtimeTypeId}`;
  const blueprint = UNIT_BLUEPRINTS[blueprintId];
  if (!blueprint) return null;

  return {
    blueprintId,
    blueprint,
    template: UNIT_TEMPLATES[runtimeTypeId]
      ?? deriveRuntimeTemplate(runtimeTypeId, blueprint),
  };
}
