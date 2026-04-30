import { createContext, useContext, useEffect } from 'react';
import type {
  EngineToPortalMessage,
  PortalToEngineMessage,
} from '@civ/protocol';
import type { EngineSceneData, EngineViewportPreset } from '../../shared/types';

export interface SandboxLogEntry {
  id: number;
  timestamp: string;
  direction: 'portal->engine' | 'engine->portal';
  type: string;
  summary: string;
  payload: PortalToEngineMessage | EngineToPortalMessage;
}

export interface SandboxSceneLoadOptions {
  readonly log?: boolean;
}

export interface SandboxScenarioContextValue {
  readonly sceneData: EngineSceneData | null;
  readonly eventLog: readonly SandboxLogEntry[];
  dispatchPortalMessage: (
    message: PortalToEngineMessage,
    options?: SandboxSceneLoadOptions,
  ) => void;
  loadScene: (sceneData: EngineSceneData, options?: SandboxSceneLoadOptions) => void;
  setViewportPreset: (preset: EngineViewportPreset | null) => void;
  clearEventLog: () => void;
}

export const SandboxScenarioContext = createContext<SandboxScenarioContextValue | null>(null);

export function useSandboxScenario(): SandboxScenarioContextValue {
  const context = useContext(SandboxScenarioContext);
  if (!context) {
    throw new Error('Sandbox scenario hooks must be used within SandboxRoot.');
  }

  return context;
}

export function useLoadSandboxScene(
  sceneData: EngineSceneData,
  options?: SandboxSceneLoadOptions,
): void {
  const { loadScene } = useSandboxScenario();
  const shouldLog = options?.log ?? true;

  useEffect(() => {
    loadScene(sceneData, { log: shouldLog });
  }, [loadScene, sceneData, shouldLog]);
}

export function useSandboxViewportPreset(
  preset: EngineViewportPreset | null,
): void {
  const { setViewportPreset } = useSandboxScenario();

  useEffect(() => {
    setViewportPreset(preset);

    return () => {
      setViewportPreset(null);
    };
  }, [preset, setViewportPreset]);
}
