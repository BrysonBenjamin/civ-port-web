import type {
  BaseTerrainType,
  HexCoordinate,
  HexEdgeType,
  HexId,
  ImprovementType,
  MapGenerationType,
  ReliefType,
  Tile,
  TerrainFeature,
  Unit,
  UnitLayer,
  WorldgenBlendMode,
  WorldgenOverlayLayerId,
  WorldgenSettings,
  WorldgenStageName,
} from "@civ/types";
import {
  BONUS_RESOURCE_TYPES,
  LUXURY_RESOURCE_TYPES,
  STRATEGIC_RESOURCE_TYPES,
  WORLDGEN_OVERLAY_LAYER_IDS,
  WORLDGEN_STAGE_NAMES,
} from "@civ/types";

export type EngineTileSnapshot = Tile & {
  readonly visibility?: number;
  readonly elevation?: number;
};

/**
 * Minimal city payload for the engine. The engine only needs placement +
 * owner data to render the placeholder podium; production_queue, buildings,
 * districtIds, etc. stay on the portal side.
 */
export interface EngineCitySnapshot {
  readonly city_id: string;
  readonly owner_id: string;
  readonly name: string;
  readonly position: HexId;
  readonly population: number;
}

/**
 * Per-player territory border overlay payload. In v1 the portal sends one
 * config for the active player. Multi-player overlay stacking is a follow-up.
 */
export interface EngineCityBorderOverlayPayload {
  readonly territoryHexIds: readonly string[];
  readonly playerColor: string;
  readonly strokeDepth?: number;
  readonly glowDepth?: number;
  readonly glowOpacity?: number;
}

export type EngineTileVisibility = 0 | 1 | 2;

export interface EngineSelectionPayload {
  readonly selectedUnitId: string | null;
  readonly selectedHexId: string | null;
}

export type WorldgenPreviewKind = "worldgen" | "stage";

export interface WorldgenPerfCaptureMetadata {
  readonly sceneId: string;
  readonly portalPrepMs: number;
  readonly portalPreparedAtEpochMs: number;
  readonly snapshotMs?: number;
  readonly scenePreviewMs?: number;
  readonly overlayMs?: number;
}

export interface WorldgenScenePayload {
  readonly width: number;
  readonly height: number;
  readonly mapData: Record<string, EngineTileSnapshot>;
  readonly units: Unit[];
  /** Founded cities — used by the engine to render city podium placeholders. */
  readonly cities?: readonly EngineCitySnapshot[];
  /** Active player's territory border overlay. v1 = single overlay. */
  readonly cityBorderOverlay?: EngineCityBorderOverlayPayload;
  readonly worldgen?: Required<WorldgenSettings>;
  readonly wrappedWorld?: { curvatureEnabled?: boolean; curvatureFactor?: number };
  readonly edgeOverlay?: { focusHexId?: string; showAllEdges?: boolean; showCornerMarkers?: boolean };
  /** Current renderer selection. Camera focus remains a separate imperative delta. */
  readonly selection?: EngineSelectionPayload;
  /** Per-tile RGBA overlay packed as Float32Array (4 floats/tile, same row-major order as the map buffer). Alpha 0 = no overlay. */
  readonly overlayColors?: Float32Array;
  readonly perfCapture?: WorldgenPerfCaptureMetadata;
}

// Engine → Portal boundary
export type HexClickedEvent = {
  type: "HEX_CLICKED";
  coord: HexCoordinate;
  intersectPoint: { x: number; y: number; z: number };
};

export type HexHoveredEvent = {
  type: "HEX_HOVERED";
  coord: HexCoordinate;
};

export type HexUnhoveredEvent = {
  type: "HEX_UNHOVERED";
};

export const ENGINE_TELEMETRY_VERSION = 1 as const;

export type EngineRuntimeEnvironment = "production" | "sandbox" | "studio";

export interface EngineTelemetryContext {
  readonly environment: EngineRuntimeEnvironment;
  readonly renderProfile: string;
  readonly scenarioId?: string;
}

export type EngineReadyEvent = {
  type: "ENGINE_READY";
  telemetryVersion: typeof ENGINE_TELEMETRY_VERSION;
  phase: "runtime";
  readyAtEpochMs: number;
  context: EngineTelemetryContext;
};

export type EnginePerfMetricPhase = "scene" | "first-frame" | "steady";

export interface EngineScenePerfMetrics {
  readonly portalPrepMs: number;
  readonly snapshotMs?: number;
  readonly scenePreviewMs?: number;
  readonly overlayMs?: number;
}

export interface EngineFirstFramePerfMetrics {
  readonly portalPrepMs: number;
  readonly portalPreparedToFirstFrameMs: number;
  readonly loadToPlayMs: number;
}

export interface EngineSteadyPerfMetrics {
  readonly sampleFrames: number;
  readonly meanFrameMs: number;
  readonly p95FrameMs: number;
  readonly maxFrameMs: number;
  readonly meanFps: number;
  readonly longFrameThresholdMs: number;
  readonly longFramePct: number;
}

export interface EnginePerfMetricsByPhase {
  readonly scene: EngineScenePerfMetrics;
  readonly "first-frame": EngineFirstFramePerfMetrics;
  readonly steady: EngineSteadyPerfMetrics;
}

export type EnginePerfMetricEventForPhase<Phase extends EnginePerfMetricPhase> = {
  type: "ENGINE_PERF_METRIC";
  telemetryVersion: typeof ENGINE_TELEMETRY_VERSION;
  phase: Phase;
  sceneId: string;
  tileCount: number;
  capturedAtEpochMs: number;
  context: EngineTelemetryContext;
  metrics: EnginePerfMetricsByPhase[Phase];
};

export type EnginePerfMetricEvent = {
  [Phase in EnginePerfMetricPhase]: EnginePerfMetricEventForPhase<Phase>;
}[EnginePerfMetricPhase];

export type EngineRenderDebugScope =
  | "sceneFeatures"
  | "lowPolySceneProps"
  | "assetFetch";

export type EngineRenderDebugEvent = {
  type: "ENGINE_RENDER_DEBUG";
  scope: EngineRenderDebugScope;
  payload: Record<string, unknown>;
};

// Portal → Engine boundary
export type InitMapEvent = WorldgenScenePayload & {
  type: "INIT_MAP";
};

export type WorldgenPreviewEvent = WorldgenScenePayload & {
  type: "WORLDGEN_PREVIEW";
  previewKind: WorldgenPreviewKind;
  overlayLayerId?: WorldgenOverlayLayerId;
  stage?: WorldgenStageName;
};

