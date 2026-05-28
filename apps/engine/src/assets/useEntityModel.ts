import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  listAllEntityAssetPaths,
  resolveAssetPath,
  type EntityCategory,
} from "@civ/assets";

const loader = new GLTFLoader();
const sceneCache = new Map<string, THREE.Group>();
const inFlight = new Map<string, Promise<THREE.Group | null>>();
const knownMissing = new Set<string>();

export interface EntityModelResult {
  readonly scene: THREE.Group | null;
  readonly loading: boolean;
  readonly path: string | null;
  readonly available: boolean;
}

function loadOnce(path: string): Promise<THREE.Group | null> {
  const cached = sceneCache.get(path);
  if (cached) return Promise.resolve(cached);
  if (knownMissing.has(path)) return Promise.resolve(null);
  const existing = inFlight.get(path);
  if (existing) return existing;

  const promise = new Promise<THREE.Group | null>((resolve) => {
    loader.load(
      path,
      (gltf: GLTF) => {
        sceneCache.set(path, gltf.scene);
        inFlight.delete(path);
        resolve(gltf.scene);
      },
      undefined,
      (error) => {
        knownMissing.add(path);
        inFlight.delete(path);
        if (typeof console !== "undefined") {
          console.warn(`[useEntityModel] failed to load ${path}`, error);
        }
        resolve(null);
      },
    );
  });

  inFlight.set(path, promise);
  return promise;
}

function isResolved(path: string | null): boolean {
  if (!path) return true;
  return sceneCache.has(path) || knownMissing.has(path);
}

export function useEntityModel(
  category: EntityCategory,
  typeId: string,
): EntityModelResult {
  const path = useMemo(() => resolveAssetPath(category, typeId), [category, typeId]);
  const [, bumpRevision] = useState(0);

  useEffect(() => {
    if (!path || isResolved(path)) return;
    let cancelled = false;
    loadOnce(path).then(() => {
      if (!cancelled) bumpRevision((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  const scene = path ? sceneCache.get(path) ?? null : null;
  const loading = path !== null && !isResolved(path);

  return {
    scene,
    loading,
    path,
    available: scene !== null,
  };
}

export function preloadEntityModel(
  category: EntityCategory,
  typeId: string,
): Promise<THREE.Group | null> {
  const path = resolveAssetPath(category, typeId);
  if (!path) return Promise.resolve(null);
  return loadOnce(path);
}

export function preloadAllEntityModels(): Promise<readonly (THREE.Group | null)[]> {
  return Promise.all(listAllEntityAssetPaths().map(({ path }) => loadOnce(path)));
}

export interface NormalizedEntityMesh {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
}

export function extractFirstMesh(
  scene: THREE.Group | null,
  targetHeight: number,
): NormalizedEntityMesh | null {
  if (!scene) return null;

  const root = scene.clone(true);
  root.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  bounds.getSize(size);
  const sourceHeight = Math.max(size.y, 0.0001);
  const heightScale = targetHeight / sourceHeight;
  const centerX = (bounds.min.x + bounds.max.x) * 0.5;
  const centerZ = (bounds.min.z + bounds.max.z) * 0.5;

  const translation = new THREE.Matrix4().makeTranslation(
    -centerX,
    -bounds.min.y,
    -centerZ,
  );
  const scale = new THREE.Matrix4().makeScale(heightScale, heightScale, heightScale);
  const normalization = new THREE.Matrix4().multiplyMatrices(scale, translation);

  let result: NormalizedEntityMesh | null = null;
  root.traverse((node) => {
    if (result || !(node instanceof THREE.Mesh)) return;

    const geometry = node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld);
    geometry.applyMatrix4(normalization);
    if (!geometry.attributes.normal) {
      geometry.computeVertexNormals();
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();

    const material = Array.isArray(node.material)
      ? node.material.map((entry) => entry.clone())
      : node.material.clone();

    result = { geometry, material };
  });

  return result;
}
