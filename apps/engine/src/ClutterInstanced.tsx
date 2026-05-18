import { useMemo } from 'react';
import * as THREE from 'three';
import { HexConstants } from './constants';
import { axialToWorld } from '@civ/math';
import { AssetManifest, type TerrainPalettePreset } from '@civ/assets';
import type { TerrainFeature } from '@civ/types';
import {
  applyWrappedWorldOffset,
  type WorldCurvatureSettings,
  type WrappedWorldBand,
} from './terrain/wrappedWorld';
import { isHillGradeTile, isMountainGradeTile } from './terrain/tilePlacement';
import FeatureAssetInstanced, {
  type FeatureInstanceTransform,
  type FeatureMaterialRule,
  type FeatureSwayOptions,
} from './FeatureAssetInstanced';

function seededRand(seed: number): number {
  const s = Math.sin(seed * 9301 + 49297) * 233280;
  return s - Math.floor(s);
}

interface ClutterInstancedProps {
  mapData: Record<string, MapTile>;
  // CPU terrain sampler — when present, trees are lifted to the terrain surface.
  // Provided by App.tsx once the heightmap compute pass completes.
  heightSampler?: (worldX: number, worldZ: number) => number;
  terrainPalette: TerrainPalettePreset;
  wrapBand?: WrappedWorldBand;
  curvature?: WorldCurvatureSettings | null;
  animate?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

interface MapTile {
  feature: TerrainFeature;
  coord: { q: number; r: number };
  visibility?: number;
  elevation?: number;
}

interface FeatureVisibilityBatches {
  readonly visible: FeatureInstanceTransform[];
  readonly fog: FeatureInstanceTransform[];
}

interface FeatureBatches {
  readonly woods: FeatureVisibilityBatches;
  readonly rainforest: FeatureVisibilityBatches;
  readonly mountains: FeatureVisibilityBatches;
  readonly marsh: FeatureVisibilityBatches;
  readonly oasis: FeatureVisibilityBatches;
}

const FOREST_TREE_HEIGHT = HexConstants.SIZE * 1.02;
const RAINFOREST_TREE_HEIGHT = HexConstants.SIZE * 1.28;
const MOUNTAIN_HEIGHT = HexConstants.SIZE * 1.55;
const POND_HEIGHT = HexConstants.SIZE * 0.48;
const TREE_SWAY: FeatureSwayOptions = {
  amplitude: 0.08,
  speed: 1.15,
  rotationAmplitude: 0.06,
  verticalAmplitude: 0.18,
};

function createFeatureVisibilityBatches(): FeatureVisibilityBatches {
  return {
    visible: [],
    fog: [],
  };
}

function resolveVisibilityBucket(visibility?: number): 'visible' | 'fog' | 'hidden' {
  if (visibility === 0) return 'hidden';
  if (visibility === 1) return 'fog';
  return 'visible';
}

function makeFeatureInstance(
  tx: number,
  ty: number,
  tz: number,
  rotation: number,
  scale: number,
): FeatureInstanceTransform {
  return {
    position: new THREE.Vector3(tx, ty, tz),
    rotation,
    scale,
  };
}

function buildFeatureBatches(
  mapData: Record<string, MapTile>,
  wrapBand: WrappedWorldBand,
  curvature?: WorldCurvatureSettings | null,
  heightSampler?: (worldX: number, worldZ: number) => number,
): FeatureBatches {
  const batches: FeatureBatches = {
    woods: createFeatureVisibilityBatches(),
    rainforest: createFeatureVisibilityBatches(),
    mountains: createFeatureVisibilityBatches(),
    marsh: createFeatureVisibilityBatches(),
    oasis: createFeatureVisibilityBatches(),
  };

  const tiles = Object.values(mapData);
  let seedBase = 0;

  for (const tile of tiles) {
    seedBase += 1;
    const visibilityBucket = resolveVisibilityBucket(tile.visibility);
    if (visibilityBucket === 'hidden') continue;

    const [cx, cz] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
    const groundY = heightSampler ? heightSampler(cx, cz) : 0;
    const hillGrade = isHillGradeTile(tile);
    const hillBiasSeed = (tile.coord.q + 17) * 97 + (tile.coord.r + 29) * 131;

    if (tile.feature === 'woods') {
      const total = hillGrade ? 3 : 4;
      const hillBiasAngle = seededRand(hillBiasSeed) * Math.PI * 2;
      for (let i = 0; i < total; i++) {
        const angleNoise = seededRand(seedBase * 7 + i * 13);
        const radiusNoise = seededRand(seedBase * 11 + i * 17);
        const flankSign = i === 0 ? -1 : i === 1 ? 1 : 0;
        const angle = hillGrade
          ? (
            flankSign === 0
              ? hillBiasAngle + Math.PI + (angleNoise - 0.5) * 0.54
              : hillBiasAngle
                + flankSign * (0.98 + radiusNoise * 0.28)
                + (angleNoise - 0.5) * 0.26
          )
          : angleNoise * Math.PI * 2;
        const radius = hillGrade
          ? (
            flankSign === 0
              ? 0.24 + radiusNoise * 0.08
              : 0.3 + radiusNoise * 0.1
          )
          : radiusNoise * 0.42;
        const rotation = seededRand(seedBase * 19 + i * 5) * Math.PI * 2;
        const scale = (hillGrade ? 0.76 : 0.82) + seededRand(seedBase * 23 + i * 7) * (hillGrade ? 0.24 : 0.34);
        const tx = cx + Math.cos(angle) * radius;
        const tz = cz + Math.sin(angle) * (hillGrade ? radius * 1.04 : radius);
        const ty = heightSampler ? heightSampler(tx, tz) : groundY;

        const position = applyWrappedWorldOffset(new THREE.Vector3(tx, ty, tz), wrapBand, curvature);
        batches.woods[visibilityBucket].push(makeFeatureInstance(position.x, position.y, position.z, rotation, scale));
      }
      continue;
    }

    if (tile.feature === 'rainforest') {
      const total = hillGrade ? 2 : 3;
      const hillBiasAngle = seededRand(hillBiasSeed * 1.7 + 31) * Math.PI * 2;
      for (let i = 0; i < total; i++) {
        const angleNoise = seededRand(seedBase * 29 + i * 11);
        const radiusNoise = seededRand(seedBase * 31 + i * 3);
        const flankSign = i === 0 ? -1 : 1;
        const angle = hillGrade
          ? hillBiasAngle
            + flankSign * (1.04 + radiusNoise * 0.18)
            + (angleNoise - 0.5) * 0.22
          : angleNoise * Math.PI * 2;
        const radius = hillGrade
          ? 0.28 + radiusNoise * 0.08
          : radiusNoise * 0.34;
        const rotation = seededRand(seedBase * 37 + i * 5) * Math.PI * 2;
        const scale = (hillGrade ? 0.84 : 0.92) + seededRand(seedBase * 41 + i * 9) * (hillGrade ? 0.18 : 0.24);
        const tx = cx + Math.cos(angle) * radius;
        const tz = cz + Math.sin(angle) * (hillGrade ? radius * 1.04 : radius);
        const ty = heightSampler ? heightSampler(tx, tz) : groundY;

        const position = applyWrappedWorldOffset(new THREE.Vector3(tx, ty, tz), wrapBand, curvature);
        batches.rainforest[visibilityBucket].push(makeFeatureInstance(position.x, position.y, position.z, rotation, scale));
      }
      continue;
    }

    if (isMountainGradeTile(tile)) {
      const rotation = seededRand(seedBase * 43) * Math.PI * 2;
      const scale = 0.94 + seededRand(seedBase * 47) * 0.16;
      const position = applyWrappedWorldOffset(new THREE.Vector3(cx, groundY, cz), wrapBand, curvature);
      batches.mountains[visibilityBucket].push(makeFeatureInstance(position.x, position.y, position.z, rotation, scale));
      continue;
    }

    if (tile.feature === 'marsh') {
      const rotation = seededRand(seedBase * 53) * Math.PI * 2;
      const scale = 0.92 + seededRand(seedBase * 59) * 0.16;
      const position = applyWrappedWorldOffset(new THREE.Vector3(cx, groundY + 0.035, cz), wrapBand, curvature);
      batches.marsh[visibilityBucket].push(makeFeatureInstance(position.x, position.y, position.z, rotation, scale));
      continue;
    }

    if (tile.feature === 'oasis') {
      const rotation = seededRand(seedBase * 61) * Math.PI * 2;
      const scale = 1.04 + seededRand(seedBase * 67) * 0.18;
      const position = applyWrappedWorldOffset(new THREE.Vector3(cx, groundY + 0.05, cz), wrapBand, curvature);
      batches.oasis[visibilityBucket].push(makeFeatureInstance(position.x, position.y, position.z, rotation, scale));
    }
  }

  return batches;
}

export default function ClutterInstanced({
  mapData,
  heightSampler,
  terrainPalette,
  wrapBand = { key: 'center', x: 0, z: 0 },
  curvature,
  animate = true,
  castShadow = true,
  receiveShadow = true,
}: ClutterInstancedProps) {
  const featureBatches = useMemo(
    () => buildFeatureBatches(mapData, wrapBand, curvature, heightSampler),
    [curvature, mapData, heightSampler, wrapBand],
  );

  const woodsMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        match: /foliage/i,
        color: terrainPalette.feature.woodsCanopy,
        roughness: 0.97,
        metalness: 0.02,
        flatShading: true,
      },
      {
        match: /rock|trunk|bark/i,
        color: terrainPalette.feature.bark,
        roughness: 1.0,
        metalness: 0.0,
        flatShading: true,
      },
    ],
    [terrainPalette],
  );

  const rainforestMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: terrainPalette.feature.rainforestCanopy,
        emissive: "#17331d",
        emissiveIntensity: 0.08,
        roughness: 0.9,
        metalness: 0.02,
      },
    ],
    [terrainPalette],
  );

  const mountainMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: terrainPalette.feature.stone,
        emissive: terrainPalette.feature.stoneShadow,
        emissiveIntensity: 0.05,
        roughness: 0.98,
        metalness: 0.04,
      },
    ],
    [terrainPalette],
  );

  const marshMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: '#56765e',
        emissive: '#162b20',
        emissiveIntensity: 0.04,
        roughness: 0.86,
        metalness: 0.02,
      },
    ],
    [],
  );

  const oasisMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: '#71c6c8',
        emissive: '#1a4f4c',
        emissiveIntensity: 0.12,
        roughness: 0.34,
        metalness: 0.08,
      },
    ],
    [],
  );

  const woodsFogMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        match: /foliage/i,
        color: '#8c7454',
        emissive: '#453524',
        emissiveIntensity: 0.03,
        roughness: 0.99,
        metalness: 0.0,
        flatShading: true,
      },
      {
        match: /rock|trunk|bark/i,
        color: '#5b4735',
        roughness: 1.0,
        metalness: 0.0,
        flatShading: true,
      },
    ],
    [],
  );

  const rainforestFogMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: '#7b674a',
        emissive: '#3d2e20',
        emissiveIntensity: 0.03,
        roughness: 0.96,
        metalness: 0.0,
      },
    ],
    [],
  );

  const mountainFogMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: '#6e5b49',
        emissive: '#433424',
        emissiveIntensity: 0.03,
        roughness: 1.0,
        metalness: 0.0,
      },
    ],
    [],
  );

  const marshFogMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: '#6f6554',
        emissive: '#342a20',
        emissiveIntensity: 0.02,
        roughness: 0.94,
        metalness: 0.0,
      },
    ],
    [],
  );

  const oasisFogMaterialRules = useMemo<FeatureMaterialRule[]>(
    () => [
      {
        color: '#8b7a62',
        emissive: '#403225',
        emissiveIntensity: 0.03,
        roughness: 0.72,
        metalness: 0.02,
      },
    ],
    [],
  );

  if (
    featureBatches.woods.visible.length === 0 &&
    featureBatches.woods.fog.length === 0 &&
    featureBatches.rainforest.visible.length === 0 &&
    featureBatches.rainforest.fog.length === 0 &&
    featureBatches.mountains.visible.length === 0 &&
    featureBatches.mountains.fog.length === 0 &&
    featureBatches.marsh.visible.length === 0 &&
    featureBatches.marsh.fog.length === 0 &&
    featureBatches.oasis.visible.length === 0 &&
    featureBatches.oasis.fog.length === 0
  ) {
    return null;
  }

  return (
    <group>
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.WOODS}
        instances={featureBatches.woods.visible}
        targetHeight={FOREST_TREE_HEIGHT}
        materialRules={woodsMaterialRules}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
        sway={animate ? TREE_SWAY : undefined}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.WOODS}
        instances={featureBatches.woods.fog}
        targetHeight={FOREST_TREE_HEIGHT}
        materialRules={woodsFogMaterialRules}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.RAINFOREST}
        instances={featureBatches.rainforest.visible}
        targetHeight={RAINFOREST_TREE_HEIGHT}
        materialRules={rainforestMaterialRules}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
        sway={animate ? TREE_SWAY : undefined}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.RAINFOREST}
        instances={featureBatches.rainforest.fog}
        targetHeight={RAINFOREST_TREE_HEIGHT}
        materialRules={rainforestFogMaterialRules}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.MOUNTAINS}
        instances={featureBatches.mountains.visible}
        targetHeight={MOUNTAIN_HEIGHT}
        materialRules={mountainMaterialRules}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.MOUNTAINS}
        instances={featureBatches.mountains.fog}
        targetHeight={MOUNTAIN_HEIGHT}
        materialRules={mountainFogMaterialRules}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.POND}
        instances={featureBatches.marsh.visible}
        targetHeight={POND_HEIGHT}
        materialRules={marshMaterialRules}
        castShadow={castShadow}
        receiveShadow={false}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.POND}
        instances={featureBatches.marsh.fog}
        targetHeight={POND_HEIGHT}
        materialRules={marshFogMaterialRules}
        castShadow={castShadow}
        receiveShadow={false}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.POND}
        instances={featureBatches.oasis.visible}
        targetHeight={POND_HEIGHT}
        materialRules={oasisMaterialRules}
        castShadow={castShadow}
        receiveShadow={false}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.POND}
        instances={featureBatches.oasis.fog}
        targetHeight={POND_HEIGHT}
        materialRules={oasisFogMaterialRules}
        castShadow={castShadow}
        receiveShadow={false}
      />
    </group>
  );
}