export type UpdateOverlayEvent = {
  type: "UPDATE_OVERLAY";
  overlayColors?: Float32Array;
  overlayLayerId?: WorldgenOverlayLayerId;
};

/** Atomic replacement of the renderer's unit projection. */
export type UpdateUnitsEvent = {
  type: "UPDATE_UNITS";
  units: readonly Unit[];
};

/** Selection is presentation state and never implies a gameplay command or camera move. */
export type UpdateSelectionEvent = EngineSelectionPayload & {
  type: "UPDATE_SELECTION";
};

export interface EngineVisibilityDelta {
  readonly hexId: string;
  readonly visibility: EngineTileVisibility;
}

/** Bounded, atomic tile-visibility patch. */
export type UpdateVisibilityEvent = {
  type: "UPDATE_VISIBILITY";
  updates: readonly EngineVisibilityDelta[];
};

export type InputClickEvent = {
  type: "INPUT_CLICK";
  clientX: number;
  clientY: number;
};

export type InputKeyEvent = {
  type: "INPUT_KEY";
  key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
  phase: "keydown" | "keyup";
};

export type InputWheelEvent = {
  type: "INPUT_WHEEL";
  deltaY: number;
};

export type UnitMoveEvent = {
  type: "UNIT_MOVE";
  unitId: string;
  targetHexId: string;
};

export type FocusUnitEvent = {
  type: "FOCUS_UNIT";
  unitId: string;
};

// Delta lane: pan the engine camera to a specific hex without a full scene rebuild.
export type FocusHexEvent = {
  type: "FOCUS_HEX";
  coord: HexCoordinate;
};

export type PortalToEngineMessage =
  | InitMapEvent
  | WorldgenPreviewEvent
  | UpdateOverlayEvent
  | UpdateUnitsEvent
  | UpdateSelectionEvent
  | UpdateVisibilityEvent
  | InputClickEvent
  | InputKeyEvent
  | InputWheelEvent
  | UnitMoveEvent
  | FocusUnitEvent
  | FocusHexEvent;

export type EngineToPortalMessage =
  | HexClickedEvent
  | HexHoveredEvent
  | HexUnhoveredEvent
  | EngineReadyEvent
  | EnginePerfMetricEvent
  | EngineRenderDebugEvent;

export type IpcMessage =
  | PortalToEngineMessage
  | EngineToPortalMessage;

/**
 * Stable transport lanes for the portal/engine boundary.
 *
 * The per-message map is intentionally exhaustive over IpcMessage["type"] so
 * adding a protocol variant without classifying it is a TypeScript error.
 */
export type IpcMessageLane =
  | "bootstrap"
  | "visual-delta"
  | "input-relay"
  | "telemetry";

export type IpcMessageType = IpcMessage["type"];
export type IpcMessageDirection = "portal-to-engine" | "engine-to-portal";

export const IPC_MESSAGE_LANE_BY_TYPE = {
  INIT_MAP: "bootstrap",
  WORLDGEN_PREVIEW: "bootstrap",
  UPDATE_OVERLAY: "visual-delta",
  UPDATE_UNITS: "visual-delta",
  UPDATE_SELECTION: "visual-delta",
  UPDATE_VISIBILITY: "visual-delta",
  UNIT_MOVE: "visual-delta",
  FOCUS_UNIT: "visual-delta",
  FOCUS_HEX: "visual-delta",
  INPUT_CLICK: "input-relay",
  INPUT_KEY: "input-relay",
  INPUT_WHEEL: "input-relay",
  HEX_CLICKED: "input-relay",
  HEX_HOVERED: "input-relay",
  HEX_UNHOVERED: "input-relay",
  ENGINE_READY: "telemetry",
  ENGINE_PERF_METRIC: "telemetry",
  ENGINE_RENDER_DEBUG: "telemetry",
} as const satisfies Record<IpcMessageType, IpcMessageLane>;

export const IPC_MESSAGE_DIRECTION_BY_TYPE = {
  INIT_MAP: "portal-to-engine",
  WORLDGEN_PREVIEW: "portal-to-engine",
  UPDATE_OVERLAY: "portal-to-engine",
  UPDATE_UNITS: "portal-to-engine",
  UPDATE_SELECTION: "portal-to-engine",
  UPDATE_VISIBILITY: "portal-to-engine",
  UNIT_MOVE: "portal-to-engine",
  FOCUS_UNIT: "portal-to-engine",
  FOCUS_HEX: "portal-to-engine",
  INPUT_CLICK: "portal-to-engine",
  INPUT_KEY: "portal-to-engine",
  INPUT_WHEEL: "portal-to-engine",
  HEX_CLICKED: "engine-to-portal",
  HEX_HOVERED: "engine-to-portal",
  HEX_UNHOVERED: "engine-to-portal",
  ENGINE_READY: "engine-to-portal",
  ENGINE_PERF_METRIC: "engine-to-portal",
  ENGINE_RENDER_DEBUG: "engine-to-portal",
} as const satisfies Record<IpcMessageType, IpcMessageDirection>;

export function isIpcMessageType(value: unknown): value is IpcMessageType {
  return (
    typeof value === "string"
    && Object.prototype.hasOwnProperty.call(IPC_MESSAGE_LANE_BY_TYPE, value)
  );
}

export function getIpcMessageLane(
  messageOrType: IpcMessage | IpcMessageType,
): IpcMessageLane {
  const type = typeof messageOrType === "string"
    ? messageOrType
    : messageOrType.type;
  return IPC_MESSAGE_LANE_BY_TYPE[type];
}

