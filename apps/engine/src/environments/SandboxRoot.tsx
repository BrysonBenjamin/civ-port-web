import { Stats } from '@react-three/drei';
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Leva, button, useControls } from 'leva';
import type {
  EngineToPortalMessage,
  PortalToEngineMessage,
} from '@civ/protocol';
import {
  buildEngineReadyEvent,
  buildInitMapEvent,
  type EngineTelemetryContext,
} from '@civ/protocol';
import EngineViewport from './shared/EngineViewport';
import {
  DEFAULT_SANDBOX_SCENARIO_ID,
  SANDBOX_SCENARIOS,
  getSandboxScenario,
  type SandboxScenarioDefinition,
} from './sandbox/scenarios';
import {
  SandboxScenarioContext,
  type SandboxLogEntry,
} from './sandbox/scenarios/context';
import {
  applyPortalMessageToSceneData,
  formatSandboxLogEntry,
  isEngineToPortalMessage,
  reportPortalMessageApplicationFailure,
} from './shared/portalMessages';
import type {
  EngineRenderProfile,
  EngineSceneData,
  EngineViewportPreset,
  UnitFocusRequest,
} from './shared/types';
import {
  PRIMARY_ENGINE_RENDER_PROFILE_ORDER,
  isEngineRenderProfile,
} from './shared/renderProfiles';
import {
  isTrustedSelfMessageEvent,
  postMessageToPortal,
} from './shared/portalTransport';

function isSandboxScenarioId(value: string | null): value is SandboxScenarioDefinition['id'] {
  return SANDBOX_SCENARIOS.some((scenario) => scenario.id === value);
}

function buildLogEntry(
  counter: number,
  direction: 'portal->engine' | 'engine->portal',
  message: PortalToEngineMessage | EngineToPortalMessage,
): SandboxLogEntry {
  const formatted = direction === 'portal->engine'
    ? formatSandboxLogEntry(direction, message as PortalToEngineMessage)
    : formatSandboxLogEntry(direction, message as EngineToPortalMessage);

  return {
    id: counter,
    timestamp: new Date().toLocaleTimeString(),
    direction,
    type: message.type,
    summary: formatted.summary,
    payload: formatted.message,
  };
}

