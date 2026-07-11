"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import type { GeneratedWorldSnapshot, MapGenerationType, WorldgenSettings, WorldgenStageName } from "@civ/logic";
import {
  generateWorldSnapshot,
  hasExplicitWorldgenZones,
  resolveWorldgenSettings,
  summarizeWorldgenComposition,
  WORLDGEN_PRESET_DEFINITIONS,
} from "@civ/logic";
import { WORLDGEN_OVERLAY_LAYERS, WORLDGEN_STAGE_NAMES, type WorldgenBlendMode, type WorldgenOverlayLayerId } from "@civ/types";
import {
  buildWorldgenComparisonData,
  type ComparisonRow,
} from "@/lib/worldgenComparison";
import {
  buildWorldgenSearchParams,
  buildWorldgenShareUrl,
  WORLDGEN_SEARCH_UPDATED_EVENT,
} from "@/lib/worldgenShare";
import {
  PLAY_RENDER_PROFILE_GROUPS,
  PLAY_RENDER_PROFILE_OPTIONS,
  type PlayRenderProfile,
} from "@/lib/playRenderProfiles";
import { useGameStore } from "@/store/useGameStore";
import { useIsClient } from "@/lib/useIsClient";
import {
  buildWorldgenRecipeTextFromWorldgen,
  createSavedWorldgenGenerator,
  duplicateSavedWorldgenGenerator,
  findMatchingWorldgenPreset,
  getStageDescription,
  getWorldgenRecipeCaptureStages,
  loadSavedWorldgenGenerators,
  parseWorldgenRecipeText,
  saveSavedWorldgenGenerators,
  WORLDGEN_STUDIO_MODE_STORAGE_KEY,
  type WorldgenSavedGenerator,
  type WorldgenStudioMode,
  updateSavedWorldgenGeneratorName,
} from "@/lib/worldgenStudio";
import {
  deriveWorldgenViewportDimensions,
  normalizeWorldgenViewportSettings,
  WORLDGEN_PLAY_MAX_HEIGHT,
  WORLDGEN_PLAY_MIN_HEIGHT,
} from "@/lib/worldgenViewport";

export type PlaygroundLayer = WorldgenOverlayLayerId;

const STUDIO_CARD_CLASS = "rounded-[28px] border border-white/10 bg-slate-950/78 p-5 text-slate-50 shadow-2xl shadow-slate-950/50 backdrop-blur-xl";

const MAP_SIZE_MIN = WORLDGEN_PLAY_MIN_HEIGHT;
const MAP_SIZE_MAX = WORLDGEN_PLAY_MAX_HEIGHT;
const MAP_SIZE_STEP = 4;

const LAYER_OPTIONS = WORLDGEN_OVERLAY_LAYERS;

const MAP_TYPE_OPTIONS: readonly { value: MapGenerationType; label: string }[] = [
  { value: "pangaea", label: "Pangaea" },
  { value: "continents", label: "Continents" },
  { value: "small-continents", label: "Small Continents" },
  { value: "archipelago", label: "Archipelago" },
];

const LANDMASS_BLEND_OPTIONS: readonly { value: WorldgenBlendMode; label: string }[] = [
  { value: "none", label: "None" },
  { value: "west-east", label: "West to East" },
  { value: "north-south", label: "North to South" },
  { value: "quadrants", label: "Quadrants" },
];

type LayerSwatch = { color: string; label: string };

const LAYER_SWATCHES: Record<string, LayerSwatch[]> = {
  terrain: [],
  elevation: [
    { color: "#142285", label: "Deep ocean" },
    { color: "#3380d0", label: "Shallow water" },
    { color: "#598f52", label: "Lowland" },
    { color: "#b8b838", label: "Mid elevation" },
    { color: "#d07a1e", label: "Highlands" },
    { color: "#eaeaea", label: "Peaks" },
  ],
  moisture: [
    { color: "#d25919", label: "Arid" },
    { color: "#d0b82e", label: "Dry" },
    { color: "#6bb847", label: "Semi-wet" },
    { color: "#2e8c33", label: "Wet" },
    { color: "#14601e", label: "Saturated" },
  ],
  temperature: [
    { color: "#e0eefa", label: "Frigid" },
    { color: "#72ace0", label: "Cold" },
    { color: "#47a647", label: "Temperate" },
    { color: "#d0c02e", label: "Warm" },
    { color: "#d92e19", label: "Hot" },
  ],
  tectonic: [
    { color: "#1a338c", label: "Stable crust" },
    { color: "#1e7f9e", label: "Low pressure" },
    { color: "#479e47", label: "Medium" },
    { color: "#d0851a", label: "High pressure" },
    { color: "#d01e14", label: "Extreme uplift" },
  ],
  hydrology: [
    { color: "#00e0e0", label: "River source" },
    { color: "#2e7be0", label: "Upper flow" },
    { color: "#338ed6", label: "Midstream" },
    { color: "#4ad67a", label: "Downstream" },
    { color: "#1f9f4a", label: "Confluence" },
    { color: "#9e38d0", label: "Outlet" },
    { color: "#1abdd0", label: "Lake/water sink" },
    { color: "#5a9e6b", label: "Near water" },
    { color: "#6b614f", label: "Dry upland" },
  ],
  ownership: [
    { color: "#c7b88c", label: "Land" },
    { color: "#3872bf", label: "Water" },
    { color: "#9e9e9e", label: "Mountains" },
  ],
};

const TERRAIN_LABELS: Record<string, string> = {
  plains: "Plains",
  grassland: "Grassland",
  tundra: "Tundra",
  desert: "Desert",
  coast: "Coast",
  ocean: "Ocean",
  lake: "Lake",
  snow: "Snow",
};

const TERRAIN_ACCENTS: Record<string, string> = {
  plains: "text-amber-300",
  grassland: "text-emerald-300",
  tundra: "text-slate-300",
  desert: "text-yellow-200",
  coast: "text-sky-300",
  ocean: "text-blue-400",
  lake: "text-cyan-300",
  snow: "text-white",
};

type DistributionRow = {
  readonly key: string;
  readonly label: string;
  readonly count: number;
  readonly share: number;
};