export function getIpcMessageDirection(
  messageOrType: IpcMessage | IpcMessageType,
): IpcMessageDirection {
  const type = typeof messageOrType === "string"
    ? messageOrType
    : messageOrType.type;
  return IPC_MESSAGE_DIRECTION_BY_TYPE[type];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasNumericCoordinates(
  value: unknown,
  keys: readonly string[],
): value is Record<string, number> {
  return (
    isRecord(value)
    && keys.every((key) => (
      typeof value[key] === "number"
      && Number.isFinite(value[key])
    ))
  );
}

export function isHexClickedEvent(value: unknown): value is HexClickedEvent {
  const result = parseEngineToPortalMessage(value);
  return result.ok && result.message.type === "HEX_CLICKED";
}

const BASE_TERRAIN_TYPES = {
  plains: true,
  grassland: true,
  tundra: true,
  desert: true,
  coast: true,
  ocean: true,
  lake: true,
  snow: true,
} as const satisfies Record<BaseTerrainType, true>;

const TERRAIN_FEATURE_TYPES = {
  none: true,
  woods: true,
  rainforest: true,
  marsh: true,
  mountains: true,
  hills: true,
  reef: true,
  geothermal_fissure: true,
  floodplains: true,
  ice: true,
  oasis: true,
  volcano: true,
  volcanic_soil: true,
} as const satisfies Record<TerrainFeature, true>;

const RELIEF_TYPES = {
  flat: true,
  hills: true,
  mountains: true,
} as const satisfies Record<ReliefType, true>;

const HEX_EDGE_TYPES = {
  flat: true,
  river: true,
  cliff: true,
} as const satisfies Record<HexEdgeType, true>;

const IMPROVEMENT_TYPES = {
  farm: true,
  mine: true,
  quarry: true,
  solar_array: true,
  data_hub: true,
  trading_post: true,
  camp: true,
  pasture: true,
  fishing_boats: true,
  plantation: true,
  lumber_mill: true,
  oil_well: true,
} as const satisfies Record<ImprovementType, true>;

const UNIT_LAYERS = {
  MILITARY: true,
  CIVILIAN: true,
  SUPPORT: true,
  TRADE: true,
} as const satisfies Record<UnitLayer, true>;

const MAP_GENERATION_TYPES = {
  pangaea: true,
  continents: true,
  archipelago: true,
  "small-continents": true,
} as const satisfies Record<MapGenerationType, true>;

const WORLDGEN_BLEND_MODES = {
  none: true,
  "west-east": true,
  "north-south": true,
  quadrants: true,
} as const satisfies Record<WorldgenBlendMode, true>;

const RESOURCE_TYPES = new Set<string>([
  ...BONUS_RESOURCE_TYPES,
  ...STRATEGIC_RESOURCE_TYPES,
  ...LUXURY_RESOURCE_TYPES,
]);

const INPUT_KEYS = {
  ArrowLeft: true,
  ArrowRight: true,
  ArrowUp: true,
  ArrowDown: true,
} as const satisfies Record<InputKeyEvent["key"], true>;

const INPUT_KEY_PHASES = {
  keydown: true,
  keyup: true,
} as const satisfies Record<InputKeyEvent["phase"], true>;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isFiniteInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isSafeInteger(value);
}

function isPositiveInteger(value: unknown): value is number {
  return isFiniteInteger(value) && value > 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isKnownString<T extends string>(
  values: Record<T, true>,
  value: unknown,
): value is T {
  return (
    typeof value === "string"
    && Object.prototype.hasOwnProperty.call(values, value)
  );
}

function validateCoordinate(value: unknown, path: string): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;
  if (!isFiniteInteger(value.q)) return `${path}.q must be a finite integer.`;
  if (!isFiniteInteger(value.r)) return `${path}.r must be a finite integer.`;
  return null;
}

function validateYields(value: unknown, path: string): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;
  const yieldKeys = [
    "food",
    "production",
    "gold",
    "science",
    "culture",
    "faith",
  ] as const;
  const allowedKeys = new Set<string>(yieldKeys);
  for (const key of Object.keys(value)) {
    if (!allowedKeys.has(key)) return `${path}.${key} is not a canonical yield.`;
  }
  for (const key of yieldKeys) {
    if (!isFiniteNumber(value[key])) return `${path}.${key} must be a finite number.`;
  }
  return null;
}

function validateEdges(value: unknown, path: string): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;
  for (const key of ["NE", "E", "SE"] as const) {
    if (value[key] !== undefined && !isKnownString(HEX_EDGE_TYPES, value[key])) {
      return `${path}.${key} must be a known edge type when present.`;
    }
  }
  return null;
}

function validateImprovement(value: unknown, path: string): string | null {
  if (value === null) return null;
  if (isKnownString(IMPROVEMENT_TYPES, value)) return null;
  if (!isPlainRecord(value)) return `${path} must be null, an improvement id, or an improvement object.`;
  if (!isKnownString(IMPROVEMENT_TYPES, value.type)) return `${path}.type must be a known improvement id.`;
  if (!isFiniteNumber(value.health)) return `${path}.health must be a finite number.`;
  if (!isFiniteNumber(value.maxHealth)) return `${path}.maxHealth must be a finite number.`;
  return validateYields(value.yields, `${path}.yields`);
}

function validateTile(value: unknown, mapKey: string): string | null {
  const path = `mapData[${JSON.stringify(mapKey)}]`;
  if (!isPlainRecord(value)) return `${path} must be a tile object.`;
  if (value.hex_id !== mapKey) return `${path}.hex_id must match its map key.`;

  const coordError = validateCoordinate(value.coord, `${path}.coord`);
  if (coordError) return coordError;
  const coord = value.coord as Record<string, unknown>;
  if (`${coord.q},${coord.r}` !== mapKey) {
    return `${path}.coord must match the canonical hex key.`;
  }

  if (!isKnownString(BASE_TERRAIN_TYPES, value.baseTerrain)) {
    return `${path}.baseTerrain must be a known terrain id.`;
  }
  if (!isKnownString(TERRAIN_FEATURE_TYPES, value.feature)) {
    return `${path}.feature must be a known terrain feature id.`;
  }
  if (value.relief !== undefined && !isKnownString(RELIEF_TYPES, value.relief)) {
    return `${path}.relief must be a known relief id when present.`;
  }
  if (value.elevation !== undefined && !isFiniteNumber(value.elevation)) {
    return `${path}.elevation must be finite when present.`;
  }
  if (
    value.elevation !== undefined
    && (value.elevation < 0 || value.elevation > 1)
  ) {
    return `${path}.elevation must be between 0 and 1 when present.`;
  }
  if (
    value.visibility !== undefined
    && value.visibility !== 0
    && value.visibility !== 1
    && value.visibility !== 2
  ) {
    return `${path}.visibility must be 0, 1, or 2 when present.`;
  }
  if (value.edges !== undefined) {
    const edgeError = validateEdges(value.edges, `${path}.edges`);
    if (edgeError) return edgeError;
  }
  if (
    value.resource !== undefined
    && value.resource !== null
    && !(typeof value.resource === "string" && RESOURCE_TYPES.has(value.resource))
  ) {
    return `${path}.resource must be a known resource id, null, or omitted.`;
  }

  const yieldsError = validateYields(value.yields, `${path}.yields`);
  if (yieldsError) return yieldsError;
  if (value.ownerId !== null && !isNonEmptyString(value.ownerId)) {
    return `${path}.ownerId must be a non-empty string or null.`;
  }
  const improvementError = validateImprovement(value.improvement, `${path}.improvement`);
  if (improvementError) return improvementError;
  if (!Array.isArray(value.unitIds) || !value.unitIds.every(isNonEmptyString)) {
    return `${path}.unitIds must be an array of non-empty strings.`;
  }
  if (value.cityId !== null && !isNonEmptyString(value.cityId)) {
    return `${path}.cityId must be a non-empty string or null.`;
  }
  return null;
}

