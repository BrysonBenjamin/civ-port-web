import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import * as THREE from 'three';
import type { EngineTileSnapshot } from '@civ/protocol';
import type { YieldModifier } from '@civ/types';
import type { EngineRenderProfile } from './environments/shared/types';
import {
  isLowPolyFacetsProfile,
  resolveLowPolyYieldTone,
} from './environments/shared/lowPolyTheme';
import { getTileWorldAnchor } from './terrain/tilePlacement';
import {
  applyWrappedWorldOffset,
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';

const BILLBOARD_SIZE: [number, number] = [0.42, 0.26];

const YIELD_PRESENTATION = {
  food: { label: 'F', color: '#8dc63f' },
  production: { label: 'P', color: '#f4a261' },
  gold: { label: 'G', color: '#f4d35e' },
  science: { label: 'S', color: '#5bc0eb' },
  culture: { label: 'C', color: '#b388eb' },
  faith: { label: 'F', color: '#e9ecef' },
} satisfies Record<keyof YieldModifier, { label: string; color: string }>;

type YieldKey = keyof YieldModifier;

interface BillboardInstance {
  readonly position: THREE.Vector3;
}

interface BillboardBatch {
  readonly key: string;
  readonly textureKey: string;
  readonly instances: BillboardInstance[];
}

interface YieldBillboardInstancedProps {
  readonly mapData: Record<string, EngineTileSnapshot>;
  readonly visible: boolean;
  readonly renderProfile?: EngineRenderProfile;
  readonly wrapBand?: WrappedWorldBand;
  readonly curvature?: WorldCurvatureSettings | null;
}

interface BillboardBatchMeshProps {
  readonly texture: THREE.Texture;
  readonly instances: readonly BillboardInstance[];
}

function createBillboardTexture(
  label: string,
  amount: number,
  color: string,
  options?: {
    readonly stroke?: string;
    readonly text?: string;
    readonly lowPoly?: boolean;
  },
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to create 2D canvas context for yield billboard');
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = options?.lowPoly ? color : 'rgba(10, 12, 18, 0.78)';
  context.strokeStyle = options?.stroke ?? color;
  context.lineWidth = options?.lowPoly ? 6 : 5;
  context.beginPath();

  if (options?.lowPoly) {
    const inset = 10;
    const halfHeight = canvas.height / 2;
    context.moveTo(inset + 18, inset);
    context.lineTo(canvas.width - inset - 18, inset);
    context.lineTo(canvas.width - inset, halfHeight);
    context.lineTo(canvas.width - inset - 18, canvas.height - inset);
    context.lineTo(inset + 18, canvas.height - inset);
    context.lineTo(inset, halfHeight);
    context.closePath();
  } else {
    context.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 22);
  }

  context.fill();
  context.stroke();

  context.fillStyle = options?.text ?? '#f5f7fa';
  context.font = options?.lowPoly
    ? '700 38px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '700 40px ui-sans-serif, system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(`${label}${amount}`, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function buildBillboardBatches(
  mapData: Record<string, EngineTileSnapshot>,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
): BillboardBatch[] {
  const grouped = new Map<string, BillboardBatch>();

  for (const tile of Object.values(mapData)) {
    const activeYields = (Object.entries(tile.yields) as Array<[YieldKey, number]>)
      .filter(([, amount]) => amount > 0);

    if (activeYields.length === 0) continue;

    const anchor = getTileWorldAnchor(tile, 0.72);
    const spread = activeYields.length > 1 ? 0.22 : 0;

    activeYields.forEach(([yieldKey, amount], index) => {
      const textureKey = `${yieldKey}:${amount}`;
      const batchKey = `${yieldKey}:${amount}`;
      const horizontalOffset = (index - (activeYields.length - 1) / 2) * spread;
      const localPosition = new THREE.Vector3(
        anchor.x + horizontalOffset,
        anchor.y + index * 0.18,
        anchor.z,
      );
      const position = applyWrappedWorldOffset(localPosition, wrapBand, curvature);

      const existing = grouped.get(batchKey);
      if (existing) {
        existing.instances.push({ position });
        return;
      }

      grouped.set(batchKey, {
        key: batchKey,
        textureKey,
        instances: [{ position }],
      });
    });
  }

  return Array.from(grouped.values());
}

function BillboardBatchMesh({ texture, instances }: BillboardBatchMeshProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!meshRef.current || instances.length === 0) return;

    const mesh = meshRef.current;
    const dummy = new THREE.Object3D();

    instances.forEach(({ position }, index) => {
      dummy.position.copy(position);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });

    mesh.instanceMatrix.needsUpdate = true;
  }, [instances]);

  if (instances.length === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, instances.length]} renderOrder={12}>
      <planeGeometry args={BILLBOARD_SIZE} />
      <meshBasicMaterial
        map={texture}
        transparent
        alphaTest={0.18}
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

export default function YieldBillboardInstanced({
  mapData,
  visible,
  renderProfile = 'default',
  wrapBand = { key: 'center', x: 0, z: 0 },
  curvature,
}: YieldBillboardInstancedProps) {
  const groupRef = useRef<THREE.Group>(null);
  const lowPolyYields = isLowPolyFacetsProfile(renderProfile);
  const batches = useMemo(
    () => (visible ? buildBillboardBatches(mapData, wrapBand, curvature) : []),
    [curvature, mapData, visible, wrapBand],
  );
  const textures = useMemo(() => {
    const result = new Map<string, THREE.Texture>();
    if (!visible) return result;

    for (const batch of batches) {
      const [yieldKey, amountText] = batch.textureKey.split(':') as [YieldKey, string];
      if (lowPolyYields) {
        const presentation = resolveLowPolyYieldTone(yieldKey);
        result.set(
          batch.textureKey,
          createBillboardTexture(
            presentation.label,
            Number.parseInt(amountText, 10),
            presentation.fill,
            {
              stroke: presentation.stroke,
              text: presentation.text,
              lowPoly: true,
            },
          ),
        );
        continue;
      }

      const presentation = YIELD_PRESENTATION[yieldKey];
      result.set(
        batch.textureKey,
        createBillboardTexture(
          presentation.label,
          Number.parseInt(amountText, 10),
          presentation.color,
        ),
      );
    }

    return result;
  }, [batches, lowPolyYields, visible]);

  useEffect(() => {
    return () => {
      textures.forEach((texture) => texture.dispose());
    };
  }, [textures]);

  useFrame((state) => {
    if (!visible || !groupRef.current) return;
    groupRef.current.quaternion.copy(state.camera.quaternion);
  });

  if (!visible || batches.length === 0) return null;

  return (
    <group ref={groupRef}>
      {batches.map((batch) => {
        const texture = textures.get(batch.textureKey);
        if (!texture) return null;
        return (
          <BillboardBatchMesh
            key={batch.key}
            texture={texture}
            instances={batch.instances}
          />
        );
      })}
    </group>
  );
}
