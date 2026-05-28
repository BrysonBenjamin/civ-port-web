import type {
  FocusUnitEvent,
  FocusHexEvent,
  EngineToPortalMessage,
  HexClickedEvent,
  HexHoveredEvent,
  HexUnhoveredEvent,
  InitMapEvent,
  PortalToEngineMessage,
  UpdateOverlayEvent,
  WorldgenPreviewEvent,
  WorldgenPreviewKind,
  UnitMoveEvent,
  WorldgenScenePayload,
} from '@civ/protocol';
import { generateMapBuffer } from '@civ/math';
import {
  WORLDGEN_OVERLAY_LAYER_IDS,
  WORLDGEN_STAGE_NAMES,
} from '@civ/types';
import type { EngineSceneData } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isWorldgenPreviewKind(value: unknown): value is WorldgenPreviewKind {
  return value === 'worldgen' || value === 'stage';
}

function isWorldgenPerfCaptureMetadata(value: unknown): value is EngineSceneData['perfCapture'] {
  return (
    isRecord(value) &&
    typeof value.sceneId === 'string' &&
    typeof value.portalPrepMs === 'number' &&
    typeof value.portalPreparedAtEpochMs === 'number' &&
    (value.snapshotMs === undefined || typeof value.snapshotMs === 'number') &&
    (value.scenePreviewMs === undefined || typeof value.scenePreviewMs === 'number') &&
    (value.overlayMs === undefined || typeof value.overlayMs === 'number')
  );
}

function isWorldgenScenePayload(value: unknown): value is WorldgenScenePayload {
  if (!isRecord(value)) return false;

  return (
    typeof value.width === 'number' &&
    typeof value.height === 'number' &&
    isRecord(value.mapData) &&
    Array.isArray(value.units) &&
    (value.cities === undefined || Array.isArray(value.cities)) &&
    (value.cityBorderOverlay === undefined || isRecord(value.cityBorderOverlay)) &&
    (
      value.worldgen === undefined ||
      (
        isRecord(value.worldgen) &&
        (value.worldgen.mapType === 'pangaea' || value.worldgen.mapType === 'continents' || value.worldgen.mapType === 'archipelago' || value.worldgen.mapType === 'small-continents') &&
        typeof value.worldgen.seed === 'number' &&
        typeof value.worldgen.isWrapped === 'boolean' &&
        typeof value.worldgen.riverDensity === 'number'
      )
    ) &&
    (
      value.wrappedWorld === undefined ||
      isRecord(value.wrappedWorld)
    ) &&
    (
      value.edgeOverlay === undefined ||
      isRecord(value.edgeOverlay)
    ) &&
    (
      value.overlayColors === undefined ||
      value.overlayColors instanceof Float32Array
    ) &&
    (
      value.perfCapture === undefined ||
      isWorldgenPerfCaptureMetadata(value.perfCapture)
    )
  );
}

export function isInitMapEvent(value: unknown): value is InitMapEvent {
  return isRecord(value) && value.type === 'INIT_MAP' && isWorldgenScenePayload(value);
}

export function isWorldgenPreviewEvent(value: unknown): value is WorldgenPreviewEvent {
  if (!isRecord(value) || value.type !== 'WORLDGEN_PREVIEW' || !isWorldgenScenePayload(value)) {
    return false;
  }

  return (
    isWorldgenPreviewKind(value.previewKind) &&
    (
      value.overlayLayerId === undefined ||
      WORLDGEN_OVERLAY_LAYER_IDS.includes(value.overlayLayerId as typeof WORLDGEN_OVERLAY_LAYER_IDS[number])
    ) &&
    (
      value.stage === undefined ||
      WORLDGEN_STAGE_NAMES.includes(value.stage as typeof WORLDGEN_STAGE_NAMES[number])
    )
  );
}

export function isUnitMoveEvent(value: unknown): value is UnitMoveEvent {
  if (!isRecord(value)) return false;

  return (
    value.type === 'UNIT_MOVE' &&
    typeof value.unitId === 'string' &&
    typeof value.targetHexId === 'string'
  );
}

