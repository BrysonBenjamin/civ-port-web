import {
  VISUAL_PACK_MANIFESTS,
  getVisualPackManifest,
  isVisualPackId,
} from '@civ/assets';
import type { HexPrismGeometryProfile } from '../../terrain/hexPrismGeometry';
import type { EngineRenderProfile } from './types';

export type TileMaterialStrategy =
  | 'defaultRich'
  | 'production'
  | 'gameDemo'
  | 'reliefBakedAtlas'
  | 'reliefSplatLite'
  | 'reliefMeshStamps'
  | 'reliefImpostorRamp'
  | 'lowPolyFacets'
  | 'lowPolyTokens';

export type ReliefPrimitiveStyle = 'meshStamps' | 'lowPolyTokens';

export interface EngineRenderProfileConfig {
  readonly label: string;
  readonly geometryProfile: HexPrismGeometryProfile;
  readonly materialStrategy: TileMaterialStrategy;
  readonly themeId: 'default' | 'lowPolyFacets';
  readonly enableSceneShadows: boolean;
  readonly animateClutter: boolean;
  readonly renderGltfClutter: boolean;
  readonly renderGltfMountainClutter: boolean;
  readonly reliefPrimitiveStyle?: ReliefPrimitiveStyle;
}

export const PRIMARY_ENGINE_RENDER_PROFILE_ORDER = VISUAL_PACK_MANIFESTS
  .filter((manifest) => manifest.group !== 'experimental')
  .map((manifest) => manifest.id) as readonly EngineRenderProfile[];

export const SHELVED_ENGINE_RENDER_PROFILE_ORDER = VISUAL_PACK_MANIFESTS
  .filter((manifest) => manifest.group === 'experimental')
  .map((manifest) => manifest.id) as readonly EngineRenderProfile[];

export const ENGINE_RENDER_PROFILE_ORDER = [
  ...PRIMARY_ENGINE_RENDER_PROFILE_ORDER,
  ...SHELVED_ENGINE_RENDER_PROFILE_ORDER,
] as const satisfies readonly EngineRenderProfile[];

function withSharedLabel(
  profile: EngineRenderProfile,
  config: Omit<EngineRenderProfileConfig, 'label'>,
): EngineRenderProfileConfig {
  return {
    label: getVisualPackManifest(profile).label,
    ...config,
  };
}

export const ENGINE_RENDER_PROFILE_CONFIGS: Record<EngineRenderProfile, EngineRenderProfileConfig> = {
  default: withSharedLabel('default', {
    geometryProfile: 'default',
    materialStrategy: 'defaultRich',
    themeId: 'default',
    enableSceneShadows: true,
    animateClutter: true,
    renderGltfClutter: true,
    renderGltfMountainClutter: true,
  }),
  gameDemo: withSharedLabel('gameDemo', {
    geometryProfile: 'gameDemo',
    materialStrategy: 'gameDemo',
    themeId: 'default',
    enableSceneShadows: true,
    animateClutter: true,
    renderGltfClutter: true,
    renderGltfMountainClutter: true,
  }),
  production: withSharedLabel('production', {
    geometryProfile: 'production',
    materialStrategy: 'production',
    themeId: 'default',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: true,
    renderGltfMountainClutter: true,
  }),
  reliefBakedAtlas: withSharedLabel('reliefBakedAtlas', {
    geometryProfile: 'gameDemo',
    materialStrategy: 'reliefBakedAtlas',
    themeId: 'default',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: true,
    renderGltfMountainClutter: true,
  }),
  reliefSplatLite: withSharedLabel('reliefSplatLite', {
    geometryProfile: 'production',
    materialStrategy: 'reliefSplatLite',
    themeId: 'default',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: true,
    renderGltfMountainClutter: true,
  }),
  reliefMeshStamps: withSharedLabel('reliefMeshStamps', {
    geometryProfile: 'production',
    materialStrategy: 'reliefMeshStamps',
    themeId: 'default',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: true,
    renderGltfMountainClutter: false,
    reliefPrimitiveStyle: 'meshStamps',
  }),
  reliefImpostorRamp: withSharedLabel('reliefImpostorRamp', {
    geometryProfile: 'production',
    materialStrategy: 'reliefImpostorRamp',
    themeId: 'default',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: true,
    renderGltfMountainClutter: true,
  }),
  lowPolyFacets: withSharedLabel('lowPolyFacets', {
    geometryProfile: 'lowPoly',
    materialStrategy: 'lowPolyFacets',
    themeId: 'lowPolyFacets',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: false,
    renderGltfMountainClutter: false,
  }),
  lowPolyTokens: withSharedLabel('lowPolyTokens', {
    geometryProfile: 'lowPoly',
    materialStrategy: 'lowPolyTokens',
    themeId: 'default',
    enableSceneShadows: false,
    animateClutter: false,
    renderGltfClutter: false,
    renderGltfMountainClutter: false,
    reliefPrimitiveStyle: 'lowPolyTokens',
  }),
};

export function getEngineRenderProfileConfig(
  profile: EngineRenderProfile,
): EngineRenderProfileConfig {
  return ENGINE_RENDER_PROFILE_CONFIGS[profile];
}

export function isEngineRenderProfile(value: string | null): value is EngineRenderProfile {
  return isVisualPackId(value);
}
