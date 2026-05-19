import { describe, expect, it } from "vitest";
import {
  REQUIRED_VISUAL_PACK_COVERAGE,
  VISUAL_PACK_GROUPS,
  VISUAL_PACK_MANIFESTS,
  getMissingRequiredVisualPackCoverage,
} from "@civ/assets";
import {
  PLAY_DEFAULT_RENDER_PROFILE,
  PLAY_RENDER_PROFILE_GROUPS,
  PLAY_RENDER_PROFILE_OPTIONS,
  resolvePlayRenderProfile,
} from "./playRenderProfiles";

describe("playRenderProfiles", () => {
  it("derives play look options directly from the shared visual pack registry", () => {
    expect(PLAY_RENDER_PROFILE_OPTIONS.map((option) => option.value)).toEqual(
      VISUAL_PACK_MANIFESTS.map((manifest) => manifest.id),
    );
    expect(PLAY_RENDER_PROFILE_GROUPS.map((group) => group.id)).toEqual(
      VISUAL_PACK_GROUPS.map((group) => group.id),
    );
  });

  it("defaults invalid or missing profiles to lowPolyFacets", () => {
    expect(resolvePlayRenderProfile(null)).toBe(PLAY_DEFAULT_RENDER_PROFILE);
    expect(resolvePlayRenderProfile("totally-not-real")).toBe(PLAY_DEFAULT_RENDER_PROFILE);
  });

  it("requires full checklist coverage on any pack marked required", () => {
    for (const manifest of VISUAL_PACK_MANIFESTS) {
      if (manifest.contractMode !== "required") {
        continue;
      }

      expect(getMissingRequiredVisualPackCoverage(manifest.id)).toEqual([]);
      expect(manifest.requiredCoverage).toEqual(REQUIRED_VISUAL_PACK_COVERAGE);
    }
  });
});
