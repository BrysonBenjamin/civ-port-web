import * as THREE from 'three';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import type {
  EngineToPortalMessage,
  HexClickedEvent,
  HexHoveredEvent,
  HexUnhoveredEvent,
} from '@civ/protocol';
import type { TerrainSurfaceSampler } from '../terrain/terrainSurfaceSampler';
import type { WorldCurvatureSettings } from '../terrain/wrappedWorld';
import {
  postMessageToPortal,
  subscribeToPortalMessages,
} from '../environments/shared/portalTransport';

export interface HoveredHex {
  q: number;
  r: number;
}

const MAX_CLICK_TRAVEL_PX = 5;

interface InputManagerProps {
  terrainSurfaceSampler: TerrainSurfaceSampler;
  curvature?: WorldCurvatureSettings;
  onHoverHexChange?: (coord: HoveredHex | null) => void;
  onHexClick?: (coord: HoveredHex) => void;
  onToggleYieldBillboards?: () => void;
}

export function InputManager({
  terrainSurfaceSampler,
  curvature,
  onHoverHexChange,
  onHexClick,
  onToggleYieldBillboards,
}: InputManagerProps) {
  const { camera, size, gl } = useThree();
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
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const groundPoint = new THREE.Vector3();
    let pointerDown: { x: number; y: number } | null = null;

    const postToPortal = (message: EngineToPortalMessage) => {
      postMessageToPortal(message);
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

      let point = raycaster.ray.intersectPlane(groundPlane, groundPoint);
      if (!point) return null;

      // Visible tile positions are applied inside the GPU material, leaving
      // the InstancedMesh CPU matrices at the origin. Iterate against the same
      // CPU surface sampler used for unit and city placement so pointer picks
      // follow relief and curved-horizon displacement instead.
      for (let iteration = 0; iteration < 4; iteration += 1) {
        const surface = terrainSurfaceSampler.sample(point.x, point.z);
        if (!surface) return null;
        const curvatureDrop = curvature?.enabled
          ? (
              ((point.x - curvature.focusX) ** 2)
              + ((point.z - curvature.focusZ) ** 2)
            ) * curvature.factor
          : 0;
        groundPlane.constant = -(surface.y - curvatureDrop);
        point = raycaster.ray.intersectPlane(groundPlane, groundPoint);
        if (!point) return null;
      }

      const surface = terrainSurfaceSampler.sample(point.x, point.z);
      if (!surface) return null;
      const [q, r] = surface.tileHexId.split(',').map(Number);
      if (!Number.isInteger(q) || !Number.isInteger(r)) return null;

      return { q, r, point };
    };

    const publishViewportClick = (clientX: number, clientY: number) => {
      if (clientX < 0 || clientY < 0 || clientX > size.width || clientY > size.height) {
        console.warn('[Engine][input] Ignoring click outside the active viewport.');
        return;
      }
      const x = (clientX / size.width) * 2 - 1;
      const y = -(clientY / size.height) * 2 + 1;

      const hit = pickGround(x, y);
      if (!hit) return;

      emitHexClick({ q: hit.q, r: hit.r });
      const clickedMessage: HexClickedEvent = {
        type: 'HEX_CLICKED',
        coord: { q: hit.q, r: hit.r },
        intersectPoint: { x: hit.point.x, y: hit.point.y, z: hit.point.z },
      };
      postToPortal(clickedMessage);
    };

    const unsubscribePortalMessages = subscribeToPortalMessages((message) => {
      if (message.type !== 'INPUT_CLICK') return;
      publishViewportClick(message.clientX, message.clientY);
    });

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      pointerDown = { x: event.clientX, y: event.clientY };
    };

    const handlePointerUp = (event: PointerEvent) => {
      const start = pointerDown;
      pointerDown = null;
      if (!start || event.button !== 0) return;
      if (
        Math.hypot(event.clientX - start.x, event.clientY - start.y)
        > MAX_CLICK_TRAVEL_PX
      ) {
        return;
      }
      const rect = gl.domElement.getBoundingClientRect();
      publishViewportClick(event.clientX - rect.left, event.clientY - rect.top);
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      const hit = pickGround(ndcX, ndcY);
      emitHover(hit ? { q: hit.q, r: hit.r } : null);
    };

    const handlePointerLeave = () => {
      pointerDown = null;
      emitHover(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code !== 'KeyY') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      emitYieldToggle();
    };

    window.addEventListener('keydown', handleKeyDown);
    gl.domElement.addEventListener('pointerdown', handlePointerDown);
    gl.domElement.addEventListener('pointerup', handlePointerUp);
    gl.domElement.addEventListener('pointermove', handlePointerMove);
    gl.domElement.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      unsubscribePortalMessages();
      window.removeEventListener('keydown', handleKeyDown);
      gl.domElement.removeEventListener('pointerdown', handlePointerDown);
      gl.domElement.removeEventListener('pointerup', handlePointerUp);
      gl.domElement.removeEventListener('pointermove', handlePointerMove);
      gl.domElement.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [camera, curvature, gl, size, terrainSurfaceSampler]);

  return null;
}