function validateUnit(
  value: unknown,
  index: number,
  collectionPath = "units",
): string | null {
  const path = `${collectionPath}[${index}]`;
  if (!isPlainRecord(value)) return `${path} must be a unit object.`;
  for (const key of ["unit_id", "owner_id", "type_id", "position"] as const) {
    if (!isNonEmptyString(value[key])) return `${path}.${key} must be a non-empty string.`;
  }
  if (!isKnownString(UNIT_LAYERS, value.unit_layer)) return `${path}.unit_layer must be a known unit layer.`;
  for (const key of [
    "movement_remaining",
    "max_movement",
    "facing_direction",
    "current_health",
    "max_health",
    "base_strength",
    "experience_points",
  ] as const) {
    if (!isFiniteNumber(value[key])) return `${path}.${key} must be a finite number.`;
  }
  if (!Array.isArray(value.tags) || !value.tags.every((tag) => typeof tag === "string")) {
    return `${path}.tags must be an array of strings.`;
  }
  if (value.charges !== undefined && !isFiniteNumber(value.charges)) {
    return `${path}.charges must be finite when present.`;
  }
  return null;
}

function validateSelection(
  value: unknown,
  path: string,
  unitIds?: ReadonlySet<string>,
  mapData?: Readonly<Record<string, unknown>>,
): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;

  if (value.selectedUnitId !== null && !isNonEmptyString(value.selectedUnitId)) {
    return `${path}.selectedUnitId must be a non-empty string or null.`;
  }
  if (value.selectedHexId !== null && !isNonEmptyString(value.selectedHexId)) {
    return `${path}.selectedHexId must be a non-empty string or null.`;
  }
  if (
    unitIds
    && typeof value.selectedUnitId === "string"
    && !unitIds.has(value.selectedUnitId)
  ) {
    return `${path}.selectedUnitId must reference a rendered unit.`;
  }
  if (
    mapData
    && typeof value.selectedHexId === "string"
    && !Object.prototype.hasOwnProperty.call(mapData, value.selectedHexId)
  ) {
    return `${path}.selectedHexId must reference a map tile.`;
  }
  return null;
}

function validateCity(value: unknown, index: number): string | null {
  const path = `cities[${index}]`;
  if (!isPlainRecord(value)) return `${path} must be a city object.`;
  for (const key of ["city_id", "owner_id", "name", "position"] as const) {
    if (!isNonEmptyString(value[key])) return `${path}.${key} must be a non-empty string.`;
  }
  if (!isPositiveInteger(value.population)) return `${path}.population must be a positive integer.`;
  return null;
}

function validateZoneWeight(
  value: unknown,
  path: string,
): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;
  const optionalFinite = (key: string) => (
    value[key] === undefined || isFiniteNumber(value[key])
  );

  switch (value.type) {
    case "fill":
      return null;
    case "gradient":
      if (value.axis !== "x" && value.axis !== "y") return `${path}.axis must be "x" or "y".`;
      if (value.direction !== "positive" && value.direction !== "negative") {
        return `${path}.direction must be "positive" or "negative".`;
      }
      return optionalFinite("edgeSoftness") ? null : `${path}.edgeSoftness must be finite when present.`;
    case "band":
      if (value.axis !== "x" && value.axis !== "y") return `${path}.axis must be "x" or "y".`;
      if (!isFiniteNumber(value.from)) return `${path}.from must be finite.`;
      if (!isFiniteNumber(value.to)) return `${path}.to must be finite.`;
      return optionalFinite("edgeSoftness") ? null : `${path}.edgeSoftness must be finite when present.`;
    case "radial":
      for (const key of ["cx", "cy", "innerRadius", "outerRadius"] as const) {
        if (!isFiniteNumber(value[key])) return `${path}.${key} must be finite.`;
      }
      return null;
    case "diagonal":
      if (!isFiniteNumber(value.angleDeg)) return `${path}.angleDeg must be finite.`;
      for (const key of ["midpoint", "width", "edgeSoftness"] as const) {
        if (!optionalFinite(key)) return `${path}.${key} must be finite when present.`;
      }
      return null;
    default:
      return `${path}.type must be a known zone weight type.`;
  }
}

function validateWorldgenSettings(value: unknown, path: string): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;
  if (!isKnownString(MAP_GENERATION_TYPES, value.mapType)) return `${path}.mapType must be a known map type.`;
  if (!isKnownString(MAP_GENERATION_TYPES, value.secondaryMapType)) return `${path}.secondaryMapType must be a known map type.`;
  if (!isFiniteNumber(value.seed)) return `${path}.seed must be finite.`;
  if (typeof value.isWrapped !== "boolean") return `${path}.isWrapped must be boolean.`;
  if (!isFiniteInteger(value.mapSize) || value.mapSize <= 0) return `${path}.mapSize must be a positive integer.`;
  if (!isKnownString(WORLDGEN_BLEND_MODES, value.landmassBlendMode)) {
    return `${path}.landmassBlendMode must be a known blend mode.`;
  }
  for (const key of [
    "riverDensity",
    "landmassBlendStrength",
    "equatorThickness",
    "rainforestDensity",
    "tropicalRainforestBias",
    "tectonicPlateDensity",
    "mountainUpliftFalloff",
    "inlandLakeDensity",
    "inlandLakeVariation",
  ] as const) {
    if (!isFiniteNumber(value[key])) return `${path}.${key} must be finite.`;
  }
  if (!Array.isArray(value.zones)) return `${path}.zones must be an array.`;
  for (let index = 0; index < value.zones.length; index += 1) {
    const zone = value.zones[index];
    const zonePath = `${path}.zones[${index}]`;
    if (!isPlainRecord(zone)) return `${zonePath} must be an object.`;
    if (!isKnownString(MAP_GENERATION_TYPES, zone.mapType)) return `${zonePath}.mapType must be a known map type.`;
    const weightError = validateZoneWeight(zone.weight, `${zonePath}.weight`);
    if (weightError) return weightError;
  }
  return null;
}

