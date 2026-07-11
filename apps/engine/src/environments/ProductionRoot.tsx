import { useEffect, useMemo, useRef, useState } from 'react';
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
  isFocusHexEvent,
  isPortalToEngineMessage,
  validateInitMapEventForRender,
  validateWorldgenPreviewEventForRender,
} from './shared/portalMessages';
import { isEngineRenderProfile } from './shared/renderProfiles';

const CAMERA_YAW_DEGREES = -30;

function buildViewportPreset(sceneData: EngineSceneData): EngineViewportPreset | null {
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

  return { cameraPosition, cameraTarget, cameraPolicy };
}

function logProductionMessage(message: string, payload?: unknown) {
  console.warn(`[Engine][production] ${message}`, payload);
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
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<UnitFocusRequest | null>(null);
  const focusRequestIdRef = useRef(0);
  const renderProfile = useMemo(() => resolveProductionRenderProfile(), []);
  const parchmentVariant = useMemo(() => resolveProductionParchmentVariant(), []);

  useEffect(() => {
    let readyPing: number | null = null;

    const handler = (event: MessageEvent<unknown>) => {
      if (!isPortalToEngineMessage(event.data)) return;
      const message = event.data;
      console.warn('[ProductionRoot] portal->engine', message.type);

      if (message.type === 'INIT_MAP' || message.type === 'WORLDGEN_PREVIEW') {
        const validation = message.type === 'INIT_MAP'
          ? validateInitMapEventForRender(message)
          : validateWorldgenPreviewEventForRender(message);
        if (!validation.ok) {
          console.warn('[ProductionRoot] invalid scene', validation.reason);
          logProductionMessage(`Ignoring invalid ${message.type}. ${validation.reason}`, message);
          return;
        }

        setSceneData(validation.sceneData);
        setSelectedUnitId(null);
        setFocusRequest(null);
        return;
      }

      if (!sceneData) {
        logProductionMessage(
          `Ignoring ${message.type} before the scene is ready.`,
          message,
        );
        return;
      }

      if (message.type === 'UNIT_MOVE' || message.type === 'UPDATE_OVERLAY') {
        setSceneData((current) => applyPortalMessageToSceneData(current, message));
        return;
      }

      if (message.type === 'FOCUS_UNIT') {
        focusRequestIdRef.current += 1;
        setSelectedUnitId(message.unitId);
        setFocusRequest({
          unitId: message.unitId,
          requestId: focusRequestIdRef.current,
        });
        return;
      }

      if (isFocusHexEvent(message)) {
        focusRequestIdRef.current += 1;
        setFocusRequest({
          hexCoord: message.coord,
          requestId: focusRequestIdRef.current,
        });
      }
    };

    window.addEventListener('message', handler);
    window.parent.postMessage({ type: 'ENGINE_READY' }, '*');
    if (!sceneData) {
      readyPing = window.setInterval(() => {
        window.parent.postMessage({ type: 'ENGINE_READY' }, '*');
      }, 100);
    }
    return () => {
      window.removeEventListener('message', handler);
      if (readyPing !== null) {
        window.clearInterval(readyPing);
      }
    };
  }, [sceneData]);

  const viewportPreset = useMemo(
    () => (sceneData ? buildViewportPreset(sceneData) : null),
    [sceneData],
  );

  if (!sceneData) {
    return <ProductionLoadingState />;
  }

  return (
    <EngineViewport
      sceneData={sceneData}
      renderProfile={renderProfile}
      parchmentVariant={parchmentVariant}
      selectedUnitId={selectedUnitId}
      focusRequest={focusRequest}
      cameraPosition={viewportPreset?.cameraPosition}
      fallbackCameraTarget={viewportPreset?.cameraTarget}
      cameraPolicy={viewportPreset?.cameraPolicy}
    />
  );
}

export default ProductionRoot;
