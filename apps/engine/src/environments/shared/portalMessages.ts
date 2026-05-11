import type {
  FocusUnitEvent,
  EngineToPortalMessage,
  HexClickedEvent,
  HexHoveredEvent,
  HexUnhoveredEvent,
  InitMapEvent,
  PortalToEngineMessage,
  UnitMoveEvent,
} from '@civ/protocol';
import { generateMapBuffer } from '@civ/math';
import type { EngineSceneData } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isInitMapEvent(value: unknown): value is InitMapEvent {
  if (!isRecord(value)) return false;

  return (
    value.type === 'INIT_MAP' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number' &&
    isRecord(value.mapData) &&
    Array.isArray(value.units) &&
    (
      value.worldgen === undefined ||
      (
        isRecord(value.worldgen) &&
        (value.worldgen.mapType === 'pangaea' || value.worldgen.mapType === 'continents') &&
        typeof value.worldgen.seed === 'number' &&
        typeof value.worldgen.isWrapped === 'boolean' &&
        typeof value.worldgen.riverDensity === 'number'
      )
    )
  );
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function isUnitMoveEvent(value: unknown): value is UnitMoveEvent {
  if (!isRecord(value)) return false;

  return (
    value.type === 'UNIT_MOVE' &&
    typeof value.unitId === 'string' &&
    typeof value.targetHexId === 'string'
  );
}

export function isFocusUnitEvent(value: unknown): value is FocusUnitEvent {
  if (!isRecord(value)) return false;

  return (
    value.type === 'FOCUS_UNIT' &&
    typeof value.unitId === 'string'
  );
}

export function isPortalToEngineMessage(
  value: unknown,
): value is PortalToEngineMessage {
  if (!isRecord(value) || typeof value.type !== 'string') return false;
  return (
    value.type === 'INIT_MAP' ||
    value.type === 'INPUT_CLICK' ||
    value.type === 'INPUT_KEY' ||
    value.type === 'UNIT_MOVE' ||
    value.type === 'FOCUS_UNIT'
  );
}

export function isEngineToPortalMessage(
  value: unknown,
): value is EngineToPortalMessage {
  if (!isRecord(value) || typeof value.type !== 'string') return false;
  return (
    value.type === 'HEX_CLICKED' ||
    value.type === 'HEX_HOVERED' ||
    value.type === 'HEX_UNHOVERED'
  );
}

export function sceneDataFromInitMapEvent(message: InitMapEvent): EngineSceneData {
  return {
    width: message.width,
    height: message.height,
    mapData: message.mapData,
    units: message.units,
    worldgen: message.worldgen,
    ...(message.wrappedWorld ? { wrappedWorld: message.wrappedWorld } : {}),
    ...(message.edgeOverlay ? { edgeOverlay: message.edgeOverlay } : {}),
    ...(message.overlayColors instanceof Float32Array ? { overlayColors: message.overlayColors } : {}),
  };
}

export type InitMapValidationResult =
  | { ok: true; sceneData: EngineSceneData }
  | { ok: false; reason: string };

export function validateInitMapEventForRender(value: unknown): InitMapValidationResult {
  if (!isRecord(value) || value.type !== 'INIT_MAP') {
    return { ok: false, reason: 'Message was not an INIT_MAP payload.' };
  }

  if (!isPositiveInteger(value.width)) {
    return { ok: false, reason: 'INIT_MAP width must be a positive integer.' };
  }

  if (!isPositiveInteger(value.height)) {
    return { ok: false, reason: 'INIT_MAP height must be a positive integer.' };
  }

  if (!isRecord(value.mapData) || Array.isArray(value.mapData)) {
    return { ok: false, reason: 'INIT_MAP mapData must be an object keyed by hex id.' };
  }

  if (!Array.isArray(value.units)) {
    return { ok: false, reason: 'INIT_MAP units must be an array.' };
  }

  const sceneData: EngineSceneData = {
    width: value.width,
    height: value.height,
    mapData: value.mapData as InitMapEvent['mapData'],
    units: value.units as InitMapEvent['units'],
    worldgen: value.worldgen as InitMapEvent['worldgen'],
    ...(isRecord(value.wrappedWorld) ? { wrappedWorld: value.wrappedWorld as EngineSceneData['wrappedWorld'] } : {}),
    ...(isRecord(value.edgeOverlay) ? { edgeOverlay: value.edgeOverlay as EngineSceneData['edgeOverlay'] } : {}),
    ...(value.overlayColors instanceof Float32Array ? { overlayColors: value.overlayColors } : {}),
  };

  try {
    generateMapBuffer(sceneData.width, sceneData.height, sceneData.mapData);
  } catch (error) {
    return {
      ok: false,
      reason: `INIT_MAP failed buffer generation: ${error instanceof Error ? error.message : 'Unknown error.'}`,
    };
  }

  return { ok: true, sceneData };
}

export function buildInitMapEvent(sceneData: EngineSceneData): InitMapEvent {
  return {
    type: 'INIT_MAP',
    width: sceneData.width,
    height: sceneData.height,
    mapData: sceneData.mapData,
    units: sceneData.units,
    worldgen: sceneData.worldgen,
    ...(sceneData.wrappedWorld ? { wrappedWorld: sceneData.wrappedWorld } : {}),
    ...(sceneData.edgeOverlay ? { edgeOverlay: sceneData.edgeOverlay } : {}),
    ...(sceneData.overlayColors ? { overlayColors: sceneData.overlayColors } : {}),
  };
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

export function applyPortalMessageToSceneData(
  current: EngineSceneData | null,
  message: PortalToEngineMessage,
): EngineSceneData | null {
  switch (message.type) {
    case 'INIT_MAP':
      return sceneDataFromInitMapEvent(message);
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
    case 'HEX_CLICKED':
      return `HEX_CLICKED @ ${message.coord.q},${message.coord.r}`;
    case 'HEX_HOVERED':
      return `HEX_HOVERED @ ${message.coord.q},${message.coord.r}`;
    case 'HEX_UNHOVERED':
      return 'HEX_UNHOVERED';
  }

  return 'UNKNOWN_ENGINE_MESSAGE';
}

export function summarizePortalMessage(message: PortalToEngineMessage): string {
  switch (message.type) {
    case 'INIT_MAP':
      return `INIT_MAP ${message.width}x${message.height} (${Object.keys(message.mapData).length} tiles, ${message.units.length} units)${message.worldgen ? ` [${message.worldgen.mapType} seed=${message.worldgen.seed} rivers=${message.worldgen.riverDensity} wrap=${message.worldgen.isWrapped ? 'on' : 'off'}]` : ''}`;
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
