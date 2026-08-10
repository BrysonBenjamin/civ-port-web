import type {
  EngineToPortalMessage,
  HexClickedEvent,
  HexHoveredEvent,
  HexUnhoveredEvent,
  PortalToEngineMessage,
  WorldgenScenePayload,
} from '@civ/protocol';
import {
  getIpcMessageDirection,
  getIpcMessageLane,
  isIpcMessageType,
} from '@civ/protocol';
import {
  generateMapBuffer,
  resolveTileElevation,
  TILE_VISIBILITY_VISIBLE,
} from '@civ/math';
import type { EngineSceneData } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isEngineToPortalMessage(
  value: unknown,
): value is EngineToPortalMessage {
  return (
    isRecord(value)
    && isIpcMessageType(value.type)
    && getIpcMessageDirection(value.type) === 'engine-to-portal'
  );
}

function sceneDataFromWorldgenScenePayload(message: WorldgenScenePayload): EngineSceneData {
  const mapData = Object.fromEntries(
    Object.entries(message.mapData).map(([hexId, tile]) => [
      hexId,
      {
        ...tile,
        elevation: resolveTileElevation(
          tile.baseTerrain,
          tile.feature,
          tile.elevation,
          tile.relief,
        ),
        visibility: tile.visibility ?? TILE_VISIBILITY_VISIBLE,
      },
    ]),
  );

  return {
    width: message.width,
    height: message.height,
    mapData,
    units: message.units,
    ...(message.cities ? { cities: message.cities } : {}),
    ...(message.cityBorderOverlay ? { cityBorderOverlay: message.cityBorderOverlay } : {}),
    ...(message.worldgen ? { worldgen: message.worldgen } : {}),
    ...(message.wrappedWorld ? { wrappedWorld: message.wrappedWorld } : {}),
    ...(message.edgeOverlay ? { edgeOverlay: message.edgeOverlay } : {}),
    ...(message.overlayColors ? { overlayColors: message.overlayColors } : {}),
    ...(message.perfCapture ? { perfCapture: message.perfCapture } : {}),
  };
}

export type WorldgenSceneValidationResult =
  | { ok: true; sceneData: EngineSceneData }
  | { ok: false; reason: string };

export function validateWorldgenSceneMessageForRender(
  message: Extract<PortalToEngineMessage, { type: 'INIT_MAP' | 'WORLDGEN_PREVIEW' }>,
): WorldgenSceneValidationResult {
  const sceneData = sceneDataFromWorldgenScenePayload(message);

  try {
    generateMapBuffer(sceneData.width, sceneData.height, sceneData.mapData);
  } catch (error) {
    return {
      ok: false,
      reason: `${message.type} failed buffer generation: ${error instanceof Error ? error.message : 'Unknown error.'}`,
    };
  }

  return { ok: true, sceneData };
}

export type PortalMessageFallback = 'await-bootstrap' | 'retain-current-scene';

export type PortalMessageApplicationResult =
  | {
    ok: true;
    lane: ReturnType<typeof getIpcMessageLane>;
    sceneData: EngineSceneData;
    sceneChanged: boolean;
  }
  | {
    ok: false;
    lane: ReturnType<typeof getIpcMessageLane>;
    sceneData: EngineSceneData | null;
    fallback: PortalMessageFallback;
    reason: string;
  };

const reportedApplicationFailures = new Set<string>();
const MAX_REPORTED_APPLICATION_FAILURES = 64;

export function reportPortalMessageApplicationFailure(
  environment: 'production' | 'sandbox',
  message: PortalToEngineMessage,
  failure: Extract<PortalMessageApplicationResult, { ok: false }>,
) {
  const key = `${environment}:${message.type}:${failure.fallback}:${failure.reason}`;
  if (reportedApplicationFailures.has(key)) return;
  if (reportedApplicationFailures.size >= MAX_REPORTED_APPLICATION_FAILURES) return;
  reportedApplicationFailures.add(key);
  console.warn(
    `[Engine][${environment}] Ignoring ${message.type} (${failure.lane}); ${failure.reason} Fallback: ${failure.fallback}.`,
    message,
  );
}

function rejectPortalMessage(
  current: EngineSceneData | null,
  message: PortalToEngineMessage,
  reason: string,
): PortalMessageApplicationResult {
  return {
    ok: false,
    lane: getIpcMessageLane(message),
    sceneData: current,
    fallback: current ? 'retain-current-scene' : 'await-bootstrap',
    reason,
  };
}

/**
 * Applies renderer-owned scene changes and explicitly classifies every safe
 * no-op. The engine never resolves gameplay here: UNIT_MOVE is only a visual
 * projection of an already-authoritative portal state transition.
 */
