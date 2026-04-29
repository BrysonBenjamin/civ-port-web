import { Stats } from '@react-three/drei';
import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import type {
  EngineToPortalMessage,
  InputClickEvent,
  PortalToEngineMessage,
  UnitMoveEvent,
} from '@civ/protocol';
import EngineViewport from './shared/EngineViewport';
import {
  DEFAULT_SANDBOX_SCENARIO_ID,
  SANDBOX_SCENARIOS,
  getSandboxScenario,
} from './sandbox/scenarios';
import type { SandboxScenarioId } from './shared/types';
import {
  applyPortalMessageToSceneData,
  buildInitMapEvent,
  formatSandboxLogEntry,
  isEngineToPortalMessage,
  isPortalToEngineMessage,
} from './shared/portalMessages';
import type { EngineSceneData } from './shared/types';

interface SandboxLogEntry {
  id: number;
  timestamp: string;
  direction: 'portal->engine' | 'engine->portal';
  type: string;
  summary: string;
  payload: PortalToEngineMessage | EngineToPortalMessage;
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

function buildInitialSandboxState(scenarioId: SandboxScenarioId) {
  const scene = getSandboxScenario(scenarioId).build();
  const initMessage = buildInitMapEvent(scene);

  return {
    scene,
    initialUnitId: scene.units[0]?.unit_id ?? '',
    initialLog: [buildLogEntry(1, 'portal->engine', initMessage)],
  };
}

const DEFAULT_SANDBOX_BOOT = buildInitialSandboxState(DEFAULT_SANDBOX_SCENARIO_ID);

function SandboxPanel({
  selectedScenarioId,
  onScenarioChange,
  onLoadScenario,
  inputClickPercentX,
  inputClickPercentY,
  onInputClickPercentXChange,
  onInputClickPercentYChange,
  onDispatchInputClick,
  selectedUnitId,
  onSelectedUnitIdChange,
  targetHexId,
  onTargetHexIdChange,
  onDispatchUnitMove,
  availableUnits,
  eventLog,
  onClearLog,
  showPerformanceOverlay,
  onShowPerformanceOverlayChange,
}: {
  selectedScenarioId: SandboxScenarioId;
  onScenarioChange: (id: SandboxScenarioId) => void;
  onLoadScenario: () => void;
  inputClickPercentX: number;
  inputClickPercentY: number;
  onInputClickPercentXChange: (value: number) => void;
  onInputClickPercentYChange: (value: number) => void;
  onDispatchInputClick: () => void;
  selectedUnitId: string;
  onSelectedUnitIdChange: (value: string) => void;
  targetHexId: string;
  onTargetHexIdChange: (value: string) => void;
  onDispatchUnitMove: () => void;
  availableUnits: Array<{ id: string; position: string }>;
  eventLog: SandboxLogEntry[];
  onClearLog: () => void;
  showPerformanceOverlay: boolean;
  onShowPerformanceOverlayChange: (value: boolean) => void;
}) {
  const selectedScenario = getSandboxScenario(selectedScenarioId);

  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        left: 16,
        zIndex: 30,
        width: 320,
        maxHeight: 'calc(100vh - 32px)',
        overflow: 'auto',
        padding: 14,
        borderRadius: 14,
        background: 'rgba(9, 12, 15, 0.88)',
        color: '#f2efe3',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        backdropFilter: 'blur(16px)',
        border: '1px solid rgba(242, 239, 227, 0.12)',
        boxShadow: '0 18px 36px rgba(0, 0, 0, 0.28)',
      }}
    >
      <div style={{ marginBottom: 14 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            opacity: 0.72,
            marginBottom: 4,
          }}
        >
          Sandbox
        </div>
        <div style={{ fontSize: 18, fontWeight: 700 }}>IPC Emulator</div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Scenario Registry</div>
        <select
          value={selectedScenarioId}
          onChange={(event) => onScenarioChange(event.target.value as SandboxScenarioId)}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid rgba(242, 239, 227, 0.14)',
            background: 'rgba(255, 255, 255, 0.04)',
            color: '#f2efe3',
            marginBottom: 8,
          }}
        >
          {SANDBOX_SCENARIOS.map((scenario) => (
            <option key={scenario.id} value={scenario.id}>
              {scenario.label}
            </option>
          ))}
        </select>
        <div style={{ color: 'rgba(242, 239, 227, 0.72)', lineHeight: 1.5 }}>
          {selectedScenario.description}
        </div>
        <div style={{ marginTop: 6, color: 'rgba(255, 236, 171, 0.86)', lineHeight: 1.5 }}>
          Perf baseline: {selectedScenario.performanceNote}
        </div>
        <button
          type="button"
          onClick={onLoadScenario}
          style={{
            marginTop: 10,
            width: '100%',
            padding: '9px 10px',
            borderRadius: 8,
            border: '1px solid rgba(255, 236, 171, 0.28)',
            background: 'rgba(255, 236, 171, 0.12)',
            color: '#fff4c2',
            cursor: 'pointer',
            fontWeight: 700,
          }}
        >
          Send INIT_MAP
        </button>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Performance Overlay</div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="checkbox"
            checked={showPerformanceOverlay}
            onChange={(event) => onShowPerformanceOverlayChange(event.target.checked)}
          />
          <span>{showPerformanceOverlay ? 'Stats overlay visible' : 'Stats overlay hidden'}</span>
        </label>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 8, fontWeight: 700 }}>Portal to Engine</div>
        <div style={{ marginBottom: 10, padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>
          <div style={{ marginBottom: 6, fontWeight: 700 }}>INPUT_CLICK</div>
          <div style={{ display: 'grid', gap: 8 }}>
            <label>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>X (%)</span>
                <span>{inputClickPercentX.toFixed(0)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={inputClickPercentX}
                onChange={(event) => onInputClickPercentXChange(Number(event.target.value))}
                style={{ width: '100%' }}
              />
            </label>
            <label>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>Y (%)</span>
                <span>{inputClickPercentY.toFixed(0)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={inputClickPercentY}
                onChange={(event) => onInputClickPercentYChange(Number(event.target.value))}
                style={{ width: '100%' }}
              />
            </label>
            <button
              type="button"
              onClick={onDispatchInputClick}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid rgba(242, 239, 227, 0.14)',
                background: 'rgba(255, 255, 255, 0.06)',
                color: '#f2efe3',
                cursor: 'pointer',
              }}
            >
              Send INPUT_CLICK
            </button>
          </div>
        </div>

        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>
          <div style={{ marginBottom: 6, fontWeight: 700 }}>UNIT_MOVE</div>
          <select
            value={selectedUnitId}
            onChange={(event) => onSelectedUnitIdChange(event.target.value)}
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(242, 239, 227, 0.14)',
              background: 'rgba(255, 255, 255, 0.04)',
              color: '#f2efe3',
              marginBottom: 8,
            }}
          >
            <option value="">Select unit</option>
            {availableUnits.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.id} ({unit.position})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={targetHexId}
            onChange={(event) => onTargetHexIdChange(event.target.value)}
            placeholder="target hex (q,r)"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(242, 239, 227, 0.14)',
              background: 'rgba(255, 255, 255, 0.04)',
              color: '#f2efe3',
              marginBottom: 8,
            }}
          />
          <button
            type="button"
            onClick={onDispatchUnitMove}
            disabled={!selectedUnitId || !targetHexId}
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(242, 239, 227, 0.14)',
              background: selectedUnitId && targetHexId
                ? 'rgba(255, 255, 255, 0.06)'
                : 'rgba(255, 255, 255, 0.02)',
              color: '#f2efe3',
              cursor: selectedUnitId && targetHexId ? 'pointer' : 'not-allowed',
            }}
          >
            Send UNIT_MOVE
          </button>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontWeight: 700 }}>Event Log</div>
          <button
            type="button"
            onClick={onClearLog}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#fff4c2',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Clear
          </button>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {eventLog.length === 0 && (
            <div style={{ color: 'rgba(242, 239, 227, 0.58)' }}>
              Sandbox is waiting for messages.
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
    </div>
  );
}

