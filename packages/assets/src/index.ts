export const AssetManifest = {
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
  },
  textures: {
    NOISE: "/assets/textures/noise.png",
    INK_CLOUD_MASK: "/assets/textures/noise.png",
    PARCHMENT_BASE: "/assets/textures/parchment-base.png",
  }
};

export * from "./terrainPalette";
export * from "./visualPacks";