export function isUpdateOverlayEvent(value: unknown): value is UpdateOverlayEvent {
  if (!isRecord(value) || value.type !== 'UPDATE_OVERLAY') return false;

  return (
    (
      value.overlayColors === undefined ||
      value.overlayColors instanceof Float32Array
    ) &&
    (
      value.overlayLayerId === undefined ||
      WORLDGEN_OVERLAY_LAYER_IDS.includes(value.overlayLayerId as typeof WORLDGEN_OVERLAY_LAYER_IDS[number])
    )
  );
}

export function isFocusUnitEvent(value: unknown): value is FocusUnitEvent {
  if (!isRecord(value)) return false;

  return (
    value.type === 'FOCUS_UNIT' &&
    typeof value.unitId === 'string'
  );
}

export function isFocusHexEvent(value: unknown): value is FocusHexEvent {
  if (!isRecord(value)) return false;
  if (value.type !== 'FOCUS_HEX') return false;
  const coord = value.coord;
  return (
    isRecord(coord) &&
    typeof coord.q === 'number' &&
    typeof coord.r === 'number'
  );
}

export function isPortalToEngineMessage(
  value: unknown,
): value is PortalToEngineMessage {
  if (!isRecord(value) || typeof value.type !== 'string') return false;
  return (
    value.type === 'INIT_MAP' ||
    value.type === 'WORLDGEN_PREVIEW' ||
    value.type === 'UPDATE_OVERLAY' ||
    value.type === 'INPUT_CLICK' ||
    value.type === 'INPUT_KEY' ||
    value.type === 'UNIT_MOVE' ||
    value.type === 'FOCUS_UNIT' ||
    value.type === 'FOCUS_HEX'
  );
}

export function isEngineToPortalMessage(
  value: unknown,
): value is EngineToPortalMessage {
  if (!isRecord(value) || typeof value.type !== 'string') return false;
  return (
    value.type === 'HEX_CLICKED' ||
    value.type === 'HEX_HOVERED' ||
    value.type === 'HEX_UNHOVERED' ||
    value.type === 'ENGINE_PERF_METRIC'
  );
}

function sceneDataFromWorldgenScenePayload(message: WorldgenScenePayload): EngineSceneData {
  return {
    width: message.width,
    height: message.height,
    mapData: message.mapData,
    units: message.units,
    ...(Array.isArray(message.cities) ? { cities: message.cities } : {}),
    ...(message.cityBorderOverlay ? { cityBorderOverlay: message.cityBorderOverlay } : {}),
    worldgen: message.worldgen,
    ...(message.wrappedWorld ? { wrappedWorld: message.wrappedWorld } : {}),
    ...(message.edgeOverlay ? { edgeOverlay: message.edgeOverlay } : {}),
    ...(message.overlayColors instanceof Float32Array ? { overlayColors: message.overlayColors } : {}),
    ...(isWorldgenPerfCaptureMetadata(message.perfCapture) ? { perfCapture: message.perfCapture } : {}),
  };
}

export type WorldgenSceneValidationResult =
  | { ok: true; sceneData: EngineSceneData }
  | { ok: false; reason: string };

