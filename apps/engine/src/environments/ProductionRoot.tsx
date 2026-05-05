import { startTransition, useEffect, useRef, useState } from 'react';
import EngineViewport from './shared/EngineViewport';
import type { EngineSceneData, UnitFocusRequest } from './shared/types';
import {
  applyPortalMessageToSceneData,
  isPortalToEngineMessage,
  validateInitMapEventForRender,
} from './shared/portalMessages';

function logProductionMessage(message: string, payload?: unknown) {
  console.warn(`[Engine][production] ${message}`, payload);
}

function ProductionLoadingState() {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        background: '#050505',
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
        Waiting for INIT_MAP
      </div>
    </div>
  );
}

export function ProductionRoot() {
  const [sceneData, setSceneData] = useState<EngineSceneData | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<UnitFocusRequest | null>(null);
  const focusRequestIdRef = useRef(0);

  useEffect(() => {
    const handler = (event: MessageEvent<unknown>) => {
      if (!isPortalToEngineMessage(event.data)) return;
      const message = event.data;

      if (message.type === 'INIT_MAP') {
        const validation = validateInitMapEventForRender(message);
        if (!validation.ok) {
          logProductionMessage(`Ignoring invalid INIT_MAP. ${validation.reason}`, message);
          return;
        }

        startTransition(() => {
          setSceneData(validation.sceneData);
          setSelectedUnitId(null);
          setFocusRequest(null);
        });
        return;
      }

      if (!sceneData) {
        logProductionMessage(
          `Ignoring ${message.type} before INIT_MAP bootstraps the scene.`,
          message,
        );
        return;
      }

      if (message.type === 'UNIT_MOVE') {
        startTransition(() => {
          setSceneData((current) => applyPortalMessageToSceneData(current, message));
        });
        return;
      }

      if (message.type === 'FOCUS_UNIT') {
        focusRequestIdRef.current += 1;
        startTransition(() => {
          setSelectedUnitId(message.unitId);
          setFocusRequest({
            unitId: message.unitId,
            requestId: focusRequestIdRef.current,
          });
        });
      }
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [sceneData]);

  if (!sceneData) {
    return <ProductionLoadingState />;
  }

  return (
    <EngineViewport
      sceneData={sceneData}
      selectedUnitId={selectedUnitId}
      focusRequest={focusRequest}
    />
  );
}

export default ProductionRoot;
