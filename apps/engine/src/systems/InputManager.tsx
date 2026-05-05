import * as THREE from 'three';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { worldToAxial } from '@civ/math';
import type {
  EngineToPortalMessage,
  HexClickedEvent,
  HexHoveredEvent,
  HexUnhoveredEvent,
  InputClickEvent,
} from '@civ/protocol';
import { HexConstants } from '../constants';

export interface HoveredHex {
  q: number;
  r: number;
}

interface InputManagerProps {
  onHoverHexChange?: (coord: HoveredHex | null) => void;
  onHexClick?: (coord: HoveredHex) => void;
  onToggleYieldBillboards?: () => void;
}

function isInputClickEvent(value: unknown): value is InputClickEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'INPUT_CLICK' &&
    typeof (value as { clientX?: unknown }).clientX === 'number' &&
    typeof (value as { clientY?: unknown }).clientY === 'number'
  );
}

export function InputManager({
  onHoverHexChange,
  onHexClick,
  onToggleYieldBillboards,
}: InputManagerProps) {
  const { camera, scene, size, gl } = useThree();
  const lastHoverKeyRef = useRef<string | null>(null);
  const emitHoverChange = useEffectEvent((coord: HoveredHex | null) => {
    onHoverHexChange?.(coord);
  });
  const emitHexClick = useEffectEvent((coord: HoveredHex) => {
    onHexClick?.(coord);
  });
  const emitYieldToggle = useEffectEvent(() => {
    onToggleYieldBillboards?.();
  });

  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const targetWindow = window.parent === window ? window : window.parent;

    const postToPortal = (message: EngineToPortalMessage) => {
      targetWindow.postMessage(message, '*');
    };

    const emitHover = (coord: HoveredHex | null) => {
      const nextKey = coord ? `${coord.q},${coord.r}` : null;
      if (nextKey === lastHoverKeyRef.current) return;

      lastHoverKeyRef.current = nextKey;
      emitHoverChange(coord);

      if (coord) {
        const hoverMessage: HexHoveredEvent = { type: 'HEX_HOVERED', coord };
        postToPortal(hoverMessage);
        return;
      }

      const unhoverMessage: HexUnhoveredEvent = { type: 'HEX_UNHOVERED' };
      postToPortal(unhoverMessage);
    };

    const pickGround = (ndcX: number, ndcY: number) => {
      pointer.set(ndcX, ndcY);
      raycaster.setFromCamera(pointer, camera);

      const groundHit = raycaster
        .intersectObjects(scene.children, true)
        .find((hit) => hit.object.userData?.groundPicker);

      if (!groundHit) return null;

      const [q, r] = worldToAxial(
        groundHit.point.x,
        groundHit.point.z,
        HexConstants.SIZE,
      );

      return { q, r, point: groundHit.point };
    };

    const handlePortalMessage = (e: MessageEvent<unknown>) => {
      if (isInputClickEvent(e.data)) {
        const { clientX, clientY } = e.data;
        const x = (clientX / size.width) * 2 - 1;
        const y = -(clientY / size.height) * 2 + 1;

        const hit = pickGround(x, y);
        if (hit) {
          emitHexClick({ q: hit.q, r: hit.r });
          const clickedMessage: HexClickedEvent = {
            type: 'HEX_CLICKED',
            coord: { q: hit.q, r: hit.r },
            intersectPoint: { x: hit.point.x, y: hit.point.y, z: hit.point.z },
          };
          postToPortal(clickedMessage);
        }
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      const hit = pickGround(ndcX, ndcY);
      emitHover(hit ? { q: hit.q, r: hit.r } : null);
    };

    const handlePointerLeave = () => {
      emitHover(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code !== 'KeyY') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      emitYieldToggle();
    };

    window.addEventListener('message', handlePortalMessage);
    window.addEventListener('keydown', handleKeyDown);
    gl.domElement.addEventListener('pointermove', handlePointerMove);
    gl.domElement.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      window.removeEventListener('message', handlePortalMessage);
      window.removeEventListener('keydown', handleKeyDown);
      gl.domElement.removeEventListener('pointermove', handlePointerMove);
      gl.domElement.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [camera, emitHexClick, emitHoverChange, emitYieldToggle, gl, scene, size]);

  return null;
}
