import { useMemo } from 'react';
import { useControls } from 'leva';
import { useLoadSandboxScene } from '../context';
import {
  buildFogOfWarScene,
  type FogVisibilityMode,
} from '../helpers';

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 260,
  padding: 12,
  borderRadius: 12,
  background: 'rgba(9, 12, 15, 0.82)',
  color: '#f2efe3',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  lineHeight: 1.5,
  border: '1px solid rgba(242, 239, 227, 0.12)',
  boxShadow: '0 18px 36px rgba(0, 0, 0, 0.24)',
  pointerEvents: 'none',
} as const;

export function FogOfWarScenario() {
  const controls = useControls('Scenario Controls', {
    visibilityMode: {
      value: 'visibility-bands' as FogVisibilityMode,
      options: {
        'Visibility Bands': 'visibility-bands',
        'All Visible': 'all-visible',
        'All Fog': 'all-fog',
        'All Unexplored': 'all-unexplored',
      },
      label: 'visibility',
    },
    revealRadius: {
      value: 5,
      min: 1,
      max: 14,
      step: 1,
      label: 'reveal',
    },
    fogRadius: {
      value: 5,
      min: 1,
      max: 14,
      step: 1,
      label: 'fog band',
    },
  });

  const sceneData = useMemo(
    () => buildFogOfWarScene({
      revealRadius: controls.revealRadius,
      fogRadius: controls.fogRadius,
      visibilityMode: controls.visibilityMode as FogVisibilityMode,
    }),
    [controls.fogRadius, controls.revealRadius, controls.visibilityMode],
  );

  useLoadSandboxScene(sceneData);

  const visibilityCounts = useMemo(() => {
    const counts = {
      unexplored: 0,
      fog: 0,
      visible: 0,
    };

    Object.values(sceneData.mapData).forEach((tile) => {
      if (tile.visibility === 0) counts.unexplored += 1;
      else if (tile.visibility === 1) counts.fog += 1;
      else counts.visible += 1;
    });

    return counts;
  }, [sceneData]);

  return (
    <div style={infoCardStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>Fog of War Shader</div>
      <div>Visible: {visibilityCounts.visible}</div>
      <div>Fogged: {visibilityCounts.fog}</div>
      <div>Unexplored: {visibilityCounts.unexplored}</div>
      <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
        Tweak reveal and fog radii in Leva to exercise all three visibility bands.
      </div>
    </div>
  );
}