function validateWorldgenSceneMessageForRender(
  value: unknown,
  expectedType: 'INIT_MAP' | 'WORLDGEN_PREVIEW',
): WorldgenSceneValidationResult {
  if (!isRecord(value) || value.type !== expectedType) {
    return { ok: false, reason: `Message was not an ${expectedType} payload.` };
  }

  if (!isPositiveInteger(value.width)) {
    return { ok: false, reason: `${expectedType} width must be a positive integer.` };
  }

  if (!isPositiveInteger(value.height)) {
    return { ok: false, reason: `${expectedType} height must be a positive integer.` };
  }

  if (!isRecord(value.mapData) || Array.isArray(value.mapData)) {
    return { ok: false, reason: `${expectedType} mapData must be an object keyed by hex id.` };
  }

  if (!Array.isArray(value.units)) {
    return { ok: false, reason: `${expectedType} units must be an array.` };
  }

  if (value.cities !== undefined && !Array.isArray(value.cities)) {
    return { ok: false, reason: `${expectedType} cities must be an array when present.` };
  }

  if (value.cityBorderOverlay !== undefined && !isRecord(value.cityBorderOverlay)) {
    return { ok: false, reason: `${expectedType} cityBorderOverlay must be an object when present.` };
  }

  if (expectedType === 'WORLDGEN_PREVIEW') {
    if (!isWorldgenPreviewKind(value.previewKind)) {
      return { ok: false, reason: 'WORLDGEN_PREVIEW previewKind must be "worldgen" or "stage".' };
    }

    if (value.previewKind === 'stage' && value.stage === undefined) {
      return { ok: false, reason: 'WORLDGEN_PREVIEW stage previews must include a stage id.' };
    }

    if (
      value.overlayLayerId !== undefined &&
      !WORLDGEN_OVERLAY_LAYER_IDS.includes(value.overlayLayerId as typeof WORLDGEN_OVERLAY_LAYER_IDS[number])
    ) {
      return { ok: false, reason: 'WORLDGEN_PREVIEW overlayLayerId must be one of the known layer ids.' };
    }

    if (value.stage !== undefined && !WORLDGEN_STAGE_NAMES.includes(value.stage as typeof WORLDGEN_STAGE_NAMES[number])) {
      return { ok: false, reason: 'WORLDGEN_PREVIEW stage must be one of the known stage ids.' };
    }
  }

  const sceneData: EngineSceneData = {
    width: value.width,
    height: value.height,
    mapData: value.mapData as InitMapEvent['mapData'],
    units: value.units as InitMapEvent['units'],
    ...(Array.isArray(value.cities) ? { cities: value.cities as EngineSceneData['cities'] } : {}),
    ...(isRecord(value.cityBorderOverlay)
      ? { cityBorderOverlay: value.cityBorderOverlay as unknown as EngineSceneData['cityBorderOverlay'] }
      : {}),
    worldgen: value.worldgen as InitMapEvent['worldgen'],
    ...(isRecord(value.wrappedWorld) ? { wrappedWorld: value.wrappedWorld as EngineSceneData['wrappedWorld'] } : {}),
    ...(isRecord(value.edgeOverlay) ? { edgeOverlay: value.edgeOverlay as EngineSceneData['edgeOverlay'] } : {}),
    ...(value.overlayColors instanceof Float32Array ? { overlayColors: value.overlayColors } : {}),
    ...(isWorldgenPerfCaptureMetadata(value.perfCapture) ? { perfCapture: value.perfCapture } : {}),
  };

  try {
    generateMapBuffer(sceneData.width, sceneData.height, sceneData.mapData);
  } catch (error) {
    return {
      ok: false,
      reason: `${expectedType} failed buffer generation: ${error instanceof Error ? error.message : 'Unknown error.'}`,
    };
  }

  return { ok: true, sceneData };
}

export function validateInitMapEventForRender(value: unknown): WorldgenSceneValidationResult {
  return validateWorldgenSceneMessageForRender(value, 'INIT_MAP');
}

export function validateWorldgenPreviewEventForRender(value: unknown): WorldgenSceneValidationResult {
  return validateWorldgenSceneMessageForRender(value, 'WORLDGEN_PREVIEW');
}

function applyUnitMove(
  sceneData: EngineSceneData,
  message: UnitMoveEvent,
): EngineSceneData {
  const units = sceneData.units.map((unit) => (
    unit.unit_id === message.unitId
      ? { ...unit, position: message.targetHexId }
      : unit
  ));

  return { ...sceneData, units };
}

function applyOverlayUpdate(
  sceneData: EngineSceneData,
  message: UpdateOverlayEvent,
): EngineSceneData {
  const expectedLength = sceneData.width * sceneData.height * 4;
  if (
    message.overlayColors instanceof Float32Array &&
    message.overlayColors.length !== expectedLength
  ) {
    return sceneData;
  }

  return {
    ...sceneData,
    ...(message.overlayColors instanceof Float32Array
      ? { overlayColors: message.overlayColors }
      : { overlayColors: undefined }),
  };
}

