import type {
  EngineToPortalMessage,
  InitMapEvent,
  PortalToEngineMessage,
} from '@civ/protocol';
import {
  buildEnginePerfMetricEvent,
  buildEngineReadyEvent,
  MAX_ENGINE_SCENE_TILES,
  MAX_ENGINE_UNIT_DELTA_UNITS,
  MAX_ENGINE_VISIBILITY_DELTA_TILES,
  parseEngineToPortalMessage,
  parsePortalToEngineMessage,
} from '@civ/protocol';
import { DEFAULT_WORLDGEN_SETTINGS } from '@civ/logic';
import type { Tile, Unit } from '@civ/types';
import { describe, expect, it, vi } from 'vitest';
import {
  applyPortalMessageToSceneData,
  reportPortalMessageApplicationFailure,
} from '../../../engine/src/environments/shared/portalMessages';

const UNIT: Unit = {
  unit_id: 'unit-1',
  owner_id: 'player-1',
  type_id: 'warrior',
  unit_layer: 'MILITARY',
  position: '0,0',
  movement_remaining: 2,
  max_movement: 2,
  facing_direction: 0,
  current_health: 100,
  max_health: 100,
  base_strength: 20,
  experience_points: 0,
  tags: [],
};

function buildTile(q: number, r: number, unitIds: string[] = []): Tile {
  const hexId = `${q},${r}`;
  return {
    hex_id: hexId,
    coord: { q, r },
    baseTerrain: 'grassland',
    feature: 'none',
    yields: { food: 1, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    ownerId: null,
    improvement: null,
    unitIds,
    cityId: null,
  };
}

function buildBootstrap(): InitMapEvent {
  return {
    type: 'INIT_MAP',
    width: 2,
    height: 1,
    mapData: {
      '0,0': buildTile(0, 0, [UNIT.unit_id]),
      '1,0': buildTile(1, 0),
    },
    units: [UNIT],
  };
}

function parseMessage(value: unknown): PortalToEngineMessage {
  const result = parsePortalToEngineMessage(value);
  if (!result.ok) throw new Error(result.reason);
  return result.message;
}

describe('portal-to-engine protocol parsing', () => {
  it.each<PortalToEngineMessage>([
    buildBootstrap(),
    {
      ...buildBootstrap(),
      type: 'WORLDGEN_PREVIEW',
      previewKind: 'worldgen',
    },
    {
      ...buildBootstrap(),
      type: 'WORLDGEN_PREVIEW',
      previewKind: 'stage',
      stage: 'climate',
      overlayLayerId: 'temperature',
    },
    { type: 'UPDATE_OVERLAY', overlayColors: new Float32Array(8), overlayLayerId: 'terrain' },
    { type: 'UPDATE_UNITS', units: [UNIT] },
    { type: 'UPDATE_SELECTION', selectedUnitId: 'unit-1', selectedHexId: '0,0' },
    { type: 'UPDATE_VISIBILITY', updates: [{ hexId: '0,0', visibility: 1 }] },
    { type: 'INPUT_CLICK', clientX: 10, clientY: 20 },
    { type: 'INPUT_KEY', key: 'ArrowLeft', phase: 'keydown' },
    { type: 'INPUT_WHEEL', deltaY: -1 },
    { type: 'UNIT_MOVE', unitId: 'unit-1', targetHexId: '1,0' },
    { type: 'FOCUS_UNIT', unitId: 'unit-1' },
    { type: 'FOCUS_HEX', coord: { q: 1, r: 0 } },
  ])('accepts a valid $type message and returns its canonical lane', (message) => {
    const result = parsePortalToEngineMessage(message);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.lane).toBeDefined();
  });

  it.each([
    [null, 'not-an-object'],
    [[], 'not-an-object'],
    [{}, 'missing-type'],
    [{ type: 'NOT_REAL' }, 'unknown-type'],
    [{ type: 'ENGINE_READY' }, 'wrong-direction'],
  ])('rejects invalid envelopes', (message, code) => {
    expect(parsePortalToEngineMessage(message)).toMatchObject({ ok: false, code });
  });

  it.each([
    [{ type: 'INPUT_CLICK', clientX: Number.NaN, clientY: 1 }, 'invalid-payload'],
    [{ type: 'INPUT_KEY', key: 'KeyA', phase: 'keydown' }, 'invalid-payload'],
    [{ type: 'INPUT_KEY', key: 'ArrowLeft', phase: 'pressed' }, 'invalid-payload'],
    [{ type: 'INPUT_WHEEL', deltaY: Number.POSITIVE_INFINITY }, 'invalid-payload'],
    [{ type: 'UNIT_MOVE', unitId: '', targetHexId: '1,0' }, 'invalid-payload'],
    [{ type: 'FOCUS_UNIT', unitId: '   ' }, 'invalid-payload'],
    [{ type: 'FOCUS_HEX', coord: { q: Number.MAX_SAFE_INTEGER + 1, r: 0 } }, 'invalid-payload'],
    [{ type: 'UPDATE_OVERLAY', overlayColors: new Float32Array([Number.NaN]) }, 'invalid-payload'],
    [{ type: 'UPDATE_UNITS', units: [{ ...UNIT, current_health: Number.NaN }] }, 'invalid-payload'],
    [{ type: 'UPDATE_UNITS', units: [UNIT, UNIT] }, 'invalid-payload'],
    [{ type: 'UPDATE_SELECTION', selectedUnitId: 'unit-1' }, 'invalid-payload'],
    [{ type: 'UPDATE_VISIBILITY', updates: [] }, 'invalid-payload'],
    [{ type: 'UPDATE_VISIBILITY', updates: [{ hexId: '0,0', visibility: 3 }] }, 'invalid-payload'],
    [{
      type: 'UPDATE_VISIBILITY',
      updates: [{ hexId: '0,0', visibility: 1 }, { hexId: '0,0', visibility: 2 }],
    }, 'invalid-payload'],
  ])('rejects malformed payload fields', (message, code) => {
    expect(parsePortalToEngineMessage(message)).toMatchObject({ ok: false, code });
  });

  it('rejects partial and internally inconsistent bootstrap scenes', () => {
    const bootstrap = buildBootstrap();
    const missingTile = {
      ...bootstrap,
      mapData: { '0,0': bootstrap.mapData['0,0'] },
    };
    const mismatchedCoordinate = {
      ...bootstrap,
      mapData: {
        ...bootstrap.mapData,
        '1,0': { ...bootstrap.mapData['1,0'], coord: { q: 9, r: 9 } },
      },
    };
    const invalidVisibility = {
      ...bootstrap,
      mapData: {
        ...bootstrap.mapData,
        '1,0': { ...bootstrap.mapData['1,0'], visibility: 3 },
      },
    };
    const legacyYieldKey = {
      ...bootstrap,
      mapData: {
        ...bootstrap.mapData,
        '1,0': {
          ...bootstrap.mapData['1,0'],
          yields: { ...bootstrap.mapData['1,0'].yields, matter: 1 },
        },
      },
    };
    const danglingCity = {
      ...bootstrap,
      mapData: {
        ...bootstrap.mapData,
        '1,0': { ...bootstrap.mapData['1,0'], cityId: 'missing-city' },
      },
    };
    const danglingSelectionUnit = {
      ...bootstrap,
      selection: { selectedUnitId: 'missing-unit', selectedHexId: '0,0' },
    };
    const danglingSelectionHex = {
      ...bootstrap,
      selection: { selectedUnitId: 'unit-1', selectedHexId: '9,9' },
    };

    for (const message of [
      missingTile,
      mismatchedCoordinate,
      invalidVisibility,
      legacyYieldKey,
      danglingCity,
      danglingSelectionUnit,
      danglingSelectionHex,
    ]) {
      expect(parsePortalToEngineMessage(message)).toMatchObject({
        ok: false,
        code: 'invalid-payload',
      });
    }
  });

  it('rejects oversized scenes before allocating a renderer buffer', () => {
    const result = parsePortalToEngineMessage({
      type: 'INIT_MAP',
      width: MAX_ENGINE_SCENE_TILES + 1,
      height: 1,
      mapData: {},
      units: [],
    });

    expect(result).toMatchObject({ ok: false, code: 'invalid-payload' });
    if (!result.ok) expect(result.reason).toContain('renderer budget');
  });

  it('enforces bounded unit and visibility delta budgets', () => {
    expect(parsePortalToEngineMessage({
      type: 'UPDATE_UNITS',
      units: Array.from(
        { length: MAX_ENGINE_UNIT_DELTA_UNITS + 1 },
        (_, index) => ({ ...UNIT, unit_id: `unit-${index}` }),
      ),
    })).toMatchObject({ ok: false, code: 'invalid-payload' });

    expect(parsePortalToEngineMessage({
      type: 'UPDATE_VISIBILITY',
      updates: Array.from(
        { length: MAX_ENGINE_VISIBILITY_DELTA_TILES + 1 },
        (_, index) => ({ hexId: `${index},0`, visibility: 1 }),
      ),
    })).toMatchObject({ ok: false, code: 'invalid-payload' });
  });

  it('rejects contradictory preview metadata and partial worldgen settings', () => {
    expect(parsePortalToEngineMessage({
      ...buildBootstrap(),
      type: 'WORLDGEN_PREVIEW',
      previewKind: 'worldgen',
      stage: 'climate',
    })).toMatchObject({ ok: false, code: 'invalid-payload' });

    expect(parsePortalToEngineMessage({
      ...buildBootstrap(),
      worldgen: { mapType: 'pangaea' },
    })).toMatchObject({ ok: false, code: 'invalid-payload' });
  });

  it('accepts the canonical resolved worldgen settings payload', () => {
    expect(parsePortalToEngineMessage({
      ...buildBootstrap(),
      worldgen: DEFAULT_WORLDGEN_SETTINGS,
    })).toMatchObject({ ok: true, lane: 'bootstrap' });
  });

  it('accepts a coherent bootstrap with every optional renderer payload', () => {
    const bootstrap = buildBootstrap();
    const richBootstrap = {
      ...bootstrap,
      mapData: {
        ...bootstrap.mapData,
        '1,0': {
          ...bootstrap.mapData['1,0'],
          cityId: 'city-1',
          ownerId: 'player-1',
          visibility: 2,
          elevation: 0.4,
          relief: 'flat',
          edges: { E: 'river' },
          resource: 'wheat',
        },
      },
      cities: [{
        city_id: 'city-1',
        owner_id: 'player-1',
        name: 'Capital',
        position: '1,0',
        population: 2,
      }],
      cityBorderOverlay: {
        territoryHexIds: ['0,0', '1,0'],
        playerColor: '#3366ff',
        strokeDepth: 0.1,
        glowDepth: 0.2,
        glowOpacity: 0.5,
      },
      worldgen: DEFAULT_WORLDGEN_SETTINGS,
      wrappedWorld: { curvatureEnabled: true, curvatureFactor: 0.0015 },
      edgeOverlay: { focusHexId: '1,0', showAllEdges: true, showCornerMarkers: false },
      overlayColors: new Float32Array(8),
      perfCapture: {
        sceneId: 'scene-1',
        portalPrepMs: 2,
        portalPreparedAtEpochMs: 100,
        snapshotMs: 1,
      },
      selection: {
        selectedUnitId: 'unit-1',
        selectedHexId: '1,0',
      },
    };

    expect(parsePortalToEngineMessage(richBootstrap)).toMatchObject({
      ok: true,
      lane: 'bootstrap',
    });
  });
});