function validateFloat32Array(value: unknown, path: string): string | null {
  if (!(value instanceof Float32Array)) return `${path} must be a Float32Array.`;
  for (let index = 0; index < value.length; index += 1) {
    if (!Number.isFinite(value[index])) return `${path}[${index}] must be finite.`;
  }
  return null;
}

export const MAX_ENGINE_SCENE_TILES = 65_536;
export const MAX_ENGINE_SCENE_UNITS = 4_096;
export const MAX_ENGINE_UNIT_DELTA_UNITS = 512;
export const MAX_ENGINE_VISIBILITY_DELTA_TILES = 2_048;

function validateScenePayload(value: Record<string, unknown>, type: "INIT_MAP" | "WORLDGEN_PREVIEW"): string | null {
  if (!isPositiveInteger(value.width)) return `${type}.width must be a positive integer.`;
  if (!isPositiveInteger(value.height)) return `${type}.height must be a positive integer.`;
  if (!isPlainRecord(value.mapData)) return `${type}.mapData must be an object keyed by hex id.`;

  const expectedTileCount = value.width * value.height;
  if (!Number.isSafeInteger(expectedTileCount) || expectedTileCount > MAX_ENGINE_SCENE_TILES) {
    return `${type} exceeds the ${MAX_ENGINE_SCENE_TILES}-tile renderer budget.`;
  }
  const mapEntries = Object.entries(value.mapData);
  if (mapEntries.length !== expectedTileCount) {
    return `${type}.mapData must contain exactly ${expectedTileCount} tiles; received ${mapEntries.length}.`;
  }
  for (const [mapKey, tile] of mapEntries) {
    const tileError = validateTile(tile, mapKey);
    if (tileError) return `${type}.${tileError}`;
  }

  if (!Array.isArray(value.units)) return `${type}.units must be an array.`;
  if (value.units.length > MAX_ENGINE_SCENE_UNITS) {
    return `${type}.units exceeds the ${MAX_ENGINE_SCENE_UNITS}-unit renderer budget.`;
  }
  const unitIds = new Set<string>();
  for (let index = 0; index < value.units.length; index += 1) {
    const unit = value.units[index];
    const unitError = validateUnit(unit, index);
    if (unitError) return `${type}.${unitError}`;
    const unitRecord = unit as Record<string, unknown>;
    const unitId = unitRecord.unit_id as string;
    if (unitIds.has(unitId)) return `${type}.units contains duplicate unit id ${JSON.stringify(unitId)}.`;
    unitIds.add(unitId);
    if (!Object.prototype.hasOwnProperty.call(value.mapData, unitRecord.position as string)) {
      return `${type}.units[${index}].position must reference a map tile.`;
    }
  }

  const cityPositions = new Map<string, string>();
  if (value.cities !== undefined) {
    if (!Array.isArray(value.cities)) return `${type}.cities must be an array when present.`;
    const cityIds = new Set<string>();
    for (let index = 0; index < value.cities.length; index += 1) {
      const city = value.cities[index];
      const cityError = validateCity(city, index);
      if (cityError) return `${type}.${cityError}`;
      const cityRecord = city as Record<string, unknown>;
      const cityId = cityRecord.city_id as string;
      if (cityIds.has(cityId)) return `${type}.cities contains duplicate city id ${JSON.stringify(cityId)}.`;
      cityIds.add(cityId);
      const position = cityRecord.position as string;
      cityPositions.set(cityId, position);
      if (!Object.prototype.hasOwnProperty.call(value.mapData, position)) {
        return `${type}.cities[${index}].position must reference a map tile.`;
      }
    }
  }

  for (const [mapKey, tile] of mapEntries) {
    const cityId = (tile as Record<string, unknown>).cityId;
    if (cityId === null) continue;
    if (typeof cityId !== "string" || cityPositions.get(cityId) !== mapKey) {
      return `${type}.mapData[${JSON.stringify(mapKey)}].cityId must reference a city at the same tile.`;
    }
  }
  // City snapshots render independently from tile props. Stage previews may
  // intentionally neutralize tile.cityId while retaining city podiums, so the
  // reverse city -> tile.cityId relationship is not required here.
  if (value.cityBorderOverlay !== undefined) {
    const overlay = value.cityBorderOverlay;
    if (!isPlainRecord(overlay)) return `${type}.cityBorderOverlay must be an object when present.`;
    if (!Array.isArray(overlay.territoryHexIds) || !overlay.territoryHexIds.every(isNonEmptyString)) {
      return `${type}.cityBorderOverlay.territoryHexIds must be an array of non-empty strings.`;
    }
    for (const hexId of overlay.territoryHexIds) {
      if (!Object.prototype.hasOwnProperty.call(value.mapData, hexId)) {
        return `${type}.cityBorderOverlay.territoryHexIds must reference map tiles.`;
      }
    }
    if (!isNonEmptyString(overlay.playerColor)) return `${type}.cityBorderOverlay.playerColor must be a non-empty string.`;
    for (const key of ["strokeDepth", "glowDepth", "glowOpacity"] as const) {
      if (overlay[key] !== undefined && !isFiniteNumber(overlay[key])) {
        return `${type}.cityBorderOverlay.${key} must be finite when present.`;
      }
    }
  }

  if (value.worldgen !== undefined) {
    const worldgenError = validateWorldgenSettings(value.worldgen, `${type}.worldgen`);
    if (worldgenError) return worldgenError;
  }

  if (value.wrappedWorld !== undefined) {
    const wrapped = value.wrappedWorld;
    if (!isPlainRecord(wrapped)) return `${type}.wrappedWorld must be an object when present.`;
    if (wrapped.curvatureEnabled !== undefined && typeof wrapped.curvatureEnabled !== "boolean") {
      return `${type}.wrappedWorld.curvatureEnabled must be boolean when present.`;
    }
    if (wrapped.curvatureFactor !== undefined && !isFiniteNumber(wrapped.curvatureFactor)) {
      return `${type}.wrappedWorld.curvatureFactor must be finite when present.`;
    }
  }

  if (value.edgeOverlay !== undefined) {
    const edgeOverlay = value.edgeOverlay;
    if (!isPlainRecord(edgeOverlay)) return `${type}.edgeOverlay must be an object when present.`;
    if (edgeOverlay.focusHexId !== undefined) {
      if (!isNonEmptyString(edgeOverlay.focusHexId)) return `${type}.edgeOverlay.focusHexId must be non-empty when present.`;
      if (!Object.prototype.hasOwnProperty.call(value.mapData, edgeOverlay.focusHexId)) {
        return `${type}.edgeOverlay.focusHexId must reference a map tile.`;
      }
    }
    for (const key of ["showAllEdges", "showCornerMarkers"] as const) {
      if (edgeOverlay[key] !== undefined && typeof edgeOverlay[key] !== "boolean") {
        return `${type}.edgeOverlay.${key} must be boolean when present.`;
      }
    }
  }

  if (value.selection !== undefined) {
    const selectionError = validateSelection(
      value.selection,
      `${type}.selection`,
      unitIds,
      value.mapData,
    );
    if (selectionError) return selectionError;
  }

  if (value.overlayColors !== undefined) {
    const overlayError = validateFloat32Array(value.overlayColors, `${type}.overlayColors`);
    if (overlayError) return overlayError;
    if ((value.overlayColors as Float32Array).length !== expectedTileCount * 4) {
      return `${type}.overlayColors must contain exactly ${expectedTileCount * 4} values.`;
    }
  }

  if (value.perfCapture !== undefined) {
    const perf = value.perfCapture;
    if (!isPlainRecord(perf)) return `${type}.perfCapture must be an object when present.`;
    if (!isNonEmptyString(perf.sceneId)) return `${type}.perfCapture.sceneId must be a non-empty string.`;
    for (const key of [
      "portalPrepMs",
      "portalPreparedAtEpochMs",
      "snapshotMs",
      "scenePreviewMs",
      "overlayMs",
    ] as const) {
      const required = key === "portalPrepMs" || key === "portalPreparedAtEpochMs";
      if ((required || perf[key] !== undefined) && !isFiniteNumber(perf[key])) {
        return `${type}.perfCapture.${key} must be finite${required ? "" : " when present"}.`;
      }
    }
  }

  return null;
}