export function applyPortalMessageToSceneData(
  current: EngineSceneData | null,
  message: PortalToEngineMessage,
): PortalMessageApplicationResult {
  const lane = getIpcMessageLane(message);

  if (message.type === 'INIT_MAP' || message.type === 'WORLDGEN_PREVIEW') {
    const validation = validateWorldgenSceneMessageForRender(message);
    if (!validation.ok) return rejectPortalMessage(current, message, validation.reason);
    return {
      ok: true,
      lane,
      sceneData: validation.sceneData,
      sceneChanged: true,
    };
  }

  if (!current) {
    return rejectPortalMessage(
      current,
      message,
      `${message.type} arrived before a valid bootstrap scene.`,
    );
  }

  switch (message.type) {
    case 'UPDATE_OVERLAY': {
      const expectedLength = current.width * current.height * 4;
      if (
        message.overlayColors
        && message.overlayColors.length !== expectedLength
      ) {
        return rejectPortalMessage(
          current,
          message,
          `UPDATE_OVERLAY expected ${expectedLength} values; received ${message.overlayColors.length}.`,
        );
      }
      return {
        ok: true,
        lane,
        sceneData: {
          ...current,
          overlayColors: message.overlayColors,
        },
        sceneChanged: true,
      };
    }
    case 'UPDATE_UNITS': {
      for (const unit of message.units) {
        if (!Object.prototype.hasOwnProperty.call(current.mapData, unit.position)) {
          return rejectPortalMessage(
            current,
            message,
            `UPDATE_UNITS unit ${JSON.stringify(unit.unit_id)} references off-scene tile ${JSON.stringify(unit.position)}.`,
          );
        }
      }
      return {
        ok: true,
        lane,
        sceneData: { ...current, units: [...message.units] },
        sceneChanged: true,
      };
    }
    case 'UPDATE_SELECTION':
      if (
        message.selectedUnitId
        && !current.units.some((unit) => unit.unit_id === message.selectedUnitId)
      ) {
        return rejectPortalMessage(
          current,
          message,
          `UPDATE_SELECTION referenced unknown unit ${JSON.stringify(message.selectedUnitId)}.`,
        );
      }
      if (
        message.selectedHexId
        && !Object.prototype.hasOwnProperty.call(current.mapData, message.selectedHexId)
      ) {
        return rejectPortalMessage(
          current,
          message,
          `UPDATE_SELECTION referenced unknown hex ${JSON.stringify(message.selectedHexId)}.`,
        );
      }
      return { ok: true, lane, sceneData: current, sceneChanged: false };
    case 'UPDATE_VISIBILITY': {
      for (const update of message.updates) {
        if (!Object.prototype.hasOwnProperty.call(current.mapData, update.hexId)) {
          return rejectPortalMessage(
            current,
            message,
            `UPDATE_VISIBILITY referenced unknown hex ${JSON.stringify(update.hexId)}.`,
          );
        }
      }

      let sceneChanged = false;
      const mapData = { ...current.mapData };
      for (const update of message.updates) {
        const tile = current.mapData[update.hexId]!;
        if (tile.visibility === update.visibility) continue;
        sceneChanged = true;
        mapData[update.hexId] = { ...tile, visibility: update.visibility };
      }
      if (!sceneChanged) {
        return { ok: true, lane, sceneData: current, sceneChanged: false };
      }
      return {
        ok: true,
        lane,
        sceneData: { ...current, mapData },
        sceneChanged: true,
      };
    }
    case 'UNIT_MOVE': {
      const unitIndex = current.units.findIndex((unit) => unit.unit_id === message.unitId);
      if (unitIndex === -1) {
        return rejectPortalMessage(
          current,
          message,
          `UNIT_MOVE referenced unknown unit ${JSON.stringify(message.unitId)}.`,
        );
      }
      if (!Object.prototype.hasOwnProperty.call(current.mapData, message.targetHexId)) {
        return rejectPortalMessage(
          current,
          message,
          `UNIT_MOVE target ${JSON.stringify(message.targetHexId)} is not in the active scene.`,
        );
      }
      if (current.units[unitIndex]?.position === message.targetHexId) {
        return { ok: true, lane, sceneData: current, sceneChanged: false };
      }
      const units = [...current.units];
      units[unitIndex] = { ...units[unitIndex]!, position: message.targetHexId };
      return {
        ok: true,
        lane,
        sceneData: { ...current, units },
        sceneChanged: true,
      };
    }
    case 'FOCUS_UNIT':
      if (!current.units.some((unit) => unit.unit_id === message.unitId)) {
        return rejectPortalMessage(
          current,
          message,
          `FOCUS_UNIT referenced unknown unit ${JSON.stringify(message.unitId)}.`,
        );
      }
      return { ok: true, lane, sceneData: current, sceneChanged: false };
    case 'FOCUS_HEX': {
      const hexId = `${message.coord.q},${message.coord.r}`;
      if (!Object.prototype.hasOwnProperty.call(current.mapData, hexId)) {
        return rejectPortalMessage(
          current,
          message,
          `FOCUS_HEX referenced unknown hex ${JSON.stringify(hexId)}.`,
        );
      }
      return { ok: true, lane, sceneData: current, sceneChanged: false };
    }
    case 'INPUT_CLICK':
    case 'INPUT_KEY':
    case 'INPUT_WHEEL':
      return { ok: true, lane, sceneData: current, sceneChanged: false };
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
    case 'ENGINE_RENDER_DEBUG':
      return `ENGINE_RENDER_DEBUG ${message.scope}`;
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
    case 'UPDATE_UNITS':
      return `UPDATE_UNITS (${message.units.length} units)`;
    case 'UPDATE_SELECTION':
      return `UPDATE_SELECTION unit=${message.selectedUnitId ?? 'none'} hex=${message.selectedHexId ?? 'none'}`;
    case 'UPDATE_VISIBILITY':
      return `UPDATE_VISIBILITY (${message.updates.length} tiles)`;
    case 'INPUT_CLICK':
      return `INPUT_CLICK (${message.clientX}, ${message.clientY})`;
    case 'INPUT_KEY':
      return `INPUT_KEY ${message.key} ${message.phase}`;
    case 'INPUT_WHEEL':
      return `INPUT_WHEEL ${message.deltaY}`;
    case 'UNIT_MOVE':
      return `UNIT_MOVE ${message.unitId} -> ${message.targetHexId}`;
    case 'FOCUS_UNIT':
      return `FOCUS_UNIT ${message.unitId}`;
    case 'FOCUS_HEX':
      return `FOCUS_HEX ${message.coord.q},${message.coord.r}`;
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
