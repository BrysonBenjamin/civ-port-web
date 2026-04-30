import { useEffect, useMemo, useState } from 'react';
import { useControls } from 'leva';
import { useLoadSandboxScene } from '../context';
import { buildUnitStressScene } from '../helpers';

const infoCardStyle = {
  position: 'absolute',
  left: 16,
  bottom: 16,
  zIndex: 15,
  width: 280,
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

export function UnitStressScenario() {
  const controls = useControls('Scenario Controls', {
    unitCount: {
      value: 500,
      min: 10,
      max: 5000,
      step: 10,
      label: 'units',
    },
    animateMovement: {
      value: true,
      label: 'animate',
    },
    movementTickMs: {
      value: 650,
      min: 150,
      max: 2000,
      step: 50,
      label: 'tick ms',
    },
  });

  const [movementPhase, setMovementPhase] = useState(0);

  useEffect(() => {
    if (!controls.animateMovement) return undefined;

    const interval = window.setInterval(() => {
      setMovementPhase((current) => current + 1);
    }, controls.movementTickMs);

    return () => window.clearInterval(interval);
  }, [controls.animateMovement, controls.movementTickMs]);

  const sceneData = useMemo(
    () => buildUnitStressScene({
      unitCount: controls.unitCount,
      movementPhase: controls.animateMovement ? movementPhase : 0,
    }),
    [controls.animateMovement, controls.unitCount, movementPhase],
  );

  useLoadSandboxScene(sceneData, { log: !controls.animateMovement });

  return (
    <div style={infoCardStyle}>
      <div style={{ marginBottom: 6, fontWeight: 700 }}>Unit Instancing Stress</div>
      <div>Units: {sceneData.units.length}</div>
      <div>Map: {sceneData.width} x {sceneData.height}</div>
      <div>Movement: {controls.animateMovement ? 'live tick updates' : 'static snapshot'}</div>
      <div style={{ marginTop: 6, color: 'rgba(242, 239, 227, 0.72)' }}>
        The scenario cycles multiple unit types so each instanced bucket stays hot while counts scale.
      </div>
    </div>
  );
}
