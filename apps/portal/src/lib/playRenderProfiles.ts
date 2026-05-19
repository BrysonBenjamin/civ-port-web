import {
  VISUAL_PACK_GROUPS,
  VISUAL_PACK_MANIFESTS,
  getVisualPackCoverageSummary,
  getVisualPackManifest,
  isVisualPackId,
  resolveVisualPackId,
  type VisualPackGroup,
  type VisualPackId,
} from "@civ/assets";

export const PLAY_DEFAULT_RENDER_PROFILE = "lowPolyFacets" as const satisfies VisualPackId;

export type PlayRenderProfile = VisualPackId;
export type PlayRenderProfileGroup = VisualPackGroup;

export const PLAY_RENDER_PROFILE_OPTIONS = VISUAL_PACK_MANIFESTS.map((manifest) => {
  const coverage = getVisualPackCoverageSummary(manifest.id);
  return {
    value: manifest.id,
    label: manifest.label,
    group: manifest.group,
    description: manifest.description,
    contractMode: manifest.contractMode,
    completedCoverage: coverage.completedCount,
    requiredCoverage: coverage.requiredCount,
    coverageComplete: coverage.complete,
  };
}) satisfies readonly {
  readonly value: VisualPackId;
  readonly label: string;
  readonly group: VisualPackGroup;
  readonly description: string;
  readonly contractMode: "required" | "reference";
  readonly completedCoverage: number;
  readonly requiredCoverage: number;
  readonly coverageComplete: boolean;
}[];

export const PLAY_RENDER_PROFILE_GROUPS = VISUAL_PACK_GROUPS;

const PLAY_RENDER_PROFILE_LOOKUP = new Map(
  PLAY_RENDER_PROFILE_OPTIONS.map((option) => [option.value, option]),
);

export function isPlayRenderProfile(value: string | null | undefined): value is PlayRenderProfile {
  return isVisualPackId(value);
}

export function resolvePlayRenderProfile(value: string | null | undefined): PlayRenderProfile {
  return resolveVisualPackId(value, PLAY_DEFAULT_RENDER_PROFILE);
}

export function getPlayRenderProfileLabel(profile: PlayRenderProfile): string {
  return getVisualPackManifest(profile).label;
}

export function getPlayRenderProfileOption(profile: PlayRenderProfile) {
  return PLAY_RENDER_PROFILE_LOOKUP.get(profile) ?? PLAY_RENDER_PROFILE_LOOKUP.get(PLAY_DEFAULT_RENDER_PROFILE)!;
}
