import { useMemo } from 'react';
import { useLoadSandboxScene } from '../context';
import { buildAllDesertScene, buildLargeIslandScene } from '../helpers';

export function LargeIslandScenario() {
  const sceneData = useMemo(() => buildLargeIslandScene(), []);
  useLoadSandboxScene(sceneData);
  return null;
}

export function AllDesertScenario() {
  const sceneData = useMemo(() => buildAllDesertScene(), []);
  useLoadSandboxScene(sceneData);
  return null;
}