function formatWorldgenLabel(value: string): string {
  return value
    .split("_")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function sumCountValues(counts: Record<string, number | undefined>): number {
  return Object.values(counts).reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

function buildDistributionRows(
  counts: Record<string, number | undefined>,
  options: {
    readonly exclude?: readonly string[];
    readonly limit?: number;
    readonly orderedKeys?: readonly string[];
    readonly total?: number;
  } = {},
): DistributionRow[] {
  const excluded = new Set(options.exclude ?? []);
  const orderedKeys = options.orderedKeys ?? [];
  const orderIndex = new Map(orderedKeys.map((key, index) => [key, index]));
  const rows = Object.entries(counts)
    .filter(([key, count]) => !excluded.has(key) && (count ?? 0) > 0)
    .sort(([leftKey, leftCount], [rightKey, rightCount]) => {
      const leftOrder = orderIndex.get(leftKey);
      const rightOrder = orderIndex.get(rightKey);
      if (leftOrder !== undefined || rightOrder !== undefined) {
        if (leftOrder === undefined) return 1;
        if (rightOrder === undefined) return -1;
        return leftOrder - rightOrder;
      }

      if ((rightCount ?? 0) !== (leftCount ?? 0)) {
        return (rightCount ?? 0) - (leftCount ?? 0);
      }

      return leftKey.localeCompare(rightKey);
    });
  const limitedRows = rows.slice(0, options.limit ?? rows.length);
  const total = Math.max(options.total ?? sumCountValues(Object.fromEntries(limitedRows)), 1);

  return limitedRows.map(([key, count]) => ({
    key,
    label: formatWorldgenLabel(key),
    count: count ?? 0,
    share: (count ?? 0) / total,
  }));
}

function replaceWorldgenSearch(
  nextWorldgen: Required<WorldgenSettings>,
  recipeText?: string,
  renderProfile?: PlayRenderProfile,
): void {
  const params = new URLSearchParams(window.location.search);
  for (const key of ["v", "mapType", "seed", "riverDensity", "mapSize", "wrapped", "recipe", "renderProfile"]) {
    params.delete(key);
  }

  for (const [key, value] of buildWorldgenSearchParams(
    nextWorldgen,
    {
      ...(recipeText ? { recipe: recipeText } : {}),
      ...(renderProfile ? { renderProfile } : {}),
    },
  ).entries()) {
    params.set(key, value);
  }

  const query = params.toString();
  window.history.replaceState(
    {},
    "",
    query ? `${window.location.pathname}?${query}` : window.location.pathname,
  );
  window.dispatchEvent(new Event(WORLDGEN_SEARCH_UPDATED_EVENT));
}

interface MapgenSidebarProps {
  snapshot: GeneratedWorldSnapshot;
  renderProfile: PlayRenderProfile;
  onRenderProfileChange: (v: PlayRenderProfile) => void;
  layer: PlaygroundLayer;
  onLayerChange: (v: PlaygroundLayer) => void;
  developerHudEnabled: boolean;
  onDeveloperHudEnabledChange: (v: boolean) => void;
  curvedHorizon: boolean;
  onCurvedHorizonChange: (v: boolean) => void;
  curvatureFactor: number;
  onCurvatureFactorChange: (v: number) => void;
  stageInspectionEnabled: boolean;
  onStageInspectionEnabledChange: (v: boolean) => void;
  inspectionStage: WorldgenStageName;
  onInspectionStageChange: (v: WorldgenStageName) => void;
  onResetCamera: () => void;
}

interface StudioSectionProps {
  badge?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  description?: string;
  title: string;
}

interface AdvancedRangeControlProps {
  disabled?: boolean;
  formatValue?: (value: number) => string;
  label: string;
  max: number;
  maxLabel: string;
  min: number;
  minLabel: string;
  onChange: (value: number) => void;
  step: number;
  value: number;
}

interface ComparisonTableProps {
  readonly rows: readonly ComparisonRow[];
  readonly title: string;
}

interface DistributionSectionProps {
  readonly emptyText: string;
  readonly rows: readonly DistributionRow[];
  readonly title: string;
}

function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}

function formatTwoDecimals(value: number): string {
  return value.toFixed(2);
}

function AdvancedRangeControl({
  disabled = false,
  formatValue = formatTwoDecimals,
  label,
  max,
  maxLabel,
  min,
  minLabel,
  onChange,
  step,
  value,
}: AdvancedRangeControlProps) {
  return (
    <div className={`grid gap-2 ${disabled ? "opacity-45" : ""}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.24em] text-slate-400">{label}</span>
        <span className="text-xs text-slate-300">{formatValue(value)}</span>
      </div>
      <input
        disabled={disabled}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className="w-full accent-sky-300 disabled:cursor-not-allowed"
      />
      <div className="flex justify-between text-xs text-slate-500">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}

function ComparisonTable({ rows, title }: ComparisonTableProps) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.6fr)] gap-2 text-[10px] uppercase tracking-[0.2em] text-slate-500">
        <span>{title}</span>
        <span>Current</span>
        <span>Comparison</span>
        <span>Delta</span>
      </div>
      <div className="mt-2 grid gap-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.6fr)] items-center gap-2 rounded-2xl border border-white/6 bg-slate-950/40 px-3 py-2 text-xs"
          >
            <span className="text-slate-200">{row.label}</span>
            <span className="text-slate-300">{row.current}</span>
            <span className="text-slate-300">{row.comparison}</span>
            <span className={`font-mono ${row.delta.startsWith("+") ? "text-emerald-300" : row.delta.startsWith("-") ? "text-rose-300" : "text-slate-400"}`}>
              {row.delta}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DistributionSection({ emptyText, rows, title }: DistributionSectionProps) {
  return (
    <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-2 grid gap-2">
          {rows.map((row) => (
            <div key={row.key}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-200">{row.label}</span>
                <span className="text-xs text-slate-500">{row.count.toLocaleString()} · {Math.round(row.share * 100)}%</span>
              </div>
              <div className="mt-1 h-1 w-full rounded-full bg-white/8">
                <div
                  className="h-1 rounded-full bg-white/25"
                  style={{ width: `${Math.max(4, Math.round(row.share * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StudioSection({
  badge,
  children,
  defaultOpen = false,
  description,
  title,
}: StudioSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className={STUDIO_CARD_CLASS}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{title}</p>
          {description ? (
            <p className="mt-2 text-xs text-slate-500">{description}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {badge ? (
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-500">
              {badge}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setIsOpen((value) => !value)}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-slate-300 transition hover:border-sky-300/35 hover:text-white"
          >
            {isOpen ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {isOpen ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}

export function MapgenSidebar({
  snapshot,
  renderProfile,
  onRenderProfileChange,
  layer,
  onLayerChange,
  developerHudEnabled,
  onDeveloperHudEnabledChange,
  curvedHorizon,
  onCurvedHorizonChange,
  curvatureFactor,
  onCurvatureFactorChange,
  stageInspectionEnabled,
  onStageInspectionEnabledChange,
  inspectionStage,
  onInspectionStageChange,
  onResetCamera,
}: MapgenSidebarProps) {
  const worldgen = useGameStore((store) => store.worldgen);
  const resetGame = useGameStore((store) => store.resetGame);
  const isClient = useIsClient();

  const [draftMapType, setDraftMapType] = useState<MapGenerationType>(worldgen.mapType);
  const [draftSecondaryMapType, setDraftSecondaryMapType] = useState<MapGenerationType>(worldgen.secondaryMapType);
  const [draftSeed, setDraftSeed] = useState(String(worldgen.seed));
  const [draftRiverDensity, setDraftRiverDensity] = useState(String(worldgen.riverDensity));
  const [draftWrapped, setDraftWrapped] = useState(worldgen.isWrapped);
  const [draftMapSize, setDraftMapSize] = useState(worldgen.mapSize);
  const [draftLandmassBlendMode, setDraftLandmassBlendMode] = useState<WorldgenBlendMode>(worldgen.landmassBlendMode);
  const [draftLandmassBlendStrength, setDraftLandmassBlendStrength] = useState(worldgen.landmassBlendStrength);
  const [draftEquatorThickness, setDraftEquatorThickness] = useState(worldgen.equatorThickness);
  const [draftRainforestDensity, setDraftRainforestDensity] = useState(worldgen.rainforestDensity);
  const [draftTropicalRainforestBias, setDraftTropicalRainforestBias] = useState(worldgen.tropicalRainforestBias);
  const [draftTectonicPlateDensity, setDraftTectonicPlateDensity] = useState(worldgen.tectonicPlateDensity);
  const [draftMountainUpliftFalloff, setDraftMountainUpliftFalloff] = useState(worldgen.mountainUpliftFalloff);
  const [draftInlandLakeDensity, setDraftInlandLakeDensity] = useState(worldgen.inlandLakeDensity);
  const [draftInlandLakeVariation, setDraftInlandLakeVariation] = useState(worldgen.inlandLakeVariation);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "error">("idle");
  const [comparisonEnabled, setComparisonEnabled] = useState(false);
  const [comparisonMapType, setComparisonMapType] = useState<MapGenerationType>(worldgen.mapType);
  const [comparisonSeed, setComparisonSeed] = useState(String(worldgen.seed + 1));
  const [comparisonRiverDensity, setComparisonRiverDensity] = useState(String(worldgen.riverDensity));
  const [comparisonWrapped, setComparisonWrapped] = useState(worldgen.isWrapped);
  const [comparisonMapSize, setComparisonMapSize] = useState(worldgen.mapSize);
  const [studioMode, setStudioMode] = useState<WorldgenStudioMode>("basic");
  const [savedGenerators, setSavedGenerators] = useState<WorldgenSavedGenerator[]>([]);
  const [savedGeneratorName, setSavedGeneratorName] = useState("Current World");
  const [recipeImportText, setRecipeImportText] = useState("");
  const [recipeFeedback, setRecipeFeedback] = useState<{ kind: "idle" | "success" | "error"; message: string }>({
    kind: "idle",
    message: "",
  });
  const [isApplyingWorldgen, setIsApplyingWorldgen] = useState(false);
  const [isApplying, startTransition] = useTransition();

  // Reset the draft form whenever the source-of-truth worldgen changes
  // (e.g. a reset/apply/preset elsewhere in the app). This is a render-time
  // "adjust state when a prop changes" bailout rather than an effect —
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const [prevWorldgen, setPrevWorldgen] = useState(worldgen);
  if (worldgen !== prevWorldgen) {
    setPrevWorldgen(worldgen);
    setDraftMapType(worldgen.mapType);
    setDraftSecondaryMapType(worldgen.secondaryMapType);
    setDraftSeed(String(worldgen.seed));
    setDraftRiverDensity(String(worldgen.riverDensity));
    setDraftWrapped(worldgen.isWrapped);
    setDraftMapSize(worldgen.mapSize);
    setDraftLandmassBlendMode(worldgen.landmassBlendMode);
    setDraftLandmassBlendStrength(worldgen.landmassBlendStrength);
    setDraftEquatorThickness(worldgen.equatorThickness);
    setDraftRainforestDensity(worldgen.rainforestDensity);
    setDraftTropicalRainforestBias(worldgen.tropicalRainforestBias);
    setDraftTectonicPlateDensity(worldgen.tectonicPlateDensity);
    setDraftMountainUpliftFalloff(worldgen.mountainUpliftFalloff);
    setDraftInlandLakeDensity(worldgen.inlandLakeDensity);
    setDraftInlandLakeVariation(worldgen.inlandLakeVariation);
  }

  // Load the persisted studio mode + saved generators once we know we're on
  // the client. Render-time bailout (guarded so it only fires once) rather
  // than a mount effect, matching the pattern above.
  const [hasLoadedPersistedStudioState, setHasLoadedPersistedStudioState] = useState(false);
  if (isClient && !hasLoadedPersistedStudioState) {
    setHasLoadedPersistedStudioState(true);
    setStudioMode(window.localStorage.getItem(WORLDGEN_STUDIO_MODE_STORAGE_KEY) === "expert" ? "expert" : "basic");
    setSavedGenerators(loadSavedWorldgenGenerators());
  }

  useEffect(() => {
    window.localStorage.setItem(WORLDGEN_STUDIO_MODE_STORAGE_KEY, studioMode);
  }, [studioMode]);

  useEffect(() => {
    saveSavedWorldgenGenerators(savedGenerators);
  }, [savedGenerators]);

  const parsedSeed = Number(draftSeed);
  const parsedRiverDensity = Number(draftRiverDensity);
  const isSeedValid = Number.isInteger(parsedSeed) && Number.isFinite(parsedSeed) && parsedSeed > 0;
  const isRiverDensityValid = Number.isFinite(parsedRiverDensity) && parsedRiverDensity > 0;
  const zoneBackedWorld = hasExplicitWorldgenZones(worldgen);
  const nextBlendStrength = draftLandmassBlendMode === "none" ? 0 : draftLandmassBlendStrength;
  const composerControlsChanged = (
    draftMapType !== worldgen.mapType
    || draftSecondaryMapType !== worldgen.secondaryMapType
    || draftLandmassBlendMode !== worldgen.landmassBlendMode
    || nextBlendStrength !== worldgen.landmassBlendStrength
  );

  const nextWorldgen = useMemo<Required<WorldgenSettings> | null>(() => {
    if (!isSeedValid || !isRiverDensityValid) return null;

    const preserveZones = zoneBackedWorld && !composerControlsChanged;

    return {
      ...worldgen,
      mapType: draftMapType,
      secondaryMapType: draftSecondaryMapType,
      seed: parsedSeed,
      riverDensity: parsedRiverDensity,
      isWrapped: draftWrapped,
      mapSize: draftMapSize,
      landmassBlendMode: draftLandmassBlendMode,
      landmassBlendStrength: nextBlendStrength,
      equatorThickness: draftEquatorThickness,
      rainforestDensity: draftRainforestDensity,
      tropicalRainforestBias: draftTropicalRainforestBias,
      tectonicPlateDensity: draftTectonicPlateDensity,
      mountainUpliftFalloff: draftMountainUpliftFalloff,
      inlandLakeDensity: draftInlandLakeDensity,
      inlandLakeVariation: draftInlandLakeVariation,
      zones: preserveZones ? worldgen.zones : [],
    };
  }, [
    composerControlsChanged,
    draftEquatorThickness,
    draftInlandLakeDensity,
    draftInlandLakeVariation,
    draftLandmassBlendMode,
    draftMapSize,
    draftMapType,
    draftMountainUpliftFalloff,
    draftRainforestDensity,
    draftTropicalRainforestBias,
    draftSecondaryMapType,
    draftTectonicPlateDensity,
    draftWrapped,
    isRiverDensityValid,
    isSeedValid,
    nextBlendStrength,
    parsedRiverDensity,
    parsedSeed,
    worldgen,
    zoneBackedWorld,
  ]);
  const currentViewport = useMemo(
    () => deriveWorldgenViewportDimensions(worldgen.mapSize),
    [worldgen.mapSize],
  );
  const draftViewport = useMemo(
    () => deriveWorldgenViewportDimensions(draftMapSize),
    [draftMapSize],
  );

  const isDirty = nextWorldgen !== null && (
    nextWorldgen.mapType !== worldgen.mapType
    || nextWorldgen.seed !== worldgen.seed
    || nextWorldgen.riverDensity !== worldgen.riverDensity
    || nextWorldgen.isWrapped !== worldgen.isWrapped
    || nextWorldgen.mapSize !== worldgen.mapSize
    || nextWorldgen.secondaryMapType !== worldgen.secondaryMapType
    || nextWorldgen.landmassBlendMode !== worldgen.landmassBlendMode
    || nextWorldgen.landmassBlendStrength !== worldgen.landmassBlendStrength
    || nextWorldgen.equatorThickness !== worldgen.equatorThickness
    || nextWorldgen.rainforestDensity !== worldgen.rainforestDensity
    || nextWorldgen.tropicalRainforestBias !== worldgen.tropicalRainforestBias
    || nextWorldgen.tectonicPlateDensity !== worldgen.tectonicPlateDensity
    || nextWorldgen.mountainUpliftFalloff !== worldgen.mountainUpliftFalloff
    || nextWorldgen.inlandLakeDensity !== worldgen.inlandLakeDensity
    || nextWorldgen.inlandLakeVariation !== worldgen.inlandLakeVariation
  );
  const currentPresetId = useMemo(() => findMatchingWorldgenPreset(worldgen), [worldgen]);
  const compositionSummary = useMemo(() => summarizeWorldgenComposition(worldgen), [worldgen]);
  const currentRecipeText = useMemo(
    () => buildWorldgenRecipeTextFromWorldgen(worldgen, {
      captureStages: stageInspectionEnabled ? WORLDGEN_STAGE_NAMES : [],
    }),
    [stageInspectionEnabled, worldgen],
  );
  useEffect(() => {
    if (shareStatus === "idle") return;

    const timeout = window.setTimeout(() => setShareStatus("idle"), 1600);
    return () => window.clearTimeout(timeout);
  }, [shareStatus]);

  useEffect(() => {
    if (recipeFeedback.kind === "idle") return;

    const timeout = window.setTimeout(() => {
      setRecipeFeedback({ kind: "idle", message: "" });
    }, 2600);
    return () => window.clearTimeout(timeout);
  }, [recipeFeedback]);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return buildWorldgenShareUrl(worldgen, {
      baseUrl: window.location.origin,
      pathname: "/play",
      recipe: currentRecipeText,
      renderProfile,
    });
  }, [currentRecipeText, renderProfile, worldgen]);

  const nextRecipeText = useMemo(() => {
    if (!nextWorldgen) return "";
    return buildWorldgenRecipeTextFromWorldgen(nextWorldgen, {
      captureStages: stageInspectionEnabled ? WORLDGEN_STAGE_NAMES : [],
    });
  }, [nextWorldgen, stageInspectionEnabled]);

  const applyWorldgen = useCallback((next: Required<WorldgenSettings>, recipeText: string): void => {
    setIsApplyingWorldgen(true);
    startTransition(() => {
      const normalizedNext = normalizeWorldgenViewportSettings(next);
      resetGame(normalizedNext);
      replaceWorldgenSearch(normalizedNext, recipeText, renderProfile);
      setIsApplyingWorldgen(false);
    });
  }, [renderProfile, resetGame, startTransition]);

  function applyPreset(presetId: string): void {
    const preset = WORLDGEN_PRESET_DEFINITIONS.find((definition) => definition.id === presetId);
    if (!preset) return;

    const baseWorldgen = nextWorldgen ?? worldgen;
    const nextPresetWorldgen = resolveWorldgenSettings({
      ...preset.worldgen,
      seed: baseWorldgen.seed,
      mapSize: baseWorldgen.mapSize,
    });

    applyWorldgen(
      nextPresetWorldgen,
      buildWorldgenRecipeTextFromWorldgen(nextPresetWorldgen, {
        captureStages: stageInspectionEnabled ? WORLDGEN_STAGE_NAMES : [],
        presetId: preset.id,
      }),
    );
  }

  function importRecipeText(): void {
    const parsed = parseWorldgenRecipeText(recipeImportText);
    if (!parsed.ok) {
      setRecipeFeedback({
        kind: "error",
        message: parsed.issues.map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "<root>"}: ${issue.message}`).join("; "),
      });
      return;
    }

    setRecipeFeedback({
      kind: "success",
      message: "Recipe imported.",
    });
    const captureStages = getWorldgenRecipeCaptureStages(parsed.recipe);
    if (captureStages.length > 0) {
      onStageInspectionEnabledChange(true);
      onInspectionStageChange(captureStages[captureStages.length - 1] ?? "assembly");
    }
    setRecipeImportText(parsed.canonicalText);
    applyWorldgen(parsed.recipe.worldgen, parsed.canonicalText);
  }

  function saveCurrentGenerator(): void {
    if (!savedGeneratorName.trim()) {
      setRecipeFeedback({ kind: "error", message: "Saved generator name cannot be empty." });
      return;
    }

    const generator = createSavedWorldgenGenerator(savedGeneratorName.trim(), currentRecipeText);
    setSavedGenerators((entries) => [generator, ...entries]);
    setRecipeFeedback({ kind: "success", message: "Generator saved locally." });
  }

  function applySavedGenerator(generator: WorldgenSavedGenerator): void {
    const parsed = parseWorldgenRecipeText(generator.recipeText);
    if (!parsed.ok) {
      setRecipeFeedback({
        kind: "error",
        message: `Saved generator \"${generator.name}\" is invalid and could not be applied.`,
      });
      return;
    }

    const captureStages = getWorldgenRecipeCaptureStages(parsed.recipe);
    if (captureStages.length) {
      onStageInspectionEnabledChange(true);
      onInspectionStageChange(captureStages[captureStages.length - 1] ?? "assembly");
    }

    applyWorldgen(parsed.recipe.worldgen, parsed.canonicalText);
  }

  function duplicateSavedGeneratorEntry(generator: WorldgenSavedGenerator): void {
    const duplicate = duplicateSavedWorldgenGenerator(generator);
    setSavedGenerators((entries) => [duplicate, ...entries]);
  }

  function renameSavedGeneratorEntry(generator: WorldgenSavedGenerator): void {
    const nextName = window.prompt("Rename saved generator", generator.name);
    if (!nextName || !nextName.trim()) {
      return;
    }

    setSavedGenerators((entries) => entries.map((entry) => (
      entry.id === generator.id
        ? updateSavedWorldgenGeneratorName(entry, nextName.trim())
        : entry
    )));
  }

  function deleteSavedGeneratorEntry(generator: WorldgenSavedGenerator): void {
    setSavedGenerators((entries) => entries.filter((entry) => entry.id !== generator.id));
  }

  // "queued" / "idle" are purely derived from studioMode/nextWorldgen/isDirty,
  // computed during render below; "applying" is tracked via
  // isApplyingWorldgen (set inside applyWorldgen, an event-handler-style
  // function, not inside this effect body).
  const isExpertEditQueued = studioMode === "expert" && nextWorldgen !== null && isDirty;
  const generationStatus: "idle" | "queued" | "applying" = isApplyingWorldgen
    ? "applying"
    : (isExpertEditQueued ? "queued" : "idle");

  useEffect(() => {
    if (!isExpertEditQueued || !nextWorldgen) return;

    const timeout = window.setTimeout(() => {
      applyWorldgen(nextWorldgen, nextRecipeText);
    }, 260);

    return () => window.clearTimeout(timeout);
  }, [applyWorldgen, isExpertEditQueued, nextRecipeText, nextWorldgen]);

  const parsedComparisonSeed = Number(comparisonSeed);
  const parsedComparisonRiverDensity = Number(comparisonRiverDensity);
  const isComparisonSeedValid = Number.isInteger(parsedComparisonSeed) && Number.isFinite(parsedComparisonSeed) && parsedComparisonSeed > 0;
  const isComparisonRiverDensityValid = Number.isFinite(parsedComparisonRiverDensity) && parsedComparisonRiverDensity > 0;

  const comparisonWorldgen = useMemo<Required<WorldgenSettings> | null>(() => {
    if (!comparisonEnabled || !isComparisonSeedValid || !isComparisonRiverDensityValid) return null;

    return {
      ...worldgen,
      mapType: comparisonMapType,
      seed: parsedComparisonSeed,
      riverDensity: parsedComparisonRiverDensity,
      isWrapped: comparisonWrapped,
      mapSize: normalizeWorldgenViewportSettings({
        ...worldgen,
        mapType: comparisonMapType,
        seed: parsedComparisonSeed,
        riverDensity: parsedComparisonRiverDensity,
        isWrapped: comparisonWrapped,
        mapSize: comparisonMapSize,
      }).mapSize,
    };
  }, [
    comparisonEnabled,
    comparisonMapSize,
    comparisonMapType,
    comparisonWrapped,
    isComparisonRiverDensityValid,
    isComparisonSeedValid,
    parsedComparisonRiverDensity,
    parsedComparisonSeed,
    worldgen,
  ]);
  const deferredComparisonWorldgen = useDeferredValue(comparisonWorldgen);

  const comparisonSnapshot = useMemo(
    () => (deferredComparisonWorldgen
      ? (() => {
          const viewport = deriveWorldgenViewportDimensions(deferredComparisonWorldgen.mapSize);
          return generateWorldSnapshot(
            viewport.width,
            viewport.height,
            deferredComparisonWorldgen,
          );
        })()
      : null),
    [deferredComparisonWorldgen],
  );

  const comparisonData = useMemo(
    () => (comparisonSnapshot
      ? buildWorldgenComparisonData(snapshot.summary, comparisonSnapshot.summary)
      : null),
    [comparisonSnapshot, snapshot.summary],
  );

  const { summary } = snapshot;

  const mapStats = useMemo(() => {
    const total = summary.tileCount;
    const sorted = (Object.entries(summary.terrainCounts) as [string, number][])
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    const reliefRows = buildDistributionRows(
      summary.reliefCounts as Record<string, number | undefined>,
      {
        orderedKeys: ["flat", "hills", "mountains"],
        total: sumCountValues(summary.reliefCounts as Record<string, number | undefined>),
      },
    );
    const featureTotal = sumCountValues(summary.featureCounts as Record<string, number | undefined>) - (summary.featureCounts.none ?? 0);
    const featureRows = buildDistributionRows(
      summary.featureCounts as Record<string, number | undefined>,
      {
        exclude: ["none"],
        limit: 6,
        total: featureTotal,
      },
    );
    const resourceRows = buildDistributionRows(
      summary.resourceCounts as Record<string, number | undefined>,
      {
        limit: 6,
        total: sumCountValues(summary.resourceCounts as Record<string, number | undefined>),
      },
    );
    return { total, sorted, reliefRows, featureRows, resourceRows };
  }, [summary]);

  const riverPathPreview = snapshot.riverPaths.slice(0, 4);

  function randomizeSeed() {
    setDraftSeed(String(Math.floor(Math.random() * 999999) + 1));
  }

  async function copyShareLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = shareUrl;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!copied) throw new Error("copy failed");
      }

      setShareStatus("copied");
    } catch {
      setShareStatus("error");
    }
  }

  async function copyCurrentRecipe() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentRecipeText);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = currentRecipeText;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!copied) throw new Error("copy failed");
      }

      setRecipeFeedback({ kind: "success", message: "Recipe copied to clipboard." });
    } catch {
      setRecipeFeedback({ kind: "error", message: "Clipboard copy failed." });
    }
  }

  function resetComparisonToCurrent() {
    setComparisonMapType(worldgen.mapType);
    setComparisonSeed(String(worldgen.seed));
    setComparisonRiverDensity(String(worldgen.riverDensity));
    setComparisonWrapped(worldgen.isWrapped);
    setComparisonMapSize(worldgen.mapSize);
    setComparisonEnabled(true);
  }

  return (
    <div className="grid gap-4">
      <section className={STUDIO_CARD_CLASS}>
        <p className="text-xs uppercase tracking-[0.35em] text-sky-200/80">
          Playground
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-cinzel)] text-2xl tracking-tight text-slate-50">
          World Studio
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Tweak settings and regenerate to explore the map generator.
        </p>
        <p className="mt-3 rounded-2xl border border-white/8 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.16em] text-slate-400">
          {worldgen.mapType} · {currentViewport.width}×{currentViewport.height} · seed {worldgen.seed} · {worldgen.isWrapped ? "wrap on" : "wrap off"}
        </p>

        <div className="mt-3 flex rounded-full border border-white/8 bg-white/[0.03] p-1 text-xs uppercase tracking-[0.2em]">
          <button
            type="button"
            onClick={() => setStudioMode("basic")}
            className={`flex-1 rounded-full px-3 py-2 transition ${studioMode === "basic" ? "bg-sky-300 text-slate-950" : "text-slate-400 hover:text-slate-200"}`}
          >
            Basic
          </button>
          <button
            type="button"
            onClick={() => setStudioMode("expert")}
            className={`flex-1 rounded-full px-3 py-2 transition ${studioMode === "expert" ? "bg-sky-300 text-slate-950" : "text-slate-400 hover:text-slate-200"}`}
          >
            Expert
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">
          <span className="rounded-full border border-white/8 bg-white/[0.03] px-2 py-1">
            {currentPresetId ? `preset ${currentPresetId}` : "custom world"}
          </span>
          <span className="rounded-full border border-white/8 bg-white/[0.03] px-2 py-1">
            {generationStatus === "queued" ? "expert edit queued" : generationStatus === "applying" || isApplying ? "generating" : "ready"}
          </span>
          <span className="rounded-full border border-white/8 bg-white/[0.03] px-2 py-1">
            {compositionSummary.source === "zones" ? "zone-backed" : compositionSummary.kind === "legacy-blend" ? "legacy blend" : "single profile"}
          </span>
        </div>
      </section>

      <StudioSection
        badge={`${WORLDGEN_PRESET_DEFINITIONS.length} presets`}
        defaultOpen={false}
        description="Apply a curated world shape, then keep tuning seed and size as needed."
        title="Preset Library"
      >
        <div className="grid gap-3">
          {WORLDGEN_PRESET_DEFINITIONS.map((preset) => {
            const isActive = preset.id === currentPresetId;
            return (
              <div
                key={preset.id}
                className={`grid gap-2 rounded-[24px] border p-4 transition ${isActive ? "border-sky-300/45 bg-sky-300/10" : "border-white/8 bg-white/[0.03]"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-50">{preset.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{preset.description}</p>
                  </div>
                  {isActive ? (
                    <span className="rounded-full border border-sky-300/40 bg-sky-300/10 px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-sky-200">
                      Active
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-slate-500">
                  <span className="rounded-full border border-white/8 bg-slate-950/40 px-2 py-1">
                    {preset.worldgen.mapType}
                  </span>
                  <span className="rounded-full border border-white/8 bg-slate-950/40 px-2 py-1">
                    rivers {preset.worldgen.riverDensity ?? 1}
                  </span>
                  <span className="rounded-full border border-white/8 bg-slate-950/40 px-2 py-1">
                    {preset.worldgen.isWrapped ? "wrap on" : "wrap off"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
                  >
                    Use Preset
                  </button>
                  <span className="text-[11px] text-slate-500">
                    {isActive ? "Matches the active world shape." : "Will update the current draft."}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </StudioSection>

      <section className={STUDIO_CARD_CLASS}>
        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
          World Settings
        </p>

        <div className="mt-4 grid gap-3">
          <label className="grid gap-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Map Type</span>
            <select
              value={draftMapType}
              onChange={(e) => setDraftMapType(e.target.value as MapGenerationType)}
              className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
            >
              {MAP_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Map Size</span>
              <span className="text-xs text-slate-300">{draftViewport.width}×{draftViewport.height}</span>
            </div>
            <input
              type="range"
              min={MAP_SIZE_MIN}
              max={MAP_SIZE_MAX}
              step={MAP_SIZE_STEP}
              value={draftMapSize}
              onChange={(e) => setDraftMapSize(Number(e.target.value))}
              className="w-full accent-sky-300"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>{deriveWorldgenViewportDimensions(MAP_SIZE_MIN).width}×{MAP_SIZE_MIN}</span>
              <span>{deriveWorldgenViewportDimensions(MAP_SIZE_MAX).width}×{MAP_SIZE_MAX}</span>
            </div>
          </div>

          <div className="grid gap-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Seed</span>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={draftSeed}
                onChange={(e) => setDraftSeed(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
              />
              <button
                type="button"
                onClick={randomizeSeed}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs uppercase tracking-[0.2em] text-slate-300 transition hover:border-sky-300/35 hover:text-white"
              >
                Random
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">River Density</span>
              <span className="text-xs text-slate-300">{parsedRiverDensity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.1}
              value={draftRiverDensity}
              onChange={(e) => setDraftRiverDensity(e.target.value)}
              className="w-full accent-sky-300"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>Sparse</span>
              <span>Dense</span>
            </div>
          </div>

          {studioMode === "expert" ? (
            <div className="grid gap-4 border-t border-white/8 pt-4">
              <div className="grid gap-2">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Landmass Composer</p>
                <p className="text-xs text-slate-500">
                  {zoneBackedWorld
                    ? "This world is currently driven by canonical zones from its recipe. Seed, size, and climate edits will preserve that composition, while changing the composer controls will switch back to quick-compose legacy blending."
                    : "Blend a secondary generator into the active map for quadrant and regional hybrid worlds."}
                </p>
              </div>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Secondary Map Type</span>
                <select
                  value={draftSecondaryMapType}
                  onChange={(e) => setDraftSecondaryMapType(e.target.value as MapGenerationType)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
                >
                  {MAP_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Blend Pattern</span>
                <select
                  value={draftLandmassBlendMode}
                  onChange={(e) => {
                    const mode = e.target.value as WorldgenBlendMode;
                    setDraftLandmassBlendMode(mode);
                    if (mode === "none") {
                      setDraftLandmassBlendStrength(0);
                    } else if (draftLandmassBlendStrength === 0) {
                      setDraftLandmassBlendStrength(0.5);
                    }
                  }}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
                >
                  {LANDMASS_BLEND_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>

              <AdvancedRangeControl
                disabled={draftLandmassBlendMode === "none"}
                label="Blend Strength"
                min={0}
                max={1}
                step={0.05}
                value={draftLandmassBlendMode === "none" ? 0 : draftLandmassBlendStrength}
                onChange={setDraftLandmassBlendStrength}
                minLabel="Primary"
                maxLabel="Hybrid"
              />

              <div className="grid gap-3 rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Climate & Features</p>
                <AdvancedRangeControl
                  label="Equator Thickness"
                  min={0.55}
                  max={2.2}
                  step={0.05}
                  value={draftEquatorThickness}
                  onChange={setDraftEquatorThickness}
                  minLabel="Tight tropics"
                  maxLabel="Wide tropics"
                />
                <AdvancedRangeControl
                  label="Rainforest Density"
                  min={0.35}
                  max={1.85}
                  step={0.05}
                  value={draftRainforestDensity}
                  onChange={setDraftRainforestDensity}
                  minLabel="Global sparse"
                  maxLabel="Global lush"
                />
                <AdvancedRangeControl
                  label="Tropical Rainforest Bias"
                  min={0}
                  max={2}
                  step={0.05}
                  value={draftTropicalRainforestBias}
                  onChange={setDraftTropicalRainforestBias}
                  minLabel="Neutral tropics"
                  maxLabel="Rainforest favored"
                />
              </div>

              <div className="grid gap-3 rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Tectonics & Mountains</p>
                <AdvancedRangeControl
                  label="Plate Density"
                  min={0.45}
                  max={2.5}
                  step={0.05}
                  value={draftTectonicPlateDensity}
                  onChange={setDraftTectonicPlateDensity}
                  minLabel="Fewer plates"
                  maxLabel="More plates"
                />
                <AdvancedRangeControl
                  label="Mountain Falloff"
                  min={0.8}
                  max={3.5}
                  step={0.05}
                  value={draftMountainUpliftFalloff}
                  onChange={setDraftMountainUpliftFalloff}
                  minLabel="Broad ranges"
                  maxLabel="Sharp spines"
                />
              </div>

              <div className="grid gap-3 rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Inland Lakes</p>
                <AdvancedRangeControl
                  formatValue={formatOneDecimal}
                  label="Lake Density"
                  min={0.3}
                  max={2.2}
                  step={0.1}
                  value={draftInlandLakeDensity}
                  onChange={setDraftInlandLakeDensity}
                  minLabel="Rare"
                  maxLabel="Common"
                />
                <AdvancedRangeControl
                  formatValue={formatOneDecimal}
                  label="Lake Variation"
                  min={0}
                  max={1.8}
                  step={0.1}
                  value={draftInlandLakeVariation}
                  onChange={setDraftInlandLakeVariation}
                  minLabel="Compact"
                  maxLabel="Basin chains"
                />
              </div>
            </div>
          ) : null}

          <div className="grid gap-2">
            <label className="grid gap-2">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Layer</span>
              <select
                value={layer}
                onChange={(e) => onLayerChange(e.target.value as PlaygroundLayer)}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
              >
                {LAYER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </label>

            {layer !== "terrain" && LAYER_SWATCHES[layer] && LAYER_SWATCHES[layer].length > 0 && (
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-[20px] border border-white/8 bg-white/[0.03] px-3 py-3">
                {LAYER_SWATCHES[layer].map((swatch) => (
                  <div key={swatch.label} className="flex items-center gap-2 text-xs text-slate-400">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-white/15"
                      style={{ background: swatch.color }}
                    />
                    <span>{swatch.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
            <span>Statistics Overlay</span>
            <input
              type="checkbox"
              checked={developerHudEnabled}
              onChange={(e) => onDeveloperHudEnabledChange(e.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
            />
          </label>

          <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
            <span>Wrap East-West</span>
            <input
              type="checkbox"
              checked={draftWrapped}
              onChange={(e) => setDraftWrapped(e.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
            />
          </label>

          <div className="grid gap-2 border-t border-white/8 pt-3">
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Wrapped World</p>

            <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
              <span>Curved Horizon</span>
              <input
                type="checkbox"
                checked={curvedHorizon}
                onChange={(e) => onCurvedHorizonChange(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
              />
            </label>

            {curvedHorizon && (
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Curvature</span>
                  <span className="text-xs text-slate-300">{curvatureFactor.toFixed(4)}</span>
                </div>
                <input
                  type="range"
                  min={0.0001}
                  max={0.01}
                  step={0.0001}
                  value={curvatureFactor}
                  onChange={(e) => onCurvatureFactorChange(Number(e.target.value))}
                  className="w-full accent-sky-300"
                />
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Subtle</span>
                  <span>Strong</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {(!isSeedValid || !isRiverDensityValid) && (
          <p className="mt-3 text-xs text-rose-300">
            Seed must be a positive integer. River density must be positive.
          </p>
        )}

        <div className="mt-4 grid gap-3">
          <button
            type="button"
            disabled={!nextWorldgen || (!isDirty && studioMode !== "expert")}
            onClick={() => {
              if (!nextWorldgen) return;
              applyWorldgen(nextWorldgen, nextRecipeText);
            }}
            className="w-full rounded-2xl bg-sky-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          >
            {studioMode === "expert" ? "Apply Now" : "Regenerate World"}
          </button>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-xs text-slate-400">
            <span>
              {generationStatus === "queued" && "Expert edits will apply after a short pause."}
              {generationStatus === "applying" && "Applying generator changes."}
              {generationStatus === "idle" && (isDirty ? "Ready to regenerate." : "Generator is up to date.")}
            </span>
            {isApplying && <span className="text-sky-200">Working</span>}
          </div>

          <div className="grid gap-3 rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Share Current World</p>
                <p className="mt-1 text-xs text-slate-500">Copies a canonical link for the rendered worldgen settings.</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                v1
              </span>
            </div>

            <input
              readOnly
              value={shareUrl}
              className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 font-mono text-[11px] text-slate-200 outline-none"
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={copyShareLink}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
              >
                Copy Link
              </button>
              <span className={`text-xs ${shareStatus === "copied" ? "text-emerald-300" : shareStatus === "error" ? "text-rose-300" : "text-slate-500"}`}>
                {shareStatus === "copied" && "Copied to clipboard"}
                {shareStatus === "error" && "Clipboard copy failed"}
                {shareStatus === "idle" && "Ready to share"}
              </span>
            </div>
          </div>
        </div>
      </section>

      <StudioSection
        badge="iframe reload"
        defaultOpen={true}
        description="Switch the production renderer for /play. The engine reconnects automatically and the current world preview is resent."
        title="Render Look"
      >
        <div className="grid gap-3">
          {PLAY_RENDER_PROFILE_GROUPS.map((group) => {
            const options = PLAY_RENDER_PROFILE_OPTIONS.filter((option) => option.group === group.id);
            const groupNote = "note" in group ? group.note : undefined;
            if (options.length === 0) {
              return null;
            }

            return (
              <div key={group.id} className="rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{group.label}</p>
                    {groupNote ? (
                      <p className="mt-1 text-xs text-amber-200">{groupNote}</p>
                    ) : null}
                  </div>
                  <span className="rounded-full border border-white/10 bg-slate-950/50 px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-slate-500">
                    {options.length} looks
                  </span>
                </div>

                <div className="mt-3 grid gap-2">
                  {options.map((option) => {
                    const active = option.value === renderProfile;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => onRenderProfileChange(option.value)}
                        className={`grid gap-2 rounded-[22px] border px-4 py-3 text-left transition ${
                          active
                            ? "border-sky-300/45 bg-sky-300/10"
                            : "border-white/8 bg-slate-950/40 hover:border-sky-300/25"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-slate-100">{option.label}</p>
                            <p className="mt-1 text-xs text-slate-500">{option.description}</p>
                          </div>
                          <div className="grid gap-2 text-right">
                            <span
                              className={`rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.18em] ${
                                active
                                  ? "border border-sky-300/40 bg-sky-300/10 text-sky-200"
                                  : "border border-white/10 bg-white/[0.03] text-slate-500"
                              }`}
                            >
                              {active ? "Active" : "Switch"}
                            </span>
                            <span
                              className={`rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.18em] ${
                                option.contractMode === "required"
                                  ? option.coverageComplete
                                    ? "border border-emerald-300/30 bg-emerald-300/10 text-emerald-200"
                                    : "border border-amber-300/35 bg-amber-300/10 text-amber-200"
                                  : "border border-white/10 bg-white/[0.03] text-slate-500"
                              }`}
                            >
                              {option.contractMode === "required"
                                ? `${option.completedCoverage}/${option.requiredCoverage} required`
                                : "Reference"}
                            </span>
                          </div>
                        </div>

                        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
                          renderProfile={option.value}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </StudioSection>

      {studioMode === "expert" && (
        <>
          <StudioSection
            badge={`${currentRecipeText.length.toLocaleString()} chars`}
            defaultOpen={false}
            description="The canonical recipe always mirrors the current worldgen state."
            title="Recipe Import / Export"
          >
            <div className="grid gap-3">
              <textarea
                readOnly
                value={currentRecipeText}
                className="h-40 rounded-[24px] border border-white/10 bg-slate-950/70 px-4 py-3 font-mono text-[11px] leading-relaxed text-slate-200 outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={copyCurrentRecipe}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
                >
                  Copy Recipe
                </button>
                <button
                  type="button"
                  onClick={() => setRecipeImportText(currentRecipeText)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
                >
                  Load for Editing
                </button>
                <button
                  type="button"
                  onClick={saveCurrentGenerator}
                  className="rounded-2xl bg-sky-300 px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-950 transition hover:bg-sky-200"
                >
                  Save as Generator
                </button>
              </div>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Import Recipe JSON</span>
                <textarea
                  value={recipeImportText}
                  onChange={(e) => setRecipeImportText(e.target.value)}
                  placeholder="Paste a canonical worldgen recipe here."
                  className="h-40 rounded-[24px] border border-white/10 bg-white/[0.04] px-4 py-3 font-mono text-[11px] leading-relaxed text-slate-100 outline-none transition focus:border-sky-300/45"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-200 transition hover:border-sky-300/35 hover:text-white">
                  <span>Upload JSON</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      setRecipeImportText(await file.text());
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={importRecipeText}
                  className="rounded-2xl bg-sky-300 px-4 py-2 text-xs uppercase tracking-[0.2em] text-slate-950 transition hover:bg-sky-200"
                >
                  Import Recipe
                </button>
              </div>

              <p
                className={`text-xs ${recipeFeedback.kind === "success" ? "text-emerald-300" : recipeFeedback.kind === "error" ? "text-rose-300" : "text-slate-500"}`}
              >
                {recipeFeedback.message || "Imported recipes are validated and canonicalized before being applied."}
              </p>
            </div>
          </StudioSection>

          <StudioSection
            badge={`${savedGenerators.length} saved`}
            defaultOpen={false}
            description="Keep named worldgen recipes locally and reapply them later."
            title="Saved Generators"
          >
            <div className="grid gap-3">
              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Generator Name</span>
                <input
                  value={savedGeneratorName}
                  onChange={(e) => setSavedGeneratorName(e.target.value)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
                />
              </label>

              <div className="grid gap-2">
                {savedGenerators.length === 0 ? (
                  <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-3 text-xs text-slate-500">
                    No saved generators yet.
                  </div>
                ) : savedGenerators.map((generator) => (
                  <div key={generator.id} className="grid gap-3 rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-50">{generator.name}</p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Updated {new Date(generator.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="rounded-full border border-white/10 bg-slate-950/50 px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-slate-500">
                        {generator.recipeText.length.toLocaleString()} chars
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => applySavedGenerator(generator)}
                        className="rounded-2xl bg-sky-300 px-3 py-2 text-xs uppercase tracking-[0.18em] text-slate-950 transition hover:bg-sky-200"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecipeImportText(generator.recipeText)}
                        className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.18em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateSavedGeneratorEntry(generator)}
                        className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.18em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => renameSavedGeneratorEntry(generator)}
                        className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.18em] text-slate-200 transition hover:border-sky-300/35 hover:text-white"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedGeneratorEntry(generator)}
                        className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-rose-200 transition hover:border-rose-300/35 hover:text-rose-100"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </StudioSection>

          <StudioSection
            badge={stageInspectionEnabled ? "on" : "off"}
            defaultOpen={false}
            description="Capture and preview intermediate worldgen stages without leaving the studio."
            title="Stage Inspection"
          >
            <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
              <span>Capture stage previews</span>
              <input
                type="checkbox"
                checked={stageInspectionEnabled}
                onChange={(e) => onStageInspectionEnabledChange(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
              />
            </label>

            <div className="mt-4 grid gap-2">
              {WORLDGEN_STAGE_NAMES.map((stage) => {
                const active = inspectionStage === stage;
                return (
                  <button
                    type="button"
                    key={stage}
                    onClick={() => {
                      onStageInspectionEnabledChange(true);
                      onInspectionStageChange(stage);
                    }}
                    className={`grid gap-1 rounded-[22px] border px-4 py-3 text-left transition ${active ? "border-sky-300/45 bg-sky-300/10" : "border-white/8 bg-white/[0.03] hover:border-sky-300/25"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-100">{stage}</span>
                      {active && <span className="text-[10px] uppercase tracking-[0.18em] text-sky-200">Selected</span>}
                    </div>
                    <span className="text-xs text-slate-500">{getStageDescription(stage)}</span>
                  </button>
                );
              })}
            </div>
          </StudioSection>

        </>
      )}

      <StudioSection
        defaultOpen={false}
        description="Directed source-to-sink paths, ordered from the wettest uplands to each termination."
        title="Hydrology Graph"
      >
        <div className="grid gap-2">
          <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
            paths {snapshot.riverPaths.length} · sources {summary.riverSources} · avg len {summary.averageRiverLength.toFixed(2)}
          </div>

          {riverPathPreview.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-3 text-xs text-slate-500">
              No accepted river paths yet.
            </div>
          ) : riverPathPreview.map((path) => (
            <div key={`${path.sourceHexId}:${path.terminationHexId}`} className="rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-3 text-xs text-slate-300">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-slate-100">{path.sourceHexId} → {path.terminationHexId}</span>
                <span className="uppercase tracking-[0.18em] text-slate-500">{path.termination}</span>
              </div>
              <div className="mt-1 text-slate-500">
                len {path.edgeCount} · source {path.sourceRainfallScore.toFixed(2)} · vertex {path.sourceVertexId}
              </div>
            </div>
          ))}
        </div>
      </StudioSection>

      <StudioSection
        badge={comparisonEnabled ? "on" : "off"}
        defaultOpen={false}
        description="Compare the rendered map against a second deterministic generator configuration."
        title="World Comparison"
      >
        <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
          <span>Enable comparison world</span>
          <input
            type="checkbox"
            checked={comparisonEnabled}
            onChange={(e) => setComparisonEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
          />
        </label>

        {comparisonEnabled ? (
          <>
            <div className="mt-4 grid gap-3">
              <div className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Comparison Seed</span>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={comparisonSeed}
                    onChange={(e) => setComparisonSeed(e.target.value)}
                    className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
                  />
                  <button
                    type="button"
                    onClick={resetComparisonToCurrent}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs uppercase tracking-[0.2em] text-slate-300 transition hover:border-sky-300/35 hover:text-white"
                  >
                    Match Current
                  </button>
                </div>
              </div>

              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Comparison Map Type</span>
                <select
                  value={comparisonMapType}
                  onChange={(e) => setComparisonMapType(e.target.value as MapGenerationType)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-sky-300/45"
                >
                  <option value="pangaea">Pangaea</option>
                  <option value="continents">Continents</option>
                  <option value="small-continents">Small Continents</option>
                  <option value="archipelago">Archipelago</option>
                </select>
              </label>

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Comparison Map Size</span>
                  <span className="text-xs text-slate-300">{deriveWorldgenViewportDimensions(comparisonMapSize).width}×{deriveWorldgenViewportDimensions(comparisonMapSize).height}</span>
                </div>
                <input
                  type="range"
                  min={MAP_SIZE_MIN}
                  max={MAP_SIZE_MAX}
                  step={MAP_SIZE_STEP}
                  value={comparisonMapSize}
                  onChange={(e) => setComparisonMapSize(Number(e.target.value))}
                  className="w-full accent-sky-300"
                />
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Comparison River Density</span>
                  <span className="text-xs text-slate-300">{parsedComparisonRiverDensity.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.1}
                  value={comparisonRiverDensity}
                  onChange={(e) => setComparisonRiverDensity(e.target.value)}
                  className="w-full accent-sky-300"
                />
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
                <span>Comparison Wrap East-West</span>
                <input
                  type="checkbox"
                  checked={comparisonWrapped}
                  onChange={(e) => setComparisonWrapped(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-slate-950 text-sky-300"
                />
              </label>
            </div>

            {!isComparisonSeedValid || !isComparisonRiverDensityValid ? (
              <p className="mt-3 text-xs text-rose-300">
                Comparison seed must be a positive integer. Comparison river density must be positive.
              </p>
            ) : comparisonWorldgen && comparisonData ? (
              <div className="mt-4 grid gap-4">
                <ComparisonTable title="Overview" rows={comparisonData.overviewRows} />
                <ComparisonTable title="Climate & Tropics" rows={comparisonData.climateRows} />
                <ComparisonTable title="Relief Mix" rows={comparisonData.reliefRows} />
                <ComparisonTable title="Feature Mix" rows={comparisonData.featureRows} />
                <ComparisonTable title="Resource Mix" rows={comparisonData.resourceRows} />
              </div>
            ) : (
              <p className="mt-3 text-xs text-rose-300">
                Comparison settings must use a positive seed and river density.
              </p>
            )}
          </>
        ) : null}
      </StudioSection>

      <StudioSection
        defaultOpen={false}
        description="Arrow keys pan · scroll wheel zooms · drag disabled."
        title="Camera"
      >
        <button
          type="button"
          onClick={onResetCamera}
          className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200 transition hover:border-sky-300/35 hover:text-white"
        >
          Reset View
        </button>
      </StudioSection>

      {mapStats.total > 0 && (
        <StudioSection
          badge={`${summary.tileCount.toLocaleString()} tiles`}
          defaultOpen={false}
          title="Map Stats"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Terrain share plus climate, relief, feature, and resource rollups for the active generated world.
            </p>
          </div>

          <div className="mt-4 grid gap-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Overview</p>
                <div className="mt-3 grid gap-1 font-mono text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Land</span>
                    <span className="text-slate-200">{Math.round(summary.landRatio * 100)}% · {summary.landClusters} clusters</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Rivers</span>
                    <span className="text-slate-200">{summary.riverEdges} edges · {summary.riverSources} src · avg {summary.averageRiverLength.toFixed(1)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Lakes / Cliffs</span>
                    <span className="text-slate-200">{summary.lakeTiles} / {summary.cliffEdges}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Avg temp / moisture</span>
                    <span className="text-slate-200">{summary.averageTemperature.toFixed(2)} / {summary.averageMoisture.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Climate & Tropics</p>
                <div className="mt-3 grid gap-1 font-mono text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Warm / Cold land</span>
                    <span className="text-slate-200">{summary.warmLandTiles} / {summary.coldLandTiles}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Wet / Dry land</span>
                    <span className="text-slate-200">{summary.wetLandTiles} / {summary.dryLandTiles}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Tropical land</span>
                    <span className="text-slate-200">{summary.tropicalLandTiles}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Tropical rainforest</span>
                    <span className="text-slate-200">{summary.tropicalRainforestTiles}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Hill woods / rainforest</span>
                    <span className="text-slate-200">{summary.hillWoodsTiles} / {summary.hillRainforestTiles}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[24px] border border-white/8 bg-white/[0.03] p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Terrain Share</p>
              <div className="mt-3 grid gap-2">
                {mapStats.sorted.map(([terrain, count]) => {
                  const pct = Math.round((count / mapStats.total) * 100);

                  return (
                    <div key={terrain}>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-medium ${TERRAIN_ACCENTS[terrain] ?? "text-slate-300"}`}>
                          {TERRAIN_LABELS[terrain] ?? terrain}
                        </span>
                        <span className="text-xs text-slate-500">{pct}%</span>
                      </div>
                      <div className="mt-1 h-1 w-full rounded-full bg-white/8">
                        <div
                          className="h-1 rounded-full bg-white/25"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <DistributionSection
                title="Relief Mix"
                rows={mapStats.reliefRows}
                emptyText="No relief distribution available."
              />
              <DistributionSection
                title="Feature Mix"
                rows={mapStats.featureRows}
                emptyText="No placed terrain features yet."
              />
              <DistributionSection
                title="Resource Mix"
                rows={mapStats.resourceRows}
                emptyText="No placed resources yet."
              />
            </div>
          </div>
        </StudioSection>
      )}
    </div>
  );
}