function validatePortalMessagePayload(value: Record<string, unknown>): string | null {
  switch (value.type) {
    case "INIT_MAP":
      return validateScenePayload(value, "INIT_MAP");
    case "WORLDGEN_PREVIEW": {
      const sceneError = validateScenePayload(value, "WORLDGEN_PREVIEW");
      if (sceneError) return sceneError;
      if (value.previewKind !== "worldgen" && value.previewKind !== "stage") {
        return "WORLDGEN_PREVIEW.previewKind must be \"worldgen\" or \"stage\".";
      }
      if (value.previewKind === "stage" && value.stage === undefined) {
        return "WORLDGEN_PREVIEW.stage is required for stage previews.";
      }
      if (value.previewKind === "worldgen" && value.stage !== undefined) {
        return "WORLDGEN_PREVIEW.stage is only valid for stage previews.";
      }
      if (
        value.overlayLayerId !== undefined
        && !WORLDGEN_OVERLAY_LAYER_IDS.includes(value.overlayLayerId as WorldgenOverlayLayerId)
      ) {
        return "WORLDGEN_PREVIEW.overlayLayerId must be a known overlay layer id.";
      }
      if (
        value.stage !== undefined
        && !WORLDGEN_STAGE_NAMES.includes(value.stage as WorldgenStageName)
      ) {
        return "WORLDGEN_PREVIEW.stage must be a known worldgen stage id.";
      }
      return null;
    }
    case "UPDATE_OVERLAY":
      if (value.overlayColors !== undefined) {
        const overlayError = validateFloat32Array(value.overlayColors, "UPDATE_OVERLAY.overlayColors");
        if (overlayError) return overlayError;
      }
      if (
        value.overlayLayerId !== undefined
        && !WORLDGEN_OVERLAY_LAYER_IDS.includes(value.overlayLayerId as WorldgenOverlayLayerId)
      ) {
        return "UPDATE_OVERLAY.overlayLayerId must be a known overlay layer id.";
      }
      return null;
    case "UPDATE_UNITS": {
      if (!Array.isArray(value.units)) return "UPDATE_UNITS.units must be an array.";
      if (value.units.length > MAX_ENGINE_UNIT_DELTA_UNITS) {
        return `UPDATE_UNITS.units exceeds the ${MAX_ENGINE_UNIT_DELTA_UNITS}-unit delta budget.`;
      }
      const unitIds = new Set<string>();
      for (let index = 0; index < value.units.length; index += 1) {
        const unitError = validateUnit(value.units[index], index, "UPDATE_UNITS.units");
        if (unitError) return unitError;
        const unitId = (value.units[index] as Record<string, unknown>).unit_id as string;
        if (unitIds.has(unitId)) {
          return `UPDATE_UNITS.units contains duplicate unit id ${JSON.stringify(unitId)}.`;
        }
        unitIds.add(unitId);
      }
      return null;
    }
    case "UPDATE_SELECTION":
      return validateSelection(value, "UPDATE_SELECTION");
    case "UPDATE_VISIBILITY": {
      if (!Array.isArray(value.updates) || value.updates.length === 0) {
        return "UPDATE_VISIBILITY.updates must be a non-empty array.";
      }
      if (value.updates.length > MAX_ENGINE_VISIBILITY_DELTA_TILES) {
        return `UPDATE_VISIBILITY.updates exceeds the ${MAX_ENGINE_VISIBILITY_DELTA_TILES}-tile delta budget.`;
      }
      const hexIds = new Set<string>();
      for (let index = 0; index < value.updates.length; index += 1) {
        const update = value.updates[index];
        const path = `UPDATE_VISIBILITY.updates[${index}]`;
        if (!isPlainRecord(update)) return `${path} must be an object.`;
        if (!isNonEmptyString(update.hexId)) return `${path}.hexId must be a non-empty string.`;
        if (update.visibility !== 0 && update.visibility !== 1 && update.visibility !== 2) {
          return `${path}.visibility must be 0, 1, or 2.`;
        }
        if (hexIds.has(update.hexId)) {
          return `UPDATE_VISIBILITY.updates contains duplicate hex id ${JSON.stringify(update.hexId)}.`;
        }
        hexIds.add(update.hexId);
      }
      return null;
    }
    case "INPUT_CLICK":
      if (!isFiniteNumber(value.clientX)) return "INPUT_CLICK.clientX must be finite.";
      if (!isFiniteNumber(value.clientY)) return "INPUT_CLICK.clientY must be finite.";
      return null;
    case "INPUT_KEY":
      if (!isKnownString(INPUT_KEYS, value.key)) return "INPUT_KEY.key must be a supported arrow key.";
      if (!isKnownString(INPUT_KEY_PHASES, value.phase)) return "INPUT_KEY.phase must be keydown or keyup.";
      return null;
    case "INPUT_WHEEL":
      return isFiniteNumber(value.deltaY) ? null : "INPUT_WHEEL.deltaY must be finite.";
    case "UNIT_MOVE":
      if (!isNonEmptyString(value.unitId)) return "UNIT_MOVE.unitId must be a non-empty string.";
      if (!isNonEmptyString(value.targetHexId)) return "UNIT_MOVE.targetHexId must be a non-empty string.";
      return null;
    case "FOCUS_UNIT":
      return isNonEmptyString(value.unitId) ? null : "FOCUS_UNIT.unitId must be a non-empty string.";
    case "FOCUS_HEX":
      return validateCoordinate(value.coord, "FOCUS_HEX.coord");
    default:
      return "Message type is not valid for the portal-to-engine direction.";
  }
}