describe('engine-to-portal protocol parsing', () => {
  const context = {
    environment: 'production',
    renderProfile: 'lowPolyFacets',
  } as const;

  const validMessages: EngineToPortalMessage[] = [
    {
      type: 'HEX_CLICKED',
      coord: { q: 1, r: -1 },
      intersectPoint: { x: 1, y: 0, z: 2 },
    },
    { type: 'HEX_HOVERED', coord: { q: 1, r: -1 } },
    { type: 'HEX_UNHOVERED' },
    buildEngineReadyEvent(context, 1_000),
    buildEnginePerfMetricEvent({
      phase: 'scene',
      sceneId: 'seed:42',
      tileCount: 2,
      capturedAtEpochMs: 1_100,
      context,
      metrics: { portalPrepMs: 12, snapshotMs: 8 },
    }),
    buildEnginePerfMetricEvent({
      phase: 'first-frame',
      sceneId: 'seed:42',
      tileCount: 2,
      capturedAtEpochMs: 1_200,
      context,
      metrics: {
        portalPrepMs: 12,
        portalPreparedToFirstFrameMs: 20,
        loadToPlayMs: 32,
      },
    }),
    buildEnginePerfMetricEvent({
      phase: 'steady',
      sceneId: 'seed:42',
      tileCount: 2,
      capturedAtEpochMs: 1_300,
      context,
      metrics: {
        sampleFrames: 120,
        meanFrameMs: 16,
        p95FrameMs: 20,
        maxFrameMs: 30,
        meanFps: 60,
        longFrameThresholdMs: 20,
        longFramePct: 5,
      },
    }),
    { type: 'ENGINE_RENDER_DEBUG', scope: 'assetFetch', payload: { misses: 0 } },
  ];

  it.each(validMessages)('accepts a valid $type message', (message) => {
    expect(parseEngineToPortalMessage(message)).toMatchObject({
      ok: true,
      lane: expect.any(String),
    });
  });

  it.each([
    [{ type: 'INIT_MAP' }, 'wrong-direction'],
    [{ type: 'ENGINE_READY' }, 'invalid-payload'],
    [{ ...buildEngineReadyEvent(context, 1_000), telemetryVersion: 2 }, 'invalid-payload'],
    [{ ...buildEngineReadyEvent(context, 1_000), context: { ...context, renderProfile: '' } }, 'invalid-payload'],
    [{
      ...buildEnginePerfMetricEvent({
        phase: 'scene',
        sceneId: 'seed:42',
        tileCount: 2,
        capturedAtEpochMs: 1_100,
        context,
        metrics: { portalPrepMs: 12 },
      }),
      metrics: {},
    }, 'invalid-payload'],
    [{
      ...buildEnginePerfMetricEvent({
        phase: 'scene',
        sceneId: 'seed:42',
        tileCount: 2,
        capturedAtEpochMs: 1_100,
        context,
        metrics: { portalPrepMs: 12 },
      }),
      metrics: { portalPrepMs: -1 },
    }, 'invalid-payload'],
    [{
      ...buildEnginePerfMetricEvent({
        phase: 'steady',
        sceneId: 'seed:42',
        tileCount: 2,
        capturedAtEpochMs: 1_300,
        context,
        metrics: {
          sampleFrames: 120,
          meanFrameMs: 16,
          p95FrameMs: 20,
          maxFrameMs: 30,
          meanFps: 60,
          longFrameThresholdMs: 20,
          longFramePct: 5,
        },
      }),
      metrics: {
        sampleFrames: 120,
        meanFrameMs: 16,
        p95FrameMs: 20,
        maxFrameMs: 30,
        meanFps: 60,
        longFrameThresholdMs: 20,
        longFramePct: 101,
      },
    }, 'invalid-payload'],
  ])('rejects invalid engine envelopes and telemetry', (message, code) => {
    expect(parseEngineToPortalMessage(message)).toMatchObject({ ok: false, code });
  });
});

