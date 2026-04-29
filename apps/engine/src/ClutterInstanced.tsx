import { useMemo } from 'react';
import * as THREE from 'three';
import { HexConstants } from './constants';
import { axialToWorld } from '@civ/math';
import { AssetManifest, type TerrainPalettePreset } from '@civ/assets';
import type { TerrainFeature } from '@civ/types';
import FeatureAssetInstanced, { type FeatureInstanceTransform, type FeatureMaterialRule } from './FeatureAssetInstanced';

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
}

interface FeatureBatches {
  readonly woods: FeatureInstanceTransform[];
  readonly rainforest: FeatureInstanceTransform[];
  readonly mountains: FeatureInstanceTransform[];
}

const FOREST_TREE_HEIGHT = HexConstants.SIZE * 1.02;
const RAINFOREST_TREE_HEIGHT = HexConstants.SIZE * 1.28;
const MOUNTAIN_HEIGHT = HexConstants.SIZE * 1.55;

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
    woods: [],
    rainforest: [],
    mountains: [],
  };

  const tiles = Object.values(mapData);
  let seedBase = 0;

  for (const tile of tiles) {
    seedBase += 1;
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

        batches.woods.push(makeFeatureInstance(tx, ty, tz, rotation, scale));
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

        batches.rainforest.push(makeFeatureInstance(tx, ty, tz, rotation, scale));
      }
      continue;
    }

    if (tile.feature === 'mountains') {
      const rotation = seededRand(seedBase * 43) * Math.PI * 2;
      const scale = 0.94 + seededRand(seedBase * 47) * 0.16;
      batches.mountains.push(makeFeatureInstance(cx, groundY, cz, rotation, scale));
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

  if (
    featureBatches.woods.length === 0 &&
    featureBatches.rainforest.length === 0 &&
    featureBatches.mountains.length === 0
  ) {
    return null;
  }

  return (
    <group>
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.WOODS}
        instances={featureBatches.woods}
        targetHeight={FOREST_TREE_HEIGHT}
        materialRules={woodsMaterialRules}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.RAINFOREST}
        instances={featureBatches.rainforest}
        targetHeight={RAINFOREST_TREE_HEIGHT}
        materialRules={rainforestMaterialRules}
      />
      <FeatureAssetInstanced
        assetPath={AssetManifest.models.features.MOUNTAINS}
        instances={featureBatches.mountains}
        targetHeight={MOUNTAIN_HEIGHT}
        materialRules={mountainMaterialRules}
      />
    </group>
  );
}
