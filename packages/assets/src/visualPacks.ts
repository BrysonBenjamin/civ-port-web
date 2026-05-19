export const ENGINE_RENDER_PROFILE_IDS = [
  "lowPolyFacets",
  "gameDemo",
  "production",
  "default",
  "reliefBakedAtlas",
  "reliefSplatLite",
  "reliefMeshStamps",
  "reliefImpostorRamp",
  "lowPolyTokens",
] as const;

export type VisualPackId = (typeof ENGINE_RENDER_PROFILE_IDS)[number];
export type VisualPackGroup = "recommended" | "legacy" | "experimental";
export type VisualPackContractMode = "required" | "reference";

export const GRAPHIC_PACK_COVERAGE_IDS = [
  "terrain-foundations",
  "terrain-relief-physics",
  "feature-legality-matrix",
  "water-and-frozen-features",
  "tectonic-and-volcanic-features",
  "edge-state-matrix",
  "visibility-state-matrix",
  "ownership-and-city-borders",
  "resource-foundations",
  "improvement-foundations",
  "unit-selection-read",
  "city-center-cues",
] as const;

export type GraphicPackCoverageId = (typeof GRAPHIC_PACK_COVERAGE_IDS)[number];

export interface VisualPackManifest {
  readonly id: VisualPackId;
  readonly label: string;
  readonly description: string;
  readonly group: VisualPackGroup;
  readonly engineRenderProfile: VisualPackId;
  readonly contractMode: VisualPackContractMode;
  readonly requiredCoverage: readonly GraphicPackCoverageId[];
}

export const VISUAL_PACK_GROUPS = [
  {
    id: "recommended",
    label: "Recommended",
  },
  {
    id: "legacy",
    label: "Legacy / Baseline",
  },
  {
    id: "experimental",
    label: "Experimental looks",
    note: "May be ugly as shit.",
  },
] as const satisfies readonly {
  readonly id: VisualPackGroup;
  readonly label: string;
  readonly note?: string;
}[];

export const REQUIRED_VISUAL_PACK_COVERAGE = [
  "terrain-foundations",
  "terrain-relief-physics",
  "feature-legality-matrix",
  "water-and-frozen-features",
  "tectonic-and-volcanic-features",
  "edge-state-matrix",
  "visibility-state-matrix",
  "ownership-and-city-borders",
  "resource-foundations",
  "improvement-foundations",
  "unit-selection-read",
  "city-center-cues",
] as const satisfies readonly GraphicPackCoverageId[];

export const VISUAL_PACK_MANIFESTS = [
  {
    id: "lowPolyFacets",
    label: "Low Poly Facets",
    description: "Fast faceted land with the richer ocean pass layered back in.",
    group: "recommended",
    engineRenderProfile: "lowPolyFacets",
    contractMode: "required",
    requiredCoverage: REQUIRED_VISUAL_PACK_COVERAGE,
  },
  {
    id: "gameDemo",
    label: "Game Demo",
    description: "Current demo-friendly relief shading with fuller terrain treatment.",
    group: "legacy",
    engineRenderProfile: "gameDemo",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "production",
    label: "Production Fast",
    description: "Lean production baseline for performance comparisons.",
    group: "legacy",
    engineRenderProfile: "production",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "default",
    label: "Default Rich",
    description: "Original rich terrain graph, shadows, and heavier scene treatment.",
    group: "legacy",
    engineRenderProfile: "default",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "reliefBakedAtlas",
    label: "Relief Baked Atlas",
    description: "Atlas-sampled relief shading experiment.",
    group: "experimental",
    engineRenderProfile: "reliefBakedAtlas",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "reliefSplatLite",
    label: "Relief Splat Lite",
    description: "Lightweight splat and slope-mask terrain test.",
    group: "experimental",
    engineRenderProfile: "reliefSplatLite",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "reliefMeshStamps",
    label: "Relief Mesh Stamps",
    description: "Fast terrain with primitive relief detail meshes.",
    group: "experimental",
    engineRenderProfile: "reliefMeshStamps",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "reliefImpostorRamp",
    label: "Relief Impostor Ramp",
    description: "Fake relief via stylized ramp shading.",
    group: "experimental",
    engineRenderProfile: "reliefImpostorRamp",
    contractMode: "reference",
    requiredCoverage: [],
  },
  {
    id: "lowPolyTokens",
    label: "Low Poly Tokens",
    description: "Board-game token terrain variant.",
    group: "experimental",
    engineRenderProfile: "lowPolyTokens",
    contractMode: "reference",
    requiredCoverage: [],
  },
] as const satisfies readonly VisualPackManifest[];

const VISUAL_PACK_LOOKUP = new Map(
  VISUAL_PACK_MANIFESTS.map((manifest) => [manifest.id, manifest]),
);

const REQUIRED_COVERAGE_SET = new Set<GraphicPackCoverageId>(REQUIRED_VISUAL_PACK_COVERAGE);

export function isVisualPackId(value: string | null | undefined): value is VisualPackId {
  return value !== null && value !== undefined && VISUAL_PACK_LOOKUP.has(value as VisualPackId);
}

export function resolveVisualPackId(
  value: string | null | undefined,
  fallback: VisualPackId = "lowPolyFacets",
): VisualPackId {
  return isVisualPackId(value) ? value : fallback;
}

export function getVisualPackManifest(packId: VisualPackId): VisualPackManifest {
  return VISUAL_PACK_LOOKUP.get(packId) ?? VISUAL_PACK_LOOKUP.get("lowPolyFacets")!;
}

export function getVisualPackCoverageSummary(packId: VisualPackId): {
  readonly complete: boolean;
  readonly completedCount: number;
  readonly requiredCount: number;
} {
  const manifest = getVisualPackManifest(packId);
  const declared = new Set<GraphicPackCoverageId>(manifest.requiredCoverage);
  let completedCount = 0;
  for (const coverageId of REQUIRED_VISUAL_PACK_COVERAGE) {
    if (declared.has(coverageId)) {
      completedCount += 1;
    }
  }

  return {
    complete: manifest.contractMode !== "required" || completedCount === REQUIRED_VISUAL_PACK_COVERAGE.length,
    completedCount,
    requiredCount: REQUIRED_VISUAL_PACK_COVERAGE.length,
  };
}

export function getMissingRequiredVisualPackCoverage(
  packId: VisualPackId,
): readonly GraphicPackCoverageId[] {
  const manifest = getVisualPackManifest(packId);
  const declared = new Set<GraphicPackCoverageId>(manifest.requiredCoverage);
  return REQUIRED_VISUAL_PACK_COVERAGE.filter((coverageId) => !declared.has(coverageId));
}

export function isRequiredVisualPack(packId: VisualPackId): boolean {
  return getVisualPackManifest(packId).contractMode === "required";
}

export function isRequiredGraphicPackCoverageId(value: string): value is GraphicPackCoverageId {
  return REQUIRED_COVERAGE_SET.has(value as GraphicPackCoverageId);
}