const ENGINE_RUNTIME_ENVIRONMENTS = {
  production: true,
  sandbox: true,
  studio: true,
} as const satisfies Record<EngineRuntimeEnvironment, true>;

const ENGINE_RENDER_DEBUG_SCOPES = {
  sceneFeatures: true,
  lowPolySceneProps: true,
  assetFetch: true,
} as const satisfies Record<EngineRenderDebugScope, true>;

function validateEngineTelemetryContext(value: unknown, path: string): string | null {
  if (!isPlainRecord(value)) return `${path} must be an object.`;
  if (
    typeof value.environment !== "string"
    || !Object.prototype.hasOwnProperty.call(ENGINE_RUNTIME_ENVIRONMENTS, value.environment)
  ) {
    return `${path}.environment must be production, sandbox, or studio.`;
  }
  if (!isNonEmptyString(value.renderProfile)) {
    return `${path}.renderProfile must be a non-empty string.`;
  }
  if (value.scenarioId !== undefined && !isNonEmptyString(value.scenarioId)) {
    return `${path}.scenarioId must be a non-empty string when present.`;
  }
  return null;
}

function validateTelemetryEnvelope(value: Record<string, unknown>, type: string): string | null {
  if (value.telemetryVersion !== ENGINE_TELEMETRY_VERSION) {
    return `${type}.telemetryVersion must be ${ENGINE_TELEMETRY_VERSION}.`;
  }
  return validateEngineTelemetryContext(value.context, `${type}.context`);
}

function validatePerfMetrics(
  value: unknown,
  phase: EnginePerfMetricPhase,
): string | null {
  if (!isPlainRecord(value)) return "ENGINE_PERF_METRIC.metrics must be an object.";
  if (Object.keys(value).length > 24) {
    return "ENGINE_PERF_METRIC.metrics exceeds the 24-metric telemetry budget.";
  }
  for (const [key, metric] of Object.entries(value)) {
    if (!isFiniteNumber(metric) || metric < 0) {
      return `ENGINE_PERF_METRIC.metrics.${key} must be a non-negative finite number.`;
    }
  }

  const requiredByPhase: Record<EnginePerfMetricPhase, readonly string[]> = {
    scene: ["portalPrepMs"],
    "first-frame": ["portalPrepMs", "portalPreparedToFirstFrameMs", "loadToPlayMs"],
    steady: [
      "sampleFrames",
      "meanFrameMs",
      "p95FrameMs",
      "maxFrameMs",
      "meanFps",
      "longFrameThresholdMs",
      "longFramePct",
    ],
  };
  for (const key of requiredByPhase[phase]) {
    if (!isFiniteNumber(value[key])) {
      return `ENGINE_PERF_METRIC.metrics.${key} is required and must be finite for ${phase}.`;
    }
  }
  if (
    phase === "steady"
    && (
      !isPositiveInteger(value.sampleFrames)
      || !isFiniteNumber(value.longFramePct)
      || value.longFramePct < 0
      || value.longFramePct > 100
    )
  ) {
    return "ENGINE_PERF_METRIC steady metrics require positive sampleFrames and longFramePct from 0 to 100.";
  }
  return null;
}

function validateEngineMessagePayload(value: Record<string, unknown>): string | null {
  switch (value.type) {
    case "HEX_CLICKED": {
      const coordError = validateCoordinate(value.coord, "HEX_CLICKED.coord");
      if (coordError) return coordError;
      if (!hasNumericCoordinates(value.intersectPoint, ["x", "y", "z"])) {
        return "HEX_CLICKED.intersectPoint must contain finite x, y, and z coordinates.";
      }
      return null;
    }
    case "HEX_HOVERED":
      return validateCoordinate(value.coord, "HEX_HOVERED.coord");
    case "HEX_UNHOVERED":
      return null;
    case "ENGINE_READY": {
      const envelopeError = validateTelemetryEnvelope(value, "ENGINE_READY");
      if (envelopeError) return envelopeError;
      if (value.phase !== "runtime") return "ENGINE_READY.phase must be runtime.";
      if (!isFiniteNumber(value.readyAtEpochMs) || value.readyAtEpochMs < 0) {
        return "ENGINE_READY.readyAtEpochMs must be a non-negative finite number.";
      }
      return null;
    }
    case "ENGINE_PERF_METRIC": {
      const envelopeError = validateTelemetryEnvelope(value, "ENGINE_PERF_METRIC");
      if (envelopeError) return envelopeError;
      if (value.phase !== "scene" && value.phase !== "first-frame" && value.phase !== "steady") {
        return "ENGINE_PERF_METRIC.phase must be scene, first-frame, or steady.";
      }
      if (!isNonEmptyString(value.sceneId)) {
        return "ENGINE_PERF_METRIC.sceneId must be a non-empty string.";
      }
      if (!isFiniteInteger(value.tileCount) || value.tileCount < 0) {
        return "ENGINE_PERF_METRIC.tileCount must be a non-negative finite integer.";
      }
      if (!isFiniteNumber(value.capturedAtEpochMs) || value.capturedAtEpochMs < 0) {
        return "ENGINE_PERF_METRIC.capturedAtEpochMs must be a non-negative finite number.";
      }
      return validatePerfMetrics(value.metrics, value.phase);
    }
    case "ENGINE_RENDER_DEBUG":
      if (
        typeof value.scope !== "string"
        || !Object.prototype.hasOwnProperty.call(ENGINE_RENDER_DEBUG_SCOPES, value.scope)
      ) {
        return "ENGINE_RENDER_DEBUG.scope is not recognized.";
      }
      return isPlainRecord(value.payload)
        ? null
        : "ENGINE_RENDER_DEBUG.payload must be an object.";
    default:
      return "Message type is not valid for the engine-to-portal direction.";
  }
}

