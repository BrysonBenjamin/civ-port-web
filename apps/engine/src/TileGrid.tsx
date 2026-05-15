import { useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import {
  storage,
  instanceIndex,
  color,
  dot,
  mix,
  normalWorld,
  positionWorld,
  positionLocal,
  vec2,
  vec3,
  float,
  add,
  div,
  max,
  mul,
  sub,
  select,
  equal,
  smoothstep,
  texture,
  time,
  mx_fractal_noise_float,
  mx_noise_float,
} from 'three/tsl';
import type { TerrainPalettePreset } from '@civ/assets';
import {
  HEX_GEOMETRY_RADIAL_SEGMENTS,
  HEX_GEOMETRY_THETA_START,
  HEX_LAYOUT,
  TILE_BUFFER_STRIDE,
} from '@civ/math';
import { HexConstants } from './constants';
import {
  createSplatMaterial,
  type SplatUniforms,
  type TerrainTextureSet,
} from './renderer/materials/SplatMaterial';
import type { TileGridDebugView } from './environments/shared/types';
import { HILL_ELEVATION_MIN, MOUNTAIN_ELEVATION_MIN } from './terrain/tilePlacement';

interface TileGridProps {
  mapBuffer: Float32Array;
  count: number;
  terrainPalette: TerrainPalettePreset;
  debugView?: TileGridDebugView;
  showGrid?: boolean;
  terrainTextures?: TerrainTextureSet;
  parchmentTexture?: THREE.Texture;
  cloudMaskTexture?: THREE.Texture;
  worldOffset?: { x: number; z: number };
  curvature?: {
    enabled: boolean;
    factor: number;
    focusX: number;
    focusZ: number;
  };
  overlayBuffer?: Float32Array;
  // Called once after the splat material is built; use to wire edge uniforms to a debug UI.
  onSplatReady?: (uniforms: SplatUniforms) => void;
}

export default function TileGrid({
  mapBuffer,
  count,
  terrainPalette,
  debugView = 'terrain',
  showGrid = false,
  terrainTextures,
  parchmentTexture,
  cloudMaskTexture,
  worldOffset = { x: 0, z: 0 },
  curvature,
  overlayBuffer,
  onSplatReady,
}: TileGridProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const hillElevationThreshold = float(HILL_ELEVATION_MIN);
  const mountainElevationThreshold = float(MOUNTAIN_ELEVATION_MIN);

  const bufferAttr = useMemo(() => {
    return new THREE.StorageInstancedBufferAttribute(mapBuffer, 4);
  }, [mapBuffer]);

  const overlayAttr = useMemo(() => {
    return new THREE.StorageInstancedBufferAttribute(
      overlayBuffer ?? new Float32Array(count * 4),
      4,
    );
  }, [overlayBuffer, count]);

  const materialNode = useMemo(() => {
    try {
      const tileChunkCount = count * (TILE_BUFFER_STRIDE / 4);
      const tileChunkIndex = add(instanceIndex, instanceIndex);
      const tileData = storage(bufferAttr, 'vec4', tileChunkCount).element(tileChunkIndex);
      const tileMetadata = storage(bufferAttr, 'vec4', tileChunkCount).element(
        add(tileChunkIndex, float(1.0)),
      );
      const qNode = tileData.x;
      const rNode = tileData.y;
      const typeIdNode = tileData.z;
      const elevationNode = tileData.w;
      const featureTypeNode = tileMetadata.x;
      const visibilityNode = tileMetadata.y;
      const edgeMaskNode = tileMetadata.z;
      const resourceIdNode = tileMetadata.w;

      const radius = float(HexConstants.SIZE);
      const sqrt3 = float(Math.sqrt(3));
      const localPx = mul(radius, mul(float(1.5), qNode));
      const pzTerm = add(rNode, mul(qNode, float(0.5)));
      const localPz = mul(mul(radius, sqrt3), pzTerm);
      const worldOffsetX = float(worldOffset.x);
      const worldOffsetZ = float(worldOffset.z);
      const worldPx = add(localPx, worldOffsetX);
      const worldPz = add(localPz, worldOffsetZ);

      const isHillFeature = equal(featureTypeNode, float(2.0));
      const isMountainFeature = equal(featureTypeNode, float(5.0));
      const isVolcanoFeature = equal(featureTypeNode, float(11.0));
      const hillFeatureMask = select(isHillFeature, float(1.0), float(0.0));
      const mountainFeatureMask = select(isMountainFeature, float(1.0), float(0.0));
      const volcanoFeatureMask = select(isVolcanoFeature, float(1.0), float(0.0));
      const hillReliefMask = smoothstep(hillElevationThreshold, add(hillElevationThreshold, float(0.01)), elevationNode);
      const mountainReliefMask = smoothstep(
        mountainElevationThreshold,
        add(mountainElevationThreshold, float(0.01)),
        elevationNode,
      );
      const mountainMask = max(max(mountainFeatureMask, volcanoFeatureMask), mountainReliefMask);
      const hillMask = max(hillFeatureMask, hillReliefMask);
      const hillSurfaceMask = mul(hillMask, sub(float(1.0), mountainMask));
      const mountainScalar = mul(mul(elevationNode, float(1.18)), mountainMask);
      const hillOnlyScalar = mul(elevationNode, mul(hillMask, sub(float(1.0), mountainMask)));
      const topWallMask = smoothstep(float(-0.05), float(0.24), positionLocal.y);
      const topCapMask = smoothstep(float(0.02), float(0.25), positionLocal.y);
      const radialRatio = div(
        dot(positionLocal.xz, positionLocal.xz),
        float(HexConstants.SIZE * HexConstants.SIZE),
      );
      const centerFalloff = max(float(0.0), sub(float(1.0), radialRatio));
      // Hill shape masks
      const hillTileDriftCoordA = vec3(
        add(mul(qNode, float(0.63)), mul(rNode, float(0.21))),
        float(3.17),
        add(mul(qNode, float(0.17)), mul(rNode, float(0.51))),
      );
      const hillTileDriftCoordB = vec3(
        add(mul(qNode, float(0.29)), mul(rNode, float(0.57))),
        float(6.41),
        add(mul(qNode, float(0.73)), mul(rNode, float(0.19))),
      );
      const hillTileDriftX = sub(mx_noise_float(hillTileDriftCoordA, float(1.0), float(0.0)), float(0.5));
      const hillTileDriftZ = sub(mx_noise_float(hillTileDriftCoordB, float(1.0), float(0.0)), float(0.5));
      const hillDriftedLocalX = add(positionLocal.x, mul(float(HexConstants.SIZE * 0.22), hillTileDriftX));
      const hillDriftedLocalZ = add(positionLocal.z, mul(float(HexConstants.SIZE * 0.18), hillTileDriftZ));
      const hillDriftedRadialRatio = div(
        add(mul(hillDriftedLocalX, hillDriftedLocalX), mul(hillDriftedLocalZ, hillDriftedLocalZ)),
        float(HexConstants.SIZE * HexConstants.SIZE),
      );
      const hillDriftedCenterFalloff = max(float(0.0), sub(float(1.0), hillDriftedRadialRatio));
      const hillRidgeAxis = add(
        div(hillDriftedLocalX, float(HexConstants.SIZE)),
        mul(div(hillDriftedLocalZ, float(HexConstants.SIZE)), float(0.62)),
      );
      const hillRidgeBiasMask = smoothstep(float(-0.22), float(0.24), hillRidgeAxis);
      const hillMotifAxis = add(
        div(hillDriftedLocalX, float(HexConstants.SIZE)),
        mul(div(hillDriftedLocalZ, float(HexConstants.SIZE)), float(0.68)),
      );
      const hillCrestAnchor = mix(float(-0.08), float(0.12), hillRidgeBiasMask);
      const hillMotifCapMask = mul(
        topCapMask,
        smoothstep(float(0.22), float(0.84), hillDriftedCenterFalloff),
      );
      const hillTerraceEnvelopeMask = mul(
        topCapMask,
        smoothstep(float(0.08), float(0.72), hillDriftedCenterFalloff),
      );
      const hillShoulderBandOuter = smoothstep(float(0.16), float(0.42), radialRatio);
      const hillShoulderBandInner = smoothstep(float(0.44), float(0.72), radialRatio);
      const hillShoulderRingMask = mul(
        topCapMask,
        mul(hillShoulderBandOuter, sub(float(1.0), hillShoulderBandInner)),
      );
      const hillCrownCoordA = vec3(
        div(positionWorld.x, float(0.94)),
        add(float(5.36), mul(elevationNode, float(0.42))),
        div(positionWorld.z, float(0.94)),
      );
      const hillCrownCoordB = vec3(
        div(add(positionWorld.x, mul(positionWorld.z, float(0.34))), float(1.18)),
        add(float(2.18), mul(elevationNode, float(0.28))),
        div(sub(positionWorld.z, mul(positionWorld.x, float(0.22))), float(1.04)),
      );
      const hillCrownCoordC = vec3(
        div(sub(positionWorld.x, mul(positionWorld.z, float(0.28))), float(0.86)),
        add(float(7.14), mul(elevationNode, float(0.36))),
        div(add(positionWorld.z, mul(positionWorld.x, float(0.18))), float(1.22)),
      );
      const hillCrownNoiseA = mx_fractal_noise_float(hillCrownCoordA, 3, 2.05, 0.5, 1.0);
      const hillCrownNoiseB = mx_fractal_noise_float(hillCrownCoordB, 3, 2.2, 0.52, 1.0);
      const hillCrownNoiseC = mx_fractal_noise_float(hillCrownCoordC, 3, 2.12, 0.5, 1.0);
      const hillCrownMaskA = smoothstep(float(0.52), float(0.84), hillCrownNoiseA);
      const hillCrownMaskB = smoothstep(float(0.48), float(0.8), hillCrownNoiseB);
      const hillCrownMaskC = smoothstep(float(0.5), float(0.82), hillCrownNoiseC);
      const hillClusterMask = max(
        max(mul(hillCrownMaskA, float(0.9)), mul(hillCrownMaskB, float(0.78))),
        mul(hillCrownMaskC, float(0.72)),
      );
      const hillCrestLeadMask = smoothstep(
        sub(hillCrestAnchor, float(0.18)),
        add(hillCrestAnchor, float(0.02)),
        hillMotifAxis,
      );
      const hillCrestTailMask = smoothstep(
        add(hillCrestAnchor, float(0.08)),
        add(hillCrestAnchor, float(0.3)),
        hillMotifAxis,
      );
      const hillPrimaryCrestMask = mul(
        hillMotifCapMask,
        mul(hillCrestLeadMask, sub(float(1.0), hillCrestTailMask)),
      );
      const hillTerraceAnchor = sub(hillCrestAnchor, float(0.24));
      const hillTerraceLeadMask = smoothstep(
        sub(hillTerraceAnchor, float(0.18)),
        add(hillTerraceAnchor, float(0.02)),
        hillMotifAxis,
      );
      const hillTerraceTailMask = smoothstep(
        add(hillTerraceAnchor, float(0.08)),
        add(hillTerraceAnchor, float(0.28)),
        hillMotifAxis,
      );
      const hillSecondaryTerraceMask = mul(
        hillTerraceEnvelopeMask,
        mul(hillTerraceLeadMask, sub(float(1.0), hillTerraceTailMask)),
      );
      const hillCrestFillMask = mul(
        topCapMask,
        mul(
          smoothstep(float(0.26), float(0.88), hillDriftedCenterFalloff),
          smoothstep(
            sub(hillCrestAnchor, float(0.34)),
            add(hillCrestAnchor, float(0.18)),
            hillMotifAxis,
          ),
        ),
      );
      const hillLeeShoulderLeadMask = smoothstep(
        sub(hillCrestAnchor, float(0.42)),
        sub(hillCrestAnchor, float(0.08)),
        hillMotifAxis,
      );
      const hillLeeShoulderTailMask = smoothstep(
        sub(hillCrestAnchor, float(0.1)),
        add(hillCrestAnchor, float(0.12)),
        hillMotifAxis,
      );
      const hillLeeShoulderMask = mul(
        hillShoulderRingMask,
        mul(hillLeeShoulderLeadMask, sub(float(1.0), hillLeeShoulderTailMask)),
      );
      const mountainBaseLift = mul(mountainScalar, mul(topWallMask, float(0.22)));
      const mountainPeakLift = mul(
        mountainScalar,
        mul(topCapMask, mul(mul(centerFalloff, centerFalloff), float(0.82))),
      );
      const hillShoulderLift = mul(hillOnlyScalar, mul(topWallMask, float(0.12)));
      const hillRingLift = mul(
        hillOnlyScalar,
        add(
          mul(hillShoulderRingMask, float(0.08)),
          mul(hillLeeShoulderMask, float(0.16)),
        ),
      );
      const hillCrownLift = mul(
        hillOnlyScalar,
        add(
          mul(hillCrestFillMask, mix(float(0.66), float(0.9), hillRidgeBiasMask)),
          mul(hillPrimaryCrestMask, float(0.24)),
        ),
      );
      const hillTerraceLift = mul(
        hillOnlyScalar,
        add(
          mul(hillSecondaryTerraceMask, float(0.22)),
          mul(mul(hillClusterMask, hillMotifCapMask), float(0.08)),
        ),
      );
      const hillMicroLift = mul(
        hillOnlyScalar,
        mul(
          topCapMask,
          mul(mul(hillDriftedCenterFalloff, hillClusterMask), float(0.1)),
        ),
      );
      const tileSurfaceLift = add(
        add(mountainBaseLift, mountainPeakLift),
        add(hillShoulderLift, add(hillRingLift, add(hillCrownLift, add(hillTerraceLift, hillMicroLift)))),
      );
      const metadataNoop = mul(add(edgeMaskNode, resourceIdNode), float(0.0));
      const curvatureFactor = float(curvature?.enabled ? curvature.factor : 0);
      const focusX = float(curvature?.focusX ?? 0);
      const focusZ = float(curvature?.focusZ ?? 0);
      const curvatureDx = sub(worldPx, focusX);
      const curvatureDz = sub(worldPz, focusZ);
      const curvatureDrop = mul(
        add(mul(curvatureDx, curvatureDx), mul(curvatureDz, curvatureDz)),
        curvatureFactor,
      );
      const finalPosition = add(
        positionLocal,
        vec3(worldPx, sub(add(tileSurfaceLift, metadataNoop), curvatureDrop), worldPz),
      );
      const normalDebugColor = mul(add(normalWorld, vec3(1.0)), float(0.5));
      const positionDebugColor = mul(add(positionWorld, vec3(4.0)), float(0.125));
      const lumaWeights = vec3(float(0.299), float(0.587), float(0.114));
      const topSurfaceBlend = smoothstep(float(0.72), float(0.97), normalWorld.y);
      const isPlains = equal(typeIdNode, float(1.0)) as any;
      const isGrassland = equal(typeIdNode, float(2.0)) as any;
      const isTundra = equal(typeIdNode, float(3.0)) as any;
      const isDesert = equal(typeIdNode, float(4.0)) as any;
      const isOcean = equal(typeIdNode, float(5.0)) as any;
      const isSnow = equal(typeIdNode, float(6.0)) as any;
      const isCoast = equal(typeIdNode, float(7.0)) as any;
      const isLake = equal(typeIdNode, float(8.0)) as any;
      const isMarsh = equal(featureTypeNode, float(4.0)) as any;
      const isVisibleTile = equal(visibilityNode, float(2.0)) as any;
      const parchmentTint = vec3(float(0.843), float(0.769), float(0.627));
      const parchmentFallbackColor = vec3(float(0.788), float(0.694), float(0.545));
      const oceanHighlightColor = vec3(float(0.659), float(0.863), float(0.910));
      const dirtPatchTint = vec3(float(0.64), float(0.54), float(0.29));
      const marshTint = vec3(float(0.37), float(0.4), float(0.25));
      const duneTint = vec3(float(0.71), float(0.55), float(0.28));
      const floodplainSiltTint = vec3(float(0.71), float(0.62), float(0.38));
      const floodplainWetTint = vec3(float(0.47), float(0.45), float(0.26));

      const parchmentUV = div(positionWorld.xz, float(20.0));
      const cloudUV = div(positionWorld.xz, float(14.0));

      const parchmentColorNode = parchmentTexture
        ? mix(
          vec3(texture(parchmentTexture, parchmentUV) as any),
          parchmentTint,
          float(0.22),
        )
        : parchmentFallbackColor;

      const cloudNoiseNode = cloudMaskTexture
        ? mix(
          texture(cloudMaskTexture, cloudUV).r,
          texture(cloudMaskTexture, add(mul(cloudUV, float(1.73)), vec2(float(0.23), float(0.61)))).r,
          float(0.42),
        )
        : float(0.62);

      const biomeMacroCoord = vec3(
        div(positionWorld.x, float(6.2)),
        add(float(0.27), mul(elevationNode, float(0.82))),
        div(positionWorld.z, float(6.2)),
      );
      const biomeDetailCoord = vec3(
        div(positionWorld.x, float(2.2)),
        add(float(1.14), mul(elevationNode, float(1.55))),
        div(positionWorld.z, float(2.2)),
      );
      const duneCoord = vec3(
        div(positionWorld.x, float(9.0)),
        add(float(2.08), mul(elevationNode, float(0.36))),
        div(positionWorld.z, float(5.1)),
      );
      const marshCoord = vec3(
        div(positionWorld.x, float(3.1)),
        add(float(4.22), mul(elevationNode, float(0.92))),
        div(positionWorld.z, float(3.1)),
      );
      const floodplainCoord = vec3(
        div(positionWorld.x, float(4.7)),
        add(float(3.18), mul(elevationNode, float(0.44))),
        div(positionWorld.z, float(2.6)),
      );
      const floodplainRibbonCoord = vec3(
        div(positionWorld.x, float(1.9)),
        add(float(1.36), mul(elevationNode, float(0.28))),
        div(positionWorld.z, float(5.6)),
      );
      const hillMottleCoord = vec3(
        div(positionWorld.x, float(1.45)),
        add(float(6.48), mul(elevationNode, float(1.24))),
        div(positionWorld.z, float(1.45)),
      );
      const staticWaterCoord = vec3(
        div(positionWorld.x, float(5.2)),
        add(float(0.41), mul(elevationNode, float(0.18))),
        div(positionWorld.z, float(5.2)),
      );
      const animatedWaterCoord = vec3(
        add(div(positionWorld.x, float(5.2)), mul(time, float(0.05))),
        add(mul(time, float(0.12)), float(0.41)),
        add(div(positionWorld.z, float(5.2)), mul(time, float(-0.036))),
      );
      const staticWaterRippleCoord = vec3(
        div(positionWorld.x, float(2.05)),
        float(1.73),
        div(positionWorld.z, float(2.05)),
      );
      const animatedWaterRippleCoord = vec3(
        add(div(positionWorld.x, float(2.05)), mul(time, float(0.14))),
        add(mul(time, float(0.18)), float(1.73)),
        add(div(positionWorld.z, float(2.05)), mul(time, float(-0.11))),
      );

      const macroNoise = mx_fractal_noise_float(biomeMacroCoord, 4, 2.05, 0.54, 1.0);
      const detailNoise = mx_fractal_noise_float(biomeDetailCoord, 5, 2.4, 0.5, 1.0);
      const duneNoise = mx_fractal_noise_float(duneCoord, 4, 2.2, 0.5, 1.0);
      const marshNoise = mx_fractal_noise_float(marshCoord, 4, 2.1, 0.56, 1.0);
      const floodplainNoise = mx_fractal_noise_float(floodplainCoord, 5, 2.25, 0.52, 1.0);
      const floodplainRibbonNoise = mx_noise_float(floodplainRibbonCoord, float(1.0), float(0.0));
      const hillMottleNoise = mx_fractal_noise_float(hillMottleCoord, 4, 2.28, 0.52, 1.0);
      const staticWaterNoise = mx_fractal_noise_float(staticWaterCoord, 4, 2.0, 0.55, 1.0);
      const animatedWaterNoise = mx_fractal_noise_float(animatedWaterCoord, 4, 2.0, 0.55, 1.0);
      const staticWaterRipple = mx_noise_float(staticWaterRippleCoord, float(1.0), float(0.0));
      const animatedWaterRipple = mx_noise_float(animatedWaterRippleCoord, float(1.0), float(0.0));
      // Hill motif and lighting masks
      const hillShadeAxis = add(
        div(positionLocal.x, float(HexConstants.SIZE)),
        mul(div(positionLocal.z, float(HexConstants.SIZE)), float(0.72)),
      );
      const hillHighlightMask = smoothstep(float(-0.18), float(0.26), hillShadeAxis);
      const hillShadowMask = smoothstep(float(0.26), float(0.88), hillClusterMask);
      const hillMotifLight = smoothstep(float(0.1), float(0.72), hillShadeAxis);

      const plainsColor = color(terrainPalette.terrain.plains);
      const grasslandColor = color(terrainPalette.terrain.grassland);
      const tundraColor = color(terrainPalette.terrain.tundra);
      const desertColor = color(terrainPalette.terrain.desert);
      const coastColor = color(terrainPalette.terrain.coast);
      const oceanColor = color(terrainPalette.terrain.ocean);
      const lakeColor = color(terrainPalette.terrain.lake);
      const snowColor = color(terrainPalette.terrain.snow);

      const resolveSurfaceColors = (
        terrainTypeNode: unknown,
        baseColorNode: unknown,
        surfaceFeatureTypeNode: unknown = featureTypeNode,
      ) => {
        const baseColorVec = vec3(baseColorNode as any);
        const baseLuma = dot(baseColorVec, lumaWeights);
        const brightnessMask = mix(float(0.78), float(1.08), baseLuma);
        const isPlainsNode = equal(terrainTypeNode as any, float(1.0)) as any;
        const isGrasslandNode = equal(terrainTypeNode as any, float(2.0)) as any;
        const isTundraNode = equal(terrainTypeNode as any, float(3.0)) as any;
        const isDesertNode = equal(terrainTypeNode as any, float(4.0)) as any;
        const isOceanNode = equal(terrainTypeNode as any, float(5.0)) as any;
        const isSnowNode = equal(terrainTypeNode as any, float(6.0)) as any;
        const isCoastNode = equal(terrainTypeNode as any, float(7.0)) as any;
        const isLakeNode = equal(terrainTypeNode as any, float(8.0)) as any;
        const isMarshNode = equal(surfaceFeatureTypeNode as any, float(4.0)) as any;
        const isFloodplainsNode = equal(surfaceFeatureTypeNode as any, float(8.0)) as any;

        const plainsBase = mul(vec3(plainsColor as any), brightnessMask);
        const grasslandBase = mul(vec3(grasslandColor as any), brightnessMask);
        const tundraBase = mul(vec3(tundraColor as any), brightnessMask);
        const desertBase = mul(vec3(desertColor as any), brightnessMask);
        const snowBase = mul(vec3(snowColor as any), mix(float(0.92), float(1.05), baseLuma));

        const plainsSurfaceColor = mix(
          mul(plainsBase, mix(float(0.9), float(1.07), macroNoise)),
          mix(plainsBase, dirtPatchTint, float(0.18)),
          smoothstep(float(0.38), float(0.74), detailNoise),
        );
        const grasslandSurfaceColor = mix(
          mul(grasslandBase, mix(float(0.86), float(1.12), macroNoise)),
          mix(grasslandBase, dirtPatchTint, float(0.2)),
          smoothstep(float(0.32), float(0.68), detailNoise),
        );
        const tundraSurfaceColor = mul(tundraBase, mix(float(0.92), float(1.06), macroNoise));
        const desertSurfaceColor = mix(
          mix(desertBase, duneTint, float(0.28)),
          mul(desertBase, mix(float(0.88), float(1.14), duneNoise)),
          smoothstep(float(0.28), float(0.82), duneNoise),
        );
        const snowSurfaceColor = mul(snowBase, mix(float(0.95), float(1.04), macroNoise));

        const landBaseColor = select(isPlainsNode, plainsBase,
          select(isGrasslandNode, grasslandBase,
          select(isDesertNode, desertBase,
          select(isTundraNode, tundraBase,
          select(isSnowNode, snowBase, plainsBase)))));

        const landSurfaceColor = select(isPlainsNode, plainsSurfaceColor,
          select(isGrasslandNode, grasslandSurfaceColor,
          select(isDesertNode, desertSurfaceColor,
          select(isTundraNode, tundraSurfaceColor,
          select(isSnowNode, snowSurfaceColor, plainsSurfaceColor)))));

        const marshSurfaceColor = mix(
          mul(landSurfaceColor, mix(float(0.6), float(0.84), marshNoise)),
          marshTint,
          smoothstep(float(0.24), float(0.72), marshNoise),
        );
        const floodplainSurfaceColor = mix(
          mix(landSurfaceColor, floodplainSiltTint, float(0.42)),
          mix(floodplainWetTint, floodplainSiltTint, smoothstep(float(0.28), float(0.82), floodplainRibbonNoise)),
          smoothstep(float(0.22), float(0.74), floodplainNoise),
        );
        const hillShadeScalar = mul(
          mix(float(0.92), float(1.06), hillHighlightMask),
          mix(float(0.96), float(1.08), hillShadowMask),
        );
        // Hill surface palette
        const hillContrastScale = select(
          isSnowNode,
          float(0.66),
          select(
            isTundraNode,
            float(0.78),
            select(isDesertNode, float(0.9), float(1.0)),
          ),
        );
        const hillHighlightScale = select(
          isSnowNode,
          float(0.72),
          select(
            isTundraNode,
            float(0.82),
            select(isDesertNode, float(0.92), float(0.98)),
          ),
        );
        const hillBaseTone = mix(landSurfaceColor, landBaseColor, float(0.56));
        const hillTintedBase = select(
          isSnowNode,
          mul(hillBaseTone, vec3(float(0.96), float(0.98), float(1.0))),
          select(
            isTundraNode,
            mul(hillBaseTone, vec3(float(0.92), float(0.97), float(0.99))),
            select(
              isDesertNode,
              mul(hillBaseTone, vec3(float(1.02), float(0.97), float(0.86))),
              mul(hillBaseTone, vec3(float(0.95), float(0.99), float(0.9))),
            ),
          ),
        );
        const hillMottleMask = smoothstep(float(0.28), float(0.74), hillMottleNoise);
        const hillWornPatchMask = mul(
          topCapMask,
          mul(
            smoothstep(float(0.46), float(0.88), hillDriftedCenterFalloff),
            mul(
              smoothstep(float(0.42), float(0.78), detailNoise),
              smoothstep(
                sub(hillCrestAnchor, float(0.02)),
                add(hillCrestAnchor, float(0.22)),
                hillMotifAxis,
              ),
            ),
          ),
        );
        const hillPrimaryCrestTint = select(
          isSnowNode,
          mul(hillTintedBase, vec3(float(0.86), float(0.9), float(0.96))),
          select(
            isTundraNode,
            mul(hillTintedBase, vec3(float(0.82), float(0.89), float(0.96))),
            select(
              isDesertNode,
              mul(hillTintedBase, vec3(float(0.96), float(0.84), float(0.62))),
              mul(hillTintedBase, vec3(float(0.8), float(0.82), float(0.6))),
            ),
          ),
        );
        const hillSecondaryTerraceTint = select(
          isSnowNode,
          mul(hillTintedBase, vec3(float(0.92), float(0.95), float(1.0))),
          select(
            isTundraNode,
            mul(hillTintedBase, vec3(float(0.88), float(0.94), float(0.99))),
            select(
              isDesertNode,
              mul(hillTintedBase, vec3(float(1.02), float(0.92), float(0.72))),
              mul(hillTintedBase, vec3(float(0.9), float(0.92), float(0.72))),
            ),
          ),
        );
        const hillLeeShoulderTint = select(
          isSnowNode,
          mul(hillTintedBase, vec3(float(0.9), float(0.93), float(0.98))),
          select(
            isTundraNode,
            mul(hillTintedBase, vec3(float(0.82), float(0.88), float(0.95))),
            select(
              isDesertNode,
              mul(hillTintedBase, vec3(float(0.9), float(0.8), float(0.62))),
              mul(hillTintedBase, vec3(float(0.78), float(0.8), float(0.62))),
            ),
          ),
        );
        const hillWornPatchTint = select(
          isSnowNode,
          mul(hillTintedBase, vec3(float(1.03), float(1.04), float(1.05))),
          select(
            isTundraNode,
            mul(hillTintedBase, vec3(float(1.06), float(1.06), float(1.02))),
            select(
              isDesertNode,
              mul(hillTintedBase, vec3(float(1.12), float(1.02), float(0.86))),
              mul(hillTintedBase, vec3(float(1.08), float(1.06), float(0.94))),
            ),
          ),
        );
        const hillMottleTint = mix(
          mul(hillTintedBase, vec3(float(0.95), float(0.96), float(0.92))),
          mul(hillTintedBase, vec3(float(1.02), float(1.01), float(0.97))),
          hillMottleMask,
        );
        const hillPrimaryCrestBlend = mul(
          hillPrimaryCrestMask,
          mul(mix(float(0.72), float(1.0), hillMottleMask), hillContrastScale),
        );
        const hillSecondaryTerraceBlend = mul(
          hillSecondaryTerraceMask,
          mul(mix(float(0.6), float(0.9), hillMottleMask), hillContrastScale),
        );
        const hillLeeShoulderBlend = mul(
          hillLeeShoulderMask,
          mul(mix(float(0.34), float(0.46), hillShadowMask), hillContrastScale),
        );
        const hillTerracedSurfaceColor = mix(
          mix(
            mix(hillTintedBase, hillLeeShoulderTint, hillLeeShoulderBlend),
            hillSecondaryTerraceTint,
            hillSecondaryTerraceBlend,
          ),
          hillPrimaryCrestTint,
          hillPrimaryCrestBlend,
        );
        const hillTexturedSurfaceColor = mix(
          hillTerracedSurfaceColor,
          hillMottleTint,
          mul(hillMotifCapMask, float(0.14)),
        );
        const hillHighlightedSurfaceColor = mix(
          hillTexturedSurfaceColor,
          hillWornPatchTint,
          mul(hillWornPatchMask, mul(mix(float(0.34), float(0.52), hillMotifLight), hillHighlightScale)),
        );
        const styledHillSurfaceColor = mix(
          hillHighlightedSurfaceColor,
          mul(hillTintedBase, hillShadeScalar),
          mul(topSurfaceBlend, float(0.46)),
        );
        const hillAwareLandSurfaceColor = mix(
          landSurfaceColor,
          styledHillSurfaceColor,
          hillSurfaceMask,
        );

        const staticWaterSurfaceColor = mix(
          mul(vec3(oceanColor as any), mix(float(0.82), float(1.05), staticWaterNoise)),
          oceanHighlightColor,
          mul(smoothstep(float(0.44), float(0.82), staticWaterRipple), float(0.2)),
        );
        const staticCoastSurfaceColor = mix(
          mul(vec3(coastColor as any), mix(float(0.88), float(1.08), staticWaterNoise)),
          vec3(float(0.86), float(0.95), float(1.0)),
          mul(smoothstep(float(0.42), float(0.84), staticWaterRipple), float(0.24)),
        );
        const staticLakeSurfaceColor = mix(
          mul(vec3(lakeColor as any), mix(float(0.9), float(1.04), staticWaterNoise)),
          vec3(float(0.82), float(1.0), float(0.97)),
          mul(smoothstep(float(0.46), float(0.86), staticWaterRipple), float(0.18)),
        );
        const animatedWaterSurfaceColor = mix(
          mul(vec3(oceanColor as any), mix(float(0.78), float(1.12), animatedWaterNoise)),
          oceanHighlightColor,
          mul(smoothstep(float(0.36), float(0.88), animatedWaterRipple), float(0.34)),
        );
        const animatedCoastSurfaceColor = mix(
          mul(vec3(coastColor as any), mix(float(0.84), float(1.12), animatedWaterNoise)),
          vec3(float(0.9), float(0.98), float(1.0)),
          mul(smoothstep(float(0.32), float(0.86), animatedWaterRipple), float(0.28)),
        );
        const animatedLakeSurfaceColor = mix(
          mul(vec3(lakeColor as any), mix(float(0.88), float(1.08), animatedWaterNoise)),
          vec3(float(0.86), float(1.0), float(0.98)),
          mul(smoothstep(float(0.38), float(0.9), animatedWaterRipple), float(0.22)),
        );

        const styledLandColor = mix(
          baseColorVec,
          select(
            isMarshNode,
            marshSurfaceColor,
            select(
              isFloodplainsNode,
              floodplainSurfaceColor,
              hillAwareLandSurfaceColor,
            ),
          ),
          topSurfaceBlend,
        );

        return {
          fogReferenceColorNode: select(
            isOceanNode,
            staticWaterSurfaceColor,
            select(
              isCoastNode,
              staticCoastSurfaceColor,
              select(isLakeNode, staticLakeSurfaceColor, styledLandColor),
            ),
          ),
          visibleColorNode: select(
            isOceanNode,
            animatedWaterSurfaceColor,
            select(
              isCoastNode,
              animatedCoastSurfaceColor,
              select(isLakeNode, animatedLakeSurfaceColor, styledLandColor),
            ),
          ),
        };
      };

      const applyVisibilityToColor = (
        visibleColorNode: unknown,
        fogReferenceColorNode: unknown = visibleColorNode,
      ) => {
        const fogColorVec = vec3(fogReferenceColorNode as any);
        const visibleColorVec = vec3(visibleColorNode as any);
        const grayscaleValue = dot(fogColorVec, lumaWeights);
        const foggedColor = mul(
          mix(vec3(grayscaleValue), vec3(float(0.6), float(0.4), float(0.2)), float(0.72)),
          float(0.72),
        );
        const fogThreshold = mix(float(0.58), float(1.02), cloudNoiseNode);
        const parchmentToFogBlend = smoothstep(
          sub(fogThreshold, float(0.12)),
          add(fogThreshold, float(0.12)),
          visibilityNode,
        );
        const parchmentToFogColor = mix(parchmentColorNode, foggedColor, parchmentToFogBlend);
        const visibleBlend = smoothstep(float(1.15), float(1.85), visibilityNode);

        return mix(parchmentToFogColor, visibleColorVec, visibleBlend);
      };

      const visibleWaterRoughness = mix(float(0.06), float(0.16), animatedWaterRipple);
      const fogWaterRoughness = mix(float(0.08), float(0.18), staticWaterRipple);
      const waterRoughnessNode = select(isVisibleTile, visibleWaterRoughness, fogWaterRoughness);
      const landRoughnessNode = select(isSnow, float(0.62),
        select(isTundra, float(0.72),
        select(isDesert, float(0.78),
        select(isGrassland, float(0.82),
        select(isPlains, float(0.86), float(0.88))))));
      const marshRoughnessNode = mix(float(0.34), float(0.52), marshNoise);
      const floodplainRoughnessNode = mix(float(0.48), float(0.66), floodplainNoise);
      const hillRoughnessNode = mix(float(0.72), float(0.84), hillClusterMask);
      const featureAwareLandRoughnessNode = select(
        isMarsh,
        marshRoughnessNode,
        select(equal(featureTypeNode, float(8.0)), floodplainRoughnessNode, landRoughnessNode),
      );
      const roughnessNode = select(
        isOcean,
        waterRoughnessNode,
        mix(featureAwareLandRoughnessNode, hillRoughnessNode, hillSurfaceMask),
      ) as any;

      const visibleWaterMetalness = mix(float(0.68), float(0.84), animatedWaterNoise);
      const fogWaterMetalness = mix(float(0.62), float(0.78), staticWaterNoise);
      const waterMetalnessNode = select(isVisibleTile, visibleWaterMetalness, fogWaterMetalness);
      const metalnessNode = select(
        isOcean,
        waterMetalnessNode,
        select(
          isMarsh,
          float(0.08),
          select(equal(featureTypeNode, float(8.0)), float(0.04), float(0.02)),
        ),
      ) as any;

      // ── Splat path: biome-aware textures blended with cartographic visibility ─
      if (terrainTextures) {
        const { material: mat, uniforms } = createSplatMaterial({
          terrainTextures,
          terrainTypeNode: typeIdNode,
          elevationNode,
        });
        const surfaceColors = resolveSurfaceColors(typeIdNode, vec3(mat.colorNode as any));
        const resolvedColorNode = debugView === 'normalWorld'
          ? normalDebugColor
          : debugView === 'positionWorld'
            ? positionDebugColor
            : surfaceColors.visibleColorNode;
        const fogReferenceNode = debugView === 'terrain'
          ? surfaceColors.fogReferenceColorNode
          : resolvedColorNode;

        const splatVisibleColor = applyVisibilityToColor(resolvedColorNode, fogReferenceNode);
        const splatOverlayData = storage(overlayAttr, 'vec4', count).element(instanceIndex);
        const splatOverlayAlpha = mul(splatOverlayData.w, topSurfaceBlend);
        const splatColorWithOverlay = mix(vec3(splatVisibleColor as any), splatOverlayData.xyz, splatOverlayAlpha);

        mat.flatShading = false;
        mat.wireframe = showGrid;
        mat.positionNode = finalPosition;
        mat.colorNode = splatColorWithOverlay as any;
        mat.roughnessNode = roughnessNode;
        mat.metalnessNode = metalnessNode;
        mat.aoNode = float(1.0) as any;
        if (onSplatReady) onSplatReady(uniforms);
        return mat;
      }

      // ── Palette fallback: per-biome solid colours ─────────────────────────
      const fallbackPlainsColor = color(terrainPalette.terrain.plains);
      const fallbackGrasslandColor = color(terrainPalette.terrain.grassland);
      const fallbackTundraColor = color(terrainPalette.terrain.tundra);
      const fallbackDesertColor = color(terrainPalette.terrain.desert);
      const fallbackCoastColor = color(terrainPalette.terrain.coast);
      const fallbackOceanColor = color(terrainPalette.terrain.ocean);
      const fallbackLakeColor = color(terrainPalette.terrain.lake);
      const fallbackSnowColor = color(terrainPalette.terrain.snow);

      const biomeColor = select(equal(typeIdNode, float(1.0)), fallbackPlainsColor,
        select(equal(typeIdNode, float(2.0)), fallbackGrasslandColor,
        select(equal(typeIdNode, float(3.0)), fallbackTundraColor,
        select(equal(typeIdNode, float(4.0)), fallbackDesertColor,
        select(equal(typeIdNode, float(5.0)), fallbackOceanColor,
        select(equal(typeIdNode, float(6.0)), fallbackSnowColor,
        select(equal(typeIdNode, float(7.0)), fallbackCoastColor,
        select(equal(typeIdNode, float(8.0)), fallbackLakeColor, fallbackOceanColor))))))));

      const fallbackRoughnessNode = select(isOcean, float(0.2),
        select(isCoast, float(0.28),
        select(isLake, float(0.36),
        select(isSnow, float(0.62),
        select(isTundra, float(0.72), float(0.9)))))) as any;
      const fallbackMetalnessNode = select(isOcean, float(0.35),
        select(isCoast, float(0.28),
        select(isLake, float(0.14), float(0.02)))) as any;

      const cliffColor = mix(
        color(terrainPalette.cliffShadow),
        color(terrainPalette.cliffBase),
        smoothstep(float(-0.05), float(0.72), normalWorld.y),
      );
      const terrainColor = mix(cliffColor, vec3(biomeColor as any), topSurfaceBlend);
      const surfaceColors = resolveSurfaceColors(typeIdNode, terrainColor, featureTypeNode);
      const resolvedColorNode = debugView === 'normalWorld'
        ? normalDebugColor
        : debugView === 'positionWorld'
          ? positionDebugColor
          : surfaceColors.visibleColorNode;
      const fogReferenceNode = debugView === 'terrain'
        ? surfaceColors.fogReferenceColorNode
        : resolvedColorNode;
      const visibleColorNode = applyVisibilityToColor(resolvedColorNode, fogReferenceNode);

      const overlayData = storage(overlayAttr, 'vec4', count).element(instanceIndex);
      const overlayAlpha = mul(overlayData.w, topSurfaceBlend);
      const colorWithOverlay = mix(vec3(visibleColorNode as any), overlayData.xyz, overlayAlpha);

      const mat = new THREE.MeshStandardNodeMaterial();
      mat.flatShading = false;
      mat.wireframe = showGrid;
      mat.positionNode = finalPosition;
      mat.colorNode = colorWithOverlay as any;
      mat.roughnessNode = fallbackRoughnessNode;
      mat.metalnessNode = fallbackMetalnessNode;
      mat.aoNode = float(1.0);

      return mat;
    } catch (e: any) {
      console.error('MATERIAL NODE CRASH:', e);
      document.body.innerHTML = `<h1 style="color:red;z-index:9999;position:absolute;">${e.message}<br/>${e.stack}</h1>`;
      return new THREE.MeshBasicMaterial({ color: 'red' });
    }
  }, [
    bufferAttr,
    overlayAttr,
    cloudMaskTexture,
    count,
    debugView,
    onSplatReady,
    parchmentTexture,
    showGrid,
    worldOffset.x,
    worldOffset.z,
    curvature?.enabled,
    curvature?.factor,
    curvature?.focusX,
    curvature?.focusZ,
    terrainPalette,
    terrainTextures,
  ]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, materialNode, count]}
      frustumCulled={false}
      receiveShadow
      userData={{ groundPicker: true }}
    >
      {/* Explicit flat-top hex prism to match the shared axial layout math. */}
      <cylinderGeometry
        args={[
          HexConstants.SIZE,
          HexConstants.SIZE,
          0.5,
          HEX_GEOMETRY_RADIAL_SEGMENTS,
          1,
          false,
          HEX_GEOMETRY_THETA_START,
        ]}
        userData={{ hexLayout: HEX_LAYOUT }}
      />
    </instancedMesh>
  );
}
