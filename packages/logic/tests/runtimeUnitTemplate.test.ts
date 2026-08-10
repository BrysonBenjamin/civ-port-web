import { describe, expect, it } from "vitest";
import { UNIT_BLUEPRINTS } from "../src/blueprints";
import {
  normalizeRuntimeUnitTypeId,
  resolveRuntimeUnitTemplate,
} from "../src/utils/runtimeUnitTemplate";

describe("runtime unit template catalog", () => {
  it("resolves every queueable unit blueprint to one canonical runtime template", () => {
    for (const [blueprintId, blueprint] of Object.entries(UNIT_BLUEPRINTS)) {
      const resolved = resolveRuntimeUnitTemplate(blueprintId);

      expect(resolved, blueprintId).not.toBeNull();
      expect(resolved?.blueprint).toBe(blueprint);
      expect(resolved?.template.type_id).toBe(normalizeRuntimeUnitTypeId(blueprintId));
      expect(resolved?.template.max_movement).toBeGreaterThanOrEqual(0);
      expect(resolved?.template.max_health).toBeGreaterThan(0);
      expect(["MILITARY", "CIVILIAN", "SUPPORT", "TRADE"]).toContain(
        resolved?.template.unit_layer,
      );
    }
  });

  it("maps specialized blueprint classes into the runtime stacking layers", () => {
    expect(resolveRuntimeUnitTemplate("UNIT_TRADER")?.template.unit_layer).toBe("TRADE");
    expect(resolveRuntimeUnitTemplate("UNIT_MISSIONARY")?.template.unit_layer).toBe("CIVILIAN");
    expect(resolveRuntimeUnitTemplate("UNIT_BATTERING_RAM")?.template.unit_layer).toBe("SUPPORT");
    expect(resolveRuntimeUnitTemplate("UNIT_FIGHTER")?.template.unit_layer).toBe("MILITARY");
  });

  it("derives charge and ranged tags while preserving richer core templates", () => {
    expect(resolveRuntimeUnitTemplate("UNIT_MISSIONARY")?.template.max_charges).toBe(2);
    expect(resolveRuntimeUnitTemplate("UNIT_SKIRMISHER")?.template.tags).toContain("ranged_attack");
    expect(resolveRuntimeUnitTemplate("UNIT_BUILDER")?.template).toMatchObject({
      type_id: "BUILDER",
      unit_layer: "CIVILIAN",
      max_charges: 3,
    });
  });

  it("rejects IDs outside the authoritative unit catalog", () => {
    expect(resolveRuntimeUnitTemplate("UNIT_NOT_REAL")).toBeNull();
  });
});