export function applyPortalMessageToSceneData(
  current: EngineSceneData | null,
  message: PortalToEngineMessage,
): EngineSceneData | null {
  switch (message.type) {
    case 'INIT_MAP':
    case 'WORLDGEN_PREVIEW':
      return sceneDataFromWorldgenScenePayload(message);
    case 'UPDATE_OVERLAY':
      return current ? applyOverlayUpdate(current, message) : current;
    case 'UNIT_MOVE':
      return current ? applyUnitMove(current, message) : current;
    case 'FOCUS_UNIT':
    case 'INPUT_CLICK':
    default:
      return current;
  }
}

export function summarizeEngineMessage(message: EngineToPortalMessage): string {
  switch (message.type) {
    case 'ENGINE_READY':
      return 'ENGINE_READY';
    case 'HEX_CLICKED':
      return `HEX_CLICKED @ ${message.coord.q},${message.coord.r}`;
    case 'HEX_HOVERED':
      return `HEX_HOVERED @ ${message.coord.q},${message.coord.r}`;
    case 'HEX_UNHOVERED':
      return 'HEX_UNHOVERED';
    case 'ENGINE_PERF_METRIC':
      return `ENGINE_PERF_METRIC ${message.phase} ${message.sceneId}`;
  }

  return 'UNKNOWN_ENGINE_MESSAGE';
}

export function summarizePortalMessage(message: PortalToEngineMessage): string {
  switch (message.type) {
    case 'INIT_MAP':
      return `INIT_MAP ${message.width}x${message.height} (${Object.keys(message.mapData).length} tiles, ${message.units.length} units)${message.worldgen ? ` [${message.worldgen.mapType} seed=${message.worldgen.seed} rivers=${message.worldgen.riverDensity} wrap=${message.worldgen.isWrapped ? 'on' : 'off'}]` : ''}`;
    case 'WORLDGEN_PREVIEW':
      return `WORLDGEN_PREVIEW ${message.previewKind} ${message.width}x${message.height} (${Object.keys(message.mapData).length} tiles, ${message.units.length} units)${message.stage ? ` [stage=${message.stage}]` : ''}${message.overlayLayerId ? ` [layer=${message.overlayLayerId}]` : ''}${message.worldgen ? ` [${message.worldgen.mapType} seed=${message.worldgen.seed} rivers=${message.worldgen.riverDensity} wrap=${message.worldgen.isWrapped ? 'on' : 'off'}]` : ''}`;
    case 'UPDATE_OVERLAY':
      return `UPDATE_OVERLAY ${message.overlayLayerId ? `[layer=${message.overlayLayerId}] ` : ''}${message.overlayColors ? `(${message.overlayColors.length / 4} tiles)` : '[clear]'}`;
    case 'INPUT_CLICK':
      return `INPUT_CLICK (${message.clientX}, ${message.clientY})`;
    case 'INPUT_KEY':
      return `INPUT_KEY ${message.key} ${message.phase}`;
    case 'UNIT_MOVE':
      return `UNIT_MOVE ${message.unitId} -> ${message.targetHexId}`;
    case 'FOCUS_UNIT':
      return `FOCUS_UNIT ${message.unitId}`;
  }

  return 'UNKNOWN_PORTAL_MESSAGE';
}

export type SandboxMessageSummary =
  | { direction: 'portal->engine'; message: PortalToEngineMessage; summary: string }
  | { direction: 'engine->portal'; message: EngineToPortalMessage; summary: string };

export function formatSandboxLogEntry(
  direction: 'portal->engine',
  message: PortalToEngineMessage,
): SandboxMessageSummary;
export function formatSandboxLogEntry(
  direction: 'engine->portal',
  message: EngineToPortalMessage,
): SandboxMessageSummary;
export function formatSandboxLogEntry(
  direction: 'portal->engine' | 'engine->portal',
  message: PortalToEngineMessage | EngineToPortalMessage,
): SandboxMessageSummary {
  if (direction === 'portal->engine') {
    return {
      direction,
      message: message as PortalToEngineMessage,
      summary: summarizePortalMessage(message as PortalToEngineMessage),
    };
  }

  return {
    direction,
    message: message as EngineToPortalMessage,
    summary: summarizeEngineMessage(message as EngineToPortalMessage),
  };
}

export type SandboxEngineEvent = HexClickedEvent | HexHoveredEvent | HexUnhoveredEvent;
