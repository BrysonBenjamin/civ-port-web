export const WORLDGEN_SUBSTREAM = {
  LANDMASS_MACRO: "landmass:macro",
  LANDMASS_RELIEF: "landmass:relief",
  LANDMASS_RIDGE: "landmass:ridge",
  LANDMASS_VOLCANIC: "landmass:volcanic",
  LANDMASS_PLATES: "landmass:plates",
  LANDMASS_SECONDARY: "landmass:secondary",
  LANDMASS_MACRO_SECONDARY: "landmass:macro:secondary",
  CLIMATE_MOISTURE: "climate:moisture",
  CLIMATE_TEMPERATURE: "climate:temperature",
  HYDROLOGY_RIVER: "hydrology:river",
  HYDROLOGY_LAKES: "hydrology:lakes",
  HYDROLOGY_LAKES_SHAPE: "hydrology:lakes:shape",
  HYDROLOGY_FLOODPLAINS: "hydrology:floodplains",
  HYDROLOGY_RESOURCES: "hydrology:resources",
} as const;

export type KnownWorldgenSubstreamLabel =
  (typeof WORLDGEN_SUBSTREAM)[keyof typeof WORLDGEN_SUBSTREAM];

export type WorldgenZoneSubstreamLabel = `landmass:zone${number}`;

export type WorldgenSubstreamLabel =
  | KnownWorldgenSubstreamLabel
  | WorldgenZoneSubstreamLabel;

// Only labels that already had pinned hash constants should live here. Other
// inventory labels intentionally continue through the fallback hash path so
// seeded output stays exactly stable.
export const WORLDGEN_SUBSTREAM_SEED_CONSTANTS: Readonly<
  Partial<Record<KnownWorldgenSubstreamLabel, number>>
> = {
  [WORLDGEN_SUBSTREAM.LANDMASS_MACRO]: 0x1b873593,
  [WORLDGEN_SUBSTREAM.LANDMASS_RELIEF]: 0x85ebca6b,
  [WORLDGEN_SUBSTREAM.LANDMASS_RIDGE]: 0x6d2b79f5,
  [WORLDGEN_SUBSTREAM.LANDMASS_VOLCANIC]: 0x165667b1,
  [WORLDGEN_SUBSTREAM.LANDMASS_PLATES]: 0x045d9f3b,
  [WORLDGEN_SUBSTREAM.CLIMATE_MOISTURE]: 0xc2b2ae35,
  [WORLDGEN_SUBSTREAM.CLIMATE_TEMPERATURE]: 0x27d4eb2f,
  [WORLDGEN_SUBSTREAM.HYDROLOGY_RIVER]: 0x9e3779b9,
  [WORLDGEN_SUBSTREAM.HYDROLOGY_LAKES]: 0x51c8d00d,
  [WORLDGEN_SUBSTREAM.HYDROLOGY_FLOODPLAINS]: 0x51ed270b,
  [WORLDGEN_SUBSTREAM.HYDROLOGY_RESOURCES]: 0x7f4a7c15,
} as const;

export function getWorldgenZoneSubstream(index: number): WorldgenZoneSubstreamLabel {
  return `landmass:zone${index}`;
}
