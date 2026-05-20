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
import { isMountainGradeTile } from './terrain/tilePlacement';
import {
  resolveTerrainAttachmentPoints,
  sampleTileSurfaceCenter,
  type TerrainAttachmentPlacementProfile,
} from './terrain/terrainAttachmentPlacement';
import type { TerrainSurfaceSampler } from './terrain/terrainSurfaceSampler';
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
  terrainSurfaceSampler?: TerrainSurfaceSampler;
  terrainPalette: TerrainPalettePreset;
  wrapBand?: WrappedWorldBand;
  curvature?: WorldCurvatureSettings | null;
  animate?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  renderMountainAssets?: boolean;
}

interface MapTile {
  hex_id: string;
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

const WOODS_ATTACHMENT_PROFILE: TerrainAttachmentPlacementProfile = {
  instanceCount: 4,
  footprintRadius: 0.16,
  minScale: 0.74,
  maxScale: 1.04,
  baseLift: 0,
  placementBias: 'high-pocket',
  candidateCount: 64,
  searchRadius: 0.64,
};

const RAINFOREST_ATTACHMENT_PROFILE: TerrainAttachmentPlacementProfile = {
  instanceCount: 3,
  footprintRadius: 0.18,
  minScale: 0.82,
  maxScale: 1.08,
  baseLift: 0,
  placementBias: 'high-pocket',
  candidateCount: 52,
  searchRadius: 0.58,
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
  terrainSurfaceSampler?: TerrainSurfaceSampler,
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
    const hillBiasSeed = (tile.coord.q + 17) * 97 + (tile.coord.r + 29) * 131;
    const centerSample = sampleTileSurfaceCenter(tile, terrainSurfaceSampler);
    const groundY = centerSample.y;

    if (tile.feature === 'woods') {
      const placements = resolveTerrainAttachmentPoints(
        tile,
        terrainSurfaceSampler,
        WOODS_ATTACHMENT_PROFILE,
        hillBiasSeed + seedBase * 41,
      );
      for (const placement of placements) {
        const position = applyWrappedWorldOffset(
          new THREE.Vector3(placement.worldX, placement.worldY, placement.worldZ),
          wrapBand,
          curvature,
        );
        batches.woods[visibilityBucket].push(
          makeFeatureInstance(position.x, position.y, position.z, placement.rotationY, placement.scale),
        );
      }
      continue;
    }

    if (tile.feature === 'rainforest') {
      const placements = resolveTerrainAttachmentPoints(
        tile,
        terrainSurfaceSampler,
        RAINFOREST_ATTACHMENT_PROFILE,
        hillBiasSeed + seedBase * 53,
      );
      for (const placement of placements) {
        const position = applyWrappedWorldOffset(
          new THREE.Vector3(placement.worldX, placement.worldY, placement.worldZ),
          wrapBand,
          curvature,
        );
        batches.rainforest[visibilityBucket].push(
          makeFeatureInstance(position.x, position.y, position.z, placement.rotationY, placement.scale),
        );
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
  terrainSurfaceSampler,
  terrainPalette,
  wrapBand = { key: 'center', x: 0, z: 0 },
  curvature,
  animate = true,
  castShadow = true,
  receiveShadow = true,
  renderMountainAssets = true,
}: ClutterInstancedProps) {
  const featureBatches = useMemo(
    () => buildFeatureBatches(mapData, wrapBand, curvature, terrainSurfaceSampler),
    [curvature, mapData, terrainSurfaceSampler, wrapBand],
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
      {renderMountainAssets && (
        <FeatureAssetInstanced
          assetPath={AssetManifest.models.features.MOUNTAINS}
          instances={featureBatches.mountains.visible}
          targetHeight={MOUNTAIN_HEIGHT}
          materialRules={mountainMaterialRules}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      )}
      {renderMountainAssets && (
        <FeatureAssetInstanced
          assetPath={AssetManifest.models.features.MOUNTAINS}
          instances={featureBatches.mountains.fog}
          targetHeight={MOUNTAIN_HEIGHT}
          materialRules={mountainFogMaterialRules}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      )}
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
