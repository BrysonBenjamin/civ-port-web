import { useMemo } from 'react';
import * as THREE from 'three';
import { HexConstants } from './constants';
import { axialToWorld } from '@civ/math';
import { AssetManifest, type TerrainPalettePreset } from '@civ/assets';
import type { TerrainFeature } from '@civ/types';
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
}

interface MapTile {
  feature: TerrainFeature;
  coord: { q: number; r: number };
  visibility?: number;
}

interface FeatureVisibilityBatches {
  readonly visible: FeatureInstanceTransform[];
  readonly fog: FeatureInstanceTransform[];
}

interface FeatureBatches {
  readonly woods: FeatureVisibilityBatches;
  readonly rainforest: FeatureVisibilityBatches;
  readonly mountains: FeatureVisibilityBatches;
}

const FOREST_TREE_HEIGHT = HexConstants.SIZE * 1.02;
const RAINFOREST_TREE_HEIGHT = HexConstants.SIZE * 1.28;
const MOUNTAIN_HEIGHT = HexConstants.SIZE * 1.55;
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
  heightSampler?: (worldX: number, worldZ: number) => number,
): FeatureBatches {
  const batches: FeatureBatches = {
    woods: createFeatureVisibilityBatches(),
    rainforest: createFeatureVisibilityBatches(),
    mountains: createFeatureVisibilityBatches(),
  };

  const tiles = Object.values(mapData);
  let seedBase = 0;

  for (const tile of tiles) {
    seedBase += 1;
    const visibilityBucket = resolveVisibilityBucket(tile.visibility);
    if (visibilityBucket === 'hidden') continue;

    const [cx, cz] = axialToWorld(tile.coord.q, tile.coord.r, HexConstants.SIZE);
    const groundY = heightSampler ? heightSampler(cx, cz) : 0;

    if (tile.feature === 'woods') {
      const total = 4;
      for (let i = 0; i < total; i++) {
        const angle = seededRand(seedBase * 7 + i * 13) * Math.PI * 2;
        const radius = seededRand(seedBase * 11 + i * 17) * 0.42;
        const rotation = seededRand(seedBase * 19 + i * 5) * Math.PI * 2;
        const scale = 0.82 + seededRand(seedBase * 23 + i * 7) * 0.34;
        const tx = cx + Math.cos(angle) * radius;
        const tz = cz + Math.sin(angle) * radius;
        const ty = heightSampler ? heightSampler(tx, tz) : groundY;

        batches.woods[visibilityBucket].push(makeFeatureInstance(tx, ty, tz, rotation, scale));
      }
      continue;
    }

    if (tile.feature === 'rainforest') {
      const total = 3;
      for (let i = 0; i < total; i++) {
        const angle = seededRand(seedBase * 29 + i * 11) * Math.PI * 2;
        const radius = seededRand(seedBase * 31 + i * 3) * 0.34;
        const rotation = seededRand(seedBase * 37 + i * 5) * Math.PI * 2;
        const scale = 0.92 + seededRand(seedBase * 41 + i * 9) * 0.24;
        const tx = cx + Math.cos(angle) * radius;
        const tz = cz + Math.sin(angle) * radius;
        const ty = heightSampler ? heightSampler(tx, tz) : groundY;

        batches.rainforest[visibilityBucket].push(makeFeatureInstance(tx, ty, tz, rotation, scale));
      }
      continue;
    }

    if (tile.feature === 'mountains') {
      const rotation = seededRand(seedBase * 43) * Math.PI * 2;
      const scale = 0.94 + seededRand(seedBase * 47) * 0.16;
      batches.mountains[visibilityBucket].push(makeFeatureInstance(cx, groundY, cz, rotation, scale));
    }
  }

  return batches;
}

export default function ClutterInstanced({ mapData, heightSampler, terrainPalette }: ClutterInstancedProps) {
  const featureBatches = useMemo(
    () => buildFeatureBatches(mapData, heightSampler),
    [mapData, heightSampler],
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

  if (
    featureBatches.woods.visible.length === 0 &&
    featureBatches.woods.fog.length === 0 &&
    featureBatches.rainforest.visible.length === 0 &&
    featureBatches.rainforest.fog.length === 0 &&
    featureBatches.mountains.visible.length === 0 &&
    featureBatches.mountains.fog.length === 0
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
        sway={TREE_SWAY}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.WOODS}
        instances={featureBatches.woods.fog}
        targetHeight={FOREST_TREE_HEIGHT}
        materialRules={woodsFogMaterialRules}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.RAINFOREST}
        instances={featureBatches.rainforest.visible}
        targetHeight={RAINFOREST_TREE_HEIGHT}
        materialRules={rainforestMaterialRules}
        sway={TREE_SWAY}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.RAINFOREST}
        instances={featureBatches.rainforest.fog}
        targetHeight={RAINFOREST_TREE_HEIGHT}
        materialRules={rainforestFogMaterialRules}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.MOUNTAINS}
        instances={featureBatches.mountains.visible}
        targetHeight={MOUNTAIN_HEIGHT}
        materialRules={mountainMaterialRules}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.MOUNTAINS}
        instances={featureBatches.mountains.fog}
        targetHeight={MOUNTAIN_HEIGHT}
        materialRules={mountainFogMaterialRules}
      />
    </group>
  );
}
