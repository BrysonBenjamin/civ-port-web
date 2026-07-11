import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import {
  storage,
  instanceIndex,
  color,
  cross,
  dFdx,
  dFdy,
  dot,
  mix,
  normalize,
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
  HEX_LAYOUT,
  TILE_BUFFER_STRIDE,
} from '@civ/math';
import { HexConstants } from './constants';
import {
  createSplatMaterial,
  type SplatUniforms,
  type TerrainTextureSet,
} from './renderer/materials/SplatMaterial';
import type { EngineRenderProfile, TileGridDebugView } from './environments/shared/types';
import { getEngineRenderProfileConfig } from './environments/shared/renderProfiles';
import { LOW_POLY_FACETS_THEME } from './environments/shared/lowPolyTheme';
import {
  FAST_TERRAIN_RELIEF_PROFILES,
  HILL_ELEVATION_MIN,
  MOUNTAIN_ELEVATION_MIN,
} from './terrain/reliefProfiles';
import { getTileHexPrismGeometry } from './terrain/hexPrismGeometry';
import { getReliefAtlasTexture } from './terrain/reliefAtlasTexture';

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
  receiveShadow?: boolean;
  renderProfile?: EngineRenderProfile;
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
  receiveShadow = true,
  renderProfile = 'default',
  onSplatReady,
}: TileGridProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  // Memoized to stable node references so they can be listed in the material
  // useMemo deps without rebuilding the material graph every render (the
  // underlying constants never change at runtime).
  const hillElevationThreshold = useMemo(() => float(HILL_ELEVATION_MIN), []);
  const mountainElevationThreshold = useMemo(() => float(MOUNTAIN_ELEVATION_MIN), []);
  const renderProfileConfig = getEngineRenderProfileConfig(renderProfile);
  const isGameDemoProfile = renderProfileConfig.materialStrategy === 'gameDemo';
  const isBakedAtlasProfile = renderProfileConfig.materialStrategy === 'reliefBakedAtlas';
  const isSplatLiteProfile = renderProfileConfig.materialStrategy === 'reliefSplatLite';
  const isMeshStampsProfile = renderProfileConfig.materialStrategy === 'reliefMeshStamps';
  const isImpostorRampProfile = renderProfileConfig.materialStrategy === 'reliefImpostorRamp';
  const isLowPolyFacetsProfile = renderProfileConfig.materialStrategy === 'lowPolyFacets';
  const isLowPolyTokensProfile = renderProfileConfig.materialStrategy === 'lowPolyTokens';
  const isLowPolyProfile = isLowPolyFacetsProfile || isLowPolyTokensProfile;
  const isFastTerrainProfile = renderProfileConfig.materialStrategy !== 'defaultRich';
  const reliefAtlasTexture = useMemo(() => getReliefAtlasTexture(), []);

  const bufferAttr = useMemo(() => {
    return new THREE.StorageInstancedBufferAttribute(mapBuffer, 4);
  }, [mapBuffer]);

  // Allocate a zeroed array sized to `count`; the useLayoutEffect below is the
  // single source of truth that syncs `overlayBuffer` into it before paint.
  // Reading overlayBuffer here too would force a realloc of the array + GPU
  // attribute on every overlay update, so it is intentionally left out.
  const overlayArray = useMemo(() => new Float32Array(count * 4), [count]);
  const overlayAttr = useMemo(
    () => new THREE.StorageInstancedBufferAttribute(overlayArray, 4),
    [overlayArray],
  );

  useLayoutEffect(() => {
    if (overlayBuffer instanceof Float32Array && overlayBuffer.length === overlayArray.length) {
      overlayArray.set(overlayBuffer);
    } else {
      overlayArray.fill(0);
    }

    overlayAttr.needsUpdate = true;
  }, [overlayArray, overlayAttr, overlayBuffer]);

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
      const oceanHighlightColor = vec3(float(0.659), float(0.863), float(0.910));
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
      const staticWaterNoise = mx_fractal_noise_float(staticWaterCoord, 4, 2.0, 0.55, 1.0);
      const animatedWaterNoise = mx_fractal_noise_float(animatedWaterCoord, 4, 2.0, 0.55, 1.0);
      const staticWaterRipple = mx_noise_float(staticWaterRippleCoord, float(1.0), float(0.0));
      const animatedWaterRipple = mx_noise_float(animatedWaterRippleCoord, float(1.0), float(0.0));

      if (isFastTerrainProfile) {
        const hillDomeMask = smoothstep(float(0.12), float(0.92), centerFalloff);
        const mountainPeakMask = mul(centerFalloff, centerFalloff);
        const localXUnit = div(positionLocal.x, radius);
        const localZUnit = div(positionLocal.z, radius);
        const ridgeAxisA = add(localXUnit, mul(localZUnit, float(0.58)));
        const ridgeAxisB = sub(localXUnit, mul(localZUnit, float(0.74)));
        const ridgeMaskA = max(float(0.0), sub(float(1.0), mul(ridgeAxisA, ridgeAxisA)));
        const ridgeMaskB = max(float(0.0), sub(float(1.0), mul(ridgeAxisB, ridgeAxisB)));
        const reliefRidgeMask = max(mul(ridgeMaskA, float(0.82)), mul(ridgeMaskB, float(0.7)));
        const gameDemoHillMask = smoothstep(
          float(FAST_TERRAIN_RELIEF_PROFILES.gameDemo.hillMaskStart),
          float(FAST_TERRAIN_RELIEF_PROFILES.gameDemo.hillMaskEnd),
          mix(
            hillDomeMask,
            reliefRidgeMask,
            float(FAST_TERRAIN_RELIEF_PROFILES.gameDemo.hillRidgeBlend),
          ),
        );
        const gameDemoMountainMask = max(
          mul(
            mountainPeakMask,
            smoothstep(
              float(FAST_TERRAIN_RELIEF_PROFILES.gameDemo.mountainMaskStart),
              float(FAST_TERRAIN_RELIEF_PROFILES.gameDemo.mountainMaskEnd),
              centerFalloff,
            ),
          ),
          mul(
            reliefRidgeMask,
            mul(centerFalloff, float(FAST_TERRAIN_RELIEF_PROFILES.gameDemo.mountainRidgeScale)),
          ),
        );
        const reliefAtlasUv = add(
          mul(div(positionLocal.xz, radius), float(0.5)),
          vec2(float(0.5), float(0.5)),
        );
        const reliefAtlasSample = texture(reliefAtlasTexture, reliefAtlasUv);
        const bakedAtlasHillMask = smoothstep(
          float(FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.hillMaskStart),
          float(FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.hillMaskEnd),
          reliefAtlasSample.r,
        );
        const bakedAtlasMountainMask = smoothstep(
          float(FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.mountainMaskStart),
          float(FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.mountainMaskEnd),
          reliefAtlasSample.g,
        );
        const splatLiteHillMask = smoothstep(
          float(FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.hillMaskStart),
          float(FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.hillMaskEnd),
          mix(
            hillDomeMask,
            reliefRidgeMask,
            float(FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.hillRidgeBlend),
          ),
        );
        const splatLiteMountainMask = max(
          mul(mountainPeakMask, float(FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.mountainPeakScale)),
          mul(reliefRidgeMask, mul(centerFalloff, float(FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.mountainRidgeScale))),
        );
        const lowPolyFacetHillMask = smoothstep(
          float(FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.hillMaskStart),
          float(FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.hillMaskEnd),
          centerFalloff,
        );
        const lowPolyFacetMountainMask = smoothstep(
          float(FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.mountainMaskStart),
          float(FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.mountainMaskEnd),
          centerFalloff,
        );
        const resolvedHillMask = isBakedAtlasProfile
          ? bakedAtlasHillMask
          : isSplatLiteProfile
            ? splatLiteHillMask
            : isGameDemoProfile
              ? gameDemoHillMask
              : isLowPolyFacetsProfile
                ? lowPolyFacetHillMask
                : hillDomeMask;
        const resolvedMountainPeakMask = isBakedAtlasProfile
          ? bakedAtlasMountainMask
          : isSplatLiteProfile
            ? splatLiteMountainMask
            : isGameDemoProfile
              ? gameDemoMountainMask
              : isLowPolyFacetsProfile
                ? lowPolyFacetMountainMask
                : mountainPeakMask;
        const hillWallScale = isLowPolyTokensProfile
          ? 0
          : isMeshStampsProfile
            ? FAST_TERRAIN_RELIEF_PROFILES.reliefMeshStamps.hillWallScale
            : isLowPolyFacetsProfile
              ? FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.hillWallScale
              : isBakedAtlasProfile
                ? FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.hillWallScale
                : isSplatLiteProfile
                  ? FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.hillWallScale
                  : isImpostorRampProfile
                    ? FAST_TERRAIN_RELIEF_PROFILES.reliefImpostorRamp.hillWallScale
                    : isGameDemoProfile
                      ? FAST_TERRAIN_RELIEF_PROFILES.gameDemo.hillWallScale
                      : FAST_TERRAIN_RELIEF_PROFILES.defaultRich.hillWallScale;
        const hillCapScale = isLowPolyTokensProfile
          ? 0
          : isMeshStampsProfile
            ? FAST_TERRAIN_RELIEF_PROFILES.reliefMeshStamps.hillCapScale
            : isLowPolyFacetsProfile
              ? FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.hillCapScale
              : isBakedAtlasProfile
                ? FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.hillCapScale
                : isSplatLiteProfile
                  ? FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.hillCapScale
                  : isImpostorRampProfile
                    ? FAST_TERRAIN_RELIEF_PROFILES.reliefImpostorRamp.hillCapScale
                    : isGameDemoProfile
                      ? FAST_TERRAIN_RELIEF_PROFILES.gameDemo.hillCapScale
                      : FAST_TERRAIN_RELIEF_PROFILES.defaultRich.hillCapScale;
        const mountainWallScale = isLowPolyTokensProfile
          ? 0
          : isMeshStampsProfile
            ? FAST_TERRAIN_RELIEF_PROFILES.reliefMeshStamps.mountainWallScale
            : isLowPolyFacetsProfile
              ? FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.mountainWallScale
              : isBakedAtlasProfile
                ? FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.mountainWallScale
                : isSplatLiteProfile
                  ? FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.mountainWallScale
                  : isImpostorRampProfile
                    ? FAST_TERRAIN_RELIEF_PROFILES.reliefImpostorRamp.mountainWallScale
                    : isGameDemoProfile
                      ? FAST_TERRAIN_RELIEF_PROFILES.gameDemo.mountainWallScale
                      : FAST_TERRAIN_RELIEF_PROFILES.defaultRich.mountainWallScale;
        const mountainCapScale = isLowPolyTokensProfile
          ? 0
          : isMeshStampsProfile
            ? FAST_TERRAIN_RELIEF_PROFILES.reliefMeshStamps.mountainCapScale
            : isLowPolyFacetsProfile
              ? FAST_TERRAIN_RELIEF_PROFILES.lowPolyFacets.mountainCapScale
              : isBakedAtlasProfile
                ? FAST_TERRAIN_RELIEF_PROFILES.reliefBakedAtlas.mountainCapScale
                : isSplatLiteProfile
                  ? FAST_TERRAIN_RELIEF_PROFILES.reliefSplatLite.mountainCapScale
                  : isImpostorRampProfile
                    ? FAST_TERRAIN_RELIEF_PROFILES.reliefImpostorRamp.mountainCapScale
                    : isGameDemoProfile
                      ? FAST_TERRAIN_RELIEF_PROFILES.gameDemo.mountainCapScale
                      : FAST_TERRAIN_RELIEF_PROFILES.defaultRich.mountainCapScale;
        const productionHillLift = add(
          mul(hillOnlyScalar, mul(topWallMask, float(hillWallScale))),
          mul(hillOnlyScalar, mul(topCapMask, mul(resolvedHillMask, float(hillCapScale)))),
        );
        const productionMountainLift = add(
          mul(mountainScalar, mul(topWallMask, float(mountainWallScale))),
          mul(mountainScalar, mul(topCapMask, mul(resolvedMountainPeakMask, float(mountainCapScale)))),
        );
        const productionSurfaceLift = add(productionMountainLift, productionHillLift);
        const productionPosition = add(
          positionLocal,
          vec3(worldPx, sub(add(productionSurfaceLift, metadataNoop), curvatureDrop), worldPz),
        );

        const plainsColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.plains.visible
            : terrainPalette.terrain.plains,
        );
        const grasslandColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.grassland.visible
            : terrainPalette.terrain.grassland,
        );
        const tundraColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.tundra.visible
            : terrainPalette.terrain.tundra,
        );
        const desertColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.desert.visible
            : terrainPalette.terrain.desert,
        );
        const coastColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.coast.visible
            : terrainPalette.terrain.coast,
        );
        const oceanColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.ocean.visible
            : terrainPalette.terrain.ocean,
        );
        const lakeColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.lake.visible
            : terrainPalette.terrain.lake,
        );
        const snowColor = color(
          isLowPolyFacetsProfile
            ? LOW_POLY_FACETS_THEME.terrain.snow.visible
            : terrainPalette.terrain.snow,
        );
        const productionBiomeColor = select(
          isPlains,
          plainsColor,
          select(
            isGrassland,
            grasslandColor,
            select(
              isTundra,
              tundraColor,
              select(
                isDesert,
                desertColor,
                select(
                  isOcean,
                  oceanColor,
                  select(
                    isSnow,
                    snowColor,
                    select(isCoast, coastColor, select(isLake, lakeColor, oceanColor)),
                  ),
                ),
              ),
            ),
          ),
        );
        const richWaterOceanColor = color(terrainPalette.terrain.ocean);
        const richWaterCoastColor = color(terrainPalette.terrain.coast);
        const richWaterLakeColor = color(terrainPalette.terrain.lake);
        const staticRichWaterSurfaceColor = mix(
          mul(vec3(richWaterOceanColor as any), mix(float(0.82), float(1.05), staticWaterNoise)),
          oceanHighlightColor,
          mul(smoothstep(float(0.44), float(0.82), staticWaterRipple), float(0.2)),
        );
        const staticRichCoastSurfaceColor = mix(
          mul(vec3(richWaterCoastColor as any), mix(float(0.88), float(1.08), staticWaterNoise)),
          vec3(float(0.86), float(0.95), float(1.0)),
          mul(smoothstep(float(0.42), float(0.84), staticWaterRipple), float(0.24)),
        );
        const staticRichLakeSurfaceColor = mix(
          mul(vec3(richWaterLakeColor as any), mix(float(0.9), float(1.04), staticWaterNoise)),
          vec3(float(0.82), float(1.0), float(0.97)),
          mul(smoothstep(float(0.46), float(0.86), staticWaterRipple), float(0.18)),
        );
        const animatedRichWaterSurfaceColor = mix(
          mul(vec3(richWaterOceanColor as any), mix(float(0.78), float(1.12), animatedWaterNoise)),
          oceanHighlightColor,
          mul(smoothstep(float(0.36), float(0.88), animatedWaterRipple), float(0.34)),
        );
        const animatedRichCoastSurfaceColor = mix(
          mul(vec3(richWaterCoastColor as any), mix(float(0.84), float(1.12), animatedWaterNoise)),
          vec3(float(0.9), float(0.98), float(1.0)),
          mul(smoothstep(float(0.32), float(0.86), animatedWaterRipple), float(0.28)),
        );
        const animatedRichLakeSurfaceColor = mix(
          mul(vec3(richWaterLakeColor as any), mix(float(0.88), float(1.08), animatedWaterNoise)),
          vec3(float(0.86), float(1.0), float(0.98)),
          mul(smoothstep(float(0.38), float(0.9), animatedWaterRipple), float(0.22)),
        );
        const productionCliffColor = isLowPolyFacetsProfile
          ? color(LOW_POLY_FACETS_THEME.cliff.visible)
          : mix(
            color(terrainPalette.cliffShadow),
            color(terrainPalette.cliffBase),
            smoothstep(float(-0.05), float(0.72), normalWorld.y),
          );
        const productionTerrainColor = mix(productionCliffColor, vec3(productionBiomeColor as any), topSurfaceBlend);
        const reliefLightAxis = add(mul(localXUnit, float(-0.52)), mul(localZUnit, float(0.72)));
        const reliefLightMask = smoothstep(float(-0.58), float(0.74), reliefLightAxis);
        const hillCrestMask = smoothstep(float(0.36), float(0.92), resolvedHillMask);
        const mountainCrestMask = smoothstep(float(0.32), float(0.86), resolvedMountainPeakMask);
        const hillDemoFaceColor = mix(
          vec3(float(0.34), float(0.38), float(0.25)),
          vec3(float(0.82), float(0.76), float(0.52)),
          reliefLightMask,
        );
        const hillDemoCrestColor = mix(
          mix(vec3(productionTerrainColor as any), hillDemoFaceColor, float(0.5)),
          vec3(float(0.9), float(0.82), float(0.58)),
          mul(hillCrestMask, float(0.34)),
        );
        const mountainDemoFaceColor = mix(
          vec3(float(0.29), float(0.31), float(0.31)),
          vec3(float(0.76), float(0.73), float(0.64)),
          reliefLightMask,
        );
        const mountainDemoPeakColor = mix(
          mix(vec3(productionTerrainColor as any), mountainDemoFaceColor, float(0.72)),
          vec3(float(0.88), float(0.88), float(0.8)),
          mul(mountainCrestMask, float(0.42)),
        );
        const classicHillTintColor = isGameDemoProfile ? hillDemoCrestColor : mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.56), float(0.52), float(0.38)),
          float(0.36),
        );
        const classicMountainTintColor = isGameDemoProfile ? mountainDemoPeakColor : mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.56), float(0.56), float(0.52)),
          float(0.62),
        );
        const reliefMask = max(hillSurfaceMask, mountainMask);
        const bakedAtlasHillTintColor = mix(
          mix(vec3(productionTerrainColor as any), vec3(float(0.68), float(0.62), float(0.42)), float(0.36)),
          vec3(float(0.92), float(0.8), float(0.5)),
          mul(reliefAtlasSample.b, mul(hillCrestMask, float(0.48))),
        );
        const bakedAtlasMountainTintColor = mix(
          vec3(float(0.34), float(0.35), float(0.34)),
          vec3(float(0.86), float(0.84), float(0.74)),
          mul(reliefAtlasSample.b, float(0.86)),
        );
        const splatLiteRockColor = mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.55), float(0.5), float(0.42)),
          mul(reliefMask, mix(float(0.28), float(0.58), reliefLightMask)),
        );
        const splatLiteHillTintColor = mix(
          splatLiteRockColor,
          vec3(float(0.78), float(0.71), float(0.46)),
          mul(hillCrestMask, float(0.22)),
        );
        const splatLiteMountainTintColor = mix(
          splatLiteRockColor,
          vec3(float(0.82), float(0.8), float(0.72)),
          mul(mountainCrestMask, float(0.44)),
        );
        const meshStampHillTintColor = mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.62), float(0.54), float(0.38)),
          float(0.18),
        );
        const meshStampMountainTintColor = mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.54), float(0.5), float(0.44)),
          float(0.28),
        );
        const impostorRampBand = smoothstep(float(-0.38), float(0.58), reliefLightAxis);
        const impostorRampHillTintColor = mix(
          vec3(float(0.36), float(0.42), float(0.28)),
          vec3(float(0.86), float(0.75), float(0.48)),
          impostorRampBand,
        );
        const impostorRampMountainTintColor = mix(
          vec3(float(0.28), float(0.29), float(0.3)),
          vec3(float(0.9), float(0.88), float(0.75)),
          impostorRampBand,
        );
        const lowPolyHillRampColor = mix(
          color(LOW_POLY_FACETS_THEME.relief.hillShadeDark),
          color(LOW_POLY_FACETS_THEME.relief.hillShadeLight),
          smoothstep(float(-0.16), float(0.42), reliefLightAxis),
        );
        const lowPolyHillTintColor = mix(
          vec3(productionTerrainColor as any),
          lowPolyHillRampColor,
          mix(float(0.18), float(0.34), hillCrestMask),
        );
        const lowPolyMountainRampColor = mix(
          color(LOW_POLY_FACETS_THEME.relief.mountainShadeDark),
          color(LOW_POLY_FACETS_THEME.relief.mountainShadeLight),
          smoothstep(float(-0.04), float(0.5), reliefLightAxis),
        );
        const lowPolyMountainTerrainAnchor = mix(
          vec3(productionTerrainColor as any),
          color(LOW_POLY_FACETS_THEME.relief.mountainShadeDark),
          float(0.48),
        );
        const lowPolyMountainTintColor = mix(
          lowPolyMountainTerrainAnchor,
          lowPolyMountainRampColor,
          mix(float(0.66), float(0.86), mountainCrestMask),
        );
        const lowPolyTokenHillTintColor = mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.72), float(0.58), float(0.32)),
          float(0.18),
        );
        const lowPolyTokenMountainTintColor = mix(
          vec3(productionTerrainColor as any),
          vec3(float(0.68), float(0.64), float(0.54)),
          float(0.18),
        );
        const hillTintColor = isBakedAtlasProfile
          ? bakedAtlasHillTintColor
          : isSplatLiteProfile
            ? splatLiteHillTintColor
            : isMeshStampsProfile
              ? meshStampHillTintColor
              : isImpostorRampProfile
                ? impostorRampHillTintColor
                : isLowPolyFacetsProfile
                  ? lowPolyHillTintColor
                  : isLowPolyTokensProfile
                    ? lowPolyTokenHillTintColor
                    : classicHillTintColor;
        const mountainTintColor = isBakedAtlasProfile
          ? bakedAtlasMountainTintColor
          : isSplatLiteProfile
            ? splatLiteMountainTintColor
            : isMeshStampsProfile
              ? meshStampMountainTintColor
              : isImpostorRampProfile
                ? impostorRampMountainTintColor
                : isLowPolyFacetsProfile
                  ? lowPolyMountainTintColor
                  : isLowPolyTokensProfile
                    ? lowPolyTokenMountainTintColor
                    : classicMountainTintColor;
        const productionReliefColor = mix(
          mix(vec3(productionTerrainColor as any), hillTintColor, hillSurfaceMask),
          mountainTintColor,
          mountainMask,
        );
        const lowPolyVisibleSurfaceColor = select(
          isOcean,
          animatedRichWaterSurfaceColor,
          select(
            isCoast,
            animatedRichCoastSurfaceColor,
            select(isLake, animatedRichLakeSurfaceColor, vec3(productionReliefColor as any)),
          ),
        );
        const lowPolyFoggedSurfaceColor = select(
          isOcean,
          mix(vec3(staticRichWaterSurfaceColor as any), color(LOW_POLY_FACETS_THEME.fog.outline), float(0.26)),
          select(
            isCoast,
            mix(vec3(staticRichCoastSurfaceColor as any), color(LOW_POLY_FACETS_THEME.fog.outline), float(0.24)),
            select(
              isLake,
              mix(vec3(staticRichLakeSurfaceColor as any), color(LOW_POLY_FACETS_THEME.fog.outline), float(0.2)),
              mix(vec3(productionReliefColor as any), color(LOW_POLY_FACETS_THEME.fog.outline), float(0.56)),
            ),
          ),
        );
        const productionFoggedColor = isLowPolyFacetsProfile
          ? lowPolyFoggedSurfaceColor
          : mul(
            mix(vec3(productionReliefColor as any), vec3(float(0.6), float(0.4), float(0.2)), float(0.72)),
            float(0.72),
          );
        const productionUnexploredColor = isLowPolyFacetsProfile
          ? color(LOW_POLY_FACETS_THEME.fog.unexplored)
          : vec3(float(0.62), float(0.55), float(0.43));
        const productionFogBlend = smoothstep(float(0.25), float(1.05), visibilityNode);
        const productionVisibleBlend = smoothstep(float(1.15), float(1.85), visibilityNode);
        const productionVisibleColor = mix(
          mix(productionUnexploredColor, productionFoggedColor, productionFogBlend),
          isLowPolyFacetsProfile ? lowPolyVisibleSurfaceColor : vec3(productionReliefColor as any),
          productionVisibleBlend,
        );
        const productionResolvedColor = debugView === 'normalWorld'
          ? normalDebugColor
          : debugView === 'positionWorld'
            ? positionDebugColor
            : productionVisibleColor;
        const productionOverlayData = storage(overlayAttr, 'vec4', count).element(instanceIndex);
        const productionOverlayAlpha = mul(productionOverlayData.w, topSurfaceBlend);
        const productionColorWithOverlay = mix(
          vec3(productionResolvedColor as any),
          productionOverlayData.xyz,
          productionOverlayAlpha,
        );
        const richOceanVisibleRoughness = mix(float(0.06), float(0.16), animatedWaterRipple);
        const richOceanFogRoughness = mix(float(0.08), float(0.18), staticWaterRipple);
        const richCoastVisibleRoughness = mix(float(0.1), float(0.2), animatedWaterRipple);
        const richCoastFogRoughness = mix(float(0.12), float(0.22), staticWaterRipple);
        const richLakeVisibleRoughness = mix(float(0.12), float(0.22), animatedWaterRipple);
        const richLakeFogRoughness = mix(float(0.14), float(0.24), staticWaterRipple);
        const lowPolyWaterRoughnessNode = select(
          isOcean,
          select(isVisibleTile, richOceanVisibleRoughness, richOceanFogRoughness),
          select(
            isCoast,
            select(isVisibleTile, richCoastVisibleRoughness, richCoastFogRoughness),
            select(
              isLake,
              select(isVisibleTile, richLakeVisibleRoughness, richLakeFogRoughness),
              mix(float(0.94), float(0.82), reliefMask),
            ),
          ),
        );
        const productionRoughnessNode = isLowPolyFacetsProfile
          ? lowPolyWaterRoughnessNode as any
          : select(
            isOcean,
            float(0.2),
            select(
              isCoast,
              float(0.3),
              select(isLake, float(0.36), mix(float(0.88), float(0.74), reliefMask)),
            ),
          ) as any;
        const richOceanVisibleMetalness = mix(float(0.68), float(0.84), animatedWaterNoise);
        const richOceanFogMetalness = mix(float(0.62), float(0.78), staticWaterNoise);
        const richCoastVisibleMetalness = mix(float(0.58), float(0.74), animatedWaterNoise);
        const richCoastFogMetalness = mix(float(0.52), float(0.68), staticWaterNoise);
        const richLakeVisibleMetalness = mix(float(0.48), float(0.64), animatedWaterNoise);
        const richLakeFogMetalness = mix(float(0.44), float(0.58), staticWaterNoise);
        const lowPolyWaterMetalnessNode = select(
          isOcean,
          select(isVisibleTile, richOceanVisibleMetalness, richOceanFogMetalness),
          select(
            isCoast,
            select(isVisibleTile, richCoastVisibleMetalness, richCoastFogMetalness),
            select(
              isLake,
              select(isVisibleTile, richLakeVisibleMetalness, richLakeFogMetalness),
              float(0.01),
            ),
          ),
        );
        const productionMetalnessNode = isLowPolyFacetsProfile
          ? lowPolyWaterMetalnessNode as any
          : select(
            isOcean,
            float(0.32),
            select(isCoast, float(0.22), select(isLake, float(0.12), float(0.02))),
          ) as any;

        const mat = new THREE.MeshStandardNodeMaterial();
        mat.flatShading = isLowPolyProfile;
        mat.wireframe = showGrid;
        mat.positionNode = productionPosition;
        mat.colorNode = productionColorWithOverlay as any;
        mat.roughnessNode = productionRoughnessNode;
        mat.metalnessNode = productionMetalnessNode;
        mat.aoNode = float(1.0);

        return mat;
      }

      // Hill shape — world-space fractal noise field. Peaks live in world
      // coordinates so adjacent hill hexes form continuous rolling terrain
      // instead of 5 isolated bumps per tile.
      const hillFieldFrequency = float(0.72);
      const hillFieldCoarseCoord = vec3(
        mul(positionWorld.x, hillFieldFrequency),
        float(2.71),
        mul(positionWorld.z, hillFieldFrequency),
      );
      const hillFieldFineCoord = vec3(
        mul(positionWorld.x, mul(hillFieldFrequency, float(2.1))),
        float(5.93),
        mul(positionWorld.z, mul(hillFieldFrequency, float(2.1))),
      );
      const hillFieldCoarse = mx_fractal_noise_float(hillFieldCoarseCoord, 3, 2.15, 0.55, 1.0);
      const hillFieldFine = mx_fractal_noise_float(hillFieldFineCoord, 2, 2.3, 0.5, 1.0);
      // mx_fractal_noise_float returns roughly [-1, 1]; remap to [0, 1].
      const hillFieldBlend = add(
        mul(add(mul(hillFieldCoarse, float(0.5)), float(0.5)), float(0.78)),
        mul(add(mul(hillFieldFine, float(0.5)), float(0.5)), float(0.22)),
      );
      // Bias the field so most of the cap is at "valley" level and only the
      // upper third bulges into peaks — produces the rolling-mound silhouette
      // rather than a uniform dome.
      const hillPeaksMaskRaw = smoothstep(float(0.42), float(0.92), hillFieldBlend);
      const hillPeaksMask = mul(hillPeaksMaskRaw, smoothstep(float(0.02), float(0.55), centerFalloff));
      // Carry the drift coords forward — colour graph still reads these for the
      // worn-patch envelope and mottle masks.
      const hillDriftedCenterFalloff = centerFalloff;

      // Backward-compat masks consumed by the hill colour/lighting graph below.
      // The peak field replaces the ridge/terrace silhouettes, so the legacy
      // tint masks are re-derived from the combined peak amplitude.
      const hillMotifCapMask = mul(
        topCapMask,
        smoothstep(float(0.22), float(0.84), hillDriftedCenterFalloff),
      );
      const hillClusterMask = hillPeaksMaskRaw;

      const mountainBaseLift = mul(mountainScalar, mul(topWallMask, float(0.22)));
      const mountainPeakLift = mul(
        mountainScalar,
        mul(topCapMask, mul(mul(centerFalloff, centerFalloff), float(0.82))),
      );
      const hillShoulderLift = mul(hillOnlyScalar, mul(topWallMask, float(0.12)));
      const hillPeaksLift = mul(
        hillOnlyScalar,
        mul(topCapMask, mul(hillPeaksMask, float(1.25))),
      );
      const tileSurfaceLift = add(
        add(mountainBaseLift, mountainPeakLift),
        add(hillShoulderLift, hillPeaksLift),
      );
      const finalPosition = add(
        positionLocal,
        vec3(worldPx, sub(add(tileSurfaceLift, metadataNoop), curvatureDrop), worldPz),
      );
      const displacedSurfaceNormal = normalize(cross(dFdy(finalPosition), dFdx(finalPosition)));
      const parchmentTint = vec3(float(0.843), float(0.769), float(0.627));
      const parchmentFallbackColor = vec3(float(0.788), float(0.694), float(0.545));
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

      const macroNoise = mx_fractal_noise_float(biomeMacroCoord, 4, 2.05, 0.54, 1.0);
      const detailNoise = mx_fractal_noise_float(biomeDetailCoord, 5, 2.4, 0.5, 1.0);
      const duneNoise = mx_fractal_noise_float(duneCoord, 4, 2.2, 0.5, 1.0);
      const marshNoise = mx_fractal_noise_float(marshCoord, 4, 2.1, 0.56, 1.0);
      const floodplainNoise = mx_fractal_noise_float(floodplainCoord, 5, 2.25, 0.52, 1.0);
      const floodplainRibbonNoise = mx_noise_float(floodplainRibbonCoord, float(1.0), float(0.0));
      const hillMottleCoord = vec3(
        div(positionWorld.x, float(1.45)),
        add(float(6.48), mul(elevationNode, float(1.24))),
        div(positionWorld.z, float(1.45)),
      );
      const hillMottleNoise = mx_fractal_noise_float(hillMottleCoord, 4, 2.28, 0.52, 1.0);
      // Hill motif and lighting masks
      const hillShadeAxis = add(
        div(positionLocal.x, float(HexConstants.SIZE)),
        mul(div(positionLocal.z, float(HexConstants.SIZE)), float(0.72)),
      );
      const hillHighlightMask = smoothstep(float(-0.18), float(0.26), hillShadeAxis);
      const hillShadowMask = smoothstep(float(0.26), float(0.88), hillClusterMask);
      // Stylized directional shading. Project the recomputed surface normal onto
      // a world-space sun vector; NdotL darkens lee slopes and brightens lit
      // slopes. Applied strongly to hills/mountains, mildly to all land.
      const fauxSunDir = normalize(vec3(float(-0.62), float(0.45), float(0.64)));
      const terrainSurfaceDotL = dot(displacedSurfaceNormal, fauxSunDir);
      const terrainSunLitMask = smoothstep(float(-0.15), float(0.85), terrainSurfaceDotL);
      const hillSunLitMask = terrainSunLitMask;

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
        const isWoodsNode = equal(surfaceFeatureTypeNode as any, float(1.0)) as any;
        const isRainforestNode = equal(surfaceFeatureTypeNode as any, float(3.0)) as any;
        const isMarshNode = equal(surfaceFeatureTypeNode as any, float(4.0)) as any;
        const isFloodplainsNode = equal(surfaceFeatureTypeNode as any, float(10.0)) as any;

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

        // Stylized layers below are emphasis only, not multiplicative darkening.
        // Cool shadow / warm sun tint keeps shadowed terrain readable as colour
        // rather than collapsing to black.
        const shadowColorTint = vec3(float(0.74), float(0.80), float(0.94));
        const sunColorTint = vec3(float(1.06), float(1.02), float(0.94));
        const directionalTint = mix(shadowColorTint, sunColorTint, terrainSunLitMask);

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
          mul(
            mix(float(0.92), float(1.06), hillHighlightMask),
            mix(float(0.96), float(1.08), hillShadowMask),
          ),
          mix(float(0.82), float(1.12), hillSunLitMask),
        );
        const hillBaseTone = mix(landSurfaceColor, landBaseColor, float(0.56));
        const hillMottleMask = smoothstep(float(0.28), float(0.74), hillMottleNoise);
        // Summit colour — clearly distinct per biome so elevation zones read
        // at a glance: exposed rock/earth for temperate, stone for tundra,
        // bleached sand for desert, bright ice for snow.
        const hillPeakElevColor = select(
          isSnowNode,
          mul(hillBaseTone, vec3(float(1.14), float(1.14), float(1.20))),
          select(
            isTundraNode,
            mul(hillBaseTone, vec3(float(0.60), float(0.63), float(0.66))),
            select(
              isDesertNode,
              mul(hillBaseTone, vec3(float(1.20), float(1.06), float(0.70))),
              mul(hillBaseTone, vec3(float(0.50), float(0.48), float(0.36))),
            ),
          ),
        );
        // Smooth valley→summit colour ramp driven by peak field amplitude.
        const hillHeightBlend = smoothstep(float(0.18), float(0.78), hillPeaksMask);
        const hillGradientColor = mix(hillBaseTone, hillPeakElevColor, hillHeightBlend);
        // Mottle tint for surface micro-variation.
        const hillMottleTint = mix(
          mul(hillGradientColor, vec3(float(0.93), float(0.94), float(0.90))),
          mul(hillGradientColor, vec3(float(1.04), float(1.02), float(0.98))),
          hillMottleMask,
        );
        const hillFinalSurfaceColor = mix(
          hillGradientColor,
          hillMottleTint,
          mul(hillMotifCapMask, float(0.18)),
        );
        // Apply directional shading + cool/warm colour tint on the cap only
        // (topSurfaceBlend gates sides). The tint blends biome colour through
        // shadows instead of letting PBR collapse them to grey-black.
        const hillCapTinted = mul(hillFinalSurfaceColor, directionalTint);
        const styledHillSurfaceColor = mul(
          hillCapTinted,
          mix(float(1.0), hillShadeScalar, topSurfaceBlend),
        );
        const hillAwareLandSurfaceColor = mix(
          landSurfaceColor,
          styledHillSurfaceColor,
          hillSurfaceMask,
        );
        const lowPolyFeatureNoise = smoothstep(
          float(0.28),
          float(0.76),
          add(mul(macroNoise, float(0.62)), mul(detailNoise, float(0.38))),
        );
        const woodsFeatureSurfaceColor = mix(
          hillAwareLandSurfaceColor,
          mix(
            vec3(color(LOW_POLY_FACETS_THEME.featureSurface.woods.visible) as any),
            hillAwareLandSurfaceColor,
            float(0.18),
          ),
          mix(float(0.22), float(0.42), lowPolyFeatureNoise),
        );
        const rainforestFeatureSurfaceColor = mix(
          hillAwareLandSurfaceColor,
          mix(
            vec3(color(LOW_POLY_FACETS_THEME.featureSurface.rainforest.visible) as any),
            hillAwareLandSurfaceColor,
            float(0.12),
          ),
          mix(float(0.28), float(0.54), lowPolyFeatureNoise),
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

        const featureAwareLandSurfaceColor = isLowPolyFacetsProfile
          ? select(
            isWoodsNode,
            woodsFeatureSurfaceColor,
            select(
              isRainforestNode,
              rainforestFeatureSurfaceColor,
              select(
                isMarshNode,
                marshSurfaceColor,
                select(isFloodplainsNode, floodplainSurfaceColor, hillAwareLandSurfaceColor),
              ),
            ),
          )
          : select(
            isMarshNode,
            marshSurfaceColor,
            select(
              isFloodplainsNode,
              floodplainSurfaceColor,
              hillAwareLandSurfaceColor,
            ),
          );
        const styledLandColor = mix(
          baseColorVec,
          featureAwareLandSurfaceColor,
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
        select(equal(featureTypeNode, float(10.0)), floodplainRoughnessNode, landRoughnessNode),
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
          select(equal(featureTypeNode, float(10.0)), float(0.04), float(0.02)),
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
    isFastTerrainProfile,
    isGameDemoProfile,
    isBakedAtlasProfile,
    isSplatLiteProfile,
    isMeshStampsProfile,
    isImpostorRampProfile,
    isLowPolyFacetsProfile,
    isLowPolyTokensProfile,
    isLowPolyProfile,
    onSplatReady,
    parchmentTexture,
    reliefAtlasTexture,
    showGrid,
    worldOffset.x,
    worldOffset.z,
    curvature?.enabled,
    curvature?.factor,
    curvature?.focusX,
    curvature?.focusZ,
    terrainPalette,
    terrainTextures,
    hillElevationThreshold,
    mountainElevationThreshold,
  ]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[
        getTileHexPrismGeometry(
          renderProfileConfig.geometryProfile,
        ),
        materialNode,
        count,
      ]}
      frustumCulled={false}
      receiveShadow={receiveShadow}
      userData={{ groundPicker: true, hexLayout: HEX_LAYOUT }}
    />
  );
}