export type IpcMessageParseFailureCode =
  | "not-an-object"
  | "missing-type"
  | "unknown-type"
  | "wrong-direction"
  | "invalid-payload";

export type PortalMessageParseFailureCode = IpcMessageParseFailureCode;

export type PortalMessageParseResult =
  | {
    ok: true;
    message: PortalToEngineMessage;
    lane: IpcMessageLane;
  }
  | {
    ok: false;
    code: PortalMessageParseFailureCode;
    reason: string;
    receivedType?: string;
  };

/**
 * Canonical runtime boundary for every portal-to-engine message. Consumers
 * must parse unknown postMessage data here before narrowing or reading a
 * payload. The returned lane comes from the exhaustive protocol lane map.
 */
export function parsePortalToEngineMessage(value: unknown): PortalMessageParseResult {
  if (!isPlainRecord(value)) {
    return { ok: false, code: "not-an-object", reason: "IPC payload must be an object." };
  }
  if (typeof value.type !== "string") {
    return { ok: false, code: "missing-type", reason: "IPC payload must include a string type." };
  }
  if (!isIpcMessageType(value.type)) {
    return {
      ok: false,
      code: "unknown-type",
      reason: `Unknown IPC message type ${JSON.stringify(value.type)}.`,
      receivedType: value.type,
    };
  }
  if (getIpcMessageDirection(value.type) !== "portal-to-engine") {
    return {
      ok: false,
      code: "wrong-direction",
      reason: `${value.type} is not a portal-to-engine message.`,
      receivedType: value.type,
    };
  }

  const payloadError = validatePortalMessagePayload(value);
  if (payloadError) {
    return {
      ok: false,
      code: "invalid-payload",
      reason: payloadError,
      receivedType: value.type,
    };
  }

  return {
    ok: true,
    message: value as PortalToEngineMessage,
    lane: getIpcMessageLane(value.type),
  };
}

export function isPortalToEngineMessage(value: unknown): value is PortalToEngineMessage {
  return parsePortalToEngineMessage(value).ok;
}

export type EngineMessageParseResult =
  | {
    ok: true;
    message: EngineToPortalMessage;
    lane: IpcMessageLane;
  }
  | {
    ok: false;
    code: IpcMessageParseFailureCode;
    reason: string;
    receivedType?: string;
  };

/** Canonical runtime boundary for all engine-to-portal messages. */
export function parseEngineToPortalMessage(value: unknown): EngineMessageParseResult {
  if (!isPlainRecord(value)) {
    return { ok: false, code: "not-an-object", reason: "IPC payload must be an object." };
  }
  if (typeof value.type !== "string") {
    return { ok: false, code: "missing-type", reason: "IPC payload must include a string type." };
  }
  if (!isIpcMessageType(value.type)) {
    return {
      ok: false,
      code: "unknown-type",
      reason: `Unknown IPC message type ${JSON.stringify(value.type)}.`,
      receivedType: value.type,
    };
  }
  if (getIpcMessageDirection(value.type) !== "engine-to-portal") {
    return {
      ok: false,
      code: "wrong-direction",
      reason: `${value.type} is not an engine-to-portal message.`,
      receivedType: value.type,
    };
  }

  const payloadError = validateEngineMessagePayload(value);
  if (payloadError) {
    return {
      ok: false,
      code: "invalid-payload",
      reason: payloadError,
      receivedType: value.type,
    };
  }

  return {
    ok: true,
    message: value as EngineToPortalMessage,
    lane: getIpcMessageLane(value.type),
  };
}

export function isEngineToPortalMessage(value: unknown): value is EngineToPortalMessage {
  return parseEngineToPortalMessage(value).ok;
}

export function buildInitMapEvent(sceneData: WorldgenScenePayload): InitMapEvent {
  return {
    type: "INIT_MAP",
    ...sceneData,
  };
}

export function buildWorldgenPreviewEvent(
  sceneData: WorldgenScenePayload,
  preview: {
    previewKind?: WorldgenPreviewKind;
    overlayLayerId?: WorldgenOverlayLayerId;
    stage?: WorldgenStageName;
  } = {},
): WorldgenPreviewEvent {
  return {
    type: "WORLDGEN_PREVIEW",
    ...sceneData,
    previewKind: preview.previewKind ?? "worldgen",
    ...(preview.overlayLayerId ? { overlayLayerId: preview.overlayLayerId } : {}),
    ...(preview.stage ? { stage: preview.stage } : {}),
  };
}

export function buildUpdateOverlayEvent(
  sceneOverlay: { overlayColors?: Float32Array },
  overlayLayerId?: WorldgenOverlayLayerId,
): UpdateOverlayEvent {
  return {
    type: "UPDATE_OVERLAY",
    ...(sceneOverlay.overlayColors instanceof Float32Array
      ? { overlayColors: sceneOverlay.overlayColors }
      : {}),
    ...(overlayLayerId ? { overlayLayerId } : {}),
  };
}

export function buildUpdateUnitsEvent(
  units: readonly Unit[],
): UpdateUnitsEvent {
  return {
    type: "UPDATE_UNITS",
    units,
  };
}

export function buildUpdateSelectionEvent(
  selection: EngineSelectionPayload,
): UpdateSelectionEvent {
  return {
    type: "UPDATE_SELECTION",
    ...selection,
  };
}

export function buildUpdateVisibilityEvent(
  updates: readonly EngineVisibilityDelta[],
): UpdateVisibilityEvent {
  return {
    type: "UPDATE_VISIBILITY",
    updates,
  };
}

export function buildEngineReadyEvent(
  context: EngineTelemetryContext,
  readyAtEpochMs: number,
): EngineReadyEvent {
  return {
    type: "ENGINE_READY",
    telemetryVersion: ENGINE_TELEMETRY_VERSION,
    phase: "runtime",
    readyAtEpochMs,
    context,
  };
}

export function buildEnginePerfMetricEvent<Phase extends EnginePerfMetricPhase>(
  event: Omit<
    EnginePerfMetricEventForPhase<Phase>,
    "type" | "telemetryVersion"
  >,
): EnginePerfMetricEvent {
  return {
    type: "ENGINE_PERF_METRIC",
    telemetryVersion: ENGINE_TELEMETRY_VERSION,
    ...event,
  } as EnginePerfMetricEvent;
}
