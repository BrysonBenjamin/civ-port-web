import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface FeatureInstanceTransform {
  readonly position: THREE.Vector3;
  readonly rotation: number;
  readonly scale: number;
}

export interface FeatureMaterialRule {
  readonly match?: string | RegExp;
  readonly color?: string;
  readonly emissive?: string;
  readonly emissiveIntensity?: number;
  readonly roughness?: number;
  readonly metalness?: number;
  readonly flatShading?: boolean;
}

export interface FeatureSwayOptions {
  readonly amplitude: number;
  readonly speed: number;
  readonly rotationAmplitude?: number;
  readonly verticalAmplitude?: number;
}

export interface FeatureAssetDebugState {
  readonly key?: string;
  readonly assetPath: string;
  readonly instanceCount: number;
  readonly renderableCount: number;
  readonly status: 'ready';
}

interface PreparedRenderable {
  readonly key: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
}

interface FeatureAssetInstancedProps {
  readonly assetPath: string;
  readonly instances: readonly FeatureInstanceTransform[];
  readonly targetHeight: number;
  readonly materialRules?: readonly FeatureMaterialRule[];
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
  readonly sway?: FeatureSwayOptions;
  readonly debugKey?: string;
  readonly onDebugStateChange?: (state: FeatureAssetDebugState) => void;
}

function matchesMaterialRule(
  rule: FeatureMaterialRule,
  materialName: string,
  meshName: string,
): boolean {
  if (!rule.match) return true;
  if (typeof rule.match === 'string') {
    return materialName.includes(rule.match) || meshName.includes(rule.match);
  }

  rule.match.lastIndex = 0;
  return rule.match.test(materialName) || rule.match.test(meshName);
}

function tuneMaterial(
  material: THREE.Material,
  meshName: string,
  rules: readonly FeatureMaterialRule[],
): THREE.Material {
  const tuned = material.clone();
  const materialName = tuned.name ?? '';

  for (const rule of rules) {
    if (!matchesMaterialRule(rule, materialName, meshName)) continue;

    if (tuned instanceof THREE.MeshStandardMaterial && rule.color) {
      tuned.color.copy(new THREE.Color(rule.color));
      if (rule.emissive) {
        tuned.emissive.copy(new THREE.Color(rule.emissive));
      }
      if (typeof rule.emissiveIntensity === 'number') {
        tuned.emissiveIntensity = rule.emissiveIntensity;
      }
      if (typeof rule.roughness === 'number') {
        tuned.roughness = rule.roughness;
      }
      if (typeof rule.metalness === 'number') {
        tuned.metalness = rule.metalness;
      }
      if (typeof rule.flatShading === 'boolean') {
        tuned.flatShading = rule.flatShading;
      }
    }
  }

  tuned.needsUpdate = true;
  return tuned;
}

function normalizeGltfScene(
  assetPath: string,
  gltf: GLTF,
  targetHeight: number,
  materialRules: readonly FeatureMaterialRule[],
): PreparedRenderable[] {
  const root = gltf.scene.clone(true);
  root.updateMatrixWorld(true);

  const sceneBounds = new THREE.Box3().setFromObject(root);
  const sceneSize = new THREE.Vector3();
  sceneBounds.getSize(sceneSize);

  const sourceHeight = Math.max(sceneSize.y, 0.0001);
  const heightScale = targetHeight / sourceHeight;
  const centerX = (sceneBounds.min.x + sceneBounds.max.x) * 0.5;
  const centerZ = (sceneBounds.min.z + sceneBounds.max.z) * 0.5;

  const translationMatrix = new THREE.Matrix4().makeTranslation(
    -centerX,
    -sceneBounds.min.y,
    -centerZ,
  );
  const scaleMatrix = new THREE.Matrix4().makeScale(heightScale, heightScale, heightScale);
  const normalizationMatrix = new THREE.Matrix4().multiplyMatrices(scaleMatrix, translationMatrix);

  const renderables: PreparedRenderable[] = [];

  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;

    const geometry = node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld);
    geometry.applyMatrix4(normalizationMatrix);
    if (!geometry.attributes.normal) {
      geometry.computeVertexNormals();
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    const material = Array.isArray(node.material)
      ? node.material.map((entry) => tuneMaterial(entry, node.name ?? '', materialRules))
      : tuneMaterial(node.material, node.name ?? '', materialRules);

    renderables.push({
      key: `${assetPathKey(assetPath)}-${node.uuid}`,
      geometry,
      material,
    });
  });

  return renderables;
}

function assetPathKey(value: string): string {
  return value ? value.replace(/\s+/g, '-').toLowerCase() : 'feature-asset';
}

export default function FeatureAssetInstanced({
  assetPath,
  instances,
  targetHeight,
  materialRules = [],
  castShadow = true,
  receiveShadow = true,
  sway,
  debugKey,
  onDebugStateChange,
}: FeatureAssetInstancedProps) {
  const gltf = useLoader(GLTFLoader, assetPath);
  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);
  const dummyRef = useRef(new THREE.Object3D());

  const renderables = useMemo(
    () => normalizeGltfScene(assetPath, gltf, targetHeight, materialRules),
    [assetPath, gltf, materialRules, targetHeight],
  );

  const applyInstanceTransforms = useCallback((elapsedTime: number) => {
    if (instances.length === 0) return;

    const dummy = dummyRef.current;
    const swayRotationAmplitude = sway?.rotationAmplitude ?? sway?.amplitude ?? 0;
    const swayVerticalAmplitude = sway?.verticalAmplitude ?? 0.025;

    renderables.forEach((_, meshIndex) => {
      const mesh = meshRefs.current[meshIndex];
      if (!mesh) return;

      instances.forEach(({ position, rotation, scale }, instanceIndex) => {
        const swayPhase = position.x * 0.37 + position.z * 0.23 + instanceIndex * 0.19;
        const bend = sway
          ? Math.sin(elapsedTime * sway.speed + swayPhase) * sway.amplitude * scale
          : 0;
        const twist = sway
          ? Math.cos(elapsedTime * sway.speed * 0.82 + swayPhase) * swayRotationAmplitude
          : 0;

        dummy.position.copy(position);
        dummy.position.x += bend * 0.18;
        dummy.position.y += Math.abs(bend) * swayVerticalAmplitude;
        dummy.position.z -= bend * 0.12;
        dummy.rotation.set(bend * 0.12, rotation + twist, bend * 0.28);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(instanceIndex, dummy.matrix);
      });

      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [instances, renderables, sway]);

  useLayoutEffect(() => {
    if (instances.length === 0) return;
    applyInstanceTransforms(0);

    renderables.forEach((_, meshIndex) => {
      const mesh = meshRefs.current[meshIndex];
      if (!mesh) return;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    });
  }, [instances, renderables, applyInstanceTransforms]);

  useFrame((state) => {
    if (!sway || instances.length === 0) return;
    applyInstanceTransforms(state.clock.elapsedTime);
  });

  useEffect(() => {
    if (!onDebugStateChange || instances.length === 0) {
      return;
    }

    onDebugStateChange({
      key: debugKey,
      assetPath,
      instanceCount: instances.length,
      renderableCount: renderables.length,
      status: 'ready',
    });
  }, [assetPath, debugKey, instances.length, onDebugStateChange, renderables.length]);

  if (instances.length === 0) return null;

  return (
    <group>
      {renderables.map((renderable, index) => (
        <instancedMesh
          key={renderable.key}
          ref={(mesh) => {
            meshRefs.current[index] = mesh;
          }}
          args={[renderable.geometry, renderable.material, instances.length]}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