export function SandboxRoot() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<SandboxScenarioId>(
    DEFAULT_SANDBOX_SCENARIO_ID,
  );
  const [sceneData, setSceneData] = useState<EngineSceneData | null>(DEFAULT_SANDBOX_BOOT.scene);
  const [showPerformanceOverlay, setShowPerformanceOverlay] = useState(true);
  const [inputClickPercentX, setInputClickPercentX] = useState(68);
  const [inputClickPercentY, setInputClickPercentY] = useState(52);
  const [selectedUnitId, setSelectedUnitId] = useState(DEFAULT_SANDBOX_BOOT.initialUnitId);
  const [targetHexId, setTargetHexId] = useState('6,6');
  const [eventLog, setEventLog] = useState<SandboxLogEntry[]>(DEFAULT_SANDBOX_BOOT.initialLog);
  const logCounterRef = useRef(DEFAULT_SANDBOX_BOOT.initialLog.length);

  const appendLog = (
    direction: 'portal->engine' | 'engine->portal',
    message: PortalToEngineMessage | EngineToPortalMessage,
  ) => {
    logCounterRef.current += 1;
    const nextCounter = logCounterRef.current;
    setEventLog((current) => [
      buildLogEntry(nextCounter, direction, message),
      ...current,
    ].slice(0, 40));
  };

  const dispatchPortalMessage = (message: PortalToEngineMessage) => {
    appendLog('portal->engine', message);
    window.postMessage(message, '*');
  };

  const loadSelectedScenario = () => {
    const scenario = getSandboxScenario(selectedScenarioId);
    const nextScene = scenario.build();
    setSelectedUnitId(nextScene.units[0]?.unit_id ?? '');
    dispatchPortalMessage(buildInitMapEvent(nextScene));
  };

  useEffect(() => {
    const handler = (event: MessageEvent<unknown>) => {
      if (!isPortalToEngineMessage(event.data)) return;
      const message = event.data;

      startTransition(() => {
        setSceneData((current) => applyPortalMessageToSceneData(current, message));
      });
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  useEffect(() => {
    const handler = (event: MessageEvent<unknown>) => {
      if (!isEngineToPortalMessage(event.data)) return;
      appendLog('engine->portal', event.data);
    };

    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const availableUnits = useMemo(
    () => sceneData?.units.map((unit) => ({
      id: unit.unit_id,
      position: unit.position,
    })) ?? [],
    [sceneData],
  );
  const activeSelectedUnitId = availableUnits.some((unit) => unit.id === selectedUnitId)
    ? selectedUnitId
    : availableUnits[0]?.id ?? '';

  const dispatchInputClick = () => {
    const message: InputClickEvent = {
      type: 'INPUT_CLICK',
      clientX: Math.round(window.innerWidth * (inputClickPercentX / 100)),
      clientY: Math.round(window.innerHeight * (inputClickPercentY / 100)),
    };
    dispatchPortalMessage(message);
  };

  const dispatchUnitMove = () => {
    if (!activeSelectedUnitId || !targetHexId) return;

    const message: UnitMoveEvent = {
      type: 'UNIT_MOVE',
      unitId: activeSelectedUnitId,
      targetHexId,
    };
    dispatchPortalMessage(message);
  };

  return (
    <>
      <SandboxPanel
        selectedScenarioId={selectedScenarioId}
        onScenarioChange={setSelectedScenarioId}
        onLoadScenario={loadSelectedScenario}
        inputClickPercentX={inputClickPercentX}
        inputClickPercentY={inputClickPercentY}
        onInputClickPercentXChange={setInputClickPercentX}
        onInputClickPercentYChange={setInputClickPercentY}
        onDispatchInputClick={dispatchInputClick}
        selectedUnitId={activeSelectedUnitId}
        onSelectedUnitIdChange={setSelectedUnitId}
        targetHexId={targetHexId}
        onTargetHexIdChange={setTargetHexId}
        onDispatchUnitMove={dispatchUnitMove}
        availableUnits={availableUnits}
        eventLog={eventLog}
        onClearLog={() => setEventLog([])}
        showPerformanceOverlay={showPerformanceOverlay}
        onShowPerformanceOverlayChange={setShowPerformanceOverlay}
      />
      <EngineViewport
        sceneData={sceneData}
        enableDebugTools
        canvasOverlay={showPerformanceOverlay ? <Stats showPanel={0} /> : null}
      />
    </>
  );
}

export default SandboxRoot;
