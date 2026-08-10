import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildEngineReadyEvent,
  type EngineTelemetryContext,
} from '@civ/protocol';
import EngineViewport from './shared/EngineViewport';
import type { ParchmentVariant } from '../ParchmentBackground';
import type {
  EngineCameraPolicy,
  EngineRenderProfile,
  EngineSceneData,
  EngineViewportPreset,
  UnitFocusRequest,
} from './shared/types';
import { computeWorldBoundsFromMapData } from '../constants';
import {
  applyPortalMessageToSceneData,
  reportPortalMessageApplicationFailure,
} from './shared/portalMessages';
import {
  postMessageToPortal,
  subscribeToPortalMessages,
} from './shared/portalTransport';
import { isEngineRenderProfile } from './shared/renderProfiles';

const CAMERA_YAW_DEGREES = -30;

type ProductionViewportPreset = EngineViewportPreset & { worldBounds: NonNullable<ReturnType<typeof computeWorldBoundsFromMapData>> };

function buildViewportPreset(sceneData: EngineSceneData): ProductionViewportPreset | null {
  const bounds = computeWorldBoundsFromMapData(sceneData.mapData);
  if (!bounds) return null;

  const radius = Math.max(bounds.worldWidth, bounds.worldHeight);
  const cameraTarget: [number, number, number] = [bounds.centerX, 0.15, bounds.centerZ];
  const verticalOffset = Math.max(24, radius * 0.72);
  const depthOffset = Math.max(20, radius * 0.66);
  const yaw = CAMERA_YAW_DEGREES * (Math.PI / 180);
  const cameraPosition: [number, number, number] = [
    bounds.centerX + Math.sin(yaw) * depthOffset,
    verticalOffset,
    bounds.centerZ + Math.cos(yaw) * depthOffset,
  ];
  const cameraPolicy: EngineCameraPolicy = {
    mode: 'standardizedWrapped',
    horizontalSpeed: Math.max(14, radius * 0.18),
    verticalSpeed: Math.max(12, radius * 0.15),
    verticalClampMargin: Math.max(3.5, radius * 0.08),
    fixedOffset: [
      cameraPosition[0] - cameraTarget[0],
      cameraPosition[1] - cameraTarget[1],
      cameraPosition[2] - cameraTarget[2],
    ],
    wrapEastWest: sceneData.worldgen?.isWrapped ?? false,
    maxDistanceFactor: 1.65,
    followDamping: 9,
  };

  return { cameraPosition, cameraTarget, cameraPolicy, worldBounds: bounds };
}

function resolveProductionRenderProfile(): EngineRenderProfile {
  if (typeof window === 'undefined') {
    return 'lowPolyFacets';
  }

  const renderProfile = new URLSearchParams(window.location.search).get('renderProfile');
  return isEngineRenderProfile(renderProfile) ? renderProfile : 'lowPolyFacets';
}

function resolveProductionParchmentVariant(): ParchmentVariant {
  if (typeof window === 'undefined') return 'textured';
  const v = new URLSearchParams(window.location.search).get('parchmentVariant');
  return v === 'procedural' ? 'procedural' : 'textured';
}

function ProductionLoadingState() {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#2d1a0a',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div
        style={{
          color: 'rgba(255, 255, 255, 0.64)',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
        }}
      >
        
      </div>
    </div>
  );
}

export function ProductionRoot() {
  const [sceneData, setSceneData] = useState<EngineSceneData | null>(null);
  const sceneDataRef = useRef<EngineSceneData | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [selectedHexId, setSelectedHexId] = useState<string | null>(null);
  const [viewportPreset, setViewportPreset] = useState<ProductionViewportPreset | null>(null);
  const [focusRequest, setFocusRequest] = useState<UnitFocusRequest | null>(null);
  const focusRequestIdRef = useRef(0);
  const renderProfile = useMemo(() => resolveProductionRenderProfile(), []);
  const parchmentVariant = useMemo(() => resolveProductionParchmentVariant(), []);
  const telemetryContext = useMemo<EngineTelemetryContext>(() => ({
    environment: 'production',
    renderProfile,
  }), [renderProfile]);

  useEffect(() => {
    let readyPing: number | null = null;
    const readyEvent = buildEngineReadyEvent(telemetryContext, Date.now());

    const unsubscribe = subscribeToPortalMessages((message) => {
      const application = applyPortalMessageToSceneData(sceneDataRef.current, message);
      if (!application.ok) {
        reportPortalMessageApplicationFailure('production', message, application);
        return;
      }

      if (application.sceneChanged) {
        sceneDataRef.current = application.sceneData;
        setSceneData(application.sceneData);
      }

      if (message.type === 'INIT_MAP' || message.type === 'WORLDGEN_PREVIEW') {
        setViewportPreset(buildViewportPreset(application.sceneData));
        setSelectedUnitId(message.selection?.selectedUnitId ?? null);
        setSelectedHexId(message.selection?.selectedHexId ?? null);
        setFocusRequest(null);
        if (readyPing !== null) {
          window.clearInterval(readyPing);
          readyPing = null;
        }
        return;
      }

      if (message.type === 'UPDATE_SELECTION') {
        setSelectedUnitId(message.selectedUnitId);
        setSelectedHexId(message.selectedHexId);
        return;
      }

      if (message.type === 'UPDATE_UNITS') {
        setSelectedUnitId((current) => (
          current && !message.units.some((unit) => unit.unit_id === current)
            ? null
            : current
        ));
      }

      if (message.type === 'FOCUS_UNIT') {
        focusRequestIdRef.current += 1;
        setFocusRequest({
          unitId: message.unitId,
          requestId: focusRequestIdRef.current,
        });
        return;
      }

      if (message.type === 'FOCUS_HEX') {
        focusRequestIdRef.current += 1;
        setFocusRequest({
          hexCoord: message.coord,
          requestId: focusRequestIdRef.current,
        });
      }
    });

    const readySent = postMessageToPortal(readyEvent);
    if (readySent && !sceneDataRef.current) {
      readyPing = window.setInterval(() => {
        postMessageToPortal(readyEvent);
      }, 100);
    }
    return () => {
      unsubscribe();
      if (readyPing !== null) {
        window.clearInterval(readyPing);
      }
    };
  }, [telemetryContext]);

  if (!sceneData) {
    return <ProductionLoadingState />;
  }

  return (
    <EngineViewport
      sceneData={sceneData}
      telemetryContext={telemetryContext}
      renderProfile={renderProfile}
      parchmentVariant={parchmentVariant}
      selectedUnitId={selectedUnitId}
      selectedHexId={selectedHexId}
      focusRequest={focusRequest}
      cameraPosition={viewportPreset?.cameraPosition}
      fallbackCameraTarget={viewportPreset?.cameraTarget}
      cameraPolicy={viewportPreset?.cameraPolicy}
      worldBoundsOverride={viewportPreset?.worldBounds}
    />
  );
}

export default ProductionRoot;