function SandboxEventLogPanel({
  eventLog,
}: {
  eventLog: readonly SandboxLogEntry[];
}) {
  return (
    <div
      style={{
        position: 'absolute',
        right: 16,
        bottom: 16,
        zIndex: 15,
        width: 340,
        maxHeight: '44vh',
        overflow: 'auto',
        padding: 12,
        borderRadius: 12,
        background: 'rgba(9, 12, 15, 0.88)',
        color: '#f2efe3',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        border: '1px solid rgba(242, 239, 227, 0.12)',
        boxShadow: '0 18px 36px rgba(0, 0, 0, 0.24)',
      }}
    >
      <div style={{ marginBottom: 8, fontWeight: 700 }}>Sandbox Event Log</div>
      <div style={{ display: 'grid', gap: 8 }}>
        {eventLog.length === 0 && (
          <div style={{ color: 'rgba(242, 239, 227, 0.58)' }}>
            Scenario updates and engine click/hover events will appear here.
          </div>
        )}
        {eventLog.map((entry) => (
          <div
            key={entry.id}
            style={{
              padding: 10,
              borderRadius: 8,
              background: entry.direction === 'portal->engine'
                ? 'rgba(118, 167, 255, 0.10)'
                : 'rgba(161, 255, 190, 0.10)',
              border: `1px solid ${entry.direction === 'portal->engine'
                ? 'rgba(118, 167, 255, 0.18)'
                : 'rgba(161, 255, 190, 0.18)'}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>{entry.direction}</span>
              <span style={{ opacity: 0.72 }}>{entry.timestamp}</span>
            </div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{entry.summary}</div>
            <pre
              style={{
                margin: 0,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                color: 'rgba(242, 239, 227, 0.72)',
              }}
            >
              {JSON.stringify(entry.payload, null, 2)}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SandboxRoot() {
  const [sceneData, setSceneData] = useState<EngineSceneData | null>(null);
  const sceneDataRef = useRef<EngineSceneData | null>(null);
  const [eventLog, setEventLog] = useState<SandboxLogEntry[]>([]);
  const [viewportPreset, setViewportPreset] = useState<EngineViewportPreset | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [selectedHexId, setSelectedHexId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<UnitFocusRequest | null>(null);
  const focusRequestIdRef = useRef(0);
  const handleClearEventLog = useCallback(() => {
    setEventLog([]);
  }, []);
  type ScenarioKey = SandboxScenarioDefinition['id'];
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialScenario = isSandboxScenarioId(initialParams.get('scenario'))
    ? initialParams.get('scenario')
    : DEFAULT_SANDBOX_SCENARIO_ID;
  const initialRenderProfileParam = initialParams.get('renderProfile');
  const initialRenderProfile = isEngineRenderProfile(initialRenderProfileParam)
    ? initialRenderProfileParam
    : 'default';
  const renderProfileOptions = (PRIMARY_ENGINE_RENDER_PROFILE_ORDER as readonly EngineRenderProfile[])
    .includes(initialRenderProfile)
    ? [...PRIMARY_ENGINE_RENDER_PROFILE_ORDER]
    : [initialRenderProfile, ...PRIMARY_ENGINE_RENDER_PROFILE_ORDER];
  const controls = useControls('Test Environment', {
    activeScenario: {
      options: SANDBOX_SCENARIOS.map((scenario) => scenario.id),
      value: initialScenario,
      label: 'scenario',
    },
    showPerformanceOverlay: {
      value: true,
      label: 'stats',
    },
    renderProfile: {
      options: renderProfileOptions,
      value: initialRenderProfile,
      label: 'render profile',
    },
    showEventLog: {
      value: true,
      label: 'event log',
    },
    clearEventLog: button(handleClearEventLog),
  });

  const appendLog = useCallback((
    direction: 'portal->engine' | 'engine->portal',
    message: PortalToEngineMessage | EngineToPortalMessage,
  ) => {
    setEventLog((current) => {
      // Newest entry is prepended, so current[0] holds the highest id.
      const nextCounter = (current[0]?.id ?? 0) + 1;
      return [
        buildLogEntry(nextCounter, direction, message),
        ...current,
      ].slice(0, 40);
    });
  }, []);

  const dispatchPortalMessage = useCallback((
    message: PortalToEngineMessage,
    options?: { log?: boolean },
  ) => {
    if (options?.log !== false) {
      appendLog('portal->engine', message);
    }

    const application = applyPortalMessageToSceneData(sceneDataRef.current, message);
    if (!application.ok) {
      reportPortalMessageApplicationFailure('sandbox', message, application);
      return;
    }

    if (application.sceneChanged) {
      sceneDataRef.current = application.sceneData;
      startTransition(() => {
        setSceneData(application.sceneData);
      });
    }

    if (message.type === 'INIT_MAP' || message.type === 'WORLDGEN_PREVIEW') {
      setSelectedUnitId(message.selection?.selectedUnitId ?? null);
      setSelectedHexId(message.selection?.selectedHexId ?? null);
      setFocusRequest(null);
    }

    if (message.type === 'UPDATE_SELECTION') {
      setSelectedUnitId(message.selectedUnitId);
      setSelectedHexId(message.selectedHexId);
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
    }

    if (message.type === 'FOCUS_HEX') {
      focusRequestIdRef.current += 1;
      setFocusRequest({
        hexCoord: message.coord,
        requestId: focusRequestIdRef.current,
      });
    }

    if (message.type === 'INPUT_CLICK') {
      window.postMessage(message, window.location.origin);
    }
  }, [appendLog]);

  const loadScene = useCallback((
    nextScene: EngineSceneData,
    options?: { log?: boolean },
  ) => {
    if (options?.log !== false) {
      appendLog('portal->engine', buildInitMapEvent(nextScene));
    }

    startTransition(() => {
      sceneDataRef.current = nextScene;
      setSceneData(nextScene);
      setSelectedUnitId(null);
      setSelectedHexId(null);
      setFocusRequest(null);
    });
  }, [appendLog]);

  useEffect(() => {
    const handler = (event: MessageEvent<unknown>) => {
      if (!isTrustedSelfMessageEvent(event)) return;
      if (!isEngineToPortalMessage(event.data)) return;
      appendLog('engine->portal', event.data);
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [appendLog]);

  const activeScenario = controls.activeScenario as ScenarioKey;
  const renderProfile = controls.renderProfile as EngineRenderProfile;
  const telemetryContext = useMemo<EngineTelemetryContext>(() => ({
    environment: 'sandbox',
    renderProfile,
    scenarioId: activeScenario,
  }), [activeScenario, renderProfile]);
  const activeScenarioDefinition = getSandboxScenario(activeScenario);
  const ActiveScenarioComponent = activeScenarioDefinition.component;

  useEffect(() => {
    postMessageToPortal(buildEngineReadyEvent(telemetryContext, Date.now()));
  }, [telemetryContext]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('scenario', activeScenario);
    params.set('renderProfile', renderProfile);
    const query = params.toString();
    window.history.replaceState(
      {},
      '',
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  }, [activeScenario, renderProfile]);

  // Reset the viewport preset whenever the selected scenario changes. Done as a
  // render-phase guard (React's "adjust state while rendering" pattern) rather
  // than a synchronous setState inside the scene-loading effect below.
  const [prevScenarioDefinition, setPrevScenarioDefinition] = useState(activeScenarioDefinition);
  if (prevScenarioDefinition !== activeScenarioDefinition) {
    setPrevScenarioDefinition(activeScenarioDefinition);
    setViewportPreset(null);
  }

  useEffect(() => {
    const build = activeScenarioDefinition.build;
    if (!build) return;

    // Defer the scene load off the synchronous effect body so the setState
    // cascade (already a startTransition inside loadScene) doesn't run inline.
    // The cancellation guard drops a stale load if the scenario changes again.
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      loadScene(build(), { log: false });
    });

    return () => {
      cancelled = true;
    };
  }, [activeScenarioDefinition, loadScene]);

  const contextValue = useMemo(
    () => ({
      sceneData,
      eventLog,
      dispatchPortalMessage,
      loadScene,
      setViewportPreset,
      clearEventLog: () => {
        setEventLog([]);
      },
    }),
    [dispatchPortalMessage, eventLog, loadScene, sceneData],
  );

  return (
    <SandboxScenarioContext.Provider value={contextValue}>
      <Leva collapsed={false} oneLineLabels />
      <EngineViewport
        sceneData={sceneData}
        telemetryContext={telemetryContext}
        cameraPosition={viewportPreset?.cameraPosition}
        fallbackCameraTarget={viewportPreset?.cameraTarget}
        cameraPolicy={viewportPreset?.cameraPolicy}
        selectedUnitId={selectedUnitId}
        selectedHexId={selectedHexId}
        focusRequest={focusRequest}
        enableDebugTools
        renderProfile={renderProfile}
        canvasOverlay={controls.showPerformanceOverlay ? <Stats showPanel={0} /> : null}
      >
        {controls.showEventLog && <SandboxEventLogPanel eventLog={eventLog} />}
        {ActiveScenarioComponent ? <ActiveScenarioComponent /> : null}
      </EngineViewport>
    </SandboxScenarioContext.Provider>
  );
}

export default SandboxRoot;
