export type EntityCategory =
  | "units"
  | "buildings"
  | "features"
  | "improvements"
  | "resources"
  | "wonders";

type EntityModelBuckets = {
  readonly [K in EntityCategory]: Readonly<Record<string, string>>;
};

interface AssetManifestShape {
  readonly models: EntityModelBuckets;
  readonly textures: Readonly<Record<string, string>>;
}

export const AssetManifest: AssetManifestShape = {
  models: {
    units: {
      WARRIOR: "/assets/models/units/warrior.glb",
      SETTLER: "/assets/models/units/settler.glb",
      ARCHER: "/assets/models/units/archer.glb",
      SCOUT: "/assets/models/units/scout.glb",
    },
    buildings: {
      CITY_CENTER: "/assets/models/buildings/city_center.glb",
    },
    features: {
      WOODS: "/assets/models/features/forest-tree.glb",
      RAINFOREST: "/assets/models/features/palm-tree.glb",
      MOUNTAINS: "/assets/models/features/mountain.glb",
      POND: "/assets/models/features/pond.glb",
    },
    improvements: {},
    resources: {},
    wonders: {},
  },
  textures: {
    NOISE: "/assets/textures/noise.png",
    INK_CLOUD_MASK: "/assets/textures/noise.png",
    PARCHMENT_BASE: "/assets/textures/parchment-base.png",
  },
};

export const ENTITY_CATEGORIES: readonly EntityCategory[] = [
  "units",
  "buildings",
  "features",
  "improvements",
  "resources",
  "wonders",
];

export function resolveAssetPath(
  category: EntityCategory,
  typeId: string,
): string | null {
  const bucket = AssetManifest.models[category];
  if (!bucket) return null;
  return bucket[typeId] ?? null;
}

export function listEntityTypeIds(category: EntityCategory): readonly string[] {
  const bucket = AssetManifest.models[category];
  return bucket ? Object.keys(bucket) : [];
}

export function listAllEntityAssetPaths(): readonly {
  category: EntityCategory;
  typeId: string;
  path: string;
}[] {
  const entries: { category: EntityCategory; typeId: string; path: string }[] = [];
  for (const category of ENTITY_CATEGORIES) {
    const bucket = AssetManifest.models[category];
    for (const [typeId, path] of Object.entries(bucket)) {
      entries.push({ category, typeId, path });
    }
  }
  return entries;
}

export * from "./terrainPalette";
export * from "./visualPacks";