describe('engine scene message fallback behavior', () => {
  function buildScene() {
    const result = applyPortalMessageToSceneData(null, parseMessage(buildBootstrap()));
    if (!result.ok) throw new Error(result.reason);
    return result.sceneData;
  }

  it('normalizes optional visibility and elevation before rendering', () => {
    const scene = buildScene();
    expect(scene.mapData['0,0']?.visibility).toBe(2);
    expect(scene.mapData['0,0']?.elevation).toBeTypeOf('number');
  });

  it.each<PortalToEngineMessage>([
    { type: 'UPDATE_OVERLAY', overlayColors: new Float32Array(8) },
    { type: 'UPDATE_UNITS', units: [UNIT] },
    { type: 'UPDATE_SELECTION', selectedUnitId: 'unit-1', selectedHexId: '0,0' },
    { type: 'UPDATE_VISIBILITY', updates: [{ hexId: '0,0', visibility: 1 }] },
    { type: 'UNIT_MOVE', unitId: 'unit-1', targetHexId: '1,0' },
    { type: 'FOCUS_UNIT', unitId: 'unit-1' },
    { type: 'FOCUS_HEX', coord: { q: 1, r: 0 } },
    { type: 'INPUT_CLICK', clientX: 1, clientY: 1 },
    { type: 'INPUT_KEY', key: 'ArrowUp', phase: 'keyup' },
    { type: 'INPUT_WHEEL', deltaY: 1 },
  ])('awaits bootstrap when $type arrives out of order', (message) => {
    expect(applyPortalMessageToSceneData(null, message)).toMatchObject({
      ok: false,
      sceneData: null,
      fallback: 'await-bootstrap',
    });
  });

  it('preserves the exact current scene for invalid overlay, unit, and focus deltas', () => {
    const scene = buildScene();
    const invalidMessages: PortalToEngineMessage[] = [
      { type: 'UPDATE_OVERLAY', overlayColors: new Float32Array(4) },
      { type: 'UPDATE_UNITS', units: [{ ...UNIT, position: '9,9' }] },
      { type: 'UPDATE_SELECTION', selectedUnitId: 'missing-unit', selectedHexId: '0,0' },
      { type: 'UPDATE_SELECTION', selectedUnitId: null, selectedHexId: '9,9' },
      { type: 'UPDATE_VISIBILITY', updates: [{ hexId: '9,9', visibility: 1 }] },
      { type: 'UNIT_MOVE', unitId: 'missing-unit', targetHexId: '1,0' },
      { type: 'UNIT_MOVE', unitId: 'unit-1', targetHexId: '9,9' },
      { type: 'FOCUS_UNIT', unitId: 'missing-unit' },
      { type: 'FOCUS_HEX', coord: { q: 9, r: 9 } },
    ];

    for (const message of invalidMessages) {
      const result = applyPortalMessageToSceneData(scene, message);
      expect(result).toMatchObject({ ok: false, fallback: 'retain-current-scene' });
      expect(result.sceneData).toBe(scene);
    }
  });

  it('applies a valid visual move without mutating the previous scene', () => {
    const scene = buildScene();
    const result = applyPortalMessageToSceneData(scene, {
      type: 'UNIT_MOVE',
      unitId: 'unit-1',
      targetHexId: '1,0',
    });

    expect(result).toMatchObject({ ok: true, sceneChanged: true });
    if (!result.ok) return;
    expect(result.sceneData).not.toBe(scene);
    expect(result.sceneData.units[0]?.position).toBe('1,0');
    expect(scene.units[0]?.position).toBe('0,0');
  });

  it('atomically replaces the unit projection without rebuilding map state', () => {
    const scene = buildScene();
    const updatedUnit = {
      ...UNIT,
      position: '1,0',
      movement_remaining: 1,
    };
    const result = applyPortalMessageToSceneData(scene, {
      type: 'UPDATE_UNITS',
      units: [updatedUnit],
    });

    expect(result).toMatchObject({ ok: true, sceneChanged: true });
    if (!result.ok) return;
    expect(result.sceneData).not.toBe(scene);
    expect(result.sceneData.mapData).toBe(scene.mapData);
    expect(result.sceneData.units).toEqual([updatedUnit]);
    expect(scene.units).toEqual([UNIT]);
  });

  it('validates selection without replacing the scene', () => {
    const scene = buildScene();
    const result = applyPortalMessageToSceneData(scene, {
      type: 'UPDATE_SELECTION',
      selectedUnitId: 'unit-1',
      selectedHexId: '1,0',
    });

    expect(result).toEqual({
      ok: true,
      lane: 'visual-delta',
      sceneData: scene,
      sceneChanged: false,
    });
  });

  it('applies visibility batches atomically and preserves untouched tiles', () => {
    const scene = buildScene();
    const result = applyPortalMessageToSceneData(scene, {
      type: 'UPDATE_VISIBILITY',
      updates: [{ hexId: '0,0', visibility: 1 }],
    });

    expect(result).toMatchObject({ ok: true, sceneChanged: true });
    if (!result.ok) return;
    expect(result.sceneData.mapData).not.toBe(scene.mapData);
    expect(result.sceneData.mapData['0,0']).not.toBe(scene.mapData['0,0']);
    expect(result.sceneData.mapData['0,0']?.visibility).toBe(1);
    expect(result.sceneData.mapData['1,0']).toBe(scene.mapData['1,0']);
    expect(scene.mapData['0,0']?.visibility).toBe(2);
  });

  it('clears an overlay explicitly while retaining the rest of the scene', () => {
    const sceneWithOverlay = {
      ...buildScene(),
      overlayColors: new Float32Array(8),
    };
    const result = applyPortalMessageToSceneData(sceneWithOverlay, {
      type: 'UPDATE_OVERLAY',
    });

    expect(result).toMatchObject({ ok: true, sceneChanged: true });
    if (result.ok) expect(result.sceneData.overlayColors).toBeUndefined();
  });

  it('reports a recurring reducer fallback only once', () => {
    const message = {
      type: 'FOCUS_UNIT',
      unitId: 'missing-for-report-test',
    } as const;
    const failure = applyPortalMessageToSceneData(buildScene(), message);
    if (failure.ok) throw new Error('Expected focus rejection.');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    reportPortalMessageApplicationFailure('production', message, failure);
    reportPortalMessageApplicationFailure('production', message, failure);

    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});
